import { Harvest, Prisma } from '@prisma/client'
import { HarvestFiltersDTO } from '../dto/harvest-filter.dto'
import {
  HarvestPlantsPage,
  HarvestTimelinePage,
  HarvestWithPlants,
  HarvestWithPlantsStrainsTimeline,
} from '../repository/harvests.repository.types'
import { HarvestDetailsQueryDTO } from '../dto/harvest-details-query.dto'
import { HarvestPlantsQueryDTO } from '../dto/harvest-plants-query.dto'
import { HarvestTimelineQueryDTO } from '../dto/harvest-timeline-query.dto'

export interface IHarvestsRepository {
  findAll(
    userId: string,
    filters: HarvestFiltersDTO,
  ): Promise<{ data: HarvestWithPlants[]; total: number }>
  findOne(userId: string, id: string): Promise<Harvest | null>
  findByIdWithPlantsStrainsTimeline(
    userId: string,
    id: string,
    filters?: HarvestDetailsQueryDTO,
  ): Promise<HarvestWithPlantsStrainsTimeline | null>
  getPlantYieldTotal(userId: string, harvestId: string): Promise<number | null>
  create(
    data: Prisma.HarvestCreateInput,
  ): Promise<HarvestWithPlantsStrainsTimeline>
  update(
    userId: string,
    id: string,
    data: Prisma.HarvestUpdateInput,
  ): Promise<HarvestWithPlantsStrainsTimeline>
  softDelete(userId: string, id: string): Promise<void>
  hasActiveDependents(userId: string, id: string): Promise<boolean>
  findPlants(
    userId: string,
    harvestId: string,
    filters: HarvestPlantsQueryDTO,
  ): Promise<HarvestPlantsPage>
  findTimeline(
    userId: string,
    harvestId: string,
    filters: HarvestTimelineQueryDTO,
  ): Promise<HarvestTimelinePage>
}
