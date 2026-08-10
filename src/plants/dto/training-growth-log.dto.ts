import {
  PlantGrowthLogType,
  TrainingIntensity,
  TrainingTechnique,
  Prisma,
} from '@prisma/client'
import {
  CreateInputOptions,
  PlantGrowthLogBaseDTO,
} from './plant-growth-log-base.dto'
import { IPlantGrowthLogDTO } from '../interface/plant-groth-log.dto.interface'

export class TrainingGrowthLogDTO
  extends PlantGrowthLogBaseDTO
  implements IPlantGrowthLogDTO
{
  trainingLog!: {
    technique: TrainingTechnique
    intensity?: TrainingIntensity
    description?: string
  }

  toPrismaCreateInput(options: CreateInputOptions): Prisma.PlantGrowthLogCreateInput {
    this.assertType(PlantGrowthLogType.TRAINING)

    return {
      ...this.baseCreateInput(options),
      trainingLog: {
        create: {
          ...this.trainingLog,
        },
      },
    }
  }

  private assertType(expected: PlantGrowthLogType) {
    if (this.type !== expected) {
      throw new Error(`Invalid type for training log`)
    }
  }
}
