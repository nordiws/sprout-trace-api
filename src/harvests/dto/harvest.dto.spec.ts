import { HarvestStatus, HarvestType, PlantStatus } from '@prisma/client'
import { HarvestDTO } from './harvest.dto'
import type { HarvestWithPlants } from '../repository/harvests.repository.types'

describe('HarvestDTO', () => {
  const harvestId = 'harvest-1'
  const location = 'Tent'
  const plantedDate = '2026-01-01T00:00:00.000Z'

  const plant = (index: number) => ({
    id: `plant-${index}`,
    code: `PL-${String(index).padStart(3, '0')}`,
    status: PlantStatus.VEGETATIVE,
    plantedDate: new Date(plantedDate),
    expectedHarvestDate: new Date('2026-03-01T00:00:00.000Z'),
    health: 'GOOD',
    location,
    propagationType: 'SEED',
    motherPlantId: null,
    seed: {
      id: 'seed-1',
      name: 'Seed A',
      strain: { id: 'strain-1', name: 'Strain A' },
    },
    harvest: { id: harvestId, name: 'Harvest A' },
  })

  it('returns the full plant list plus a bounded preview and count', () => {
    const entity = {
      id: harvestId,
      code: 'HV-001',
      name: 'Harvest A',
      startDate: new Date(plantedDate),
      endDate: null,
      status: HarvestStatus.IN_PROGRESS,
      harvestType: HarvestType.PHOTOPERIOD,
      notes: null,
      totalYield: null,
      plants: [plant(7), plant(1), plant(5), plant(3), plant(6), plant(2)],
      _count: { plants: 6 },
    } as unknown as HarvestWithPlants

    const result = HarvestDTO.fromEntity(entity)

    expect(result.plantCount).toBe(6)
    expect(result.plants).toHaveLength(6)
    expect(result.plantsPreview?.map((preview) => preview.code)).toEqual([
      'PL-001',
      'PL-002',
      'PL-003',
      'PL-005',
      'PL-006',
    ])
  })

  it('falls back to the loaded plant length when no count is present', () => {
    const entity = {
      id: harvestId,
      code: 'HV-001',
      name: 'Harvest A',
      startDate: new Date(plantedDate),
      endDate: null,
      status: HarvestStatus.IN_PROGRESS,
      harvestType: HarvestType.PHOTOPERIOD,
      notes: null,
      totalYield: null,
      plants: [plant(1)],
    } as unknown as HarvestWithPlants

    expect(HarvestDTO.fromEntity(entity).plantCount).toBe(1)
  })
})
