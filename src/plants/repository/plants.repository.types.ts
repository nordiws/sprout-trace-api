import {
  GrowthMeasurementLog,
  Harvest,
  NutrientLog,
  PestLog,
  Plant,
  PlantGrowthLog,
  Seed,
  Strain,
  TrainingLog,
  TreatmentLog,
} from '@prisma/client'

/** A plant with its mandatory seed batch and derived strain. */
export type PlantWithSeedStrain = Plant & {
  seed: Seed & {
    strain: Strain
  }
}

/** A plant with the seed batch, derived strain, and harvest group. */
export type PlantWithSeedStrainHarvest = PlantWithSeedStrain & {
  harvest: Harvest
}

export type PlantWithMother = PlantWithSeedStrainHarvest & {
  motherPlant?: { id: string; code: string } | null
}

export type PlantGrowthLogWithDetails = PlantGrowthLog & {
  measurementLog: GrowthMeasurementLog | null
  nutrientLog: NutrientLog | null
  pestLog: PestLog | null
  trainingLog: TrainingLog | null
  treatmentLog: TreatmentLog | null
}

// Backwards-compatible aliases used by existing response mappers.
export type PlantWithStrain = PlantWithSeedStrainHarvest
export type PlantWithStrainSeedHarvest = PlantWithSeedStrainHarvest
export type PlantWithStrainSeedHarvestLogs = PlantWithSeedStrainHarvest & {
  growthLogs: PlantGrowthLogWithDetails[]
  _count?: {
    growthLogs: number
  }
}
