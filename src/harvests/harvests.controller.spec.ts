import { randomUUID } from 'crypto'
import { Test } from '@nestjs/testing'
import { HarvestsController } from './harvests.controller'
import { HarvestsService } from './harvests.service'
import { PlantsService } from 'src/plants/plants.service'
import type { CurrentUserContext } from 'src/auth/types/auth.type'
import type { HarvestFiltersDTO } from './dto/harvest-filter.dto'
import type { CreateHarvestDTO } from './dto/create-harvest.dto'
import type { UpdateHarvestDTO } from './dto/update-harvest.dto'
import type { CreateHarvestTimelineDTO } from './dto/create-harvest-timeline.dto'
import type { HarvestDetailsQueryDTO } from './dto/harvest-details-query.dto'
import { HarvestStatus } from '@prisma/client'

/**
 * Mock @CurrentUser decorator
 */
jest.mock('src/auth/decorators/current-user.decorator', () => ({
  CurrentUser: () => (_target: any, _key: string, index: number) => {
    Reflect.defineMetadata('custom:currentUserIndex', index, _target)
  },
}))

describe('HarvestsController', () => {
  let controller: HarvestsController
  let service: jest.Mocked<HarvestsService>
  let plantsService: jest.Mocked<PlantsService>

  const userId = randomUUID()
  const harvestId = randomUUID()
  const timelineId = randomUUID()

  const user: CurrentUserContext = {
    id: userId,
    email: 'test@gmail.com',
  }

  beforeEach(async () => {
    const mockService: jest.Mocked<HarvestsService> = {
      findAll: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      softDelete: jest.fn(),
      addTimelineEvent: jest.fn(),
      findPlants: jest.fn(),
      findTimeline: jest.fn(),
      batchDelete: jest.fn(),
    } as any

    const mockPlantsService = {
      addHarvestGrowthLog: jest.fn(),
      findHarvestGrowthLogs: jest.fn(),
    }

    const module = await Test.createTestingModule({
      controllers: [HarvestsController],
      providers: [
        {
          provide: HarvestsService,
          useValue: mockService,
        },
        {
          provide: PlantsService,
          useValue: mockPlantsService,
        },
      ],
    }).compile()

    controller = module.get(HarvestsController)
    service = module.get(HarvestsService)
    plantsService = module.get(PlantsService)
  })

  it('should be defined', () => {
    expect(controller).toBeDefined()
  })

  it('should call findAll with user id and filters', async () => {
    const filters: HarvestFiltersDTO = {
      status: HarvestStatus.COMPLETED,
      page: 1,
      limit: 10,
    }
    const expectedResult = [{ id: harvestId }]

    service.findAll.mockResolvedValue(expectedResult as any)

    const result = await controller.findAll(user, filters)

    expect(service.findAll).toHaveBeenCalledWith(userId, filters)
    expect(result).toEqual(expectedResult)
  })

  it('should call findOne with user id, harvest id and pagination filters', async () => {
    const expectedResult = { id: harvestId }
    const filters: HarvestDetailsQueryDTO = {
      plantsPage: 2,
      plantsLimit: 5,
      timelinePage: 1,
      timelineLimit: 25,
      timelineFrom: '2026-01-01T00:00:00.000Z',
    }

    service.findOne.mockResolvedValue(expectedResult as any)

    const result = await controller.findOne(user, harvestId, filters)

    expect(service.findOne).toHaveBeenCalledWith(userId, harvestId, filters)
    expect(result).toEqual(expectedResult)
  })

  it('should call create with user id and dto', async () => {
    const dto: CreateHarvestDTO = {
      name: 'Harvest 2025',
    } as any

    const expectedResult = { id: harvestId }

    service.create.mockResolvedValue(expectedResult as any)

    const result = await controller.create(user, dto)

    expect(service.create).toHaveBeenCalledWith(userId, dto)
    expect(result).toEqual(expectedResult)
  })

  it('should call update with user id, harvest id and dto', async () => {
    const dto: UpdateHarvestDTO = {
      name: 'Updated Harvest',
    } as any

    const expectedResult = { id: harvestId }

    service.update.mockResolvedValue(expectedResult as any)

    const result = await controller.update(user, harvestId, dto)

    expect(service.update).toHaveBeenCalledWith(userId, harvestId, dto)
    expect(result).toEqual(expectedResult)
  })

  it('should call softDelete with user id and harvest id', async () => {
    service.softDelete.mockResolvedValue(undefined)

    const result = await controller.remove(user, harvestId)

    expect(service.softDelete).toHaveBeenCalledWith(userId, harvestId)
    expect(result).toBeUndefined()
  })

  it('should call addTimelineEvent with user id, harvest id and dto', async () => {
    const dto: CreateHarvestTimelineDTO = {
      description: 'Planted seeds',
    } as any

    const expectedResult = { id: timelineId }

    service.addTimelineEvent.mockResolvedValue(expectedResult as any)

    const result = await controller.addTimelineEvent(user, harvestId, dto)

    expect(service.addTimelineEvent).toHaveBeenCalledWith(
      userId,
      harvestId,
      dto,
    )
    expect(result).toEqual(expectedResult)
  })

  it('should add a harvest-level growth log', async () => {
    const plantId = randomUUID()
    const dto = {
      date: '2026-01-01T00:00:00.000Z',
      type: 'MEASUREMENT',
      phase: 'VEGETATIVE',
      plantId,
      measurementLog: { heightCm: 20 },
    } as any
    const expectedResult = { id: randomUUID() }

    plantsService.addHarvestGrowthLog.mockResolvedValue(expectedResult as any)

    const result = await controller.addGrowthLog(user, harvestId, dto)

    expect(plantsService.addHarvestGrowthLog).toHaveBeenCalledWith(
      userId,
      harvestId,
      plantId,
      expect.objectContaining({ date: dto.date }),
    )
    expect(result).toEqual(expectedResult)
  })

  it('should list harvest-level growth logs', async () => {
    const filters = { page: 1, limit: 10 } as any
    const expectedResult = { data: [], pagination: {} }

    plantsService.findHarvestGrowthLogs.mockResolvedValue(expectedResult as any)

    const result = await controller.findGrowthLogs(user, harvestId, filters)

    expect(plantsService.findHarvestGrowthLogs).toHaveBeenCalledWith(
      userId,
      harvestId,
      filters,
    )
    expect(result).toEqual(expectedResult)
  })

  it('should list the paginated plants of a harvest', async () => {
    const filters = { page: 2, limit: 5 } as any
    const expectedResult = { data: [], pagination: {} }

    service.findPlants.mockResolvedValue(expectedResult as any)

    const result = await controller.findPlants(user, harvestId, filters)

    expect(service.findPlants).toHaveBeenCalledWith(userId, harvestId, filters)
    expect(result).toEqual(expectedResult)
  })

  it('should list the paginated timeline of a harvest', async () => {
    const filters = {
      page: 1,
      limit: 10,
      from: '2026-01-01T00:00:00.000Z',
    } as any
    const expectedResult = { data: [], pagination: {} }

    service.findTimeline.mockResolvedValue(expectedResult as any)

    const result = await controller.findTimeline(user, harvestId, filters)

    expect(service.findTimeline).toHaveBeenCalledWith(
      userId,
      harvestId,
      filters,
    )
    expect(result).toEqual(expectedResult)
  })

  it('should batch delete harvests and return the mixed result', async () => {
    const ids = [randomUUID(), randomUUID()]
    const expectedResult = { deleted: [ids[0]], failed: [] }

    service.batchDelete.mockResolvedValue(expectedResult as any)

    const result = await controller.batchDelete(user, { ids })

    expect(service.batchDelete).toHaveBeenCalledWith(userId, ids)
    expect(result).toEqual(expectedResult)
  })
})
