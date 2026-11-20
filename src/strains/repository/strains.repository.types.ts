import { Harvest, Plant, Seed, Strain } from '@prisma/client'

export type StrainWithPlantsHarvests = Strain & {
  seeds?: Array<
    Seed & {
      plants?: Array<Plant & { harvest?: Harvest | null }>
    }
  >
  harvests?: Harvest[]
}

export type StrainWithActivePlantCount = Strain & {
  seeds: Array<{
    _count: {
      plants: number
    }
  }>
}
