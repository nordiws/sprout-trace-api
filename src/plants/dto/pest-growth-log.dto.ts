import {
  Prisma,
  PestSeverity,
  PestType,
  PlantGrowthLogType,
} from '@prisma/client'
import {
  CreateInputOptions,
  PlantGrowthLogBaseDTO,
} from './plant-growth-log-base.dto'
import { IPlantGrowthLogDTO } from '../interface/plant-groth-log.dto.interface'

export class PestGrowthLogDTO
  extends PlantGrowthLogBaseDTO
  implements IPlantGrowthLogDTO
{
  pestLog!: {
    pestType: PestType
    severity: PestSeverity
    affectedArea?: string
    symptoms: string
    actionTaken?: string
    resolved?: boolean
  }

  toPrismaCreateInput(options: CreateInputOptions): Prisma.PlantGrowthLogCreateInput {
    this.assertType(PlantGrowthLogType.PEST_ISSUE)

    return {
      ...this.baseCreateInput(options),
      pestLog: {
        create: {
          ...this.pestLog,
        },
      },
    }
  }

  private assertType(expected: PlantGrowthLogType) {
    if (this.type !== expected) {
      throw new Error(`Invalid type for pest log`)
    }
  }
}
