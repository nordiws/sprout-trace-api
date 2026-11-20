import {
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator'
import { Type } from 'class-transformer'
import { Prisma, GrowDifficulty, StrainType, YieldLevel } from '@prisma/client'
import { ApiProperty } from '@nestjs/swagger'
import { EntityCodePrefix } from 'src/common/enums/entity-code-prefix.enum'
import { generateCode } from 'src/common/utils/string.util'

export class CreateStrainDTO {
  @IsString()
  name: string

  @ApiProperty({ enum: StrainType })
  @IsEnum(StrainType)
  type: StrainType

  @IsString()
  genetics: string

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  thc: number

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  cbd: number

  @IsString()
  floweringTime: string

  @IsString()
  description: string

  @IsDateString()
  dateAdded: string

  @IsOptional()
  @IsString()
  origin?: string

  @IsOptional()
  @IsString()
  breeder?: string

  @ApiProperty({ enum: GrowDifficulty, required: false })
  @IsOptional()
  @IsEnum(GrowDifficulty)
  difficulty?: GrowDifficulty

  @ApiProperty({ enum: YieldLevel, required: false })
  @IsOptional()
  @IsEnum(YieldLevel)
  yield?: YieldLevel

  @IsOptional()
  @IsString()
  preferredEnv?: string

  @IsOptional()
  @IsString()
  resistance?: string

  @IsOptional()
  @IsString()
  growthPattern?: string

  @IsOptional()
  @IsString()
  effects?: string

  @IsOptional()
  @IsString()
  terpenes?: string

  @IsOptional()
  @IsString()
  medicalUses?: string

  toEntity(userId: string): Prisma.StrainCreateInput {
    return {
      code: generateCode(EntityCodePrefix.STRAIN),
      name: this.name,
      type: this.type,
      genetics: this.genetics,
      thc: this.thc,
      cbd: this.cbd,
      floweringTime: this.floweringTime,
      description: this.description,
      dateAdded: new Date(this.dateAdded),
      origin: this.origin ?? null,
      breeder: this.breeder ?? null,
      difficulty: this.difficulty ?? null,
      yield: this.yield ?? null,
      preferredEnv: this.preferredEnv ?? null,
      resistance: this.resistance ?? null,
      growthPattern: this.growthPattern ?? null,
      effects: this.effects ?? null,
      terpenes: this.terpenes ?? null,
      medicalUses: this.medicalUses ?? null,
      user: { connect: { id: userId } },
    }
  }
}
