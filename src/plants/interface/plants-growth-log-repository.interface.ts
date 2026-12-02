import { PlantGrowthLogType, Prisma } from '@prisma/client'
import type { GrowthLogPage } from '../repository/plants-growth-log.repository'
import type { PlantGrowthLogWithDetails } from '../repository/plants.repository.types'
import { GrowthLogFilterDTO } from '../dto/growth-log-filter.dto'

export interface IPlantsGrowthLogRepository {
  addGrowthLog(
    data: Prisma.PlantGrowthLogCreateInput,
  ): Promise<PlantGrowthLogWithDetails>
  findTimelineForPlant(
    userId: string,
    plantId: string,
    harvestId: string,
    filters?: {
      page?: number
      limit?: number
      type?: PlantGrowthLogType
      from?: string
      to?: string
    },
  ): Promise<GrowthLogPage>
  findByHarvest(
    userId: string,
    harvestId: string,
    filters: GrowthLogFilterDTO,
  ): Promise<GrowthLogPage>
}
