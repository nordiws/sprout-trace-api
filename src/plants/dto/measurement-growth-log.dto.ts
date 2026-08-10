import { IPlantGrowthLogDTO } from '../interface/plant-groth-log.dto.interface'
import {
  PlantGrowthLogBaseDTO,
  CreateInputOptions,
} from './plant-growth-log-base.dto' // This import now works
import { PlantGrowthLogType, Prisma } from '@prisma/client'

export class MeasurementGrowthLogDTO
  extends PlantGrowthLogBaseDTO
  implements IPlantGrowthLogDTO
{
  measurementLog!: {
    heightCm?: number
    widthCm?: number
    nodeCount?: number
    leafColor?: string
    vigorScore?: number
    temperature?: string
    humidity?: string
    ph?: string
    ec?: string
  }

  toPrismaCreateInput(options: CreateInputOptions): Prisma.PlantGrowthLogCreateInput { // Already correct, no change needed here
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
