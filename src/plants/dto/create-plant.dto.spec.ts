import { randomUUID } from 'crypto'
import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { PlantHealth, PlantPropagationType, PlantStatus } from '@prisma/client'
import { CreatePlantDTO } from './create-plant.dto'

describe('CreatePlantDTO', () => {
  const base = {
    plantedDate: '2026-01-01',
    expectedHarvestDate: '2026-04-01',
    location: 'Tent A',
    harvestId: 'harvest-1',
    seedId: 'seed-1',
  }

  it('defaults health to GOOD when it is omitted', () => {
    const dto = Object.assign(new CreatePlantDTO(), base)

    const entity = dto.toEntity('user-1')

    expect(entity.health).toBe(PlantHealth.GOOD)
    expect(entity.status).toBe(PlantStatus.SEEDLING)
    expect(entity.propagationType).toBe(PlantPropagationType.SEED)
  })

  it('connects the seed and harvest and omits a direct strain relation', () => {
    const dto = Object.assign(new CreatePlantDTO(), base)

    const entity = dto.toEntity('user-1')

    expect(entity.seed).toEqual({ connect: { id: 'seed-1' } })
    expect(entity.harvest).toEqual({ connect: { id: 'harvest-1' } })
    expect(entity).not.toHaveProperty('strain')
  })

  it('preserves an explicitly provided health value', () => {
    const dto = Object.assign(new CreatePlantDTO(), {
      ...base,
      health: PlantHealth.EXCELLENT,
    })

    const entity = dto.toEntity('user-1')

    expect(entity.health).toBe(PlantHealth.EXCELLENT)
  })

  it('copies imagePublicId into the entity', () => {
    const dto = Object.assign(new CreatePlantDTO(), {
      ...base,
      imagePublicId: 'plants/user-1/plant',
    })

    const entity = dto.toEntity('user-1')

    expect(entity.imagePublicId).toBe('plants/user-1/plant')
  })

  it('leaves imagePublicId undefined when it is omitted', () => {
    const dto = Object.assign(new CreatePlantDTO(), base)

    const entity = dto.toEntity('user-1')

    expect(entity.imagePublicId).toBeUndefined()
  })

  it('rejects a non-string imagePublicId', async () => {
    const dto = plainToInstance(CreatePlantDTO, {
      ...base,
      seedId: randomUUID(),
      harvestId: randomUUID(),
      imagePublicId: 123,
    })

    const errors = await validate(dto)

    expect(errors).toContainEqual(
      expect.objectContaining({
        property: 'imagePublicId',
        constraints: expect.objectContaining({ isString: expect.any(String) }),
      }),
    )
  })
})
