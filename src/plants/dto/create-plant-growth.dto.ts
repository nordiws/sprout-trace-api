import {
  NutrientApplicationMethod,
  PestSeverity,
  PestType,
  PlantGrowthLogType,
  PlantPhase,
  TrainingIntensity,
  TreatmentType,
  TrainingTechnique,
} from '@prisma/client'
import { Type } from 'class-transformer'
import { ApiProperty } from '@nestjs/swagger'
import {
  IsDateString,
  IsDefined,
  IsEnum,
  IsInt,
  IsNotEmptyObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
  IsBoolean,
  IsNumber,
} from 'class-validator'

export class MeasurementLogDTO {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  heightCm?: number

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  widthCm?: number

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  nodeCount?: number

  @IsOptional()
  @IsString()
  leafColor?: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  vigorScore?: number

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
}

export class NutrientLogDTO {
  @IsString()
  nutrientName!: string

  @IsString()
  @IsOptional()
  brand?: string

  @IsString()
  dosage!: string

  @ApiProperty({ enum: NutrientApplicationMethod })
  @IsEnum(NutrientApplicationMethod)
  method!: NutrientApplicationMethod

  @IsBoolean()
  @IsOptional()
  phAdjusted?: boolean

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  ecValue?: number

  @IsBoolean()
  @IsOptional()
  runoffObserved?: boolean
}

export class PestLogDTO {
  @ApiProperty({ enum: PestType })
  @IsEnum(PestType)
  pestType!: PestType

  @ApiProperty({ enum: PestSeverity })
  @IsEnum(PestSeverity)
  severity!: PestSeverity

  @IsOptional()
  @IsString()
  affectedArea?: string

  @IsString()
  symptoms!: string

  @IsOptional()
  @IsString()
  actionTaken?: string

  @IsOptional()
  @IsBoolean()
  resolved?: boolean
}

export class TrainingLogDTO {
  @ApiProperty({ enum: TrainingTechnique })
  @IsEnum(TrainingTechnique)
  technique!: TrainingTechnique

  @ApiProperty({ enum: TrainingIntensity, required: false })
  @IsEnum(TrainingIntensity)
  @IsOptional()
  intensity?: TrainingIntensity

  @IsOptional()
  @IsString()
  description?: string
}

export class TreatmentLogDTO {
  @ApiProperty({ enum: TreatmentType })
  @IsEnum(TreatmentType)
  treatmentType!: TreatmentType

  @IsString()
  reason!: string

  @IsOptional()
  @IsString()
  productName?: string

  @IsOptional()
  @IsString()
  dosage?: string

  @IsOptional()
  @IsString()
  appliedBy?: string
}

export class CreatePlantGrowthLogDTO {
  @IsDateString()
  date!: string

  @ApiProperty({ enum: PlantGrowthLogType })
  @IsEnum(PlantGrowthLogType)
  type!: PlantGrowthLogType

  @ApiProperty({ enum: PlantPhase })
  @IsEnum(PlantPhase)
  phase!: PlantPhase

  @IsOptional()
  @IsString()
  notes?: string

  /** Optional attribution for harvest-level logs. */
  @IsOptional()
  @IsUUID()
  plantId?: string

  /* -------------------- MEASUREMENT -------------------- */

  @ValidateIf(
    (dto: CreatePlantGrowthLogDTO) =>
      dto.type === PlantGrowthLogType.MEASUREMENT,
  )
  @IsDefined()
  @IsNotEmptyObject()
  @ValidateNested()
  @Type(() => MeasurementLogDTO)
  measurementLog?: MeasurementLogDTO

  /* -------------------- NUTRIENTS -------------------- */

  @ValidateIf(
    (dto: CreatePlantGrowthLogDTO) => dto.type === PlantGrowthLogType.NUTRIENTS,
  )
  @IsDefined()
  @IsNotEmptyObject()
  @ValidateNested()
  @Type(() => NutrientLogDTO)
  nutrientLog?: NutrientLogDTO

  /* -------------------- PEST -------------------- */

  @ValidateIf(
    (dto: CreatePlantGrowthLogDTO) =>
      dto.type === PlantGrowthLogType.PEST_ISSUE,
  )
  @IsDefined()
  @IsNotEmptyObject()
  @ValidateNested()
  @Type(() => PestLogDTO)
  pestLog?: PestLogDTO

  /* -------------------- TRAINING -------------------- */

  @ValidateIf(
    (dto: CreatePlantGrowthLogDTO) => dto.type === PlantGrowthLogType.TRAINING,
  )
  @IsDefined()
  @IsNotEmptyObject()
  @ValidateNested()
  @Type(() => TrainingLogDTO)
  trainingLog?: TrainingLogDTO

  /* -------------------- SPECIAL TREATMENT -------------------- */

  @ValidateIf(
    (dto: CreatePlantGrowthLogDTO) =>
      dto.type === PlantGrowthLogType.SPECIAL_TREATMENT,
  )
  @IsDefined()
  @IsNotEmptyObject()
  @ValidateNested()
  @Type(() => TreatmentLogDTO)
  treatmentLog?: TreatmentLogDTO
}
