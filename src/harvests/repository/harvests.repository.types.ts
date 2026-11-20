import { Harvest, HarvestTimeline } from '@prisma/client'
import { PlantWithStrain } from 'src/plants/repository/plants.repository.types'

export type HarvestWithPlants = Harvest & {
  plants: PlantWithStrain[]
}

export type HarvestWithPlantsStrainsTimeline = HarvestWithPlants & {
  timeline: HarvestTimeline[]
  _count?: {
    plants: number
    timeline: number
  }
}
