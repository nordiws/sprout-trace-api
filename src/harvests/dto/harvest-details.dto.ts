import { QualityGrade } from '@prisma/client'
import { ApiProperty } from '@nestjs/swagger'
import { HarvestDTO } from './harvest.dto'
import { HarvestWithPlantsStrainsTimeline } from '../repository/harvests.repository.types'
import { PlantDTO } from 'src/plants/dto/plant.dto'
import { HarvestTimelineDTO } from './harvest-timeline.dto'
import { PaginationDTO } from 'src/common/dto/pagination.dto'

export class HarvestDetailsDTO extends HarvestDTO {
  harvestMethod?: string
  dryingMethod?: string
  dryingLocation?: string
  curingMethod?: string
  @ApiProperty({ enum: QualityGrade, required: false })
  qualityGrade?: QualityGrade
  dryingTemperature?: number
  dryingHumidity?: number
  moistureContent?: number
  trimLoss?: number
  plantYieldTotal?: number
  yieldDifference?: number
  createdAt: string
  updatedAt: string
  timeline: HarvestTimelineDTO[]
  plantsPagination?: PaginationDTO
  timelinePagination?: PaginationDTO

  static fromHarvestWithPlantsStrainsTimeline(
    entity: HarvestWithPlantsStrainsTimeline,
    pagination: {
      plants?: PaginationDTO
      timeline?: PaginationDTO
    } = {},
    plantYieldTotal: number | null = null,
  ): HarvestDetailsDTO {
    const totalYield = entity.totalYield?.toNumber()
    const yieldDifference =
      totalYield != null && plantYieldTotal != null
        ? Number((totalYield - plantYieldTotal).toFixed(2))
        : undefined

    return {
      id: entity.id,
      code: entity.code,
      name: entity.name,
      startDate: entity.startDate.toISOString(),
      endDate: entity.endDate?.toISOString(),
      status: entity.status,
      harvestType: entity.harvestType,
      notes: entity.notes ?? undefined,
      totalYield,
      plants: entity.plants.map((plant) => PlantDTO.fromPlantWithStrain(plant)),

      harvestMethod: entity.harvestMethod ?? undefined,
      dryingMethod: entity.dryingMethod ?? undefined,
      dryingLocation: entity.dryingLocation ?? undefined,
      curingMethod: entity.curingMethod ?? undefined,
      qualityGrade: entity.qualityGrade ?? undefined,

      dryingTemperature: entity.dryingTemperature?.toNumber(),
      dryingHumidity: entity.dryingHumidity?.toNumber(),
      moistureContent: entity.moistureContent?.toNumber(),
      trimLoss: entity.trimLoss?.toNumber(),

      plantYieldTotal: plantYieldTotal ?? undefined,
      yieldDifference,

      createdAt: entity.createdAt.toISOString(),
      updatedAt: entity.updatedAt.toISOString(),
      timeline: entity.timeline.map((timeline) =>
        HarvestTimelineDTO.fromEntity(timeline),
      ),
      plantsPagination: pagination.plants,
      timelinePagination: pagination.timeline,
    }
  }
}
