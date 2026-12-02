import { PlantHealth, PlantPropagationType, PlantStatus } from '@prisma/client'
import { ApiProperty } from '@nestjs/swagger'
import {
  PlantWithMother,
  PlantWithStrain,
} from '../repository/plants.repository.types'

export class PlantDTO {
  id: string
  code: string
  strainId: string
  strainName: string
  harvestId: string
  harvestName: string
  seedId: string
  seedName: string
  @ApiProperty({ enum: PlantStatus })
  status: PlantStatus
  plantedDate: string
  expectedHarvestDate: string
  expectedFloweringDate?: string
  heightCm?: number
  @ApiProperty({ enum: PlantHealth })
  health: PlantHealth
  location: string
  imageUrl?: string
  imagePublicId?: string
  lightCycle?: string
  @ApiProperty({ enum: PlantPropagationType })
  propagationType: PlantPropagationType
  motherPlantId?: string
  motherPlantCode?: string

  static fromPlantWithSeedStrainHarvest(entity: PlantWithMother): PlantDTO {
    return {
      id: entity.id,
      code: entity.code,
      strainId: entity.seed.strain.id,
      strainName: entity.seed.strain.name,
      harvestId: entity.harvest.id,
      harvestName: entity.harvest.name,
      seedId: entity.seed.id,
      seedName: entity.seed.name,
      status: entity.status,
      plantedDate: entity.plantedDate.toISOString(),
      heightCm: entity.heightCm ?? undefined,
      health: entity.health,
      location: entity.location,
      expectedHarvestDate: entity.expectedHarvestDate.toISOString(),
      expectedFloweringDate: entity.expectedFloweringDate?.toISOString(),
      imageUrl: entity.imageUrl ?? undefined,
      imagePublicId: entity.imagePublicId ?? undefined,
      lightCycle: entity.lightCycle ?? undefined,
      propagationType: entity.propagationType,
      motherPlantId: entity.motherPlantId ?? undefined,
      motherPlantCode: entity.motherPlant?.code ?? undefined,
    }
  }

  static fromPlantWithStrain(entity: PlantWithStrain): PlantDTO {
    return PlantDTO.fromPlantWithSeedStrainHarvest(entity)
  }
}
