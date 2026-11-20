import { Injectable } from '@nestjs/common'
import { PrismaService } from 'src/prisma/prisma.service'
import { IStrainsRepository } from '../interface/strains-repository.interface'
import { Prisma, Strain } from '@prisma/client'
import { StrainFiltersDTO } from '../dto/strain-filter.dto'
import {
  StrainWithActivePlantCount,
  StrainWithPlantsHarvests,
} from './strains.repository.types'

@Injectable()
export class StrainsRepository implements IStrainsRepository {
  constructor(private readonly prisma: PrismaService) {}
  async findAll(
    userId: string,
    filters: StrainFiltersDTO,
  ): Promise<{ data: StrainWithActivePlantCount[]; total: number }> {
    const { page = 1, limit = 10, type, search } = filters

    const where: Prisma.StrainWhereInput = {
      userId,
      active: true,
      ...(type && { type }),
      ...(search && {
        OR: [
          {
            name: {
              contains: search,
              mode: 'insensitive',
            },
          },
          {
            description: {
              contains: search,
              mode: 'insensitive',
            },
          },
        ],
      }),
    }

    const [total, data] = await this.prisma.$transaction([
      this.prisma.strain.count({ where }),
      this.prisma.strain.findMany({
        where,
        include: {
          seeds: {
            where: { active: true },
            select: {
              _count: {
                select: {
                  plants: {
                    where: { active: true },
                  },
                },
              },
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

    return { total, data }
  }

  findOne(userId: string, id: string): Promise<Strain | null> {
    return this.prisma.strain.findFirst({
      where: {
        id,
        userId,
        active: true,
      },
    })
  }

  findByName(userId: string, name: string): Promise<Strain | null> {
    return this.prisma.strain.findFirst({
      where: {
        userId,
        name,
      },
    })
  }

  create(data: Prisma.StrainCreateInput): Promise<Strain> {
    return this.prisma.strain.create({
      data,
    })
  }

  update(
    userId: string,
    id: string,
    data: Prisma.StrainUpdateInput,
  ): Promise<Strain> {
    return this.prisma.strain.update({
      where: {
        id,
        userId,
        active: true,
      },
      data,
    })
  }

  restore(
    userId: string,
    id: string,
    data: Prisma.StrainUpdateInput,
  ): Promise<Strain> {
    return this.prisma.strain.update({
      where: {
        id,
        userId,
      },
      data: {
        ...data,
        active: true,
      },
    })
  }

  async softDelete(userId: string, id: string): Promise<void> {
    await this.prisma.strain.update({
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

  findByIdWithPlants(
    userId: string,
    id: string,
  ): Promise<StrainWithPlantsHarvests | null> {
    return this.prisma.strain.findFirst({
      where: {
        id,
        userId,
        active: true,
      },
      include: {
        seeds: {
          where: {
            active: true,
          },
          include: {
            plants: {
              where: {
                active: true,
              },
              include: {
                harvest: true,
              },
            },
          },
        },
      },
    })
  }

  async hasActiveDependents(userId: string, id: string): Promise<boolean> {
    const [plants, seeds] = await this.prisma.$transaction([
      this.prisma.plant.count({
        where: {
          userId,
          active: true,
          seed: {
            strainId: id,
          },
        },
      }),
      this.prisma.seed.count({
        where: { userId, strainId: id, active: true },
      }),
    ])

    return plants + seeds > 0
  }
}
