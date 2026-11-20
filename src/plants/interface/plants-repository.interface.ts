import { Plant, Prisma } from '@prisma/client'
import { PlantFiltersDTO } from '../dto/plant-filter.dto'
import {
  PlantWithMother,
  PlantWithSeedStrainHarvest,
} from '../repository/plants.repository.types'
import { UpdatePlantDTO } from '../dto/update-plant.dto'

export interface IPlantsRepository {
  findAllWithStrainSeedHarvest(
    userId: string,
    filters: PlantFiltersDTO,
  ): Promise<{ data: PlantWithSeedStrainHarvest[]; total: number }>
  findOne(userId: string, id: string): Promise<Plant | null>
  create(data: Prisma.PlantCreateInput): Promise<PlantWithSeedStrainHarvest>
  update(
    userId: string,
    id: string,
    data: UpdatePlantDTO,
  ): Promise<PlantWithSeedStrainHarvest>
  softDelete(userId: string, id: string): Promise<void>
  findByIdWithRelations(
    userId: string,
    id: string,
  ): Promise<PlantWithMother | null>
}
