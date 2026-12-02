import { SeedWithStrain } from '../repository/seeds.repository.types'

export class SeedItemDTO {
  id: string
  name: string
  nombreCultivar: string
  strainId: string
  strainName: string
  country: string
  harvestYear?: number
  daysTillHarvest?: number
  germinatedCount: number
  germinationRate: number | null
  inscriptionCode: string
  flavor: string
  dateAdded: string
  createdAt: string
  totalSeeds: number

  static fromEntity(this: void, entity: SeedWithStrain): SeedItemDTO {
    const germinatedCount = entity._count?.plants ?? 0
    const germinationRate =
      entity.totalSeeds > 0
        ? Number(((germinatedCount / entity.totalSeeds) * 100).toFixed(2))
        : null

    return {
      id: entity.id,
      name: entity.name,
      nombreCultivar: entity.nombreCultivar,
      strainId: entity.strain.id,
      strainName: entity.strain.name,
      country: entity.country,
      harvestYear: entity.harvestYear ?? undefined,
      daysTillHarvest: entity.daysTillHarvest ?? undefined,
      germinatedCount,
      germinationRate,
      inscriptionCode: entity.inscriptionCode,
      flavor: entity.flavor,
      dateAdded: entity.dateAdded.toISOString(),
      createdAt: entity.createdAt.toISOString(),
      totalSeeds: entity.totalSeeds,
    }
  }
}
