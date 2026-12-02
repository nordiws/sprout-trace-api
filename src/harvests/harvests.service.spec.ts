import { randomUUID } from 'crypto'
import { Test } from '@nestjs/testing'
import { ConflictException, NotFoundException } from '@nestjs/common'
import { HarvestsService } from './harvests.service'
import { HarvestsRepository } from './repository/harvests.repository'
import { HarvestTimelineRepository } from './repository/harvests-timeline.repository'
import { Harvest } from '@prisma/client'
import { PaginationDTO } from 'src/common/dto/pagination.dto'
import type { HarvestFiltersDTO } from './dto/harvest-filter.dto'
import type { CreateHarvestDTO } from './dto/create-harvest.dto'
import type { UpdateHarvestDTO } from './dto/update-harvest.dto'
import type { CreateHarvestTimelineDTO } from './dto/create-harvest-timeline.dto'
import { HarvestWithPlantsStrainsTimeline } from './repository/harvests.repository.types'

describe('HarvestsService', () => {
  let service: HarvestsService
  let harvestsRepository: jest.Mocked<HarvestsRepository>
  let harvestTimelineRepository: jest.Mocked<HarvestTimelineRepository>

  const userId = randomUUID()
  const harvestId = randomUUID()
  const timelineId = randomUUID()
  const timelineDateIso = '2026-01-01T00:00:00.000Z'

  const harvestEntity: Harvest = {
    id: harvestId,
    userId,
    name: 'Harvest 2025',
    active: true,
    startDate: new Date('2025-01-01'),
    endDate: new Date('2025-02-01'),
    status: 'CURING',
    harvestType: 'INDOOR',
    totalYield: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as unknown as Harvest

  const harvestWithPlantsEntity: HarvestWithPlantsStrainsTimeline = {
    ...harvestEntity,
    plants: [],
    timeline: [],
  }

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        HarvestsService,
        {
          provide: HarvestsRepository,
          useValue: {
            findAll: jest.fn(),
            findByIdWithPlantsStrainsTimeline: jest.fn(),
            findOne: jest.fn(),
            getPlantYieldTotal: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            softDelete: jest.fn<Promise<void>, [string, string]>(),
            hasActiveDependents: jest.fn(),
            findPlants: jest.fn(),
            findTimeline: jest.fn(),
          },
        },
        {
          provide: HarvestTimelineRepository,
          useValue: {
            addEvent: jest.fn(),
          },
        },
      ],
    }).compile()

    service = module.get(HarvestsService)
    harvestsRepository = module.get(HarvestsRepository)
    harvestTimelineRepository = module.get(HarvestTimelineRepository)
  })

  describe('findAll', () => {
    it('should return mapped data with pagination', async () => {
      const filters: HarvestFiltersDTO = {
        page: 1,
        limit: 10,
      }

      harvestsRepository.findAll.mockResolvedValue({
        total: 1,
        data: [harvestWithPlantsEntity],
      })

      const result = await service.findAll(userId, filters)

      expect(harvestsRepository.findAll).toHaveBeenCalledWith(userId, filters)
      expect(result.data).toHaveLength(1)
      expect(result.data[0].endDate).toBe(harvestEntity.endDate?.toISOString())
      expect(result.pagination).toEqual(
        PaginationDTO.mapper(filters.page, filters.limit, 1),
      )
    })
  })

  describe('findOne', () => {
    it('should return harvest details when found', async () => {
      harvestsRepository.findByIdWithPlantsStrainsTimeline.mockResolvedValue(
        harvestWithPlantsEntity,
      )
      harvestsRepository.getPlantYieldTotal.mockResolvedValue(null)

      const result = await service.findOne(userId, harvestId)

      expect(
        harvestsRepository.findByIdWithPlantsStrainsTimeline,
      ).toHaveBeenCalledWith(userId, harvestId, {})
      expect(harvestsRepository.getPlantYieldTotal).toHaveBeenCalledWith(
        userId,
        harvestId,
      )
      expect(result.id).toBe(harvestId)
      expect(result.plantsPagination).toEqual(PaginationDTO.mapper(1, 10, 0))
      expect(result.timelinePagination).toEqual(PaginationDTO.mapper(1, 10, 0))
    })

    it('should apply nested pagination and timeline filters', async () => {
      harvestsRepository.findByIdWithPlantsStrainsTimeline.mockResolvedValue({
        ...harvestWithPlantsEntity,
        _count: { plants: 12, timeline: 30 },
      })
      harvestsRepository.getPlantYieldTotal.mockResolvedValue(250.5)

      const result = await service.findOne(userId, harvestId, {
        plantsPage: 2,
        plantsLimit: 5,
        timelinePage: 3,
        timelineLimit: 10,
        timelineFrom: timelineDateIso,
      })

      expect(
        harvestsRepository.findByIdWithPlantsStrainsTimeline,
      ).toHaveBeenCalledWith(userId, harvestId, {
        plantsPage: 2,
        plantsLimit: 5,
        timelinePage: 3,
        timelineLimit: 10,
        timelineFrom: timelineDateIso,
      })
      expect(result.plantsPagination).toEqual(PaginationDTO.mapper(2, 5, 12))
      expect(result.timelinePagination).toEqual(PaginationDTO.mapper(3, 10, 30))
      expect(result.plantYieldTotal).toBe(250.5)
    })

    it('should throw NotFoundException when harvest does not exist', async () => {
      harvestsRepository.findByIdWithPlantsStrainsTimeline.mockResolvedValue(
        null,
      )

      await expect(service.findOne(userId, harvestId)).rejects.toThrow(
        NotFoundException,
      )
    })
  })

  describe('create', () => {
    it('should create and return harvest details', async () => {
      const dto: CreateHarvestDTO = {
        toEntity: jest.fn().mockReturnValue({
          userId,
          name: 'Harvest 2025',
        }),
      } as any

      harvestsRepository.create.mockResolvedValue(harvestWithPlantsEntity)

      const result = await service.create(userId, dto)

      expect(dto.toEntity).toHaveBeenCalledWith(userId)
      expect(harvestsRepository.create).toHaveBeenCalled()
      expect(result.id).toBe(harvestId)
    })
  })

  describe('update', () => {
    it('should update harvest after lightweight existence check', async () => {
      const name = 'Updated Harvest'
      const dto: UpdateHarvestDTO = {
        name: name,
      } as any

      harvestsRepository.findOne.mockResolvedValue(harvestEntity)
      harvestsRepository.update.mockResolvedValue({
        ...harvestWithPlantsEntity,
        name: name,
      })
      harvestsRepository.getPlantYieldTotal.mockResolvedValue(null)

      const result = await service.update(userId, harvestId, dto)

      expect(harvestsRepository.findOne).toHaveBeenCalledWith(userId, harvestId)
      expect(
        harvestsRepository.findByIdWithPlantsStrainsTimeline,
      ).not.toHaveBeenCalled()
      expect(harvestsRepository.update).toHaveBeenCalledWith(
        userId,
        harvestId,
        dto,
      )
      expect(result.name).toBe(name)
    })
  })

  describe('softDelete', () => {
    it('should soft delete harvest after lightweight existence check', async () => {
      harvestsRepository.findOne.mockResolvedValue(harvestEntity)
      harvestsRepository.hasActiveDependents.mockResolvedValue(false)
      harvestsRepository.softDelete.mockResolvedValue(undefined)

      await service.softDelete(userId, harvestId)

      expect(harvestsRepository.findOne).toHaveBeenCalledWith(userId, harvestId)
      expect(
        harvestsRepository.findByIdWithPlantsStrainsTimeline,
      ).not.toHaveBeenCalled()
      expect(harvestsRepository.hasActiveDependents).toHaveBeenCalledWith(
        userId,
        harvestId,
      )
      expect(harvestsRepository.softDelete).toHaveBeenCalledWith(
        userId,
        harvestId,
      )
    })

    it('should reject deletion when active plants exist', async () => {
      harvestsRepository.findOne.mockResolvedValue(harvestEntity)
      harvestsRepository.hasActiveDependents.mockResolvedValue(true)

      await expect(service.softDelete(userId, harvestId)).rejects.toThrow(
        ConflictException,
      )
      expect(harvestsRepository.softDelete).not.toHaveBeenCalled()
    })
  })

  describe('findPlants', () => {
    it('returns the paginated plants of an existing harvest', async () => {
      harvestsRepository.findOne.mockResolvedValue(harvestEntity)
      harvestsRepository.findPlants.mockResolvedValue({ data: [], total: 12 })

      const result = await service.findPlants(userId, harvestId, {
        page: 2,
        limit: 5,
      })

      expect(harvestsRepository.findOne).toHaveBeenCalledWith(userId, harvestId)
      expect(harvestsRepository.findPlants).toHaveBeenCalledWith(
        userId,
        harvestId,
        { page: 2, limit: 5 },
      )
      expect(result.data).toEqual([])
      expect(result.pagination).toEqual(PaginationDTO.mapper(2, 5, 12))
    })

    it('throws when the harvest does not belong to the user', async () => {
      harvestsRepository.findOne.mockResolvedValue(null)

      await expect(
        service.findPlants(userId, harvestId, { page: 1, limit: 10 }),
      ).rejects.toThrow(NotFoundException)
      expect(harvestsRepository.findPlants).not.toHaveBeenCalled()
    })
  })

  describe('findTimeline', () => {
    it('returns the paginated timeline of an existing harvest', async () => {
      harvestsRepository.findOne.mockResolvedValue(harvestEntity)
      harvestsRepository.findTimeline.mockResolvedValue({ data: [], total: 3 })

      const result = await service.findTimeline(userId, harvestId, {
        page: 1,
        limit: 20,
        from: timelineDateIso,
      })

      expect(harvestsRepository.findTimeline).toHaveBeenCalledWith(
        userId,
        harvestId,
        { page: 1, limit: 20, from: timelineDateIso },
      )
      expect(result.data).toEqual([])
      expect(result.pagination).toEqual(PaginationDTO.mapper(1, 20, 3))
    })
  })

  describe('batchDelete', () => {
    it('reports not-found and dependency failures per item', async () => {
      harvestsRepository.findOne
        .mockResolvedValueOnce(harvestEntity)
        .mockResolvedValueOnce(harvestEntity)
        .mockResolvedValueOnce(null)
      harvestsRepository.hasActiveDependents
        .mockResolvedValueOnce(false)
        .mockResolvedValueOnce(true)
      harvestsRepository.softDelete.mockResolvedValue(undefined)

      const result = await service.batchDelete(userId, [
        harvestId,
        'blocked',
        'missing',
      ])

      expect(result.deleted).toEqual([harvestId])
      expect(result.failed).toEqual([
        {
          id: 'blocked',
          code: 'HAS_ACTIVE_PLANTS',
          message: 'Cannot delete harvest while active plants reference it',
        },
        { id: 'missing', code: 'NOT_FOUND', message: expect.any(String) },
      ])
    })
  })

  describe('addTimelineEvent', () => {
    it('should add timeline event to existing harvest', async () => {
      const dto: CreateHarvestTimelineDTO = {
        toEntity: jest.fn().mockReturnValue({
          harvestId,
          description: 'Planted seeds',
        }),
      } as any

      harvestsRepository.findOne.mockResolvedValue(harvestEntity)
      harvestTimelineRepository.addEvent.mockResolvedValue({
        id: timelineId,
        date: new Date(timelineDateIso),
        event: 'SEED_PLANTED',
        description: 'Planted seeds',
        harvestId,
        createdAt: new Date(timelineDateIso),
      } as any)

      const result = await service.addTimelineEvent(userId, harvestId, dto)

      expect(harvestsRepository.findOne).toHaveBeenCalledWith(userId, harvestId)
      expect(
        harvestsRepository.findByIdWithPlantsStrainsTimeline,
      ).not.toHaveBeenCalled()
      expect(dto.toEntity).toHaveBeenCalledWith(harvestId)
      expect(harvestTimelineRepository.addEvent).toHaveBeenCalled()
      expect(result.id).toBe(timelineId)
    })
  })
})
