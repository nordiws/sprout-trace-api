import { User } from '@prisma/client'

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
}
