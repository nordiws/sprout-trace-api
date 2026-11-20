import { NotFoundException } from '@nestjs/common'
import { OwnershipService } from './ownership.service'

describe('OwnershipService', () => {
  let service: OwnershipService
  const prisma = {
    strain: { findFirst: jest.fn() },
    seed: { findFirst: jest.fn() },
    harvest: { findFirst: jest.fn() },
    plant: { findFirst: jest.fn() },
  }

  beforeEach(() => {
    jest.clearAllMocks()
    service = new OwnershipService(prisma as any)
  })

  it('accepts a strain owned by the user', async () => {
    prisma.strain.findFirst.mockResolvedValue({ id: 'strain-1' })

    await expect(
      service.assertStrainOwned('user-1', 'strain-1'),
    ).resolves.toBeUndefined()

    expect(prisma.strain.findFirst).toHaveBeenCalledWith({
      where: { id: 'strain-1', userId: 'user-1', active: true },
      select: { id: true },
    })
  })

  it('rejects a strain owned by another user', async () => {
    prisma.strain.findFirst.mockResolvedValue(null)

    await expect(
      service.assertStrainOwned('user-1', 'strain-1'),
    ).rejects.toThrow(NotFoundException)
  })

  it('checks every provided plant relation', async () => {
    prisma.seed.findFirst.mockResolvedValue({ id: 'seed-1' })
    prisma.harvest.findFirst.mockResolvedValue({ id: 'harvest-1' })
    prisma.plant.findFirst.mockResolvedValue({ id: 'mother-1' })

    await service.assertPlantRelationsOwned('user-1', {
      seedId: 'seed-1',
      harvestId: 'harvest-1',
      motherPlantId: 'mother-1',
    })

    expect(prisma.seed.findFirst).toHaveBeenCalledTimes(1)
    expect(prisma.harvest.findFirst).toHaveBeenCalledTimes(1)
    expect(prisma.plant.findFirst).toHaveBeenCalledTimes(1)
  })

  it('skips relations that were not provided', async () => {
    await service.assertPlantRelationsOwned('user-1', {})

    expect(prisma.strain.findFirst).not.toHaveBeenCalled()
    expect(prisma.seed.findFirst).not.toHaveBeenCalled()
    expect(prisma.harvest.findFirst).not.toHaveBeenCalled()
    expect(prisma.plant.findFirst).not.toHaveBeenCalled()
  })
})
