import { UserRepository } from './user.repository'

type PrismaMock = {
  $transaction: jest.Mock
  user: {
    upsert: jest.Mock
    findUnique: jest.Mock
    update: jest.Mock
  }
  userSettings: {
    findUnique: jest.Mock
    upsert: jest.Mock
    deleteMany: jest.Mock
  }
  plant: {
    findMany: jest.Mock
    updateMany: jest.Mock
  }
  seed: {
    updateMany: jest.Mock
  }
  harvest: {
    updateMany: jest.Mock
  }
  strain: {
    updateMany: jest.Mock
  }
}

describe('UserRepository', () => {
  let repo: UserRepository
  let prisma: PrismaMock

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn((operations: Promise<unknown>[]) =>
        Promise.all(operations),
      ),
      user: {
        upsert: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      userSettings: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      plant: {
        findMany: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      seed: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      harvest: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      strain: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    }

    repo = new UserRepository(prisma as any)
  })

  describe('findByExternalId', () => {
    it('should find user by externalId', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1' })

      const result = await repo.findByExternalId('ext-123')

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { externalId: 'ext-123' },
      })
      expect(result).toEqual({ id: 'u1' })
    })

    it('should return null when the user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null)

      await expect(repo.findByExternalId('missing')).resolves.toBeNull()
    })
  })

  describe('upsertByExternalId', () => {
    it('should upsert user with externalId', async () => {
      prisma.user.upsert.mockResolvedValue({ id: 'u1' })
      const email = 'test@gmail.com'

      const result = await repo.upsertByExternalId({
        externalId: 'ext-123',
        email: email,
        name: 'John',
      })

      expect(prisma.user.upsert).toHaveBeenCalledWith({
        where: { externalId: 'ext-123' },
        update: {
          email: email,
        },
        create: {
          externalId: 'ext-123',
          email: email,
          name: 'John',
          active: true,
        },
      })

      expect(result).toEqual({ id: 'u1' })
    })

    it('should not overwrite a name on the update branch', async () => {
      prisma.user.upsert.mockResolvedValue({ id: 'u1' })

      await repo.upsertByExternalId({
        externalId: 'ext-123',
        name: 'Token Name',
      })

      const call = prisma.user.upsert.mock.calls[0][0] as {
        update: Record<string, unknown>
      }

      expect(call.update).not.toHaveProperty('name')
    })

    it('should allow optional fields undefined', async () => {
      prisma.user.upsert.mockResolvedValue({ id: 'u1' })

      await repo.upsertByExternalId({
        externalId: 'ext-123',
      })

      expect(prisma.user.upsert).toHaveBeenCalledWith({
        where: { externalId: 'ext-123' },
        update: {
          email: undefined,
        },
        create: {
          externalId: 'ext-123',
          email: undefined,
          name: undefined,
          active: true,
        },
      })
    })
  })

  describe('updateIdentity', () => {
    it('should update only the changed identity fields', async () => {
      prisma.user.update.mockResolvedValue({ id: 'u1' })

      const result = await repo.updateIdentity('u1', {
        email: 'new@example.com',
      })

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: { email: 'new@example.com' },
      })
      expect(result).toEqual({ id: 'u1' })
    })
  })

  describe('findById', () => {
    it('should find user by id', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1' })

      const result = await repo.findById('u1')

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: 'u1' },
      })

      expect(result).toEqual({ id: 'u1' })
    })

    it('should return null if user not found', async () => {
      prisma.user.findUnique.mockResolvedValue(null)

      const result = await repo.findById('missing')

      expect(result).toBeNull()
    })
  })

  describe('findByIdWithSettings', () => {
    it('should include the settings relation', async () => {
      const user = { id: 'u1', settings: null }
      prisma.user.findUnique.mockResolvedValue(user)

      const result = await repo.findByIdWithSettings('u1')

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: 'u1' },
        include: { settings: true },
      })
      expect(result).toEqual(user)
    })

    it('should return null when the user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null)

      await expect(repo.findByIdWithSettings('missing')).resolves.toBeNull()
    })
  })

  describe('updateProfile', () => {
    it('should send only the provided keys', async () => {
      prisma.user.update.mockResolvedValue({ id: 'u1' })

      await repo.updateProfile('u1', { name: 'Jane' })

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: { name: 'Jane' },
      })
    })

    it('should allow clearing the telephone with null', async () => {
      prisma.user.update.mockResolvedValue({ id: 'u1' })

      await repo.updateProfile('u1', { telephone: null })

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: { telephone: null },
      })
    })
  })

  describe('findSettings', () => {
    it('should find settings by userId', async () => {
      const settings = { id: 's1', userId: 'u1', theme: 'dark' }
      prisma.userSettings.findUnique.mockResolvedValue(settings)

      const result = await repo.findSettings('u1')

      expect(prisma.userSettings.findUnique).toHaveBeenCalledWith({
        where: { userId: 'u1' },
      })
      expect(result).toEqual(settings)
    })

    it('should return null when no settings row exists', async () => {
      prisma.userSettings.findUnique.mockResolvedValue(null)

      await expect(repo.findSettings('u1')).resolves.toBeNull()
    })
  })

  describe('upsertSettings', () => {
    it('should upsert on the unique userId and merge on update', async () => {
      const settings = { id: 's1', userId: 'u1', theme: 'dark' }
      prisma.userSettings.upsert.mockResolvedValue(settings)

      const result = await repo.upsertSettings('u1', { theme: 'dark' })

      expect(prisma.userSettings.upsert).toHaveBeenCalledWith({
        where: { userId: 'u1' },
        create: { userId: 'u1', theme: 'dark' },
        update: { theme: 'dark' },
      })
      expect(result).toEqual(settings)
    })
  })

  describe('findPlantImagePublicIds', () => {
    it('returns only non-null image public IDs', async () => {
      prisma.plant.findMany.mockResolvedValue([
        { imagePublicId: 'plants/u1/a' },
        { imagePublicId: null },
        { imagePublicId: 'plants/u1/b' },
      ])

      const result = await repo.findPlantImagePublicIds('u1')

      expect(prisma.plant.findMany).toHaveBeenCalledWith({
        where: { userId: 'u1', imagePublicId: { not: null } },
        select: { imagePublicId: true },
      })
      expect(result).toEqual(['plants/u1/a', 'plants/u1/b'])
    })

    it('returns an empty array when the user has no images', async () => {
      prisma.plant.findMany.mockResolvedValue([])

      await expect(repo.findPlantImagePublicIds('u1')).resolves.toEqual([])
    })
  })

  describe('softDeleteAccount', () => {
    it('soft deletes owned models, settings, and the user in one transaction', async () => {
      await repo.softDeleteAccount('u1')

      expect(prisma.$transaction).toHaveBeenCalledTimes(1)
      expect(prisma.plant.updateMany).toHaveBeenCalledWith({
        where: { userId: 'u1' },
        data: { active: false },
      })
      expect(prisma.seed.updateMany).toHaveBeenCalledWith({
        where: { userId: 'u1' },
        data: { active: false },
      })
      expect(prisma.harvest.updateMany).toHaveBeenCalledWith({
        where: { userId: 'u1' },
        data: { active: false },
      })
      expect(prisma.strain.updateMany).toHaveBeenCalledWith({
        where: { userId: 'u1' },
        data: { active: false },
      })
      expect(prisma.userSettings.deleteMany).toHaveBeenCalledWith({
        where: { userId: 'u1' },
      })
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: {
          active: false,
          deletedAt: expect.any(Date),
          email: null,
          name: null,
          telephone: null,
        },
      })
    })
  })
})
