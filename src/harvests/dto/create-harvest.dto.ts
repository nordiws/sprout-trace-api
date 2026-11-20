import {
  HarvestStatus,
  HarvestType,
  Prisma,
  QualityGrade,
} from '@prisma/client'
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
import { ApiProperty } from '@nestjs/swagger'
import { EntityCodePrefix } from 'src/common/enums/entity-code-prefix.enum'
import { generateCode } from 'src/common/utils/string.util'

export class CreateHarvestDTO {
  @IsString()
  name: string

  @IsDateString()
  startDate: string

  @IsOptional()
  @IsDateString()
  endDate?: string

  @ApiProperty({ enum: HarvestStatus })
  @IsEnum(HarvestStatus)
  status: HarvestStatus

  @ApiProperty({ enum: HarvestType })
  @IsEnum(HarvestType)
  harvestType: HarvestType

  @IsOptional()
  @IsString()
  notes?: string

  // Processing
  @IsOptional()
  @IsString()
  harvestMethod?: string

  @IsOptional()
  @IsString()
  dryingMethod?: string

  @IsOptional()
  @IsString()
  dryingLocation?: string

  @IsOptional()
  @IsString()
  curingMethod?: string

  @ApiProperty({ enum: QualityGrade, required: false })
  @IsOptional()
  @IsEnum(QualityGrade)
  qualityGrade?: QualityGrade

  // Environment
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(-50)
  @Max(100)
  dryingTemperature?: number

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  dryingHumidity?: number

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  moistureContent?: number

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  trimLoss?: number

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  totalYield?: number

  toEntity(userId: string): Prisma.HarvestCreateInput {
    return {
      code: generateCode(EntityCodePrefix.HARVEST),
      name: this.name,
      startDate: new Date(this.startDate),
      endDate: this.endDate ? new Date(this.endDate) : null,
      status: this.status,
      harvestType: this.harvestType,
      notes: this.notes ?? null,
      harvestMethod: this.harvestMethod ?? null,
      dryingMethod: this.dryingMethod ?? null,
      dryingLocation: this.dryingLocation ?? null,
      curingMethod: this.curingMethod ?? null,
      qualityGrade: this.qualityGrade ?? null,
      dryingTemperature: this.dryingTemperature ?? null,
      dryingHumidity: this.dryingHumidity ?? null,
      moistureContent: this.moistureContent ?? null,
      trimLoss: this.trimLoss ?? null,
      totalYield: this.totalYield ?? null,
      user: { connect: { id: userId } },
    }
  }
}
