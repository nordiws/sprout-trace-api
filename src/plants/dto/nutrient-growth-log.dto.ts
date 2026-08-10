import {
  NutrientApplicationMethod,
  PlantGrowthLogType,
  Prisma,
} from '@prisma/client'
import {
  CreateInputOptions,
  PlantGrowthLogBaseDTO,
} from './plant-growth-log-base.dto'
import { IPlantGrowthLogDTO } from '../interface/plant-groth-log.dto.interface'

export class NutrientGrowthLogDTO
  extends PlantGrowthLogBaseDTO
  implements IPlantGrowthLogDTO
{
  nutrientLog!: {
    nutrientName: string
    brand?: string
    dosage: string
    method: NutrientApplicationMethod
    phAdjusted?: boolean
    ecValue?: string
    runoffObserved?: boolean
  }

  toPrismaCreateInput(options: CreateInputOptions): Prisma.PlantGrowthLogCreateInput {
    this.assertType(PlantGrowthLogType.NUTRIENTS)

    return {
      ...this.baseCreateInput(options),
      nutrientLog: {
        create: {
          ...this.nutrientLog,
        },
      },
    }
  }

  private assertType(expected: PlantGrowthLogType) {
    if (this.type !== expected) {
      throw new Error(`Invalid type for nutrient log`)
    }
  }
}
