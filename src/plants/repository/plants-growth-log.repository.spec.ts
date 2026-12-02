import { PlantGrowthLogRepository } from './plants-growth-log.repository'

type PrismaMock = {
  plantGrowthLog: {
    create: jest.Mock
    count: jest.Mock
    findMany: jest.Mock
  }
  $transaction: jest.Mock
}

describe('PlantGrowthLogRepository', () => {
  let repo: PlantGrowthLogRepository
  let prisma: PrismaMock

  beforeEach(() => {
    prisma = {
      plantGrowthLog: {
        create: jest.fn(),
        count: jest.fn(),
        findMany: jest.fn(),
      },
      $transaction: jest.fn((operations: Promise<unknown>[]) =>
        Promise.all(operations),
      ),
    }

    repo = new PlantGrowthLogRepository(prisma as any)
  })

  describe('addGrowthLog', () => {
    it('should create growth log', async () => {
      const data = {
        plant: { connect: { id: 'plant-1' } },
        type: 'MEASUREMENT',
      } as any

      prisma.plantGrowthLog.create.mockResolvedValue({ id: 'log-1' })

      const result = await repo.addGrowthLog(data)

      expect(prisma.plantGrowthLog.create).toHaveBeenCalledWith({
        data,
        include: {
          measurementLog: true,
          nutrientLog: true,
          pestLog: true,
          trainingLog: true,
          treatmentLog: true,
        },
      })

      expect(result).toEqual({ id: 'log-1' })
    })

    it('should propagate prisma result', async () => {
      const created = {
        id: 'log-99',
        type: 'NUTRIENTS',
      }

      prisma.plantGrowthLog.create.mockResolvedValue(created as any)

      const result = await repo.addGrowthLog({} as any)

      expect(result).toBe(created)
    })
  })

  describe('findTimelineForPlant', () => {
    it('filters the plant timeline by type and date range', async () => {
      prisma.plantGrowthLog.count.mockResolvedValue(3)
      prisma.plantGrowthLog.findMany.mockResolvedValue([{ id: 'log-1' }])

      const result = await repo.findTimelineForPlant(
        'user-1',
        'plant-1',
        'harvest-1',
        {
          page: 2,
          limit: 5,
          type: 'MEASUREMENT',
          from: '2026-01-01T00:00:00.000Z',
          to: '2026-01-31T00:00:00.000Z',
        },
      )

      const where = {
        harvestId: 'harvest-1',
        harvest: { userId: 'user-1', active: true },
        OR: [{ plantId: 'plant-1' }, { plantId: null }],
        type: 'MEASUREMENT',
        date: {
          gte: new Date('2026-01-01T00:00:00.000Z'),
          lte: new Date('2026-01-31T00:00:00.000Z'),
        },
      }

      expect(prisma.plantGrowthLog.count).toHaveBeenCalledWith({ where })
      expect(prisma.plantGrowthLog.findMany).toHaveBeenCalledWith({
        where,
        include: {
          measurementLog: true,
          nutrientLog: true,
          pestLog: true,
          trainingLog: true,
          treatmentLog: true,
        },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        skip: 5,
        take: 5,
      })
      expect(result).toEqual({ data: [{ id: 'log-1' }], total: 3 })
    })

    it('keeps harvest-wide logs and omits the type filter when absent', async () => {
      prisma.plantGrowthLog.count.mockResolvedValue(0)
      prisma.plantGrowthLog.findMany.mockResolvedValue([])

      await repo.findTimelineForPlant('user-1', 'plant-1', 'harvest-1')

      const where = prisma.plantGrowthLog.count.mock.calls[0][0].where

      expect(where.OR).toEqual([{ plantId: 'plant-1' }, { plantId: null }])
      expect(where).not.toHaveProperty('type')
      expect(where).not.toHaveProperty('date')
    })
  })
})
