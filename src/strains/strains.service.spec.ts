import { randomUUID } from 'crypto'
import { ConflictException, NotFoundException } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { StrainsService } from './strains.service'
import { StrainsRepository } from './repository/strains.repository'
import { PaginationDTO } from 'src/common/dto/pagination.dto'
import type { StrainFiltersDTO } from './dto/strain-filter.dto'
import { CreateStrainDTO } from './dto/create-strain.dto'
import { Plant, Strain, StrainType } from '@prisma/client'
import { StrainWithPlantsHarvests } from './repository/strains.repository.types'

describe('StrainsService', () => {
  let service: StrainsService
  let strainsRepository: jest.Mocked<StrainsRepository>

  const userId = randomUUID()
  const strainId = randomUUID()

  const strainEntity: Strain = {
    id: strainId,
    userId,
    name: 'Strain A',
    active: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    code: '',
    type: StrainType.INDICA,
    genetics: '',
    thc: null,
    cbd: null,
    floweringTime: '',
    description: '',
    dateAdded: new Date(),
    origin: null,
    breeder: null,
    difficulty: null,
    yield: null,
    preferredEnv: null,
    resistance: null,
    growthPattern: null,
    effects: null,
    terpenes: null,
    medicalUses: null,
  }

  const plantEntity: Plant = {
    id: randomUUID(),
    userId,
    active: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    code: '',
    status: 'SEEDLING',
    plantedDate: new Date(),
    floweringDate: null,
    expectedHarvestDate: new Date(),
    heightCm: null,
    health: 'EXCELLENT',
    location: '',
    notes: null,
    lightCycle: null,
    nutrients: null,
    ph: null,
    ec: null,
    temperature: null,
    humidity: null,
    training: null,
    lastWateredAt: null,
    nextWateringAt: null,
    expectedFloweringDate: null,
    potSize: null,
    wetWeight: null,
    dryWeight: null,
    quality: null,
    harvestId: 'harvest-1',
    seedId: '',
    motherPlantId: null,
    propagationType: 'SEED',
    imageUrl: null,
    imagePublicId: null,
  }

  const strainWithPlantsEntity: StrainWithPlantsHarvests = {
    ...strainEntity,
    seeds: [
      {
        id: 'seed-1',
        plants: [
          plantEntity,
          {
            ...plantEntity,
            id: randomUUID(),
            code: 'Plant B',
          },
        ],
      } as any,
    ],
  }

  const strainListItem = {
    ...strainEntity,
    seeds: [{ _count: { plants: 2 } }],
  }

  const dto: CreateStrainDTO = {
    name: 'Strain A',
    type: StrainType.INDICA,
    genetics: '',
    thc: 20,
    cbd: 1,
    floweringTime: '',
    description: '',
    dateAdded: new Date().toISOString(),
    strainId: strainId,
    toEntity: jest.fn().mockReturnValue(strainEntity),
  } as CreateStrainDTO

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        StrainsService,
        {
          provide: StrainsRepository,
          useValue: {
            findAll: jest.fn(),
            findByIdWithPlants: jest.fn(),
            findOne: jest.fn(),
            findByName: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            restore: jest.fn(),
            softDelete: jest.fn<Promise<void>, [string, string]>(),
            hasActiveDependents: jest.fn(),
          },
        },
      ],
    }).compile()

    service = module.get(StrainsService)
    strainsRepository = module.get(StrainsRepository)
  })

  describe('findAll', () => {
    it('should return mapped strains with pagination', async () => {
      const filters: StrainFiltersDTO = {
        page: 1,
        limit: 10,
      }

      strainsRepository.findAll.mockResolvedValue({
        total: 1,
        data: [strainListItem as any],
      })

      const result = await service.findAll(userId, filters)

      expect(strainsRepository.findAll).toHaveBeenCalledWith(userId, filters)
      expect(result.data).toHaveLength(1)
      expect(result.data[0].activePlants).toBe(2)
      expect(result.pagination).toEqual(
        PaginationDTO.mapper(filters.page, filters.limit, 1),
      )
    })
  })

  describe('findOne', () => {
    it('should return strain details when found', async () => {
      strainsRepository.findByIdWithPlants.mockResolvedValue(
        strainWithPlantsEntity as any,
      )

      const result = await service.findOne(userId, strainId)

      expect(strainsRepository.findByIdWithPlants).toHaveBeenCalledWith(
        userId,
        strainId,
      )
      expect(result.id).toBe(strainId)
      expect(result.totalHarvests).toBe(1)
      expect(result.dateAdded).toBe(
        strainWithPlantsEntity.dateAdded.toISOString(),
      )
    })

    it('should throw NotFoundException when strain is not found', async () => {
      strainsRepository.findByIdWithPlants.mockResolvedValue(null)

      await expect(service.findOne(userId, strainId)).rejects.toThrow(
        NotFoundException,
      )
    })
  })

  describe('create', () => {
    it('should create and return strain DTO', async () => {
      strainsRepository.findByName.mockResolvedValue(null)
      strainsRepository.create.mockResolvedValue(strainEntity as any)

      const result = await service.create(userId, dto as any)

      expect(strainsRepository.findByName).toHaveBeenCalledWith(
        userId,
        dto.name,
      )
      expect(dto.toEntity).toHaveBeenCalledWith(userId)
      expect(strainsRepository.create).toHaveBeenCalled()
      expect(result.id).toBe(strainId)
    })

    it('should reject an active strain with the same name', async () => {
      strainsRepository.findByName.mockResolvedValue(strainEntity as any)

      await expect(service.create(userId, dto as any)).rejects.toThrow(
        ConflictException,
      )
      expect(strainsRepository.create).not.toHaveBeenCalled()
    })

    it('should restore a soft-deleted strain with the same name', async () => {
      strainsRepository.findByName.mockResolvedValue({
        ...strainEntity,
        active: false,
      } as any)
      strainsRepository.restore.mockResolvedValue(strainEntity as any)

      const result = await service.create(userId, dto as any)

      expect(strainsRepository.restore).toHaveBeenCalledWith(
        userId,
        strainId,
        strainEntity,
      )
      expect(strainsRepository.create).not.toHaveBeenCalled()
      expect(result.id).toBe(strainId)
    })
  })

  describe('update', () => {
    it('should update strain after existence check', async () => {
      strainsRepository.findOne.mockResolvedValue(strainEntity as any)
      strainsRepository.update.mockResolvedValue({
        ...strainEntity,
        name: 'Updated Strain',
      })

      const result = await service.update(userId, strainId, dto as any)

      expect(strainsRepository.findOne).toHaveBeenCalledWith(userId, strainId)
      expect(strainsRepository.update).toHaveBeenCalledWith(
        userId,
        strainId,
        dto,
      )
      expect(result.name).toBe('Updated Strain')
    })
  })

  describe('batchDelete', () => {
    it('reports dependency and missing-strain failures per item', async () => {
      strainsRepository.findOne
        .mockResolvedValueOnce(strainEntity as any)
        .mockResolvedValueOnce(strainEntity as any)
        .mockResolvedValueOnce(null)
      strainsRepository.hasActiveDependents
        .mockResolvedValueOnce(false)
        .mockResolvedValueOnce(true)
      strainsRepository.softDelete.mockResolvedValue()

      const result = await service.batchDelete(userId, [
        strainId,
        'blocked',
        'missing',
      ])

      expect(result.deleted).toEqual([strainId])
      expect(result.failed).toEqual([
        {
          id: 'blocked',
          code: 'HAS_ACTIVE_DEPENDENTS',
          message:
            'Cannot delete strain while active plants or seeds reference it',
        },
        { id: 'missing', code: 'NOT_FOUND', message: 'Strain not found' },
      ])
    })
  })

  describe('softDelete', () => {
    it('should soft delete strain after existence check', async () => {
      strainsRepository.findOne.mockResolvedValue(strainEntity as any)
      strainsRepository.hasActiveDependents.mockResolvedValue(false)
      strainsRepository.softDelete.mockResolvedValue()

      await service.softDelete(userId, strainId)

      expect(strainsRepository.findOne).toHaveBeenCalledWith(userId, strainId)
      expect(strainsRepository.hasActiveDependents).toHaveBeenCalledWith(
        userId,
        strainId,
      )
      expect(strainsRepository.softDelete).toHaveBeenCalledWith(
        userId,
        strainId,
      )
    })

    it('should reject deletion when active dependents exist', async () => {
      strainsRepository.findOne.mockResolvedValue(strainEntity as any)
      strainsRepository.hasActiveDependents.mockResolvedValue(true)

      await expect(service.softDelete(userId, strainId)).rejects.toThrow(
        ConflictException,
      )
      expect(strainsRepository.softDelete).not.toHaveBeenCalled()
    })

    it('should throw NotFoundException when deleting a missing strain', async () => {
      strainsRepository.findOne.mockResolvedValue(null)

      await expect(service.softDelete(userId, strainId)).rejects.toThrow(
        NotFoundException,
      )
      expect(strainsRepository.hasActiveDependents).not.toHaveBeenCalled()
      expect(strainsRepository.softDelete).not.toHaveBeenCalled()
    })
  })
})
