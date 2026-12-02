import { Injectable } from '@nestjs/common'
import { IHarvestsRepository } from '../interface/harvests-repository.interface'
import { Harvest, Prisma } from '@prisma/client'
import { PrismaService } from 'src/prisma/prisma.service'
import { HarvestFiltersDTO } from '../dto/harvest-filter.dto'
import {
  HarvestTimelinePage,
  HarvestWithPlants,
  HarvestWithPlantsStrainsTimeline,
} from './harvests.repository.types'
import { PlantWithStrain } from 'src/plants/repository/plants.repository.types'
import { HarvestPlantsQueryDTO } from '../dto/harvest-plants-query.dto'
import { HarvestTimelineQueryDTO } from '../dto/harvest-timeline-query.dto'
import {
  DEFAULT_HARVEST_PLANTS_LIMIT,
  DEFAULT_HARVEST_TIMELINE_LIMIT,
  HarvestDetailsQueryDTO,
} from '../dto/harvest-details-query.dto'

const harvestPlantInclude = {
  seed: {
    include: {
      strain: true,
    },
  },
  harvest: true,
} as const

@Injectable()
export class HarvestsRepository implements IHarvestsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    userId: string,
    filters: HarvestFiltersDTO,
  ): Promise<{ data: HarvestWithPlants[]; total: number }> {
    const { page = 1, limit = 10, status, harvestType, search } = filters

    const where: Prisma.HarvestWhereInput = {
      userId,
      active: true,

      ...(status && { status }),
      ...(harvestType && { harvestType }),

      ...(search && {
        OR: [
          {
            name: {
              contains: search,
              mode: 'insensitive',
            },
          },
          {
            notes: {
              contains: search,
              mode: 'insensitive',
            },
          },
        ],
      }),
    }

    const [total, data] = await this.prisma.$transaction([
      this.prisma.harvest.count({ where }),

      this.prisma.harvest.findMany({
        where,
        include: {
          plants: {
            where: { active: true },
            include: harvestPlantInclude,
          },
          _count: {
            select: {
              plants: { where: { active: true } },
            },
          },
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: {
          createdAt: 'desc',
        },
      }),
    ])

    return { data, total }
  }

  findOne(userId: string, id: string): Promise<Harvest | null> {
    return this.prisma.harvest.findFirst({
      where: {
        id,
        userId,
        active: true,
      },
    })
  }

  findByIdWithPlantsStrainsTimeline(
    userId: string,
    id: string,
    filters: HarvestDetailsQueryDTO = {},
  ): Promise<HarvestWithPlantsStrainsTimeline | null> {
    return this.prisma.harvest.findFirst({
      where: {
        id,
        userId,
        active: true,
      },
      include: this.detailsInclude(filters),
    })
  }

  async getPlantYieldTotal(
    userId: string,
    harvestId: string,
  ): Promise<number | null> {
    const result = await this.prisma.plant.aggregate({
      where: { userId, harvestId, active: true },
      _sum: { dryWeight: true },
    })

    return result._sum.dryWeight?.toNumber() ?? null
  }

  create(
    data: Prisma.HarvestCreateInput,
  ): Promise<HarvestWithPlantsStrainsTimeline> {
    return this.prisma.harvest.create({
      data,
      include: this.detailsInclude(),
    })
  }

  update(
    userId: string,
    id: string,
    data: Prisma.HarvestUpdateInput,
  ): Promise<HarvestWithPlantsStrainsTimeline> {
    return this.prisma.harvest.update({
      where: { id, userId, active: true },
      data,
      include: this.detailsInclude(),
    })
  }

  async softDelete(userId: string, id: string): Promise<void> {
    await this.prisma.harvest.update({
      where: { id, userId, active: true },
      data: { active: false },
    })
  }

  async findPlants(
    userId: string,
    harvestId: string,
    filters: HarvestPlantsQueryDTO,
  ): Promise<{ data: PlantWithStrain[]; total: number }> {
    const { page = 1, limit = 10 } = filters
    const where: Prisma.PlantWhereInput = {
      harvestId,
      userId,
      active: true,
      harvest: { userId, active: true },
    }

    const [total, data] = await this.prisma.$transaction([
      this.prisma.plant.count({ where }),
      this.prisma.plant.findMany({
        where,
        include: harvestPlantInclude,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ])

    return { data, total }
  }

  async findTimeline(
    userId: string,
    harvestId: string,
    filters: HarvestTimelineQueryDTO,
  ): Promise<HarvestTimelinePage> {
    const { page = 1, limit = 10, from, to } = filters
    const dateFilter: Prisma.DateTimeFilter = {
      ...(from && { gte: new Date(from) }),
      ...(to && { lte: new Date(to) }),
    }
    const where: Prisma.HarvestTimelineWhereInput = {
      harvestId,
      harvest: { userId, active: true },
      ...(Object.keys(dateFilter).length > 0 && { date: dateFilter }),
    }

    const [total, data] = await this.prisma.$transaction([
      this.prisma.harvestTimeline.count({ where }),
      this.prisma.harvestTimeline.findMany({
        where,
        orderBy: { date: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ])

    return { data, total }
  }

  async hasActiveDependents(userId: string, id: string): Promise<boolean> {
    const plants = await this.prisma.plant.count({
      where: { userId, harvestId: id, active: true },
    })

    return plants > 0
  }

  private detailsInclude(filters: HarvestDetailsQueryDTO = {}) {
    const {
      plantsPage = 1,
      plantsLimit = DEFAULT_HARVEST_PLANTS_LIMIT,
      timelinePage = 1,
      timelineLimit = DEFAULT_HARVEST_TIMELINE_LIMIT,
      timelineFrom,
      timelineTo,
    } = filters

    const dateFilter: Prisma.DateTimeFilter = {
      ...(timelineFrom && { gte: new Date(timelineFrom) }),
      ...(timelineTo && { lte: new Date(timelineTo) }),
    }
    const timelineWhere: Prisma.HarvestTimelineWhereInput =
      Object.keys(dateFilter).length > 0 ? { date: dateFilter } : {}

    return {
      plants: {
        where: { active: true },
        include: harvestPlantInclude,
        orderBy: { createdAt: 'desc' },
        skip: (plantsPage - 1) * plantsLimit,
        take: plantsLimit,
      },
      timeline: {
        where: timelineWhere,
        orderBy: { date: 'asc' },
        skip: (timelinePage - 1) * timelineLimit,
        take: timelineLimit,
      },
      _count: {
        select: {
          plants: { where: { active: true } },
          timeline: { where: timelineWhere },
        },
      },
    } satisfies Prisma.HarvestInclude
  }
}
