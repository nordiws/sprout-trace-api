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
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  ValidateIf,
  ValidateNested,
  IsBoolean,
  IsNumber, // Added IsNumber for numeric fields
} from 'class-validator'

export class MeasurementLogDTO {
  @IsOptional()
  @IsNumber()
  heightCm?: number // Corrected name and type

  @IsOptional()
  @IsNumber()
  widthCm?: number // Added missing field

  @IsOptional()
  @IsNumber()
  nodeCount?: number // Added missing field

  @IsOptional()
  @IsString()
  leafColor?: string // Added missing field

  @IsOptional()
  @IsNumber()
  vigorScore?: number // Added missing field

  @IsOptional()
  @IsString()
  temperature?: string

  @IsOptional()
  @IsString()
  humidity?: string

  @IsOptional()
  @IsString()
  ph?: string

  @IsOptional()
  @IsString()
  ec?: string
}

export class NutrientLogDTO {
  @IsString()
  nutrientName!: string

  @IsString()
  @IsOptional()
  brand?: string

  @IsString()
  dosage!: string

  @IsEnum(NutrientApplicationMethod)
  method!: NutrientApplicationMethod

  @IsBoolean()
  @IsOptional()
  phAdjusted?: boolean

  @IsString()
  @IsOptional()
  ecValue?: string

  @IsBoolean()
  @IsOptional()
  runoffObserved?: boolean
}

export class PestLogDTO {
  @IsEnum(PestType)
  pestType!: PestType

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
  @IsEnum(TrainingTechnique)
  technique!: TrainingTechnique

  @IsEnum(TrainingIntensity)
  @IsOptional()
  intensity?: TrainingIntensity

  @IsOptional()
  @IsString()
  description?: string
}

export class TreatmentLogDTO {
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

  @IsEnum(PlantGrowthLogType)
  type!: PlantGrowthLogType

  @IsEnum(PlantPhase)
  phase!: PlantPhase

  @IsOptional()
  @IsString()
  notes?: string

  /* -------------------- MEASUREMENT -------------------- */

  @ValidateIf(
    (dto: CreatePlantGrowthLogDTO) =>
      dto.type === PlantGrowthLogType.MEASUREMENT,
  )
  @ValidateNested()
  @Type(() => MeasurementLogDTO)
  measurementLog?: MeasurementLogDTO

  /* -------------------- NUTRIENTS -------------------- */

  @ValidateIf(
    (dto: CreatePlantGrowthLogDTO) => dto.type === PlantGrowthLogType.NUTRIENTS,
  )
  @ValidateNested()
  @Type(() => NutrientLogDTO)
  nutrientLog?: NutrientLogDTO

  /* -------------------- PEST -------------------- */

  @ValidateIf(
    (dto: CreatePlantGrowthLogDTO) =>
      dto.type === PlantGrowthLogType.PEST_ISSUE,
  )
  @ValidateNested()
  @Type(() => PestLogDTO)
  pestLog?: PestLogDTO

  /* -------------------- TRAINING -------------------- */

  @ValidateIf(
    (dto: CreatePlantGrowthLogDTO) => dto.type === PlantGrowthLogType.TRAINING,
  )
  @ValidateNested()
  @Type(() => TrainingLogDTO)
  trainingLog?: TrainingLogDTO

  /* -------------------- SPECIAL TREATMENT -------------------- */

  @ValidateIf(
    (dto: CreatePlantGrowthLogDTO) =>
      dto.type === PlantGrowthLogType.SPECIAL_TREATMENT,
  )
  @ValidateNested()
  @Type(() => TreatmentLogDTO)
  treatmentLog?: TreatmentLogDTO
}
