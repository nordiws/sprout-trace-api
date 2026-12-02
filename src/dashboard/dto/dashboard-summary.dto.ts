import { PlantStatus } from '@prisma/client'
import { ApiProperty } from '@nestjs/swagger'

export class DashboardCountsDTO {
  @ApiProperty({ example: 12 })
  strains: number

  @ApiProperty({ example: 30 })
  seeds: number

  @ApiProperty({ example: 40 })
  plants: number

  @ApiProperty({ example: 8 })
  harvests: number

  @ApiProperty({ example: 3 })
  readyToHarvest: number

  @ApiProperty({ example: 5 })
  completedHarvests: number
}

export class PlantStatusCountsDTO {
  @ApiProperty({ example: 1 })
  SEEDLING: number

  @ApiProperty({ example: 20 })
  VEGETATIVE: number

  @ApiProperty({ example: 10 })
  FLOWERING: number

  @ApiProperty({ example: 3 })
  READY_TO_HARVEST: number

  @ApiProperty({ example: 6 })
  HARVESTED: number
}

export class MonthlyHarvestsDTO {
  @ApiProperty({ example: '2026-07' })
  month: string

  @ApiProperty({ example: 2 })
  count: number

  @ApiProperty({ example: 120.5 })
  yieldTotal: number
}

export class UpcomingPlantDTO {
  @ApiProperty({ example: 'uuid' })
  id: string

  @ApiProperty({ example: 'PL-000123' })
  code: string

  @ApiProperty({ enum: PlantStatus })
  status: PlantStatus

  @ApiProperty({ example: 'Blue Dream' })
  strainName: string

  @ApiProperty({ example: '2026-12-10' })
  expectedHarvestDate: string
}

export class DashboardSummaryDTO {
  counts: DashboardCountsDTO
  plantStatusCounts: PlantStatusCountsDTO
  monthlyHarvests: MonthlyHarvestsDTO[]
  upcomingPlants: UpcomingPlantDTO[]
}
