import { User, UserSettings } from '@prisma/client'
import {
  UserProfileInput,
  UserSettingsInput,
  UserWithSettings,
} from '../repository/user.repository.types'

export default interface IUserRepository {
  findByExternalId(externalId: string): Promise<User | null>

  upsertByExternalId(params: {
    externalId: string
    email?: string
    name?: string
  }): Promise<User>

  updateIdentity(
    id: string,
    data: {
      email?: string
      name?: string
    },
  ): Promise<User>

  findById(id: string): Promise<User | null>

  findByIdWithSettings(id: string): Promise<UserWithSettings | null>

  updateProfile(id: string, data: UserProfileInput): Promise<User>

  findSettings(userId: string): Promise<UserSettings | null>

  upsertSettings(
    userId: string,
    data: Partial<UserSettingsInput>,
  ): Promise<UserSettings>

  findPlantImagePublicIds(userId: string): Promise<string[]>

  softDeleteAccount(userId: string): Promise<void>
}
