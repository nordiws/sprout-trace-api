import { GrowDifficulty, Strain, StrainType, YieldLevel } from '@prisma/client'
import { ApiProperty } from '@nestjs/swagger'

export class StrainDTO {
  id: string
  code: string
  name: string
  @ApiProperty({ enum: StrainType })
  type: StrainType
  genetics: string
  description: string
  thc?: number
  cbd?: number
  floweringTime: string
  dateAdded: string
  origin?: string
  breeder?: string
  @ApiProperty({ enum: GrowDifficulty, required: false })
  difficulty?: GrowDifficulty
  @ApiProperty({ enum: YieldLevel, required: false })
  yield?: YieldLevel
  preferredEnv?: string
  resistance?: string
  growthPattern?: string
  effects?: string
  terpenes?: string
  medicalUses?: string

  static fromEntity(entity: Strain): StrainDTO {
    const dto = new StrainDTO()
    dto.id = entity.id
    dto.code = entity.code
    dto.name = entity.name
    dto.type = entity.type
    dto.genetics = entity.genetics
    dto.description = entity.description
    dto.thc = entity.thc?.toNumber()
    dto.cbd = entity.cbd?.toNumber()
    dto.floweringTime = entity.floweringTime
    dto.dateAdded = entity.dateAdded.toISOString()
    dto.origin = entity.origin ?? undefined
    dto.breeder = entity.breeder ?? undefined
    dto.difficulty = entity.difficulty ?? undefined
    dto.yield = entity.yield ?? undefined
    dto.preferredEnv = entity.preferredEnv ?? undefined
    dto.resistance = entity.resistance ?? undefined
    dto.growthPattern = entity.growthPattern ?? undefined
    dto.effects = entity.effects ?? undefined
    dto.terpenes = entity.terpenes ?? undefined
    dto.medicalUses = entity.medicalUses ?? undefined
    return dto
  }
}
