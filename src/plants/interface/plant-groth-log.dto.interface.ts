import { Prisma } from '@prisma/client'
import { CreateInputOptions } from '../dto/plant-growth-log-base.dto'

export interface IPlantGrowthLogDTO {
  toPrismaCreateInput(
    options: CreateInputOptions,
  ): Prisma.PlantGrowthLogCreateInput
}
