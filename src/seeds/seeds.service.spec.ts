import { randomUUID } from 'crypto'
import { ConflictException, NotFoundException } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { SeedsService } from './seeds.service'
import { SeedsRepository } from './repository/seeds.repository'
import { PaginationDTO } from 'src/common/dto/pagination.dto'
import type { SeedFiltersDTO } from './dto/seed-filter.dto'
import type { UpdateSeedDTO } from './dto/update-seed.dto'
import { Seed, Strain } from '@prisma/client'
import { SeedWithStrain } from './repository/seeds.repository.types'
import { OwnershipService } from 'src/common/services/ownership.service'

describe('SeedsService', () => {
  let service: SeedsService
  let seedsRepository: jest.Mocked<SeedsRepository>
  let ownershipService: jest.Mocked<OwnershipService>

  const userId = randomUUID()
  const seedId = randomUUID()
  const seedFlavor = 'Flavor A'
  const updatedSeedName = 'Updated Seed'

  const seedEntity: Seed = {
    name: 'Seed A',
    id: seedId,
    code: 'CODE123',
    nombreCultivar: 'Cultivar X',
    country: 'Country Y',
    harvestYear: 2023,
    inscriptionCode: 'INSCODE123',
    flavor: seedFlavor,
    daysTillHarvest: 100,
    dateAdded: new Date(),
    totalSeeds: 100,
    active: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    supplier: null,
    batchNumber: null,
    feminized: null,
    autoflowering: null,
    viabilityTest: null,
    storageConditions: null,
    expirationDate: null,
    parentGeneration: null,
    collectionMethod: null,
    processingDate: null,
    strainId: '',
    userId: '',
  }

  const strainEntity: Strain = {
    id: randomUUID(),
    name: 'Strain A',
    active: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    code: '',
    dateAdded: new Date(),
    userId: '',
    type: 'INDICA',
    genetics: '',
    thc: null,
    cbd: null,
    floweringTime: '',
    description: '',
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

  const seedWithStrain: SeedWithStrain = {
    ...seedEntity,
    strain: strainEntity,
    _count: { plants: 0 },
  }

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        SeedsService,
        {
          provide: SeedsRepository,
          useValue: {
            findAll: jest.fn(),
            findOne: jest.fn(),
            findByIdWithStrain: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            softDelete: jest.fn(),
            hasActiveDependents: jest.fn(),
          },
        },
        {
          provide: OwnershipService,
          useValue: {
            assertStrainOwned: jest.fn(),
          },
        },
      ],
    }).compile()

    service = module.get(SeedsService)
    seedsRepository = module.get(SeedsRepository)
    ownershipService = module.get(OwnershipService)
  })

  describe('findAll', () => {
    it('should return mapped seeds with pagination', async () => {
      const filters: SeedFiltersDTO = {
        page: 1,
        limit: 10,
      }

      seedsRepository.findAll.mockResolvedValue({
        data: [seedWithStrain],
        total: 1,
      })

      const result = await service.findAll(userId, filters)

      expect(seedsRepository.findAll).toHaveBeenCalledWith(userId, filters)
      expect(result.data).toHaveLength(1)
      expect(result.data[0].flavor).toBe(seedFlavor)
      expect(result.data[0].dateAdded).toBe(seedEntity.dateAdded.toISOString())
      expect(result.data[0].createdAt).toBe(seedEntity.createdAt.toISOString())
      expect(result.data[0].germinatedCount).toBe(0)
      expect(result.data[0].germinationRate).toBe(0)
      expect(result.data[0]).not.toHaveProperty('flavorProfile')
      expect(result.pagination).toEqual(
        PaginationDTO.mapper(filters.page, filters.limit, 1),
      )
    })
  })

  describe('findOne', () => {
    it('should return seed details when found', async () => {
      seedsRepository.findByIdWithStrain.mockResolvedValue(seedWithStrain)

      const result = await service.findOne(userId, seedId)

      expect(seedsRepository.findByIdWithStrain).toHaveBeenCalledWith(
        userId,
        seedId,
      )
      expect(result.id).toBe(seedId)
      expect(result.flavor).toBe(seedFlavor)
      expect(result.strainName).toBe('Strain A')
      expect(result.dateAdded).toBe(seedEntity.dateAdded.toISOString())
      expect(result.createdAt).toBe(seedEntity.createdAt.toISOString())
      expect(result.processingDate).toBeNull()
      expect(result).not.toHaveProperty('strain')
      expect(result).not.toHaveProperty('flavorProfile')
    })

    it('should throw NotFoundException when seed is not found', async () => {
      seedsRepository.findByIdWithStrain.mockResolvedValue(null)

      await expect(service.findOne(userId, seedId)).rejects.toThrow(
        NotFoundException,
      )
    })
  })

  describe('create', () => {
    it('should create and return seed DTO', async () => {
      const dto = {
        strainId: strainEntity.id,
        toEntity: jest.fn().mockReturnValue({
          userId,
          name: 'Seed A',
        }),
      }

      seedsRepository.create.mockResolvedValue(seedWithStrain)

      const result = await service.create(userId, dto as any)

      expect(ownershipService.assertStrainOwned).toHaveBeenCalledWith(
        userId,
        strainEntity.id,
      )
      expect(dto.toEntity).toHaveBeenCalledWith(userId)
      expect(seedsRepository.create).toHaveBeenCalled()
      expect(result.id).toBe(seedId)
      expect(result.flavor).toBe(seedFlavor)
      expect(result.strainName).toBe('Strain A')
    })

    it('should not create a seed when the strain is not owned', async () => {
      const dto = {
        strainId: randomUUID(),
        toEntity: jest.fn(),
      }

      ownershipService.assertStrainOwned.mockRejectedValueOnce(
        new NotFoundException('Strain not found'),
      )

      await expect(service.create(userId, dto as any)).rejects.toThrow(
        NotFoundException,
      )
      expect(seedsRepository.create).not.toHaveBeenCalled()
    })
  })

  describe('update', () => {
    it('should update seed and return DTO', async () => {
      const updateDto = {
        name: updatedSeedName,
      }

      seedsRepository.findOne.mockResolvedValue(seedEntity)
      seedsRepository.update.mockResolvedValue({
        ...seedWithStrain,
        name: updatedSeedName,
      })

      const result = await service.update(userId, seedId, updateDto)

      expect(seedsRepository.update).toHaveBeenCalledWith(
        userId,
        seedId,
        updateDto,
      )
      expect(result.name).toBe(updatedSeedName)
    })

    it('should verify strain ownership and map strainId on update', async () => {
      const strainId = randomUUID()
      const updateDto: UpdateSeedDTO = {
        name: updatedSeedName,
        strainId,
      }

      seedsRepository.findOne.mockResolvedValue(seedEntity)
      seedsRepository.hasActiveDependents.mockResolvedValue(false)
      seedsRepository.update.mockResolvedValue({
        ...seedWithStrain,
        name: updatedSeedName,
      })

      await service.update(userId, seedId, updateDto)

      expect(ownershipService.assertStrainOwned).toHaveBeenCalledWith(
        userId,
        strainId,
      )
      expect(seedsRepository.update).toHaveBeenCalledWith(userId, seedId, {
        name: updatedSeedName,
        strain: { connect: { id: strainId } },
      })
    })
  })

  describe('batchDelete', () => {
    it('reports dependency and missing-seed failures per item', async () => {
      seedsRepository.findOne
        .mockResolvedValueOnce(seedEntity)
        .mockResolvedValueOnce(seedEntity)
        .mockResolvedValueOnce(null)
      seedsRepository.hasActiveDependents
        .mockResolvedValueOnce(false)
        .mockResolvedValueOnce(true)
      seedsRepository.softDelete.mockResolvedValue()

      const result = await service.batchDelete(userId, [
        seedId,
        'blocked',
        'missing',
      ])

      expect(result.deleted).toEqual([seedId])
      expect(result.failed).toEqual([
        {
          id: 'blocked',
          code: 'HAS_ACTIVE_PLANTS',
          message: 'Cannot delete seed while active plants reference it',
        },
        { id: 'missing', code: 'NOT_FOUND', message: 'Seed not found' },
      ])
    })
  })

  describe('softDelete', () => {
    it('should soft delete seed after existence check', async () => {
      seedsRepository.findOne.mockResolvedValue(seedEntity)
      seedsRepository.hasActiveDependents.mockResolvedValue(false)
      seedsRepository.softDelete.mockResolvedValue()

      await service.softDelete(userId, seedId)

      expect(seedsRepository.findOne).toHaveBeenCalledWith(userId, seedId)
      expect(seedsRepository.hasActiveDependents).toHaveBeenCalledWith(
        userId,
        seedId,
      )
      expect(seedsRepository.softDelete).toHaveBeenCalledWith(userId, seedId)
    })

    it('should reject deletion when active plants exist', async () => {
      seedsRepository.findOne.mockResolvedValue(seedEntity)
      seedsRepository.hasActiveDependents.mockResolvedValue(true)

      await expect(service.softDelete(userId, seedId)).rejects.toThrow(
        ConflictException,
      )
      expect(seedsRepository.softDelete).not.toHaveBeenCalled()
    })

    it('should throw NotFoundException when deleting a missing seed', async () => {
      seedsRepository.findOne.mockResolvedValue(null)

      await expect(service.softDelete(userId, seedId)).rejects.toThrow(
        NotFoundException,
      )
      expect(seedsRepository.hasActiveDependents).not.toHaveBeenCalled()
      expect(seedsRepository.softDelete).not.toHaveBeenCalled()
    })
  })
})
