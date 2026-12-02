import { DashboardRepository } from './dashboard.repository'

describe('DashboardRepository', () => {
  let repository: DashboardRepository
  let prisma: any

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn((operations: Promise<unknown>[]) =>
        Promise.all(operations),
      ),
      strain: { count: jest.fn() },
      seed: { count: jest.fn() },
      plant: {
        count: jest.fn(),
        groupBy: jest.fn(),
        findMany: jest.fn(),
      },
      harvest: {
        count: jest.fn(),
        findMany: jest.fn(),
      },
    }
    repository = new DashboardRepository(prisma)
  })

  it('counts every resource with user and active scoping', async () => {
    prisma.strain.count.mockResolvedValue(1)
    prisma.seed.count.mockResolvedValue(2)
    prisma.plant.count.mockResolvedValueOnce(3).mockResolvedValueOnce(0)
    prisma.harvest.count.mockResolvedValueOnce(4).mockResolvedValueOnce(6)

    const result = await repository.getCounts('u1')

    expect(result).toEqual({
      strains: 1,
      seeds: 2,
      plants: 3,
      harvests: 4,
      readyToHarvest: 0,
      completedHarvests: 6,
    })
    expect(prisma.strain.count).toHaveBeenCalledWith({
      where: { userId: 'u1', active: true },
    })
    expect(prisma.plant.count).toHaveBeenNthCalledWith(1, {
      where: { userId: 'u1', active: true },
    })
    expect(prisma.plant.count).toHaveBeenNthCalledWith(2, {
      where: { userId: 'u1', active: true, status: 'READY_TO_HARVEST' },
    })
    expect(prisma.harvest.count).toHaveBeenNthCalledWith(2, {
      where: { userId: 'u1', active: true, status: 'COMPLETED' },
    })
  })

  it('groups plant statuses for the user', async () => {
    prisma.plant.groupBy.mockResolvedValue([])

    await repository.getPlantStatusCounts('u1')

    expect(prisma.plant.groupBy).toHaveBeenCalledWith({
      by: ['status'],
      where: { userId: 'u1', active: true },
      _count: { _all: true },
    })
  })

  it('selects completed harvest dates and yields since a date', async () => {
    prisma.harvest.findMany.mockResolvedValue([])
    const from = new Date('2026-01-01T00:00:00.000Z')

    await repository.findCompletedHarvestsSince('u1', from)

    expect(prisma.harvest.findMany).toHaveBeenCalledWith({
      where: {
        userId: 'u1',
        active: true,
        status: 'COMPLETED',
        OR: [
          { endDate: { gte: from } },
          { endDate: null, startDate: { gte: from } },
        ],
      },
      select: { startDate: true, endDate: true, totalYield: true },
    })
  })

  it('selects upcoming plants with strain names, excluding harvested plants', async () => {
    prisma.plant.findMany.mockResolvedValue([])
    const from = new Date('2026-01-01T00:00:00.000Z')

    await repository.findUpcomingPlants('u1', from, 5)

    expect(prisma.plant.findMany).toHaveBeenCalledWith({
      where: {
        userId: 'u1',
        active: true,
        status: { not: 'HARVESTED' },
        expectedHarvestDate: { gte: from },
      },
      select: {
        id: true,
        code: true,
        status: true,
        expectedHarvestDate: true,
        seed: { select: { strain: { select: { name: true } } } },
      },
      orderBy: [{ expectedHarvestDate: 'asc' }, { code: 'asc' }],
      take: 5,
    })
  })
})
