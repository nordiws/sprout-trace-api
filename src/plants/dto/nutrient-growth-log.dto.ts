import {
  NutrientApplicationMethod,
  PlantGrowthLogType,
  Prisma,
} from '@prisma/client'
import { PlantGrowthLogBaseDTO } from './plant-growth-log-base.dto'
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

  toPrismaCreateInput(plantId: string): Prisma.PlantGrowthLogCreateInput {
    this.assertType(PlantGrowthLogType.NUTRIENTS)

    return {
      ...this.baseCreateInput(plantId),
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
