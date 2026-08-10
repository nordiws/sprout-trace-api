import { Plant, Prisma } from '@prisma/client'
import { PlantFiltersDTO } from '../dto/plant-filter.dto'
import { PlantWithStrainSeedHarvestLogs } from '../repository/plants.repository.types'
import { UpdatePlantDTO } from '../dto/update-plant.dto'

export interface IPlantsRepository {
  findAllWithStrainAndLogs(
    userId: string,
    filters: PlantFiltersDTO,
  ): Promise<{ data: PlantWithStrainSeedHarvestLogs[]; total: number }>
  findOne(userId: string, id: string): Promise<Plant | null>
  create(data: Prisma.PlantCreateInput): Promise<PlantWithStrainSeedHarvestLogs>
  update(
    userId: string,
    id: string,
    data: UpdatePlantDTO,
  ): Promise<PlantWithStrainSeedHarvestLogs>
  softDelete(userId: string, id: string): Promise<void>
  findByIdWithAllLogs(
    userId: string,
    id: string,
  ): Promise<PlantWithStrainSeedHarvestLogs | null>
}
