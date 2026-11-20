import 'reflect-metadata'
import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import {
  NutrientApplicationMethod,
  PestSeverity,
  PestType,
  PlantGrowthLogType,
  PlantPhase,
  TrainingTechnique,
  TreatmentType,
} from '@prisma/client'
import { CreatePlantGrowthLogDTO } from './create-plant-growth.dto'

const base = {
  date: '2026-01-01',
  phase: PlantPhase.VEGETATIVE,
}

const cases: Array<{
  type: PlantGrowthLogType
  property: string
  payload: Record<string, unknown>
}> = [
  {
    type: PlantGrowthLogType.MEASUREMENT,
    property: 'measurementLog',
    payload: { heightCm: 10 },
  },
  {
    type: PlantGrowthLogType.NUTRIENTS,
    property: 'nutrientLog',
    payload: {
      nutrientName: 'Bloom',
      dosage: '1ml/L',
      method: NutrientApplicationMethod.SOIL,
    },
  },
  {
    type: PlantGrowthLogType.PEST_ISSUE,
    property: 'pestLog',
    payload: {
      pestType: PestType.MITES,
      severity: PestSeverity.LOW,
      symptoms: 'Spots on leaves',
    },
  },
  {
    type: PlantGrowthLogType.TRAINING,
    property: 'trainingLog',
    payload: { technique: TrainingTechnique.LST },
  },
  {
    type: PlantGrowthLogType.SPECIAL_TREATMENT,
    property: 'treatmentLog',
    payload: {
      treatmentType: TreatmentType.FUNGICIDE,
      reason: 'Mold prevention',
    },
  },
]

describe('CreatePlantGrowthLogDTO', () => {
  it.each(cases)(
    'requires the $type detail payload',
    async ({ type, property }) => {
      const dto = plainToInstance(CreatePlantGrowthLogDTO, { ...base, type })

      const errors = await validate(dto)

      expect(errors.some((error) => error.property === property)).toBe(true)
    },
  )

  it.each(cases)(
    'accepts a valid $type detail payload',
    async ({ type, property, payload }) => {
      const dto = plainToInstance(CreatePlantGrowthLogDTO, {
        ...base,
        type,
        [property]: payload,
      })

      const errors = await validate(dto)

      expect(errors).toHaveLength(0)
    },
  )

  it('rejects an empty detail payload', async () => {
    const dto = plainToInstance(CreatePlantGrowthLogDTO, {
      ...base,
      type: PlantGrowthLogType.NUTRIENTS,
      nutrientLog: {},
    })

    const errors = await validate(dto)

    expect(errors.some((error) => error.property === 'nutrientLog')).toBe(true)
  })
})
