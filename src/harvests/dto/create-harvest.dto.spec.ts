import 'reflect-metadata'
import { HarvestStatus, HarvestType } from '@prisma/client'
import { CreateHarvestDTO } from './create-harvest.dto'

describe('CreateHarvestDTO', () => {
  const createDto = () =>
    Object.assign(new CreateHarvestDTO(), {
      name: 'Harvest 2026',
      startDate: '2026-01-01T00:00:00.000Z',
      status: HarvestStatus.IN_PROGRESS,
      harvestType: HarvestType.PHOTOPERIOD,
    })

  it('leaves timestamps and active state to Prisma defaults', () => {
    const entity = createDto().toEntity('user-1')

    expect(entity).not.toHaveProperty('createdAt')
    expect(entity).not.toHaveProperty('updatedAt')
    expect(entity).not.toHaveProperty('active')
  })

  it('defaults totalYield to null instead of inventing a value', () => {
    expect(createDto().toEntity('user-1').totalYield).toBeNull()
  })

  it('preserves an explicit totalYield', () => {
    const dto = createDto()
    dto.totalYield = 120

    expect(dto.toEntity('user-1').totalYield).toBe(120)
  })
})
