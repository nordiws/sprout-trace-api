import { randomUUID } from 'crypto'
import { BadRequestException, NotFoundException } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { PlantsService } from './plants.service'
import { PlantsRepository } from './repository/plants.repository'
import { PlantGrowthLogRepository } from './repository/plants-growth-log.repository'
import { OwnershipService } from 'src/common/services/ownership.service'
import { MediaService } from 'src/media/media.service'
import { PaginationDTO } from 'src/common/dto/pagination.dto'
import type { PlantFiltersDTO } from './dto/plant-filter.dto'
import type { PlantGrowthLogBaseDTO } from './dto/plant-growth-log-base.dto'
import { CreatePlantDTO } from './dto/create-plant.dto'
import {
  Plant,
  PlantGrowthLogType,
  PlantPhase,
  PlantPropagationType,
  Seed,
  Strain,
} from '@prisma/client'
import { UpdatePlantDTO } from './dto/update-plant.dto'
import {
  PlantGrowthLogWithDetails,
  PlantWithMother,
  PlantWithStrain,
} from './repository/plants.repository.types'

describe('PlantsService', () => {
  let service: PlantsService
  let plantsRepository: jest.Mocked<PlantsRepository>
  let growthLogRepository: jest.Mocked<PlantGrowthLogRepository>
  let ownershipService: jest.Mocked<OwnershipService>
  let mediaService: jest.Mocked<MediaService>

  const plantedDateIso = '2026-01-01T00:00:00.000Z'
  const expectedHarvestDateIso = '2026-03-01T00:00:00.000Z'
  const userId = randomUUID()
  const plantId = randomUUID()
  const harvestId = randomUUID()
  const seedId = randomUUID()
  const growthLogId = randomUUID()

  const plantEntity: Plant = {
    id: plantId,
    userId,
    code: 'Plant A',
    active: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    plantedDate: new Date(plantedDateIso),
    expectedHarvestDate: new Date(expectedHarvestDateIso),
    expectedFloweringDate: null,
    floweringDate: null,
    heightCm: 10,
    health: 'GOOD',
    location: 'Tent',
    notes: null,
    lightCycle: null,
    potSize: null,
    wetWeight: null,
    dryWeight: null,
    quality: null,
    ph: null,
    ec: null,
    temperature: null,
    humidity: null,
    nutrients: null,
    training: null,
    lastWateredAt: null,
    nextWateringAt: null,
    propagationType: PlantPropagationType.SEED,
    harvestId,
    seedId,
    motherPlantId: null,
    imageUrl: null,
    imagePublicId: null,
  } as Plant

  const strainEntity: Strain = {
    id: randomUUID(),
    name: 'Strain A',
    createdAt: new Date(),
    updatedAt: new Date(),
  } as Strain

  const seedEntity = {
    id: seedId,
    name: 'Seed A',
    strain: strainEntity,
  } as Seed & { strain: Strain }

  const harvestEntity = {
    id: harvestId,
    name: 'Harvest A',
  }

  const plantWithStrainEntity: PlantWithStrain = {
    ...plantEntity,
    seed: seedEntity,
    harvest: harvestEntity as any,
  }

  const plantWithRelations: PlantWithMother = {
    ...plantWithStrainEntity,
    motherPlant: null,
  }

  const plantGrowthLogEntity: PlantGrowthLogWithDetails = {
    id: growthLogId,
    notes: null,
    createdAt: new Date(),
    date: new Date(),
    type: PlantGrowthLogType.MEASUREMENT,
    phase: PlantPhase.VEGETATIVE,
    plantId: plantId,
    harvestId,
    measurementLog: null,
    nutrientLog: null,
    pestLog: null,
    trainingLog: null,
    treatmentLog: null,
  }

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        PlantsService,
        {
          provide: PlantsRepository,
          useValue: {
            findAllWithStrainSeedHarvest: jest.fn(),
            findOne: jest.fn(),
            findByIdWithRelations: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            softDelete: jest.fn<Promise<void>, [string, string]>(),
          },
        },
        {
          provide: PlantGrowthLogRepository,
          useValue: {
            addGrowthLog: jest.fn(),
            findTimelineForPlant: jest.fn(),
            findByHarvest: jest.fn(),
          },
        },
        {
          provide: OwnershipService,
          useValue: {
            assertPlantRelationsOwned: jest.fn(),
            assertHarvestOwned: jest.fn(),
            assertPlantOwned: jest.fn(),
          },
        },
        {
          provide: MediaService,
          useValue: {
            deleteAsset: jest.fn(),
          },
        },
      ],
    }).compile()

    service = module.get(PlantsService)
    plantsRepository = module.get(PlantsRepository)
    growthLogRepository = module.get(PlantGrowthLogRepository)
    ownershipService = module.get(OwnershipService)
    mediaService = module.get(MediaService)
  })

  describe('findAll', () => {
    it('should return mapped plants with pagination', async () => {
      const filters: PlantFiltersDTO = {
        page: 1,
        limit: 10,
      }

      plantsRepository.findAllWithStrainSeedHarvest.mockResolvedValue({
        data: [plantWithStrainEntity],
        total: 1,
      })

      const result = await service.findAll(userId, filters)

      expect(
        plantsRepository.findAllWithStrainSeedHarvest,
      ).toHaveBeenCalledWith(userId, filters)
      expect(result.data).toHaveLength(1)
      expect(result.data[0].strainId).toBe(strainEntity.id)
      expect(result.pagination).toEqual(
        PaginationDTO.mapper(filters.page, filters.limit, 1),
      )
    })
  })

  describe('findOne', () => {
    it('should return plant details when found', async () => {
      plantsRepository.findByIdWithRelations.mockResolvedValue(
        plantWithRelations,
      )
      growthLogRepository.findTimelineForPlant.mockResolvedValue({
        data: [plantGrowthLogEntity],
        total: 1,
      })

      const result = await service.findOne(userId, plantId)

      expect(plantsRepository.findByIdWithRelations).toHaveBeenCalledWith(
        userId,
        plantId,
      )
      expect(growthLogRepository.findTimelineForPlant).toHaveBeenCalledWith(
        userId,
        plantId,
        harvestId,
        { page: 1, limit: 10, from: undefined, to: undefined },
      )
      expect(result.id).toBe(plantId)
      expect(result.growthLogsPagination).toEqual(
        PaginationDTO.mapper(1, 10, 1),
      )
    })

    it('should apply growth-log pagination and date filters', async () => {
      plantsRepository.findByIdWithRelations.mockResolvedValue(
        plantWithRelations,
      )
      growthLogRepository.findTimelineForPlant.mockResolvedValue({
        data: [],
        total: 42,
      })

      const result = await service.findOne(userId, plantId, {
        logsPage: 2,
        logsLimit: 20,
        logsFrom: plantedDateIso,
        logsTo: '2026-02-01T00:00:00.000Z',
      })

      expect(growthLogRepository.findTimelineForPlant).toHaveBeenCalledWith(
        userId,
        plantId,
        harvestId,
        {
          page: 2,
          limit: 20,
          from: plantedDateIso,
          to: '2026-02-01T00:00:00.000Z',
        },
      )
      expect(result.growthLogsPagination).toEqual(
        PaginationDTO.mapper(2, 20, 42),
      )
    })

    it('should throw error when plant is not found', async () => {
      plantsRepository.findByIdWithRelations.mockResolvedValue(null)

      await expect(service.findOne(userId, plantId)).rejects.toThrow(
        'Plant not found',
      )
    })
  })

  describe('create', () => {
    it('should create and return plant DTO', async () => {
      const dto = {
        seedId,
        harvestId,
        propagationType: PlantPropagationType.SEED,
        plantedDate: plantedDateIso,
        expectedHarvestDate: expectedHarvestDateIso,
        toEntity: jest.fn().mockReturnValue({}),
      } as unknown as CreatePlantDTO

      plantsRepository.create.mockResolvedValue(plantWithStrainEntity)

      const result = await service.create(userId, dto)

      expect(ownershipService.assertPlantRelationsOwned).toHaveBeenCalledWith(
        userId,
        {
          seedId,
          harvestId,
          motherPlantId: undefined,
        },
      )
      expect(dto.toEntity).toHaveBeenCalledWith(userId)
      expect(plantsRepository.create).toHaveBeenCalled()
      expect(result.id).toBe(plantId)
    })

    it('should not create a plant when a related record is not owned', async () => {
      const dto = {
        seedId: randomUUID(),
        harvestId: randomUUID(),
        toEntity: jest.fn(),
      } as unknown as CreatePlantDTO

      ownershipService.assertPlantRelationsOwned.mockRejectedValueOnce(
        new NotFoundException('Seed not found'),
      )

      await expect(service.create(userId, dto)).rejects.toThrow(
        NotFoundException,
      )
      expect(plantsRepository.create).not.toHaveBeenCalled()
    })

    it('should accept an image public ID in the user folder', async () => {
      const imagePublicId = `plants/${userId}/image`
      const dto = {
        seedId,
        harvestId,
        propagationType: PlantPropagationType.SEED,
        plantedDate: plantedDateIso,
        expectedHarvestDate: expectedHarvestDateIso,
        imagePublicId,
        toEntity: jest.fn().mockReturnValue({}),
      } as unknown as CreatePlantDTO

      plantsRepository.create.mockResolvedValue({
        ...plantWithStrainEntity,
        imagePublicId,
      })

      const result = await service.create(userId, dto)

      expect(plantsRepository.create).toHaveBeenCalled()
      expect(mediaService.deleteAsset).not.toHaveBeenCalled()
      expect(result.imagePublicId).toBe(imagePublicId)
    })

    it('should reject an image public ID from another user', async () => {
      const dto = {
        seedId,
        harvestId,
        propagationType: PlantPropagationType.SEED,
        plantedDate: plantedDateIso,
        expectedHarvestDate: expectedHarvestDateIso,
        imagePublicId: `plants/${randomUUID()}/image`,
        toEntity: jest.fn(),
      } as unknown as CreatePlantDTO

      await expect(service.create(userId, dto)).rejects.toThrow(
        'Invalid image public ID',
      )
      expect(plantsRepository.create).not.toHaveBeenCalled()
    })

    it('should reject a clone without a mother plant', async () => {
      const dto = {
        seedId,
        harvestId,
        propagationType: PlantPropagationType.CLONE,
        plantedDate: plantedDateIso,
        expectedHarvestDate: expectedHarvestDateIso,
        toEntity: jest.fn(),
      } as unknown as CreatePlantDTO

      await expect(service.create(userId, dto)).rejects.toThrow(
        BadRequestException,
      )
      expect(plantsRepository.create).not.toHaveBeenCalled()
    })
  })

  describe('update', () => {
    it('should update plant after existence check', async () => {
      const location = 'plant location'
      const dto: UpdatePlantDTO = {
        location: location,
      }

      plantsRepository.findOne.mockResolvedValue(plantEntity)
      plantsRepository.update.mockResolvedValue({
        ...plantWithStrainEntity,
        location,
      })

      const result = await service.update(userId, plantId, dto)

      expect(plantsRepository.findOne).toHaveBeenCalledWith(userId, plantId)
      expect(plantsRepository.update).toHaveBeenCalledWith(userId, plantId, dto)
      expect(result.location).toBe(location)
      expect(mediaService.deleteAsset).not.toHaveBeenCalled()
    })

    it('should delete the previous image when the public ID changes', async () => {
      const previousPublicId = `plants/${userId}/old`
      const nextPublicId = `plants/${userId}/new`
      const dto: UpdatePlantDTO = { imagePublicId: nextPublicId }

      plantsRepository.findOne.mockResolvedValue({
        ...plantEntity,
        imagePublicId: previousPublicId,
      })
      plantsRepository.update.mockResolvedValue({
        ...plantWithStrainEntity,
        imagePublicId: nextPublicId,
      })

      await service.update(userId, plantId, dto)

      expect(mediaService.deleteAsset).toHaveBeenCalledWith(previousPublicId)
    })

    it('should delete the previous image when it is cleared', async () => {
      const previousPublicId = `plants/${userId}/old`
      const dto: UpdatePlantDTO = { imagePublicId: null }

      plantsRepository.findOne.mockResolvedValue({
        ...plantEntity,
        imagePublicId: previousPublicId,
      })
      plantsRepository.update.mockResolvedValue({
        ...plantWithStrainEntity,
        imagePublicId: null,
      })

      await service.update(userId, plantId, dto)

      expect(mediaService.deleteAsset).toHaveBeenCalledWith(previousPublicId)
    })

    it('should not fail the update when cleanup fails', async () => {
      const previousPublicId = `plants/${userId}/old`
      const dto: UpdatePlantDTO = { imagePublicId: null }

      plantsRepository.findOne.mockResolvedValue({
        ...plantEntity,
        imagePublicId: previousPublicId,
      })
      plantsRepository.update.mockResolvedValue({
        ...plantWithStrainEntity,
        imagePublicId: null,
      })
      mediaService.deleteAsset.mockRejectedValueOnce(new Error('Cloudinary'))

      await expect(service.update(userId, plantId, dto)).resolves.toBeDefined()
    })

    it('should reject moving a plant to another harvest', async () => {
      const dto: UpdatePlantDTO = {
        harvestId: randomUUID(),
      }

      plantsRepository.findOne.mockResolvedValue(plantEntity)

      await expect(service.update(userId, plantId, dto)).rejects.toThrow(
        BadRequestException,
      )
      expect(plantsRepository.update).not.toHaveBeenCalled()
    })
  })

  describe('softDelete', () => {
    it('should soft delete plant after existence check', async () => {
      plantsRepository.findOne.mockResolvedValue(plantEntity)
      plantsRepository.softDelete.mockResolvedValue(undefined)

      await service.softDelete(userId, plantId)

      expect(plantsRepository.findOne).toHaveBeenCalledWith(userId, plantId)
      expect(plantsRepository.softDelete).toHaveBeenCalledWith(userId, plantId)
      expect(mediaService.deleteAsset).not.toHaveBeenCalled()
    })

    it('should delete the image after soft delete', async () => {
      const imagePublicId = `plants/${userId}/image`
      plantsRepository.findOne.mockResolvedValue({
        ...plantEntity,
        imagePublicId,
      })
      plantsRepository.softDelete.mockResolvedValue(undefined)

      await service.softDelete(userId, plantId)

      expect(mediaService.deleteAsset).toHaveBeenCalledWith(imagePublicId)
    })
  })

  describe('batchDelete', () => {
    it('returns mixed deleted and failed items without aborting', async () => {
      plantsRepository.findOne
        .mockResolvedValueOnce(plantEntity)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ ...plantEntity, id: 'plant-2' })
      plantsRepository.softDelete
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error('unexpected'))

      const result = await service.batchDelete(userId, [
        plantId,
        'missing',
        'plant-2',
      ])

      expect(result.deleted).toEqual([plantId])
      expect(result.failed).toEqual([
        {
          id: 'missing',
          code: 'NOT_FOUND',
          message: 'Plant not found',
        },
        {
          id: 'plant-2',
          code: 'DELETE_FAILED',
          message: 'unexpected',
        },
      ])
    })

    it('reports the image cleanup failure without failing a deleted plant', async () => {
      plantsRepository.findOne.mockResolvedValue({
        ...plantEntity,
        imagePublicId: `plants/${userId}/image`,
      })
      plantsRepository.softDelete.mockResolvedValue(undefined)
      mediaService.deleteAsset.mockRejectedValue(new Error('cloudinary'))

      const result = await service.batchDelete(userId, [plantId])

      expect(result).toEqual({ deleted: [plantId], failed: [] })
    })
  })

  describe('findPlantGrowthLogs', () => {
    it('applies the type and pagination filters to the plant timeline', async () => {
      plantsRepository.findOne.mockResolvedValue(plantEntity)
      growthLogRepository.findTimelineForPlant.mockResolvedValue({
        data: [plantGrowthLogEntity],
        total: 12,
      })

      const result = await service.findPlantGrowthLogs(userId, plantId, {
        page: 2,
        limit: 5,
        type: PlantGrowthLogType.MEASUREMENT,
        from: plantedDateIso,
        to: expectedHarvestDateIso,
      })

      expect(growthLogRepository.findTimelineForPlant).toHaveBeenCalledWith(
        userId,
        plantId,
        harvestId,
        {
          page: 2,
          limit: 5,
          type: PlantGrowthLogType.MEASUREMENT,
          from: plantedDateIso,
          to: expectedHarvestDateIso,
        },
      )
      expect(result.data).toHaveLength(1)
      expect(result.pagination).toEqual(PaginationDTO.mapper(2, 5, 12))
    })

    it('throws when the plant does not belong to the user', async () => {
      plantsRepository.findOne.mockResolvedValue(null)

      await expect(
        service.findPlantGrowthLogs(userId, plantId, { page: 1, limit: 10 }),
      ).rejects.toThrow('Plant not found')
    })
  })

  describe('addGrowthLog', () => {
    it('should add growth log after plant existence check', async () => {
      const dto: PlantGrowthLogBaseDTO = {
        toPrismaCreateInput: jest.fn().mockReturnValue({
          plantId,
          harvestId,
        }),
      } as any

      plantsRepository.findOne.mockResolvedValue(plantEntity)
      growthLogRepository.addGrowthLog.mockResolvedValue(plantGrowthLogEntity)

      const result = await service.addGrowthLog(userId, plantId, dto)

      expect(plantsRepository.findOne).toHaveBeenCalledWith(userId, plantId)
      expect(dto.toPrismaCreateInput).toHaveBeenCalledWith({
        plantId,
        harvestId,
      })
      expect(growthLogRepository.addGrowthLog).toHaveBeenCalled()
      expect(result.id).toBe(growthLogId)
    })
  })

  describe('harvest growth logs', () => {
    it('should add a harvest-level log with plant attribution', async () => {
      const dto: PlantGrowthLogBaseDTO = {
        toPrismaCreateInput: jest.fn().mockReturnValue({
          plantId,
          harvestId,
        }),
      } as any

      plantsRepository.findOne.mockResolvedValue(plantEntity)
      growthLogRepository.addGrowthLog.mockResolvedValue(plantGrowthLogEntity)

      const result = await service.addHarvestGrowthLog(
        userId,
        harvestId,
        plantId,
        dto,
      )

      expect(ownershipService.assertHarvestOwned).toHaveBeenCalledWith(
        userId,
        harvestId,
      )
      expect(dto.toPrismaCreateInput).toHaveBeenCalledWith({
        plantId,
        harvestId,
      })
      expect(result.id).toBe(growthLogId)
    })

    it('should reject a plant from another harvest', async () => {
      const dto = { toPrismaCreateInput: jest.fn() } as any
      plantsRepository.findOne.mockResolvedValue({
        ...plantEntity,
        harvestId: randomUUID(),
      })

      await expect(
        service.addHarvestGrowthLog(userId, harvestId, plantId, dto),
      ).rejects.toThrow(BadRequestException)
      expect(growthLogRepository.addGrowthLog).not.toHaveBeenCalled()
    })

    it('should list harvest-level logs', async () => {
      growthLogRepository.findByHarvest.mockResolvedValue({
        data: [plantGrowthLogEntity],
        total: 1,
      })

      const result = await service.findHarvestGrowthLogs(userId, harvestId, {
        page: 1,
        limit: 10,
      } as any)

      expect(ownershipService.assertHarvestOwned).toHaveBeenCalledWith(
        userId,
        harvestId,
      )
      expect(result.data).toHaveLength(1)
      expect(result.data[0].scope).toBe('PLANT')
      expect(result.pagination).toEqual(PaginationDTO.mapper(1, 10, 1))
    })
  })
})
