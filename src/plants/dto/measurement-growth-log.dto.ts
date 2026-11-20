import { IPlantGrowthLogDTO } from '../interface/plant-groth-log.dto.interface'
import {
  PlantGrowthLogBaseDTO,
  CreateInputOptions,
} from './plant-growth-log-base.dto'
import { PlantGrowthLogType, Prisma } from '@prisma/client'
import { MeasurementLogDTO } from './create-plant-growth.dto'

export class MeasurementGrowthLogDTO
  extends PlantGrowthLogBaseDTO
  implements IPlantGrowthLogDTO
{
  measurementLog!: MeasurementLogDTO

  toPrismaCreateInput(
    options: CreateInputOptions,
  ): Prisma.PlantGrowthLogCreateInput {
    // Already correct, no change needed here
    this.assertType('MEASUREMENT')

    return {
      ...this.baseCreateInput(options), // Already correct, no change needed here
      measurementLog: {
        create: {
          ...this.measurementLog,
        },
      },
    }
  }

  private assertType(expected: PlantGrowthLogType) {
    if (this.type !== expected) {
      throw new Error(`Invalid type for measurement log`)
    }
  }
}
