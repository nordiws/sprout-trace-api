import { StrainType } from '@prisma/client'
import { ApiProperty } from '@nestjs/swagger'
import { StrainWithActivePlantCount } from '../repository/strains.repository.types'

export class StrainItemDTO {
  id: string
  name: string
  @ApiProperty({ enum: StrainType })
  type: StrainType
  description: string
  thc?: number
  cbd?: number
  floweringTime: string
  activePlants: number
  dateAdded: string
  genetics?: string
  code?: string

  static fromEntity(
    this: void,
    entity: StrainWithActivePlantCount,
  ): StrainItemDTO {
    const dto = new StrainItemDTO()
    dto.id = entity.id
    dto.name = entity.name
    dto.type = entity.type
    dto.description = entity.description
    dto.thc = entity.thc?.toNumber()
    dto.cbd = entity.cbd?.toNumber()
    dto.floweringTime = entity.floweringTime
    dto.activePlants = (entity.seeds ?? []).reduce(
      (total, seed) => total + seed._count.plants,
      0,
    )
    dto.dateAdded = entity.dateAdded.toISOString()
    dto.genetics = entity.genetics
    dto.code = entity.code
    return dto
  }
}
