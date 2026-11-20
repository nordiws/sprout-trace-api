import { Injectable } from '@nestjs/common'
import { PlantPropagationType, Prisma, Seed } from '@prisma/client'
import { SeedFiltersDTO } from '../dto/seed-filter.dto'
import { ISeedsRepository } from '../interface/seeds-repository.interface'
import { SeedWithStrain } from './seeds.repository.types'
import { PrismaService } from 'src/prisma/prisma.service'

const seedInclude = {
  strain: true,
  _count: {
    select: {
      plants: {
        where: {
          active: true,
          propagationType: PlantPropagationType.SEED,
        },
      },
    },
  },
} as const

@Injectable()
export class SeedsRepository implements ISeedsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    userId: string,
    filters: SeedFiltersDTO,
  ): Promise<{ data: SeedWithStrain[]; total: number }> {
    const {
      page = 1,
      limit = 10,
      search,
      strainId,
      country,
      harvestYear,
    } = filters

    const where: Prisma.SeedWhereInput = {
      userId,
      active: true,
      ...(strainId && { strainId }),
      ...(country && {
        country: {
          contains: country,
          mode: 'insensitive',
        },
      }),
      ...(harvestYear !== undefined && { harvestYear }),
      ...(search && {
        OR: [
          {
            name: {
              contains: search,
              mode: 'insensitive',
            },
          },
          {
            nombreCultivar: {
              contains: search,
              mode: 'insensitive',
            },
          },
          {
            country: {
              contains: search,
              mode: 'insensitive',
            },
          },
          {
            code: {
              contains: search,
              mode: 'insensitive',
            },
          },
        ],
      }),
    }

    const [total, data] = await this.prisma.$transaction([
      this.prisma.seed.count({ where }),
      this.prisma.seed.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: {
          createdAt: 'desc',
        },
        include: seedInclude,
      }),
    ])
    return { total, data }
  }

  findOne(userId: string, id: string): Promise<Seed | null> {
    return this.prisma.seed.findFirst({
      where: {
        id,
        userId,
        active: true,
      },
    })
  }

  create(data: Prisma.SeedCreateInput): Promise<SeedWithStrain> {
    return this.prisma.seed.create({
      data,
      include: seedInclude,
    })
  }

  update(
    userId: string,
    id: string,
    data: Prisma.SeedUpdateInput,
  ): Promise<SeedWithStrain> {
    return this.prisma.seed.update({
      where: {
        id,
        userId,
        active: true,
      },
      data,
      include: seedInclude,
    })
  }

  async softDelete(userId: string, id: string): Promise<void> {
    await this.prisma.seed.update({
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

  findByIdWithStrain(
    userId: string,
    id: string,
  ): Promise<SeedWithStrain | null> {
    return this.prisma.seed.findUnique({
      where: { id, userId, active: true },
      include: seedInclude,
    })
  }

  async hasActiveDependents(userId: string, id: string): Promise<boolean> {
    const plants = await this.prisma.plant.count({
      where: { userId, seedId: id, active: true },
    })

    return plants > 0
  }
}
