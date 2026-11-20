import { Prisma, Strain } from '@prisma/client'
import { StrainFiltersDTO } from '../dto/strain-filter.dto'
import {
  StrainWithActivePlantCount,
  StrainWithPlantsHarvests,
} from '../repository/strains.repository.types'

export interface IStrainsRepository {
  findAll(
    userId: string,
    filters: StrainFiltersDTO,
  ): Promise<{ data: StrainWithActivePlantCount[]; total: number }>
  findOne(userId: string, id: string): Promise<Strain | null>
  findByName(userId: string, name: string): Promise<Strain | null>
  findByIdWithPlants(
    userId: string,
    id: string,
  ): Promise<StrainWithPlantsHarvests | null>
  hasActiveDependents(userId: string, id: string): Promise<boolean>
  create(data: Prisma.StrainCreateInput): Promise<Strain>
  update(
    userId: string,
    id: string,
    data: Prisma.StrainUpdateInput,
  ): Promise<Strain>
  restore(
    userId: string,
    id: string,
    data: Prisma.StrainUpdateInput,
  ): Promise<Strain>
  softDelete(userId: string, id: string): Promise<void>
}
