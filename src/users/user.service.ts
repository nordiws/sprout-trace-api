import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common'
import { User } from '@prisma/client'
import * as admin from 'firebase-admin'
import { MediaService } from 'src/media/media.service'
import { UserRepository } from './repository/user.repository'
import { UpdateProfileDTO } from './dto/update-profile.dto'
import { UpdateUserSettingsDTO } from './dto/update-user-settings.dto'
import { UserProfileResponseDTO } from './dto/user-profile-response.dto'
import { UserSettingsDTO } from './dto/user-settings.dto'
import {
  UserProfileInput,
  UserSettingsInput,
  UserWithSettings,
} from './repository/user.repository.types'

const USER_NOT_FOUND = 'User not found'

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name)

  constructor(
    private readonly repo: UserRepository,
    private readonly mediaService: MediaService,
  ) {}

  async resolveFromExternalIdentity(params: {
    externalId: string
    email?: string
    name?: string
  }): Promise<User> {
    const existing = await this.repo.findByExternalId(params.externalId)

    if (existing) {
      if (!existing.active) {
        throw new ForbiddenException('User disabled')
      }
      return this.updateIdentityIfNeeded(existing, params)
    }

    return this.repo.upsertByExternalId({
      externalId: params.externalId,
      email: params.email,
      name: params.name,
    })
  }

  async getProfile(userId: string): Promise<UserProfileResponseDTO> {
    const user = await this.repo.findByIdWithSettings(userId)
    if (!user) {
      throw new NotFoundException(USER_NOT_FOUND)
    }

    return this.toProfileResponse(user)
  }

  async updateProfile(
    userId: string,
    dto: UpdateProfileDTO,
  ): Promise<UserProfileResponseDTO> {
    const user = await this.repo.findByIdWithSettings(userId)
    if (!user) {
      throw new NotFoundException(USER_NOT_FOUND)
    }

    const changes: UserProfileInput = {}
    if (dto.name !== undefined) {
      changes.name = dto.name.trim()
    }
    if (dto.telephone !== undefined) {
      const telephone = dto.telephone?.trim() ?? ''
      changes.telephone = telephone === '' ? null : telephone
    }

    if (Object.keys(changes).length === 0) {
      return this.toProfileResponse(user)
    }

    const updated = await this.repo.updateProfile(userId, changes)
    return this.toProfileResponse({ ...updated, settings: user.settings })
  }

  async updateSettings(
    userId: string,
    dto: UpdateUserSettingsDTO,
  ): Promise<UserSettingsDTO> {
    const changes: Partial<UserSettingsInput> = {}

    if (dto.emailNotifications !== undefined) {
      changes.emailNotifications = dto.emailNotifications
    }
    if (dto.pushNotifications !== undefined) {
      changes.pushNotifications = dto.pushNotifications
    }
    if (dto.language !== undefined) {
      changes.language = dto.language
    }
    if (dto.theme !== undefined) {
      changes.theme = dto.theme
    }
    if (dto.unitSystem !== undefined) {
      changes.unitSystem = dto.unitSystem
    }

    const settings = await this.repo.upsertSettings(userId, changes)
    return UserSettingsDTO.fromEntity(settings)
  }

  async deleteAccount(userId: string): Promise<void> {
    const user = await this.repo.findById(userId)
    if (!user) {
      throw new NotFoundException(USER_NOT_FOUND)
    }

    const imagePublicIds = await this.repo.findPlantImagePublicIds(userId)

    // Commit the database changes first: a Cloudinary or Firebase outage must
    // not leave a deleted account usable.
    await this.repo.softDeleteAccount(userId)

    const cleanupResults = await Promise.allSettled(
      imagePublicIds.map((publicId) => this.mediaService.deleteAsset(publicId)),
    )

    cleanupResults.forEach((result, index) => {
      if (result.status === 'rejected') {
        this.logger.error(
          `Failed to delete Cloudinary asset ${imagePublicIds[index]} for user ${userId}`,
          result.reason instanceof Error ? result.reason.stack : undefined,
        )
      }
    })

    try {
      await admin.auth().deleteUser(user.externalId)
    } catch (error) {
      this.logger.error(
        `Failed to delete Firebase user ${user.externalId} for deleted account ${userId}`,
        error instanceof Error ? error.stack : undefined,
      )
    }
  }

  private updateIdentityIfNeeded(
    user: User,
    params: { email?: string; name?: string },
  ): Promise<User> {
    const changes: { email?: string; name?: string } = {}

    if (params.email !== undefined && params.email !== user.email) {
      changes.email = params.email
    }
    // Seed the name from the verified token only when the user has not set one.
    // A profile name written through PATCH /users/me must survive later requests.
    if (!user.name && params.name !== undefined) {
      changes.name = params.name
    }

    if (Object.keys(changes).length === 0) {
      return Promise.resolve(user)
    }

    return this.repo.updateIdentity(user.id, changes)
  }

  private toProfileResponse(user: UserWithSettings): UserProfileResponseDTO {
    return UserProfileResponseDTO.fromEntity(user)
  }
}
