import { ApiProperty, PartialType } from '@nestjs/swagger'
import { CreatePlantDTO } from './create-plant.dto'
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
import { QualityGrade } from '@prisma/client'

export class UpdatePlantDTO extends PartialType(CreatePlantDTO) {
  @IsOptional()
  @IsString()
  potSize?: string

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  wetWeight?: number

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  dryWeight?: number

  @ApiProperty({ enum: QualityGrade, required: false })
  @IsOptional()
  @IsEnum(QualityGrade)
  quality?: QualityGrade

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(14)
  ph?: number

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  ec?: number

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(-50)
  @Max(100)
  temperature?: number

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  humidity?: number

  @IsOptional()
  @IsString()
  nutrients?: string

  @IsOptional()
  @IsString()
  training?: string

  @ApiProperty({ required: false, nullable: true, type: String })
  @IsOptional()
  @IsDateString()
  lastWateredAt?: string | null

  @ApiProperty({ required: false, nullable: true, type: String })
  @IsOptional()
  @IsDateString()
  nextWateringAt?: string | null
}
