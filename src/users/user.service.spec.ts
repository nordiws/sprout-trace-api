import { ForbiddenException, NotFoundException } from '@nestjs/common'
import { UserService } from './user.service'
import { UserRepository } from './repository/user.repository'

describe('UserService', () => {
  let service: UserService
  let repo: jest.Mocked<UserRepository>
  const email = 'test@gmail.com'
  const tokenName = 'Token Name'

  const defaultSettings = {
    emailNotifications: true,
    pushNotifications: false,
    language: 'en',
    theme: 'system',
    unitSystem: 'metric',
  }

  beforeEach(() => {
    repo = {
      findByExternalId: jest.fn(),
      upsertByExternalId: jest.fn(),
      updateIdentity: jest.fn(),
      findById: jest.fn(),
      findByIdWithSettings: jest.fn(),
      updateProfile: jest.fn(),
      findSettings: jest.fn(),
      upsertSettings: jest.fn(),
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

  it('should preserve a stored profile name when the token name differs', async () => {
    const existing = {
      id: '1',
      externalId: 'ext-1',
      email,
      name: 'Profile Name',
      active: true,
    }

    repo.findByExternalId.mockResolvedValue(existing as any)

    const result = await service.resolveFromExternalIdentity({
      externalId: 'ext-1',
      email,
      name: tokenName,
    })

    expect(repo.updateIdentity).not.toHaveBeenCalled()
    expect(result.name).toBe('Profile Name')
  })

  it('should seed the name once when the stored name is missing', async () => {
    const existing = {
      id: '1',
      externalId: 'ext-1',
      email,
      name: null,
      active: true,
    }
    const updated = { ...existing, name: tokenName }

    repo.findByExternalId.mockResolvedValue(existing as any)
    repo.updateIdentity.mockResolvedValue(updated as any)

    const result = await service.resolveFromExternalIdentity({
      externalId: 'ext-1',
      email,
      name: tokenName,
    })

    expect(repo.updateIdentity).toHaveBeenCalledWith('1', {
      name: tokenName,
    })
    expect(result.name).toBe(tokenName)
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

  describe('getProfile', () => {
    it('returns default settings when the user has no settings row', async () => {
      repo.findByIdWithSettings.mockResolvedValue({
        id: 'u1',
        name: 'Jane',
        email,
        telephone: null,
        settings: null,
      } as any)

      const result = await service.getProfile('u1')

      expect(result).toEqual({
        id: 'u1',
        name: 'Jane',
        email,
        telephone: null,
        settings: defaultSettings,
      })
      expect(repo.upsertSettings).not.toHaveBeenCalled()
    })

    it('returns stored settings when the row exists', async () => {
      repo.findByIdWithSettings.mockResolvedValue({
        id: 'u1',
        name: 'Jane',
        email,
        telephone: '555',
        settings: {
          ...defaultSettings,
          theme: 'dark',
          unitSystem: 'imperial',
        },
      } as any)

      const result = await service.getProfile('u1')

      expect(result.settings.theme).toBe('dark')
      expect(result.settings.unitSystem).toBe('imperial')
      expect(result.telephone).toBe('555')
    })

    it('throws NotFoundException when the user is missing', async () => {
      repo.findByIdWithSettings.mockResolvedValue(null)

      await expect(service.getProfile('missing')).rejects.toThrow(
        NotFoundException,
      )
    })
  })

  describe('updateProfile', () => {
    const user = {
      id: 'u1',
      name: 'Old',
      email,
      telephone: '555',
      settings: { ...defaultSettings },
    }

    it('trims the name and clears an empty telephone', async () => {
      repo.findByIdWithSettings.mockResolvedValue(user as any)
      repo.updateProfile.mockResolvedValue({
        ...user,
        name: 'New',
        telephone: null,
      } as any)

      const result = await service.updateProfile('u1', {
        name: '  New  ',
        telephone: '   ',
      })

      expect(repo.updateProfile).toHaveBeenCalledWith('u1', {
        name: 'New',
        telephone: null,
      })
      expect(result.name).toBe('New')
      expect(result.telephone).toBeNull()
    })

    it('skips the write for an empty body', async () => {
      repo.findByIdWithSettings.mockResolvedValue(user as any)

      const result = await service.updateProfile('u1', {})

      expect(repo.updateProfile).not.toHaveBeenCalled()
      expect(result.name).toBe('Old')
    })

    it('throws NotFoundException when the user is missing', async () => {
      repo.findByIdWithSettings.mockResolvedValue(null)

      await expect(
        service.updateProfile('missing', { name: 'New' }),
      ).rejects.toThrow(NotFoundException)
    })
  })

  describe('updateSettings', () => {
    it('upserts only the provided keys and returns the mapped settings', async () => {
      repo.upsertSettings.mockResolvedValue({
        id: 's1',
        userId: 'u1',
        ...defaultSettings,
        theme: 'dark',
      } as any)

      const result = await service.updateSettings('u1', { theme: 'dark' })

      expect(repo.upsertSettings).toHaveBeenCalledWith('u1', { theme: 'dark' })
      expect(result.theme).toBe('dark')
      expect(result.language).toBe('en')
    })

    it('creates a row with defaults for omitted fields', async () => {
      repo.upsertSettings.mockResolvedValue({
        id: 's1',
        userId: 'u1',
        ...defaultSettings,
      } as any)

      await service.updateSettings('u1', {})

      expect(repo.upsertSettings).toHaveBeenCalledWith('u1', {})
    })
  })
})
