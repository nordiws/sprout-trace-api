import { Injectable } from '@nestjs/common'
import { PrismaService } from 'src/prisma/prisma.service'
import { IPlantsGrowthLogRepository } from '../interface/plants-growth-log-repository.interface'
import { PlantGrowthLogType, Prisma } from '@prisma/client'
import { PlantGrowthLogWithDetails } from './plants.repository.types'
import { GrowthLogFilterDTO } from '../dto/growth-log-filter.dto'

const growthLogDetails = {
  measurementLog: true,
  nutrientLog: true,
  pestLog: true,
  trainingLog: true,
  treatmentLog: true,
} as const

export type GrowthLogPage = {
  data: PlantGrowthLogWithDetails[]
  total: number
}

@Injectable()
export class PlantGrowthLogRepository implements IPlantsGrowthLogRepository {
  constructor(private readonly prisma: PrismaService) {}

  addGrowthLog(
    data: Prisma.PlantGrowthLogCreateInput,
  ): Promise<PlantGrowthLogWithDetails> {
    return this.prisma.plantGrowthLog.create({
      data,
      include: growthLogDetails,
    })
  }

  async findTimelineForPlant(
    userId: string,
    plantId: string,
    harvestId: string,
    filters: {
      page?: number
      limit?: number
      type?: PlantGrowthLogType
      from?: string
      to?: string
    } = {},
  ): Promise<GrowthLogPage> {
    const { page = 1, limit = 10, type, from, to } = filters
    const dateFilter: Prisma.DateTimeFilter = {
      ...(from && { gte: new Date(from) }),
      ...(to && { lte: new Date(to) }),
    }

    const where: Prisma.PlantGrowthLogWhereInput = {
      harvestId,
      harvest: { userId, active: true },
      OR: [{ plantId }, { plantId: null }],
      ...(type && { type }),
      ...(Object.keys(dateFilter).length > 0 && { date: dateFilter }),
    }

    const [total, data] = await this.prisma.$transaction([
      this.prisma.plantGrowthLog.count({ where }),
      this.prisma.plantGrowthLog.findMany({
        where,
        include: growthLogDetails,
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ])

    return { data, total }
  }

  async findByHarvest(
    userId: string,
    harvestId: string,
    filters: GrowthLogFilterDTO,
  ): Promise<GrowthLogPage> {
    const { page = 1, limit = 10, type, plantId, from, to } = filters
    const dateFilter: Prisma.DateTimeFilter = {
      ...(from && { gte: new Date(from) }),
      ...(to && { lte: new Date(to) }),
    }

    const where: Prisma.PlantGrowthLogWhereInput = {
      harvestId,
      harvest: { userId, active: true },
      ...(type && { type }),
      ...(plantId && { plantId }),
      ...(Object.keys(dateFilter).length > 0 && { date: dateFilter }),
    }

    const [total, data] = await this.prisma.$transaction([
      this.prisma.plantGrowthLog.count({ where }),
      this.prisma.plantGrowthLog.findMany({
        where,
        include: growthLogDetails,
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ])

    return { data, total }
  }
}
