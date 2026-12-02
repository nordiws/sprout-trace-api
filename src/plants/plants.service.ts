import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common'
import { Plant, PlantPropagationType } from '@prisma/client'
import { MediaService } from 'src/media/media.service'
import { MediaFolder } from 'src/common/enums/media.enum'
import { PlantsRepository } from './repository/plants.repository'
import { PlantDetailsDTO } from './dto/plant-details.dto'
import { PaginationDTO } from 'src/common/dto/pagination.dto'
import { PlantDTO } from './dto/plant.dto'
import { PlantGrowthLogRepository } from './repository/plants-growth-log.repository'
import { PlantFiltersDTO } from './dto/plant-filter.dto'
import { PlantResponseDTO } from './dto/plant-response.dto'
import { PlantGrowthLogBaseDTO } from './dto/plant-growth-log-base.dto'
import { UpdatePlantDTO } from './dto/update-plant.dto'
import { CreatePlantDTO } from './dto/create-plant.dto'
import { OwnershipService } from 'src/common/services/ownership.service'
import {
  DEFAULT_PLANT_LOGS_LIMIT,
  PlantDetailsQueryDTO,
} from './dto/plant-details-query.dto'
import { GrowthLogFilterDTO } from './dto/growth-log-filter.dto'
import { GrowthLogResponseDTO } from './dto/growth-log-response.dto'
import { PlantGrowthLogFilterDTO } from './dto/plant-growth-log-filter.dto'
import { BatchDeleteResponseDTO } from 'src/common/dto/batch-delete.dto'
import { runBatchDelete } from 'src/common/utils/batch-delete.util'
import { PlantGrowthLogDTO } from './dto/plant-growth-log.dto'

@Injectable()
export class PlantsService {
  private readonly logger = new Logger(PlantsService.name)

  constructor(
    private readonly plantsRepository: PlantsRepository,
    private readonly growthLogRepository: PlantGrowthLogRepository,
    private readonly ownershipService: OwnershipService,
    private readonly mediaService: MediaService,
  ) {}

  async findAll(
    userId: string,
    filters: PlantFiltersDTO,
  ): Promise<PlantResponseDTO> {
    const { data, total } =
      await this.plantsRepository.findAllWithStrainSeedHarvest(userId, filters)
    const pagination = PaginationDTO.mapper(filters.page, filters.limit, total)
    return PlantResponseDTO.mapper(
      data.map((plant) => PlantDTO.fromPlantWithSeedStrainHarvest(plant)),
      pagination,
    )
  }

  async findOne(
    userId: string,
    id: string,
    filters: PlantDetailsQueryDTO = {},
  ): Promise<PlantDetailsDTO> {
    const plant = await this.plantsRepository.findByIdWithRelations(userId, id)
    if (!plant) {
      throw new NotFoundException('Plant not found')
    }

    const logsPage = filters.logsPage ?? 1
    const logsLimit = filters.logsLimit ?? DEFAULT_PLANT_LOGS_LIMIT
    const logs = await this.growthLogRepository.findTimelineForPlant(
      userId,
      plant.id,
      plant.harvestId,
      {
        page: logsPage,
        limit: logsLimit,
        from: filters.logsFrom,
        to: filters.logsTo,
      },
    )
    const pagination = PaginationDTO.mapper(logsPage, logsLimit, logs.total)

    return PlantDetailsDTO.fromEntity(plant, logs.data, pagination)
  }

  async create(userId: string, dto: CreatePlantDTO) {
    await this.ownershipService.assertPlantRelationsOwned(userId, {
      seedId: dto.seedId,
      harvestId: dto.harvestId,
      motherPlantId: dto.motherPlantId,
    })

    this.assertPropagation(dto.propagationType, dto.motherPlantId)
    this.assertPlantDates({
      plantedDate: dto.plantedDate,
      floweringDate: dto.floweringDate,
      expectedFloweringDate: dto.expectedFloweringDate,
      expectedHarvestDate: dto.expectedHarvestDate,
    })
    this.assertImagePublicId(userId, dto.imagePublicId)

    const plant = await this.plantsRepository.create(dto.toEntity(userId))
    return PlantDTO.fromPlantWithSeedStrainHarvest(plant)
  }

  async update(userId: string, id: string, dto: UpdatePlantDTO) {
    const plant = await this.getPlant(userId, id)
    this.assertImagePublicId(userId, dto.imagePublicId)

    this.assertProvenanceImmutable(plant, dto)
    this.assertPropagation(
      dto.propagationType ?? plant.propagationType,
      dto.motherPlantId === undefined ? plant.motherPlantId : dto.motherPlantId,
    )
    this.assertPlantDates({
      plantedDate: dto.plantedDate ?? plant.plantedDate,
      floweringDate:
        dto.floweringDate === undefined
          ? plant.floweringDate
          : dto.floweringDate,
      expectedFloweringDate:
        dto.expectedFloweringDate === undefined
          ? plant.expectedFloweringDate
          : dto.expectedFloweringDate,
      expectedHarvestDate: dto.expectedHarvestDate ?? plant.expectedHarvestDate,
    })

    const updatedPlant = await this.plantsRepository.update(userId, id, dto)

    if (
      plant.imagePublicId &&
      dto.imagePublicId !== undefined &&
      plant.imagePublicId !== dto.imagePublicId
    ) {
      await this.deleteAssetQuietly(plant.imagePublicId)
    }

    return PlantDTO.fromPlantWithSeedStrainHarvest(updatedPlant)
  }

  async softDelete(userId: string, id: string) {
    const plant = await this.getPlant(userId, id)
    await this.plantsRepository.softDelete(userId, id)
    await this.deleteAssetQuietly(plant.imagePublicId)
  }

