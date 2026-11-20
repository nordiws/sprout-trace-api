import { UserRepository } from './user.repository'

type PrismaMock = {
  user: {
    upsert: jest.Mock
    findUnique: jest.Mock
    update: jest.Mock
  }
}

describe('UserRepository', () => {
  let repo: UserRepository
  let prisma: PrismaMock

  beforeEach(() => {
    prisma = {
      user: {
        upsert: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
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
          name: 'John',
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

    it('should allow optional fields undefined', async () => {
      prisma.user.upsert.mockResolvedValue({ id: 'u1' })

      await repo.upsertByExternalId({
        externalId: 'ext-123',
      })

      expect(prisma.user.upsert).toHaveBeenCalledWith({
        where: { externalId: 'ext-123' },
        update: {
          email: undefined,
          name: undefined,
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
})
