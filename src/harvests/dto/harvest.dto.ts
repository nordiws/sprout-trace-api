import { HarvestStatus, HarvestType } from '@prisma/client'
import { ApiProperty } from '@nestjs/swagger'
import { HarvestWithPlants } from '../repository/harvests.repository.types'
import { PlantDTO } from 'src/plants/dto/plant.dto'

export class HarvestDTO {
  id: string
  code: string
  name: string
  startDate: string
  endDate?: string
  @ApiProperty({ enum: HarvestStatus })
  status: HarvestStatus
  @ApiProperty({ enum: HarvestType })
  harvestType: HarvestType
  notes?: string
  totalYield?: number
  plants: PlantDTO[]

  static fromEntity(this: void, entity: HarvestWithPlants): HarvestDTO {
    return {
      id: entity.id,
      code: entity.code,
      name: entity.name,
      startDate: entity.startDate.toISOString(),
      endDate: entity.endDate?.toISOString(),

      status: entity.status,
      harvestType: entity.harvestType,
      notes: entity.notes ?? undefined,
      totalYield: entity.totalYield?.toNumber(),

      plants: entity.plants.map((plant) => PlantDTO.fromPlantWithStrain(plant)),
    }
  }
}