  async findPlantGrowthLogs(
    userId: string,
    plantId: string,
    filters: PlantGrowthLogFilterDTO,
  ): Promise<GrowthLogResponseDTO> {
    const plant = await this.getPlant(userId, plantId)
    const { data, total } = await this.growthLogRepository.findTimelineForPlant(
      userId,
      plant.id,
      plant.harvestId,
      filters,
    )
    const pagination = PaginationDTO.mapper(filters.page, filters.limit, total)

    return {
      pagination,
      data: data.map((log) => PlantGrowthLogDTO.fromEntity(log)),
    }
  }

  async batchDelete(
    userId: string,
    ids: string[],
  ): Promise<BatchDeleteResponseDTO> {
    return runBatchDelete(ids, (id) => this.softDelete(userId, id))
  }

  async addGrowthLog(
    userId: string,
    plantId: string,
    dto: PlantGrowthLogBaseDTO,
  ): Promise<PlantGrowthLogDTO> {
    const plant = await this.getPlant(userId, plantId)
    const growthLog = await this.growthLogRepository.addGrowthLog(
      dto.toPrismaCreateInput({ plantId, harvestId: plant.harvestId }),
    )
    return PlantGrowthLogDTO.fromEntity(growthLog)
  }

  async addHarvestGrowthLog(
    userId: string,
    harvestId: string,
    plantId: string | undefined,
    dto: PlantGrowthLogBaseDTO,
  ): Promise<PlantGrowthLogDTO> {
    await this.ownershipService.assertHarvestOwned(userId, harvestId)

    if (plantId) {
      const plant = await this.getPlant(userId, plantId)
      if (plant.harvestId !== harvestId) {
        throw new BadRequestException(
          'The plant does not belong to the specified harvest',
        )
      }
    }

    const growthLog = await this.growthLogRepository.addGrowthLog(
      dto.toPrismaCreateInput({ plantId, harvestId }),
    )
    return PlantGrowthLogDTO.fromEntity(growthLog)
  }

  async findHarvestGrowthLogs(
    userId: string,
    harvestId: string,
    filters: GrowthLogFilterDTO,
  ): Promise<GrowthLogResponseDTO> {
    await this.ownershipService.assertHarvestOwned(userId, harvestId)

    const { data, total } = await this.growthLogRepository.findByHarvest(
      userId,
      harvestId,
      filters,
    )
    const pagination = PaginationDTO.mapper(filters.page, filters.limit, total)

    return {
      pagination,
      data: data.map((log) => PlantGrowthLogDTO.fromEntity(log)),
    }
  }

  private async getPlant(userId: string, id: string): Promise<Plant> {
    const plant = await this.plantsRepository.findOne(userId, id)
    if (!plant) {
      throw new NotFoundException('Plant not found')
    }
    return plant
  }

  private assertImagePublicId(userId: string, publicId?: string | null): void {
    if (!publicId) return

    if (!publicId.startsWith(`${MediaFolder.PLANTS}/${userId}/`)) {
      throw new BadRequestException('Invalid image public ID')
    }
  }

  private async deleteAssetQuietly(publicId?: string | null): Promise<void> {
    if (!publicId) return

    try {
      await this.mediaService.deleteAsset(publicId)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      this.logger.warn(`Cloudinary cleanup failed for ${publicId}: ${message}`)
    }
  }

  private assertProvenanceImmutable(plant: Plant, dto: UpdatePlantDTO): void {
    if (dto.seedId && dto.seedId !== plant.seedId) {
      throw new BadRequestException('A plant seed cannot be changed')
    }
    if (dto.harvestId && dto.harvestId !== plant.harvestId) {
      throw new BadRequestException('A plant cannot move to another harvest')
    }
    if (dto.propagationType && dto.propagationType !== plant.propagationType) {
      throw new BadRequestException(
        'A plant propagation type cannot be changed',
      )
    }
    if (
      dto.motherPlantId !== undefined &&
      dto.motherPlantId !== plant.motherPlantId
    ) {
      throw new BadRequestException('A plant mother cannot be changed')
    }
  }

  private assertPropagation(
    propagationType: PlantPropagationType | undefined,
    motherPlantId: string | null | undefined,
  ): void {
    const type = propagationType ?? PlantPropagationType.SEED

    if (type === PlantPropagationType.CLONE && !motherPlantId) {
      throw new BadRequestException('A clone must reference a mother plant')
    }
    if (type === PlantPropagationType.SEED && motherPlantId) {
      throw new BadRequestException(
        'A seed-grown plant cannot reference a mother plant',
      )
    }
  }

  private assertPlantDates(input: {
    plantedDate: string | Date
    floweringDate?: string | Date | null
    expectedFloweringDate?: string | Date | null
    expectedHarvestDate: string | Date
  }): void {
    const plantedDate = new Date(input.plantedDate)
    const floweringDate = input.floweringDate
      ? new Date(input.floweringDate)
      : null
    const expectedFloweringDate = input.expectedFloweringDate
      ? new Date(input.expectedFloweringDate)
      : null
    const expectedHarvestDate = new Date(input.expectedHarvestDate)

    if (floweringDate && floweringDate < plantedDate) {
      throw new BadRequestException(
        'floweringDate cannot be before plantedDate',
      )
    }
    if (expectedFloweringDate && expectedFloweringDate < plantedDate) {
      throw new BadRequestException(
        'expectedFloweringDate cannot be before plantedDate',
      )
    }
    if (expectedHarvestDate < plantedDate) {
      throw new BadRequestException(
        'expectedHarvestDate cannot be before plantedDate',
      )
    }
  }
}
