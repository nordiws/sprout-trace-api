import { Injectable } from '@nestjs/common'
import { Plant, Prisma } from '@prisma/client'
import { IPlantsRepository } from '../interface/plants-repository.interface'
import { PlantFiltersDTO } from '../dto/plant-filter.dto'
import { PrismaService } from 'src/prisma/prisma.service'
import {
  PlantWithMother,
  PlantWithSeedStrainHarvest,
} from './plants.repository.types'
import { UpdatePlantDTO } from '../dto/update-plant.dto'

const plantRelations = {
  seed: {
    include: {
      strain: true,
    },
  },
  harvest: true,
} as const

const plantDetailsRelations = {
  ...plantRelations,
  motherPlant: {
    select: {
      id: true,
      code: true,
    },
  },
} as const

@Injectable()
export class PlantsRepository implements IPlantsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAllWithStrainSeedHarvest(
    userId: string,
    filters: PlantFiltersDTO,
  ): Promise<{ data: PlantWithSeedStrainHarvest[]; total: number }> {
    const {
      page = 1,
      limit = 10,
      status,
      health,
      propagationType,
      strainId,
      harvestId,
      search,
    } = filters

    const where: Prisma.PlantWhereInput = {
      userId,
      active: true,
      ...(status && { status }),
      ...(health && { health }),
      ...(propagationType && { propagationType }),
      ...(strainId && { seed: { strainId } }),
      ...(harvestId && { harvestId }),
      ...(search && {
        OR: [
          {
            code: {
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
          {
            location: {
              contains: search,
              mode: 'insensitive',
            },
          },
        ],
      }),
    }

    const [total, data] = await this.prisma.$transaction([
      this.prisma.plant.count({ where }),
      this.prisma.plant.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: {
          createdAt: 'desc',
        },
        include: plantRelations,
      }),
    ])

    return { total, data }
  }

  findOne(userId: string, id: string): Promise<Plant | null> {
    return this.prisma.plant.findFirst({
      where: {
        id,
        userId,
        active: true,
      },
    })
  }

  create(data: Prisma.PlantCreateInput): Promise<PlantWithSeedStrainHarvest> {
    return this.prisma.plant.create({
      data,
      include: plantRelations,
    })
  }

  async update(
    userId: string,
    id: string,
    data: UpdatePlantDTO,
  ): Promise<PlantWithSeedStrainHarvest> {
    return this.prisma.plant.update({
      where: {
        id,
        userId,
        active: true,
      },
      include: plantRelations,
      data: {
        location: data.location,
        notes: data.notes,
        imageUrl: data.imageUrl,
        imagePublicId: data.imagePublicId,
        status: data.status,
        health: data.health,
        heightCm: data.heightCm,
        lightCycle: data.lightCycle,
        potSize: data.potSize,

        // Prisma needs Date objects, not strings.
        plantedDate: data.plantedDate ? new Date(data.plantedDate) : undefined,
        floweringDate:
          data.floweringDate === undefined
            ? undefined
            : data.floweringDate
              ? new Date(data.floweringDate)
              : null,
        expectedHarvestDate: data.expectedHarvestDate
          ? new Date(data.expectedHarvestDate)
          : undefined,
        expectedFloweringDate:
          data.expectedFloweringDate === undefined
            ? undefined
            : data.expectedFloweringDate
              ? new Date(data.expectedFloweringDate)
              : null,

        wetWeight: data.wetWeight,
        dryWeight: data.dryWeight,
        quality: data.quality,
        ph: data.ph,
        ec: data.ec,
        temperature: data.temperature,
        humidity: data.humidity,
        nutrients: data.nutrients,
        training: data.training,
        lastWateredAt:
          data.lastWateredAt === undefined
            ? undefined
            : data.lastWateredAt
              ? new Date(data.lastWateredAt)
              : null,
        nextWateringAt:
          data.nextWateringAt === undefined
            ? undefined
            : data.nextWateringAt
              ? new Date(data.nextWateringAt)
              : null,
      },
    })
  }

  async softDelete(userId: string, id: string): Promise<void> {
    await this.prisma.plant.update({
      where: {
        id,
        userId,
        active: true,
      },
      data: {
        active: false,
      },
    })
  }

  findByIdWithRelations(
    userId: string,
    id: string,
  ): Promise<PlantWithMother | null> {
    return this.prisma.plant.findFirst({
      where: { id, userId, active: true },
      include: plantDetailsRelations,
    })
  }
}
