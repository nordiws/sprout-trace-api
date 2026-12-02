import { Harvest, HarvestTimeline } from '@prisma/client'
import { PlantWithStrain } from 'src/plants/repository/plants.repository.types'

export type HarvestWithPlants = Harvest & {
  plants: PlantWithStrain[]
  _count?: {
    plants: number
  }
}

export type HarvestWithPlantsStrainsTimeline = HarvestWithPlants & {
  timeline: HarvestTimeline[]
  _count?: {
    plants: number
    timeline: number
  }
}

export type HarvestTimelinePage = {
  data: HarvestTimeline[]
  total: number
}

export type HarvestPlantsPage = {
  data: PlantWithStrain[]
  total: number
}
