import { ForbiddenException, Injectable } from '@nestjs/common'
import { User } from '@prisma/client'
import { UserRepository } from './repository/user.repository'

@Injectable()
export class UserService {
  constructor(private readonly repo: UserRepository) {}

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

  private updateIdentityIfNeeded(
    user: User,
    params: { email?: string; name?: string },
  ): Promise<User> {
    const changes: { email?: string; name?: string } = {}

    if (params.email !== undefined && params.email !== user.email) {
      changes.email = params.email
    }
    if (params.name !== undefined && params.name !== user.name) {
      changes.name = params.name
    }

    if (Object.keys(changes).length === 0) {
      return Promise.resolve(user)
    }

    return this.repo.updateIdentity(user.id, changes)
  }
}
