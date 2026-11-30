import { QualityGrade } from '@prisma/client'
import { ApiProperty } from '@nestjs/swagger'
import {
  PlantGrowthLogWithDetails,
  PlantWithSeedStrainHarvest,
} from '../repository/plants.repository.types'
import { PlantDTO } from './plant.dto'
import {
  calculateAgeInDays,
  calculateCurrentWeek,
} from 'src/common/utils/date.util'
import { PlantGrowthLogDTO } from './plant-growth-log.dto'
import { PaginationDTO } from 'src/common/dto/pagination.dto'

export type PlantDetailsEntity = PlantWithSeedStrainHarvest & {
  motherPlant?: { id: string; code: string } | null
}

export class PlantDetailsDTO extends PlantDTO {
  floweringDate?: string
  notes?: string
  age?: number
  currentWeek?: number
  nutrients?: string
  ph?: number
  ec?: number
  temperature?: number
  humidity?: number
  training?: string
  lastWateredAt?: string
  nextWateringAt?: string
  potSize?: string
  wetWeight?: number
  dryWeight?: number
  @ApiProperty({ enum: QualityGrade, required: false })
  quality?: QualityGrade
  motherPlantId?: string
  motherPlantCode?: string
  growthLogs?: PlantGrowthLogDTO[]
  growthLogsPagination?: PaginationDTO

  static fromEntity(
    entity: PlantDetailsEntity,
    growthLogs: PlantGrowthLogWithDetails[],
    growthLogsPagination?: PaginationDTO,
  ): PlantDetailsDTO {
    return {
      id: entity.id,
      code: entity.code,
      status: entity.status,
      heightCm: entity.heightCm ?? undefined,
      health: entity.health,
      location: entity.location,
      expectedHarvestDate: entity.expectedHarvestDate.toISOString(),
      expectedFloweringDate: entity.expectedFloweringDate?.toISOString(),
      floweringDate: entity.floweringDate?.toISOString(),
      plantedDate: entity.plantedDate.toISOString(),
      notes: entity.notes ?? undefined,
      imageUrl: entity.imageUrl ?? undefined,
      imagePublicId: entity.imagePublicId ?? undefined,
      age: calculateAgeInDays(entity.plantedDate),
      strainId: entity.seed.strain.id,
      strainName: entity.seed.strain.name,
      seedId: entity.seed.id,
      seedName: entity.seed.name,
      harvestId: entity.harvest.id,
      harvestName: entity.harvest.name,
      currentWeek: calculateCurrentWeek(entity.plantedDate),
      lightCycle: entity.lightCycle ?? undefined,
      propagationType: entity.propagationType,
      motherPlantId: entity.motherPlantId ?? undefined,
      motherPlantCode: entity.motherPlant?.code ?? undefined,
      nutrients: entity.nutrients ?? undefined,
      ph: entity.ph?.toNumber(),
      ec: entity.ec?.toNumber(),
      temperature: entity.temperature?.toNumber(),
      humidity: entity.humidity?.toNumber(),
      training: entity.training ?? undefined,
      lastWateredAt: entity.lastWateredAt?.toISOString(),
      nextWateringAt: entity.nextWateringAt?.toISOString(),
      potSize: entity.potSize ?? undefined,
      wetWeight: entity.wetWeight?.toNumber(),
      dryWeight: entity.dryWeight?.toNumber(),
      quality: entity.quality ?? undefined,
      growthLogs: growthLogs.map((log) => PlantGrowthLogDTO.fromEntity(log)),
      growthLogsPagination,
    }
  }
}
