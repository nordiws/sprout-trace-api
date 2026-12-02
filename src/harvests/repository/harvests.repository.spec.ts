import { HarvestsRepository } from './harvests.repository'

type PrismaMock = {
  harvest: {
    count: jest.Mock
    findMany: jest.Mock
    findFirst: jest.Mock
    create: jest.Mock
    update: jest.Mock
  }
  plant: {
    count: jest.Mock
    aggregate: jest.Mock
    findMany: jest.Mock
  }
  harvestTimeline: {
    count: jest.Mock
    findMany: jest.Mock
  }
  $transaction: jest.Mock
}

const plantInclude = {
  seed: {
    include: {
      strain: true,
    },
  },
  harvest: true,
}

const detailsInclude = {
  plants: {
    where: { active: true },
    include: plantInclude,
    orderBy: { createdAt: 'desc' },
    skip: 0,
    take: 10,
  },
  timeline: {
    where: {},
    orderBy: { date: 'asc' },
    skip: 0,
    take: 10,
  },
  _count: {
    select: {
      plants: { where: { active: true } },
      timeline: { where: {} },
    },
  },
}

describe('HarvestsRepository', () => {
  let repo: HarvestsRepository
  let prisma: PrismaMock

  beforeEach(() => {
    prisma = {
      harvest: {
        count: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      plant: {
        count: jest.fn(),
        aggregate: jest.fn(),
        findMany: jest.fn(),
      },
      harvestTimeline: {
        count: jest.fn(),
        findMany: jest.fn(),
      },
      $transaction: jest.fn(),
    }

    repo = new HarvestsRepository(prisma as any)
  })

  describe('findAll', () => {
    it('should query with default pagination and no timeline', async () => {
      prisma.$transaction.mockResolvedValue([5, [{ id: 'h1' }]] as any)

      const result = await repo.findAll('user-1', {} as any)

      expect(prisma.$transaction).toHaveBeenCalled()

      const calls = prisma.$transaction.mock.calls[0][0]
      const countCall = calls[0]
      const findCall = calls[1]

      expect(countCall).toEqual(
        prisma.harvest.count({
          where: { userId: 'user-1', active: true },
        }),
      )

      expect(findCall).toEqual(
        prisma.harvest.findMany(
          expect.objectContaining({
            where: { userId: 'user-1', active: true },
            skip: 0,
            take: 10,
            include: {
              plants: {
                where: { active: true },
                include: plantInclude,
              },
              _count: {
                select: {
                  plants: { where: { active: true } },
                },
              },
            },
          }),
        ),
      )
      expect(findCall).not.toEqual(
        expect.objectContaining({
          include: expect.objectContaining({ timeline: expect.anything() }),
        }),
      )

      expect(result).toEqual({
        total: 5,
        data: [{ id: 'h1' }],
      })
    })

    it('should apply pagination correctly', async () => {
      prisma.$transaction.mockResolvedValue([0, []] as any)

      await repo.findAll('user-1', { page: 3, limit: 20 } as any)

      expect(prisma.harvest.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 40,
          take: 20,
        }),
      )
    })

    it('should apply filters correctly', async () => {
      prisma.$transaction.mockResolvedValue([0, []] as any)

      await repo.findAll('user-1', {
        status: 'DONE',
        harvestType: 'INDOOR',
        search: 'weed',
      } as any)

      expect(prisma.harvest.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: 'user-1',
            active: true,
            status: 'DONE',
            harvestType: 'INDOOR',
            OR: [
              { name: { contains: 'weed', mode: 'insensitive' } },
              { notes: { contains: 'weed', mode: 'insensitive' } },
            ],
          }),
        }),
      )
    })
  })

  describe('findOne', () => {
    it('should find harvest by id and user', async () => {
      prisma.harvest.findFirst.mockResolvedValue({ id: 'h1' } as any)

      const result = await repo.findOne('user-1', 'h1')

      expect(prisma.harvest.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'h1',
          userId: 'user-1',
          active: true,
        },
      })

      expect(result).toEqual({ id: 'h1' })
    })
  })

  describe('getPlantYieldTotal', () => {
    it('should sum active plant dry weights', async () => {
      prisma.plant.aggregate.mockResolvedValue({
        _sum: { dryWeight: { toNumber: () => 123.45 } },
      })

      const result = await repo.getPlantYieldTotal('user-1', 'h1')

      expect(prisma.plant.aggregate).toHaveBeenCalledWith({
        where: { userId: 'user-1', harvestId: 'h1', active: true },
        _sum: { dryWeight: true },
      })
      expect(result).toBe(123.45)
    })

    it('should return null when no plant has a dry weight', async () => {
      prisma.plant.aggregate.mockResolvedValue({
        _sum: { dryWeight: null },
      })

      const result = await repo.getPlantYieldTotal('user-1', 'h1')

      expect(result).toBeNull()
    })
  })

  describe('findByIdWithPlantsStrainsTimeline', () => {
    it('should bound nested collections and include totals', async () => {
      prisma.harvest.findFirst.mockResolvedValue({ id: 'h1' } as any)

      const result = await repo.findByIdWithPlantsStrainsTimeline(
        'user-1',
        'h1',
      )

      expect(prisma.harvest.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'h1',
          userId: 'user-1',
          active: true,
        },
        include: detailsInclude,
      })
      expect(result).toEqual({ id: 'h1' })
    })

    it('should apply nested pagination and timeline date filters', async () => {
      prisma.harvest.findFirst.mockResolvedValue({ id: 'h1' } as any)

      await repo.findByIdWithPlantsStrainsTimeline('user-1', 'h1', {
        plantsPage: 2,
        plantsLimit: 20,
        timelinePage: 3,
        timelineLimit: 5,
        timelineFrom: '2026-01-01T00:00:00.000Z',
        timelineTo: '2026-02-01T00:00:00.000Z',
      })

      const timelineWhere = {
        date: {
          gte: new Date('2026-01-01T00:00:00.000Z'),
          lte: new Date('2026-02-01T00:00:00.000Z'),
        },
      }

      expect(prisma.harvest.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({
            plants: expect.objectContaining({
              skip: 20,
              take: 20,
            }),
            timeline: expect.objectContaining({
              where: timelineWhere,
              skip: 10,
              take: 5,
            }),
            _count: {
              select: {
                plants: { where: { active: true } },
                timeline: { where: timelineWhere },
              },
            },
          }),
        }),
      )
    })
  })

  describe('create', () => {
    it('should create harvest with bounded details', async () => {
      const data = { name: 'harvest' } as any
      prisma.harvest.create.mockResolvedValue({ id: 'h1' } as any)

      const result = await repo.create(data)

      expect(prisma.harvest.create).toHaveBeenCalledWith({
        data,
        include: detailsInclude,
      })
      expect(result).toEqual({ id: 'h1' })
    })
  })

  describe('update', () => {
    it('should update harvest with bounded details', async () => {
      prisma.harvest.update.mockResolvedValue({ id: 'h1' } as any)

      const result = await repo.update('user-1', 'h1', {
        name: 'updated',
      } as any)

      expect(prisma.harvest.update).toHaveBeenCalledWith({
        where: { id: 'h1', userId: 'user-1', active: true },
        data: { name: 'updated' },
        include: detailsInclude,
      })

      expect(result).toEqual({ id: 'h1' })
    })
  })

  describe('softDelete', () => {
    it('should soft delete harvest', async () => {
      prisma.harvest.update.mockResolvedValue({} as any)

      await repo.softDelete('user-1', 'h1')

      expect(prisma.harvest.update).toHaveBeenCalledWith({
        where: { id: 'h1', userId: 'user-1', active: true },
        data: { active: false },
      })
    })
  })

  describe('findPlants', () => {
    it('pages the active plants of an owned harvest', async () => {
      prisma.$transaction.mockResolvedValue([1, [{ id: 'p1' }]] as any)

      const result = await repo.findPlants('user-1', 'h1', {
        page: 2,
        limit: 5,
      } as any)

      const where = {
        harvestId: 'h1',
        userId: 'user-1',
        active: true,
        harvest: { userId: 'user-1', active: true },
      }

      expect(prisma.plant.count).toHaveBeenCalledWith({ where })
      expect(prisma.plant.findMany).toHaveBeenCalledWith({
        where,
        include: plantInclude,
        orderBy: { createdAt: 'desc' },
        skip: 5,
        take: 5,
      })
      expect(result).toEqual({ data: [{ id: 'p1' }], total: 1 })
    })
  })

  describe('findTimeline', () => {
    it('pages the timeline with a date range', async () => {
      prisma.$transaction.mockResolvedValue([1, [{ id: 't1' }]] as any)

      const result = await repo.findTimeline('user-1', 'h1', {
        page: 3,
        limit: 10,
        from: '2026-01-01T00:00:00.000Z',
        to: '2026-02-01T00:00:00.000Z',
      } as any)

      const where = {
        harvestId: 'h1',
        harvest: { userId: 'user-1', active: true },
        date: {
          gte: new Date('2026-01-01T00:00:00.000Z'),
          lte: new Date('2026-02-01T00:00:00.000Z'),
        },
      }

      expect(prisma.harvestTimeline.count).toHaveBeenCalledWith({ where })
      expect(prisma.harvestTimeline.findMany).toHaveBeenCalledWith({
        where,
        orderBy: { date: 'asc' },
        skip: 20,
        take: 10,
      })
      expect(result).toEqual({ data: [{ id: 't1' }], total: 1 })
    })
  })

  describe('hasActiveDependents', () => {
    it('should return true when active plants exist', async () => {
      prisma.plant.count.mockResolvedValue(1)

      const result = await repo.hasActiveDependents('user-1', 'h1')

      expect(prisma.plant.count).toHaveBeenCalledWith({
        where: { userId: 'user-1', harvestId: 'h1', active: true },
      })
      expect(result).toBe(true)
    })

    it('should return false when no active plants exist', async () => {
      prisma.plant.count.mockResolvedValue(0)

      const result = await repo.hasActiveDependents('user-1', 'h1')

      expect(result).toBe(false)
    })
  })
})
