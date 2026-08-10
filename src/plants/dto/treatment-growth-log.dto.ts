import { PlantGrowthLogType, Prisma, TreatmentType } from '@prisma/client'
import {
  CreateInputOptions,
  PlantGrowthLogBaseDTO,
} from './plant-growth-log-base.dto'
import { IPlantGrowthLogDTO } from '../interface/plant-groth-log.dto.interface'

export class TreatmentGrowthLogDTO
  extends PlantGrowthLogBaseDTO
  implements IPlantGrowthLogDTO
{
  treatmentLog!: {
    treatmentType: TreatmentType
    reason: string
    productName?: string
    dosage?: string
    appliedBy?: string
  }

  toPrismaCreateInput(options: CreateInputOptions): Prisma.PlantGrowthLogCreateInput {
    this.assertType(PlantGrowthLogType.SPECIAL_TREATMENT)

    return {
      ...this.baseCreateInput(options),
      treatmentLog: {
        create: this.treatmentLog,
      },
    }
  }

  private assertType(expected: PlantGrowthLogType) {
    if (this.type !== expected) {
      throw new Error(`Invalid type for treatment log`)
    }
  }
}
