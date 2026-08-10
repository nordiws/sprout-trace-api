import { PlantGrowthLogType, PlantPhase, Prisma } from '@prisma/client'
import { IPlantGrowthLogDTO } from '../interface/plant-groth-log.dto.interface'

export interface CreateInputOptions {
  harvestId: string
  plantId?: string
}

export abstract class PlantGrowthLogBaseDTO implements IPlantGrowthLogDTO {
  date!: Date | string
  type!: PlantGrowthLogType
  phase!: PlantPhase
  notes?: string

  abstract toPrismaCreateInput(
    options: CreateInputOptions,
  ): Prisma.PlantGrowthLogCreateInput

  protected baseCreateInput(
    options: CreateInputOptions,
  ): Prisma.PlantGrowthLogCreateInput {
    return {
      date: this.date,
      type: this.type,
      phase: this.phase,
      notes: this.notes ?? null,
      harvest: { connect: { id: options.harvestId } },
      ...(options.plantId && { plant: { connect: { id: options.plantId } } }),
    }
  }
}
