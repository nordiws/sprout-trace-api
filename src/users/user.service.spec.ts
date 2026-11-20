import { ForbiddenException } from '@nestjs/common'
import { UserService } from './user.service'
import { UserRepository } from './repository/user.repository'

describe('UserService', () => {
  let service: UserService
  let repo: jest.Mocked<UserRepository>
  const email = 'test@gmail.com'

  beforeEach(() => {
    repo = {
      findByExternalId: jest.fn(),
      upsertByExternalId: jest.fn(),
      updateIdentity: jest.fn(),
      findById: jest.fn(),
    } as any

    service = new UserService(repo)
  })

  it('should return an existing unchanged user without writing', async () => {
    const user = {
      id: '1',
      externalId: 'ext-1',
      email,
      name: 'john',
      active: true,
    }

    repo.findByExternalId.mockResolvedValue(user as any)

    const result = await service.resolveFromExternalIdentity({
      externalId: 'ext-1',
      email,
      name: 'john',
    })

    expect(repo.findByExternalId).toHaveBeenCalledWith('ext-1')
    expect(repo.updateIdentity).not.toHaveBeenCalled()
    expect(repo.upsertByExternalId).not.toHaveBeenCalled()
    expect(result).toEqual(user)
  })

  it('should update only changed identity fields', async () => {
    const existing = {
      id: '1',
      externalId: 'ext-1',
      email: 'old@example.com',
      name: 'john',
      active: true,
    }
    const updated = {
      ...existing,
      email,
    }

    repo.findByExternalId.mockResolvedValue(existing as any)
    repo.updateIdentity.mockResolvedValue(updated as any)

    const result = await service.resolveFromExternalIdentity({
      externalId: 'ext-1',
      email,
      name: 'john',
    })

    expect(repo.updateIdentity).toHaveBeenCalledWith('1', { email })
    expect(repo.upsertByExternalId).not.toHaveBeenCalled()
    expect(result).toEqual(updated)
  })

  it('should create a missing user with upsert', async () => {
    repo.findByExternalId.mockResolvedValue(null)
    repo.upsertByExternalId.mockResolvedValue({
      id: '1',
      email,
      active: true,
    } as any)

    await service.resolveFromExternalIdentity({
      externalId: 'ext-1',
      email: email,
      name: 'john',
    })

    expect(repo.upsertByExternalId).toHaveBeenCalledWith({
      externalId: 'ext-1',
      email: email,
      name: 'john',
    })
  })

  it('should throw if user is disabled without updating the record', async () => {
    repo.findByExternalId.mockResolvedValue({
      id: '1',
      active: false,
      email: 'old@example.com',
    } as any)

    await expect(
      service.resolveFromExternalIdentity({
        externalId: 'ext-1',
        email,
      }),
    ).rejects.toThrow(ForbiddenException)
    expect(repo.updateIdentity).not.toHaveBeenCalled()
  })

  it('should propagate repository errors', async () => {
    repo.findByExternalId.mockRejectedValue(new Error('DB exploded'))

    await expect(
      service.resolveFromExternalIdentity({
        externalId: 'ext-1',
      }),
    ).rejects.toThrow('DB exploded')
  })
})
