import { PlantsRepository } from './plants.repository'

type PrismaMock = {
  plant: {
    count: jest.Mock
    findMany: jest.Mock
    findFirst: jest.Mock
    findUnique: jest.Mock
    create: jest.Mock
    update: jest.Mock
  }
  $transaction: jest.Mock
}

const plantRelations = {
  seed: {
    include: {
      strain: true,
    },
  },
  harvest: true,
}

const plantDetailsRelations = {
  ...plantRelations,
  motherPlant: {
    select: {
      id: true,
      code: true,
    },
  },
}

describe('PlantsRepository', () => {
  let repo: PlantsRepository
  let prisma: PrismaMock

  beforeEach(() => {
    prisma = {
      plant: {
        count: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn(),
    }

    repo = new PlantsRepository(prisma as any)
  })

  describe('findAllWithStrainSeedHarvest', () => {
    it('should use default pagination without loading growth logs', async () => {
      prisma.$transaction.mockResolvedValue([5, [{ id: 'p1' }]])

      const result = await repo.findAllWithStrainSeedHarvest(
        'user-1',
        {} as any,
      )

      expect(prisma.plant.count).toHaveBeenCalledWith({
        where: { userId: 'user-1', active: true },
      })

      expect(prisma.plant.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-1', active: true },
          skip: 0,
          take: 10,
          orderBy: { createdAt: 'desc' },
          include: plantRelations,
        }),
      )
      expect(prisma.plant.findMany).not.toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({ growthLogs: expect.anything() }),
        }),
      )

      expect(result).toEqual({
        total: 5,
        data: [{ id: 'p1' }],
      })
    })

    it('should apply pagination correctly', async () => {
      prisma.$transaction.mockResolvedValue([0, []])

      await repo.findAllWithStrainSeedHarvest('user-1', {
        page: 3,
        limit: 20,
      } as any)

      expect(prisma.plant.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 40,
          take: 20,
        }),
      )
    })

    it('should apply filters correctly', async () => {
      prisma.$transaction.mockResolvedValue([0, []])

      await repo.findAllWithStrainSeedHarvest('user-1', {
        status: 'VEG',
        health: 'HEALTHY',
        strainId: 'strain-1',
        harvestId: 'harvest-1',
        search: 'room',
      } as any)

      expect(prisma.plant.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: 'user-1',
            active: true,
            status: 'VEG',
            health: 'HEALTHY',
            seed: { strainId: 'strain-1' },
            harvestId: 'harvest-1',
            OR: [
              { code: { contains: 'room', mode: 'insensitive' } },
              { notes: { contains: 'room', mode: 'insensitive' } },
              { location: { contains: 'room', mode: 'insensitive' } },
            ],
          }),
        }),
      )
    })

    it('should filter by propagation type when supplied', async () => {
      prisma.$transaction.mockResolvedValue([0, []])

      await repo.findAllWithStrainSeedHarvest('user-1', {
        propagationType: 'CLONE',
      } as any)

      const expectedWhere = {
        userId: 'user-1',
        active: true,
        propagationType: 'CLONE',
      }

      expect(prisma.plant.count).toHaveBeenCalledWith({ where: expectedWhere })
      expect(prisma.plant.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expectedWhere }),
      )
    })

    it('should combine propagation type with other filters', async () => {
      prisma.$transaction.mockResolvedValue([0, []])

      await repo.findAllWithStrainSeedHarvest('user-1', {
        propagationType: 'CLONE',
        status: 'VEG',
        health: 'HEALTHY',
        harvestId: 'harvest-1',
      } as any)

      expect(prisma.plant.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: 'user-1',
            active: true,
            propagationType: 'CLONE',
            status: 'VEG',
            health: 'HEALTHY',
            harvestId: 'harvest-1',
          }),
        }),
      )
    })
  })

  describe('findOne', () => {
    it('should find plant by id and user', async () => {
      prisma.plant.findFirst.mockResolvedValue({ id: 'p1' })

      const result = await repo.findOne('user-1', 'p1')

      expect(prisma.plant.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'p1',
          userId: 'user-1',
          active: true,
        },
      })

      expect(result).toEqual({ id: 'p1' })
    })
  })

  describe('create', () => {
    it('should create plant without loading growth logs', async () => {
      const data = { code: 'P001' } as any
      prisma.plant.create.mockResolvedValue({ id: 'p1' })

      const result = await repo.create(data)

      expect(prisma.plant.create).toHaveBeenCalledWith({
        data,
        include: plantRelations,
      })
      expect(result).toEqual({ id: 'p1' })
    })
  })

  describe('update', () => {
    it('should update plant scoped by user without loading growth logs', async () => {
      prisma.plant.update.mockResolvedValue({ id: 'p1' })
      const updateData = { notes: 'Updated notes' } as any

      const result = await repo.update('user-1', 'p1', updateData)

      expect(prisma.plant.update).toHaveBeenCalledWith({
        where: {
          id: 'p1',
          userId: 'user-1',
          active: true,
        },
        data: expect.objectContaining({
          notes: 'Updated notes',
        }),
        include: plantRelations,
      })

      expect(result).toEqual({ id: 'p1' })
    })

    it('should forward imagePublicId to the update payload', async () => {
      prisma.plant.update.mockResolvedValue({ id: 'p1' })

      await repo.update('user-1', 'p1', {
        imagePublicId: 'plants/user-1/new-image',
      } as any)

      expect(prisma.plant.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            imagePublicId: 'plants/user-1/new-image',
          }),
        }),
      )
    })

    it('should clear nullable dates when null is supplied', async () => {
      prisma.plant.update.mockResolvedValue({ id: 'p1' })

      await repo.update('user-1', 'p1', {
        floweringDate: null,
        expectedFloweringDate: null,
        lastWateredAt: null,
        nextWateringAt: null,
      } as any)

      expect(prisma.plant.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            floweringDate: null,
            expectedFloweringDate: null,
            lastWateredAt: null,
            nextWateringAt: null,
          }),
        }),
      )
    })
  })

  describe('softDelete', () => {
    it('should soft delete plant', async () => {
      prisma.plant.update.mockResolvedValue({})

      await repo.softDelete('user-1', 'p1')

      expect(prisma.plant.update).toHaveBeenCalledWith({
        where: {
          id: 'p1',
          userId: 'user-1',
          active: true,
        },
        data: { active: false },
      })
    })
  })

  describe('findByIdWithRelations', () => {
    it('should include seed strain, harvest and mother plant', async () => {
      prisma.plant.findFirst.mockResolvedValue({ id: 'p1' })

      const result = await repo.findByIdWithRelations('user-1', 'p1')

      expect(prisma.plant.findFirst).toHaveBeenCalledWith({
        where: { id: 'p1', userId: 'user-1', active: true },
        include: plantDetailsRelations,
      })

      expect(result).toEqual({ id: 'p1' })
    })
  })
})
