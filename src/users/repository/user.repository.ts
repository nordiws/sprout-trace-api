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

  private updateUser(id: string, data: UserProfileInput): Promise<User> {
    return this.prisma.user.update({
      where: { id },
      data,
    })
  }
}

export default UserRepository
