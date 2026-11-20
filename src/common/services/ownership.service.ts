import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from 'src/prisma/prisma.service'

export type OwnedPlantRelations = {
  seedId?: string
  harvestId?: string
  motherPlantId?: string
}

/**
 * Verifies that related records belong to the current user before a
 * create/update operation connects them. This prevents cross-tenant
 * relation injection through client-supplied IDs.
 */
@Injectable()
export class OwnershipService {
  constructor(private readonly prisma: PrismaService) {}

  async assertStrainOwned(userId: string, strainId: string): Promise<void> {
    const strain = await this.prisma.strain.findFirst({
      where: { id: strainId, userId, active: true },
      select: { id: true },
    })

    if (!strain) {
      throw new NotFoundException('Strain not found')
    }
  }

  async assertSeedOwned(userId: string, seedId: string): Promise<void> {
    const seed = await this.prisma.seed.findFirst({
      where: { id: seedId, userId, active: true },
      select: { id: true },
    })

    if (!seed) {
      throw new NotFoundException('Seed not found')
    }
  }

  async assertHarvestOwned(userId: string, harvestId: string): Promise<void> {
    const harvest = await this.prisma.harvest.findFirst({
      where: { id: harvestId, userId, active: true },
      select: { id: true },
    })

    if (!harvest) {
      throw new NotFoundException('Harvest not found')
    }
  }

  async assertPlantOwned(userId: string, plantId: string): Promise<void> {
    const plant = await this.prisma.plant.findFirst({
      where: { id: plantId, userId, active: true },
      select: { id: true },
    })

    if (!plant) {
      throw new NotFoundException('Plant not found')
    }
  }

  async assertPlantRelationsOwned(
    userId: string,
    relations: OwnedPlantRelations,
  ): Promise<void> {
    const checks: Promise<void>[] = []

    if (relations.seedId) {
      checks.push(this.assertSeedOwned(userId, relations.seedId))
    }
    if (relations.harvestId) {
      checks.push(this.assertHarvestOwned(userId, relations.harvestId))
    }
    if (relations.motherPlantId) {
      checks.push(this.assertPlantOwned(userId, relations.motherPlantId))
    }

    await Promise.all(checks)
  }
}
