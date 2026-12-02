import {
  PlantGrowthLogType,
  PlantPhase,
  PlantStatus,
  QualityGrade,
} from '@prisma/client'
import { PlantDetailsDTO } from './plant-details.dto'
import type { PlantDetailsEntity } from './plant-details.dto'
import type { PlantGrowthLogWithDetails } from '../repository/plants.repository.types'

describe('PlantDetailsDTO', () => {
  const plantId = 'plant-1'
  const strainId = 'strain-1'
  const plantedDate = '2026-01-01T00:00:00.000Z'
  const logDate = '2026-01-02T00:00:00.000Z'

  it('maps nested growth log dates and details', () => {
    const entity = {
      id: plantId,
      code: 'P001',
      status: PlantStatus.VEGETATIVE,
      plantedDate: new Date(plantedDate),
      expectedHarvestDate: new Date('2026-03-01T00:00:00.000Z'),
      expectedFloweringDate: null,
      floweringDate: null,
      heightCm: 10,
      health: 'HEALTHY',
      location: 'Tent',
      notes: null,
      imageUrl: 'https://example.com/plant.jpg',
      imagePublicId: 'plants/user-1/plant',
      lightCycle: null,
      nutrients: null,
      ph: null,
      ec: null,
      temperature: null,
      humidity: null,
      training: null,
      lastWateredAt: null,
      nextWateringAt: null,
      potSize: null,
      wetWeight: null,
      dryWeight: null,
      quality: QualityGrade.GOOD,
      active: true,
      createdAt: new Date(plantedDate),
      updatedAt: new Date(plantedDate),
      userId: 'user-1',
      seedId: 'seed-1',
      harvestId: 'harvest-1',
      motherPlantId: 'mother-1',
      propagationType: 'CLONE',
      seed: {
        id: 'seed-1',
        name: 'Seed A',
        strain: {
          id: strainId,
          name: 'Strain A',
        },
      },
      harvest: {
        id: 'harvest-1',
        name: 'Harvest A',
      },
      motherPlant: { id: 'mother-1', code: 'M001' },
    } as unknown as PlantDetailsEntity

    const growthLogs = [
      {
        id: 'log-1',
        date: new Date(logDate),
        type: PlantGrowthLogType.MEASUREMENT,
        phase: PlantPhase.VEGETATIVE,
        notes: null,
        plantId,
        harvestId: 'harvest-1',
        createdAt: new Date(logDate),
        measurementLog: {
          id: 'measurement-1',
          heightCm: 12,
          widthCm: null,
          nodeCount: null,
          leafColor: null,
          vigorScore: null,
          temperature: null,
          humidity: null,
          ph: null,
          ec: null,
          createdAt: new Date(logDate),
        },
        nutrientLog: null,
        pestLog: null,
        trainingLog: null,
        treatmentLog: null,
      },
    ] as unknown as PlantGrowthLogWithDetails[]

    const result = PlantDetailsDTO.fromEntity(entity, growthLogs)

    expect(result.imagePublicId).toBe('plants/user-1/plant')
    expect(result.motherPlantId).toBe('mother-1')
    expect(result.motherPlantCode).toBe('M001')
    expect(result.growthLogs).toEqual([
      expect.objectContaining({
        id: 'log-1',
        date: logDate,
        createdAt: logDate,
        scope: 'PLANT',
        measurementLog: expect.objectContaining({ heightCm: 12 }),
      }),
    ])
  })
})
