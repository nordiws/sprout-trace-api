import { PlantGrowthLogType, Prisma } from '@prisma/client'
import {
  CreateInputOptions,
  PlantGrowthLogBaseDTO,
} from './plant-growth-log-base.dto'
import { IPlantGrowthLogDTO } from '../interface/plant-groth-log.dto.interface'
import { TrainingLogDTO } from './create-plant-growth.dto'

export class TrainingGrowthLogDTO
  extends PlantGrowthLogBaseDTO
  implements IPlantGrowthLogDTO
{
  trainingLog!: TrainingLogDTO

  toPrismaCreateInput(
    options: CreateInputOptions,
  ): Prisma.PlantGrowthLogCreateInput {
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
