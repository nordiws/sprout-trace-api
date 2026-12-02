import { Injectable } from '@nestjs/common'
import { HarvestStatus, PlantStatus, Prisma } from '@prisma/client'
import { PrismaService } from 'src/prisma/prisma.service'

export type CompletedHarvestRow = {
  startDate: Date
  endDate: Date | null
  totalYield: Prisma.Decimal | null
}

export type UpcomingPlantRow = {
  id: string
  code: string
  status: PlantStatus
  expectedHarvestDate: Date
  seed: {
    strain: {
      name: string
    }
  }
}

@Injectable()
export class DashboardRepository {
  constructor(private readonly prisma: PrismaService) {}

  async getCounts(userId: string) {
    const [
      strains,
      seeds,
      plants,
      harvests,
      readyToHarvest,
      completedHarvests,
    ] = await this.prisma.$transaction([
      this.prisma.strain.count({ where: { userId, active: true } }),
      this.prisma.seed.count({ where: { userId, active: true } }),
      this.prisma.plant.count({ where: { userId, active: true } }),
      this.prisma.harvest.count({ where: { userId, active: true } }),
      this.prisma.plant.count({
        where: {
          userId,
          active: true,
          status: PlantStatus.READY_TO_HARVEST,
        },
      }),
      this.prisma.harvest.count({
        where: {
          userId,
          active: true,
          status: HarvestStatus.COMPLETED,
        },
      }),
    ])

    return {
      strains,
      seeds,
      plants,
      harvests,
      readyToHarvest,
      completedHarvests,
    }
  }

  async getPlantStatusCounts(userId: string) {
    return this.prisma.plant.groupBy({
      by: ['status'],
      where: { userId, active: true },
      _count: { _all: true },
    })
  }

  findCompletedHarvestsSince(
    userId: string,
    from: Date,
  ): Promise<CompletedHarvestRow[]> {
    return this.prisma.harvest.findMany({
      where: {
        userId,
        active: true,
        status: HarvestStatus.COMPLETED,
        OR: [
          { endDate: { gte: from } },
          { endDate: null, startDate: { gte: from } },
        ],
      },
      select: {
        startDate: true,
        endDate: true,
        totalYield: true,
      },
    })
  }

  findUpcomingPlants(
    userId: string,
    from: Date,
    take: number,
  ): Promise<UpcomingPlantRow[]> {
    return this.prisma.plant.findMany({
      where: {
        userId,
        active: true,
        status: { not: PlantStatus.HARVESTED },
        expectedHarvestDate: { gte: from },
      },
      select: {
        id: true,
        code: true,
        status: true,
        expectedHarvestDate: true,
        seed: {
          select: {
            strain: {
              select: { name: true },
            },
          },
        },
      },
      orderBy: [{ expectedHarvestDate: 'asc' }, { code: 'asc' }],
      take,
    })
  }
}
