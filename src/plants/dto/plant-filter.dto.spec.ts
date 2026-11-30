import 'reflect-metadata'
import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { PlantPropagationType } from '@prisma/client'
import { PlantFiltersDTO } from './plant-filter.dto'

describe('PlantFiltersDTO', () => {
  it.each([PlantPropagationType.SEED, PlantPropagationType.CLONE])(
    'accepts propagationType %s',
    async (propagationType) => {
      const dto = plainToInstance(PlantFiltersDTO, { propagationType })

      const errors = await validate(dto)

      expect(errors).toHaveLength(0)
    },
  )

  it('rejects an invalid propagationType', async () => {
    const dto = plainToInstance(PlantFiltersDTO, {
      propagationType: 'GRAFT',
    })

    const errors = await validate(dto)

    expect(errors).toContainEqual(
      expect.objectContaining({
        property: 'propagationType',
        constraints: expect.objectContaining({ isEnum: expect.any(String) }),
      }),
    )
  })

  it('omits propagationType cleanly', async () => {
    const dto = plainToInstance(PlantFiltersDTO, {})

    const errors = await validate(dto)

    expect(errors).toHaveLength(0)
  })
})
