import { Prisma, Seed } from '@prisma/client'
import { SeedFiltersDTO } from '../dto/seed-filter.dto'
import { SeedWithStrain } from '../repository/seeds.repository.types'

export interface ISeedsRepository {
  findAll(
    userId: string,
    filters: SeedFiltersDTO,
  ): Promise<{ data: SeedWithStrain[]; total: number }>
  findOne(userId: string, id: string): Promise<Seed | null>
  findByIdWithStrain(userId: string, id: string): Promise<SeedWithStrain | null>
  create(data: Prisma.SeedCreateInput): Promise<SeedWithStrain>
  update(
    userId: string,
    id: string,
    data: Prisma.SeedUpdateInput,
  ): Promise<SeedWithStrain>
  softDelete(userId: string, id: string): Promise<void>
  hasActiveDependents(userId: string, id: string): Promise<boolean>
}
