import { Injectable } from '@nestjs/common'
import { PlantStatus } from '@prisma/client'
import {
  DashboardCountsDTO,
  DashboardSummaryDTO,
  MonthlyHarvestsDTO,
  PlantStatusCountsDTO,
  UpcomingPlantDTO,
} from './dto/dashboard-summary.dto'
import {
  DEFAULT_DASHBOARD_MONTHS,
  DEFAULT_UPCOMING_PLANTS_LIMIT,
  DashboardSummaryQueryDTO,
} from './dto/dashboard-summary-query.dto'
import { DashboardRepository } from './dashboard.repository'

@Injectable()
export class DashboardService {
  constructor(private readonly repository: DashboardRepository) {}

  async getSummary(
    userId: string,
    query: DashboardSummaryQueryDTO = {},
  ): Promise<DashboardSummaryDTO> {
    const months = query.months ?? DEFAULT_DASHBOARD_MONTHS
    const upcomingLimit = query.upcomingLimit ?? DEFAULT_UPCOMING_PLANTS_LIMIT
    const now = new Date()
    const firstMonth = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1), 1),
    )
    const today = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    )

    const [counts, statusRows, completedHarvests, upcomingPlants] =
      await Promise.all([
        this.repository.getCounts(userId),
        this.repository.getPlantStatusCounts(userId),
        this.repository.findCompletedHarvestsSince(userId, firstMonth),
        this.repository.findUpcomingPlants(userId, today, upcomingLimit),
      ])

    return {
      counts: counts as DashboardCountsDTO,
      plantStatusCounts: this.toStatusCounts(statusRows),
      monthlyHarvests: this.toMonthlyHarvests(completedHarvests, months, now),
      upcomingPlants: upcomingPlants.map(
        (plant): UpcomingPlantDTO => ({
          id: plant.id,
          code: plant.code,
          status: plant.status,
          strainName: plant.seed.strain.name,
          expectedHarvestDate: plant.expectedHarvestDate.toISOString(),
        }),
      ),
    }
  }

  private toStatusCounts(
    rows: { status: PlantStatus; _count: { _all: number } }[],
  ): PlantStatusCountsDTO {
    const counts = Object.fromEntries(
      Object.values(PlantStatus).map((status) => [status, 0]),
    ) as unknown as PlantStatusCountsDTO

    rows.forEach((row) => {
      counts[row.status] = row._count._all
    })

    return counts
  }

  private toMonthlyHarvests(
    harvests: {
      startDate: Date
      endDate: Date | null
      totalYield: { toNumber(): number } | null
    }[],
    months: number,
    now: Date,
  ): MonthlyHarvestsDTO[] {
    const buckets = new Map<string, MonthlyHarvestsDTO>()

    for (let offset = months - 1; offset >= 0; offset -= 1) {
      const date = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1),
      )
      const month = date.toISOString().slice(0, 7)
      buckets.set(month, { month, count: 0, yieldTotal: 0 })
    }

    harvests.forEach((harvest) => {
      const date = harvest.endDate ?? harvest.startDate
      const bucket = buckets.get(date.toISOString().slice(0, 7))
      if (!bucket) return

      bucket.count += 1
      bucket.yieldTotal = Number(
        (bucket.yieldTotal + (harvest.totalYield?.toNumber() ?? 0)).toFixed(2),
      )
    })

    return [...buckets.values()]
  }
}
