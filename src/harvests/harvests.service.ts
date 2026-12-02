import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { Harvest, HarvestStatus } from '@prisma/client'
import { HarvestsRepository } from './repository/harvests.repository'
import { CreateHarvestDTO } from './dto/create-harvest.dto'
import { HarvestDetailsDTO } from './dto/harvest-details.dto'
import { HarvestFiltersDTO } from './dto/harvest-filter.dto'
import { HarvestResponseDTO } from './dto/harvest-response.dto'
import { UpdateHarvestDTO } from './dto/update-harvest.dto'
import { PaginationDTO } from 'src/common/dto/pagination.dto'
import { HarvestDTO } from './dto/harvest.dto'
import { PlantDTO } from 'src/plants/dto/plant.dto'
import { PlantResponseDTO } from 'src/plants/dto/plant-response.dto'
import { HarvestPlantsQueryDTO } from './dto/harvest-plants-query.dto'
import { HarvestTimelineQueryDTO } from './dto/harvest-timeline-query.dto'
import { HarvestTimelineResponseDTO } from './dto/harvest-timeline-response.dto'
import {
  BATCH_DELETE_ERROR_CODES,
  BatchDeleteResponseDTO,
} from 'src/common/dto/batch-delete.dto'
import { runBatchDelete } from 'src/common/utils/batch-delete.util'
import { CreateHarvestTimelineDTO } from './dto/create-harvest-timeline.dto'
import { HarvestTimelineDTO } from './dto/harvest-timeline.dto'
import { HarvestTimelineRepository } from './repository/harvests-timeline.repository'
import { HarvestWithPlantsStrainsTimeline } from './repository/harvests.repository.types'
import {
  DEFAULT_HARVEST_PLANTS_LIMIT,
  DEFAULT_HARVEST_TIMELINE_LIMIT,
  HarvestDetailsQueryDTO,
} from './dto/harvest-details-query.dto'

@Injectable()
export class HarvestsService {
  constructor(
    private readonly harvestsRepository: HarvestsRepository,
    private readonly harvestTimelineRepository: HarvestTimelineRepository,
  ) {}

  async findAll(
    userId: string,
    filters: HarvestFiltersDTO,
  ): Promise<HarvestResponseDTO> {
    const { total, data } = await this.harvestsRepository.findAll(
      userId,
      filters,
    )

    const pagination = PaginationDTO.mapper(filters.page, filters.limit, total)

    return HarvestResponseDTO.mapper(
      data.map(HarvestDTO.fromEntity),
      pagination,
    )
  }

  async findOne(
    userId: string,
    id: string,
    filters: HarvestDetailsQueryDTO = {},
  ): Promise<HarvestDetailsDTO> {
    const harvest =
      await this.harvestsRepository.findByIdWithPlantsStrainsTimeline(
        userId,
        id,
        filters,
      )
    if (!harvest) {
      throw new NotFoundException(`Harvest with ID ${id} not found`)
    }
    const plantYieldTotal = await this.harvestsRepository.getPlantYieldTotal(
      userId,
      id,
    )
    return this.toDetails(harvest, filters, plantYieldTotal)
  }

  async findPlants(
    userId: string,
    harvestId: string,
    filters: HarvestPlantsQueryDTO,
  ): Promise<PlantResponseDTO> {
    await this.assertHarvestExists(userId, harvestId)
    const { data, total } = await this.harvestsRepository.findPlants(
      userId,
      harvestId,
      filters,
    )
    const pagination = PaginationDTO.mapper(filters.page, filters.limit, total)

    return PlantResponseDTO.mapper(
      data.map((plant) => PlantDTO.fromPlantWithStrain(plant)),
      pagination,
    )
  }

  async findTimeline(
    userId: string,
    harvestId: string,
    filters: HarvestTimelineQueryDTO,
  ): Promise<HarvestTimelineResponseDTO> {
    await this.assertHarvestExists(userId, harvestId)
    const { data, total } = await this.harvestsRepository.findTimeline(
      userId,
      harvestId,
      filters,
    )
    const pagination = PaginationDTO.mapper(filters.page, filters.limit, total)

    return HarvestTimelineResponseDTO.mapper(
      data.map((event) => HarvestTimelineDTO.fromEntity(event)),
      pagination,
    )
  }

