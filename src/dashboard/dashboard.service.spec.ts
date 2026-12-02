import { PlantStatus } from '@prisma/client'
import { DashboardService } from './dashboard.service'
import { DashboardRepository } from './dashboard.repository'

describe('DashboardService', () => {
  let service: DashboardService
  let repository: jest.Mocked<DashboardRepository>

  beforeEach(() => {
    repository = {
      getCounts: jest.fn(),
      getPlantStatusCounts: jest.fn(),
      findCompletedHarvestsSince: jest.fn(),
      findUpcomingPlants: jest.fn(),
    } as any
    service = new DashboardService(repository)
    jest.useFakeTimers().setSystemTime(new Date('2026-07-15T12:00:00.000Z'))
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('fills zero counts and every month when the user has no data', async () => {
    repository.getCounts.mockResolvedValue({
      strains: 0,
      seeds: 0,
      plants: 0,
      harvests: 0,
      readyToHarvest: 0,
      completedHarvests: 0,
    })
    repository.getPlantStatusCounts.mockResolvedValue([])
    repository.findCompletedHarvestsSince.mockResolvedValue([])
    repository.findUpcomingPlants.mockResolvedValue([])

    const result = await service.getSummary('u1', { months: 3 })

    expect(result.monthlyHarvests).toEqual([
      { month: '2026-05', count: 0, yieldTotal: 0 },
      { month: '2026-06', count: 0, yieldTotal: 0 },
      { month: '2026-07', count: 0, yieldTotal: 0 },
    ])
    expect(result.plantStatusCounts).toEqual({
      SEEDLING: 0,
      VEGETATIVE: 0,
      FLOWERING: 0,
      READY_TO_HARVEST: 0,
      HARVESTED: 0,
    })
    expect(repository.findCompletedHarvestsSince).toHaveBeenCalledWith(
      'u1',
      new Date('2026-05-01T00:00:00.000Z'),
    )
    expect(repository.findUpcomingPlants).toHaveBeenCalledWith(
      'u1',
      new Date('2026-07-15T00:00:00.000Z'),
      5,
    )
  })

  it('buckets by end date with a start-date fallback and sums yield', async () => {
    repository.getCounts.mockResolvedValue({
      strains: 1,
      seeds: 2,
      plants: 3,
      harvests: 4,
      readyToHarvest: 5,
      completedHarvests: 6,
    })
    repository.getPlantStatusCounts.mockResolvedValue([
      { status: PlantStatus.FLOWERING, _count: { _all: 3 } },
    ])
    repository.findCompletedHarvestsSince.mockResolvedValue([
      {
        startDate: new Date('2026-07-01T00:00:00.000Z'),
        endDate: new Date('2026-07-20T00:00:00.000Z'),
        totalYield: { toNumber: () => 100.5 } as any,
      },
      {
        startDate: new Date('2026-06-10T00:00:00.000Z'),
        endDate: null,
        totalYield: null,
      },
      {
        startDate: new Date('2026-05-01T00:00:00.000Z'),
        endDate: new Date('2026-05-31T00:00:00.000Z'),
        totalYield: { toNumber: () => 50 } as any,
      },
      {
        startDate: new Date('2026-01-01T00:00:00.000Z'),
        endDate: new Date('2026-01-31T00:00:00.000Z'),
        totalYield: { toNumber: () => 999 } as any,
      },
    ])
    repository.findUpcomingPlants.mockResolvedValue([
      {
        id: 'plant-1',
        code: 'PL-001',
        status: PlantStatus.FLOWERING,
        expectedHarvestDate: new Date('2026-07-20T00:00:00.000Z'),
        seed: { strain: { name: 'Blue Dream' } },
      },
    ])

    const result = await service.getSummary('u1', {
      months: 3,
      upcomingLimit: 1,
    })

    expect(result.counts).toEqual({
      strains: 1,
      seeds: 2,
      plants: 3,
      harvests: 4,
      readyToHarvest: 5,
      completedHarvests: 6,
    })
    expect(result.plantStatusCounts.FLOWERING).toBe(3)
    expect(result.monthlyHarvests).toEqual([
      { month: '2026-05', count: 1, yieldTotal: 50 },
      { month: '2026-06', count: 1, yieldTotal: 0 },
      { month: '2026-07', count: 1, yieldTotal: 100.5 },
    ])
    expect(result.upcomingPlants).toEqual([
      {
        id: 'plant-1',
        code: 'PL-001',
        status: PlantStatus.FLOWERING,
        strainName: 'Blue Dream',
        expectedHarvestDate: '2026-07-20T00:00:00.000Z',
      },
    ])
  })
})
