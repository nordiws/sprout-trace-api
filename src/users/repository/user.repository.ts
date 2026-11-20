import { User } from '@prisma/client'
import IUserRepository from '../interfaces/user.repository.interface'
import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'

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
        name,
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
    return this.prisma.user.update({
      where: { id },
      data,
    })
  }

  async findById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
    })
  }
}

export default UserRepository