  async create(
    userId: string,
    data: CreateHarvestDTO,
  ): Promise<HarvestDetailsDTO> {
    this.assertCompletedHarvestHasYield(data.status, data.totalYield)
    this.assertHarvestDates(data.startDate, data.endDate)

    const createdHarvest = await this.harvestsRepository.create(
      data.toEntity(userId),
    )
    return this.toDetails(createdHarvest, {}, null)
  }

  async update(
    userId: string,
    id: string,
    data: UpdateHarvestDTO,
  ): Promise<HarvestDetailsDTO> {
    const existing = await this.assertHarvestExists(userId, id)

    const status = data.status ?? existing.status
    const totalYield =
      data.totalYield === undefined
        ? existing.totalYield?.toNumber()
        : data.totalYield
    const startDate = data.startDate ?? existing.startDate
    const endDate = data.endDate === undefined ? existing.endDate : data.endDate

    this.assertCompletedHarvestHasYield(status, totalYield)
    this.assertHarvestDates(startDate, endDate)

    const updatedHarvest = await this.harvestsRepository.update(
      userId,
      id,
      data,
    )
    const plantYieldTotal = await this.harvestsRepository.getPlantYieldTotal(
      userId,
      id,
    )
    return this.toDetails(updatedHarvest, {}, plantYieldTotal)
  }

  async batchDelete(
    userId: string,
    ids: string[],
  ): Promise<BatchDeleteResponseDTO> {
    return runBatchDelete(
      ids,
      (id) => this.softDelete(userId, id),
      BATCH_DELETE_ERROR_CODES.HAS_ACTIVE_PLANTS,
    )
  }

  async softDelete(userId: string, id: string): Promise<void> {
    await this.assertHarvestExists(userId, id)

    if (await this.harvestsRepository.hasActiveDependents(userId, id)) {
      throw new ConflictException(
        'Cannot delete harvest while active plants reference it',
      )
    }

    await this.harvestsRepository.softDelete(userId, id)
  }

  async addTimelineEvent(
    userId: string,
    harvestId: string,
    data: CreateHarvestTimelineDTO,
  ): Promise<HarvestTimelineDTO> {
    const harvest = await this.assertHarvestExists(userId, harvestId)
    const timelineEvent = await this.harvestTimelineRepository.addEvent(
      data.toEntity(harvest.id),
    )
    return HarvestTimelineDTO.fromEntity(timelineEvent)
  }

  private async assertHarvestExists(
    userId: string,
    id: string,
  ): Promise<Harvest> {
    const harvest = await this.harvestsRepository.findOne(userId, id)
    if (!harvest) {
      throw new NotFoundException(`Harvest with ID ${id} not found`)
    }
    return harvest
  }

  private assertCompletedHarvestHasYield(
    status: HarvestStatus,
    totalYield: number | null | undefined,
  ): void {
    if (status === HarvestStatus.COMPLETED && totalYield == null) {
      throw new BadRequestException(
        'totalYield is required when a harvest is completed',
      )
    }
  }

  private assertHarvestDates(
    startDate: string | Date,
    endDate: string | Date | null | undefined,
  ): void {
    if (!endDate) {
      return
    }

    if (new Date(endDate) < new Date(startDate)) {
      throw new BadRequestException('endDate cannot be before startDate')
    }
  }

  private toDetails(
    entity: HarvestWithPlantsStrainsTimeline,
    filters: HarvestDetailsQueryDTO = {},
    plantYieldTotal: number | null = null,
  ): HarvestDetailsDTO {
    const plantsPage = filters.plantsPage ?? 1
    const plantsLimit = filters.plantsLimit ?? DEFAULT_HARVEST_PLANTS_LIMIT
    const timelinePage = filters.timelinePage ?? 1
    const timelineLimit =
      filters.timelineLimit ?? DEFAULT_HARVEST_TIMELINE_LIMIT

    return HarvestDetailsDTO.fromHarvestWithPlantsStrainsTimeline(
      entity,
      {
        plants: PaginationDTO.mapper(
          plantsPage,
          plantsLimit,
          entity._count?.plants ?? entity.plants.length,
        ),
        timeline: PaginationDTO.mapper(
          timelinePage,
          timelineLimit,
          entity._count?.timeline ?? entity.timeline.length,
        ),
      },
      plantYieldTotal,
    )
  }
}
