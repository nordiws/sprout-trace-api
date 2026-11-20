import {
  NutrientApplicationMethod,
  PestSeverity,
  PestType,
  PlantGrowthLogType,
  PlantPhase,
  TrainingIntensity,
  TrainingTechnique,
  TreatmentType,
} from '@prisma/client'
import { ApiProperty } from '@nestjs/swagger'
import { PlantGrowthLogWithDetails } from '../repository/plants.repository.types'

export type GrowthLogScope = 'PLANT' | 'HARVEST'

export class MeasurementLogResponseDTO {
  id: string
  heightCm?: number
  widthCm?: number
  nodeCount?: number
  leafColor?: string
  vigorScore?: number
  temperature?: number
  humidity?: number
  ph?: number
  ec?: number
  createdAt: string
}

export class NutrientLogResponseDTO {
  id: string
  nutrientName: string
  brand?: string
  dosage: string
  @ApiProperty({ enum: NutrientApplicationMethod })
  method: NutrientApplicationMethod
  phAdjusted?: boolean
  ecValue?: number
  runoffObserved?: boolean
  createdAt: string
}

export class PestLogResponseDTO {
  id: string
  @ApiProperty({ enum: PestType })
  pestType: PestType
  @ApiProperty({ enum: PestSeverity })
  severity: PestSeverity
  affectedArea?: string
  symptoms: string
  actionTaken?: string
  resolved: boolean
  createdAt: string
}

export class TrainingLogResponseDTO {
  id: string
  @ApiProperty({ enum: TrainingTechnique })
  technique: TrainingTechnique
  @ApiProperty({ enum: TrainingIntensity, required: false })
  intensity?: TrainingIntensity
  description?: string
  createdAt: string
}

export class TreatmentLogResponseDTO {
  id: string
  @ApiProperty({ enum: TreatmentType })
  treatmentType: TreatmentType
  productName?: string
  reason: string
  dosage?: string
  appliedBy?: string
  createdAt: string
}

export class PlantGrowthLogDTO {
  id: string
  date: string
  @ApiProperty({ enum: PlantGrowthLogType })
  type: PlantGrowthLogType
  @ApiProperty({ enum: PlantPhase })
  phase: PlantPhase
  notes?: string
  plantId?: string
  harvestId: string
  @ApiProperty({ enum: ['PLANT', 'HARVEST'] })
  scope: GrowthLogScope
  createdAt: string
  measurementLog?: MeasurementLogResponseDTO
  nutrientLog?: NutrientLogResponseDTO
  pestLog?: PestLogResponseDTO
  trainingLog?: TrainingLogResponseDTO
  treatmentLog?: TreatmentLogResponseDTO

  static fromEntity(entity: PlantGrowthLogWithDetails): PlantGrowthLogDTO {
    return {
      id: entity.id,
      date: entity.date.toISOString(),
      type: entity.type,
      phase: entity.phase,
      notes: entity.notes ?? undefined,
      plantId: entity.plantId ?? undefined,
      harvestId: entity.harvestId,
      scope: entity.plantId ? 'PLANT' : 'HARVEST',
      createdAt: entity.createdAt.toISOString(),
      measurementLog: entity.measurementLog
        ? {
            id: entity.measurementLog.id,
            heightCm: entity.measurementLog.heightCm ?? undefined,
            widthCm: entity.measurementLog.widthCm ?? undefined,
            nodeCount: entity.measurementLog.nodeCount ?? undefined,
            leafColor: entity.measurementLog.leafColor ?? undefined,
            vigorScore: entity.measurementLog.vigorScore ?? undefined,
            temperature: entity.measurementLog.temperature?.toNumber(),
            humidity: entity.measurementLog.humidity?.toNumber(),
            ph: entity.measurementLog.ph?.toNumber(),
            ec: entity.measurementLog.ec?.toNumber(),
            createdAt: entity.measurementLog.createdAt.toISOString(),
          }
        : undefined,
      nutrientLog: entity.nutrientLog
        ? {
            id: entity.nutrientLog.id,
            nutrientName: entity.nutrientLog.nutrientName,
            brand: entity.nutrientLog.brand ?? undefined,
            dosage: entity.nutrientLog.dosage,
            method: entity.nutrientLog.method,
            phAdjusted: entity.nutrientLog.phAdjusted ?? undefined,
            ecValue: entity.nutrientLog.ecValue?.toNumber(),
            runoffObserved: entity.nutrientLog.runoffObserved ?? undefined,
            createdAt: entity.nutrientLog.createdAt.toISOString(),
          }
        : undefined,
      pestLog: entity.pestLog
        ? {
            id: entity.pestLog.id,
            pestType: entity.pestLog.pestType,
            severity: entity.pestLog.severity,
            affectedArea: entity.pestLog.affectedArea ?? undefined,
            symptoms: entity.pestLog.symptoms,
            actionTaken: entity.pestLog.actionTaken ?? undefined,
            resolved: entity.pestLog.resolved,
            createdAt: entity.pestLog.createdAt.toISOString(),
          }
        : undefined,
      trainingLog: entity.trainingLog
        ? {
            id: entity.trainingLog.id,
            technique: entity.trainingLog.technique,
            intensity: entity.trainingLog.intensity ?? undefined,
            description: entity.trainingLog.description ?? undefined,
            createdAt: entity.trainingLog.createdAt.toISOString(),
          }
        : undefined,
      treatmentLog: entity.treatmentLog
        ? {
            id: entity.treatmentLog.id,
            treatmentType: entity.treatmentLog.treatmentType,
            productName: entity.treatmentLog.productName ?? undefined,
            reason: entity.treatmentLog.reason,
            dosage: entity.treatmentLog.dosage ?? undefined,
            appliedBy: entity.treatmentLog.appliedBy ?? undefined,
            createdAt: entity.treatmentLog.createdAt.toISOString(),
          }
        : undefined,
    }
  }
}
