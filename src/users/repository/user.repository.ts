import { User, UserSettings } from '@prisma/client'
import IUserRepository from '../interfaces/user.repository.interface'
import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import {
  UserProfileInput,
  UserSettingsInput,
  UserWithSettings,
} from './user.repository.types'

@Injectable()
export class UserRepository implements IUserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByExternalId(externalId: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { externalId },
    })
  }

  async upsertByExternalId(params: {
    externalId: string
    email?: string
    name?: string
  }): Promise<User> {
    const { externalId, email, name } = params
    return this.prisma.user.upsert({
      where: { externalId },
      update: {
        email,
      },
      create: {
        externalId,
        email,
        name,
        active: true,
      },
    })
  }

  async updateIdentity(
    id: string,
    data: {
      email?: string
      name?: string
    },
  ): Promise<User> {
    return this.updateUser(id, data)
  }

  async findById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
    })
  }

  async findByIdWithSettings(id: string): Promise<UserWithSettings | null> {
    return this.prisma.user.findUnique({
      where: { id },
      include: { settings: true },
    })
  }

  async updateProfile(id: string, data: UserProfileInput): Promise<User> {
    return this.updateUser(id, data)
  }

  async findSettings(userId: string): Promise<UserSettings | null> {
    return this.prisma.userSettings.findUnique({
      where: { userId },
    })
  }

  async upsertSettings(
    userId: string,
    data: Partial<UserSettingsInput>,
  ): Promise<UserSettings> {
    return this.prisma.userSettings.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    })
  }

  async findPlantImagePublicIds(userId: string): Promise<string[]> {
    const plants = await this.prisma.plant.findMany({
      where: { userId, imagePublicId: { not: null } },
      select: { imagePublicId: true },
    })

    return plants
      .map((plant) => plant.imagePublicId)
      .filter((publicId): publicId is string => Boolean(publicId))
  }

  async softDeleteAccount(userId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.plant.updateMany({
        where: { userId },
        data: { active: false },
      }),
      this.prisma.seed.updateMany({
        where: { userId },
        data: { active: false },
      }),
      this.prisma.harvest.updateMany({
        where: { userId },
        data: { active: false },
      }),
      this.prisma.strain.updateMany({
        where: { userId },
        data: { active: false },
      }),
      this.prisma.userSettings.deleteMany({ where: { userId } }),
      this.prisma.user.update({
        where: { id: userId },
        data: {
          active: false,
          deletedAt: new Date(),
          email: null,
          name: null,
          telephone: null,
        },
      }),
    ])
  }

  private updateUser(id: string, data: UserProfileInput): Promise<User> {
    return this.prisma.user.update({
      where: { id },
      data,
    })
  }
}

export default UserRepository
