import 'reflect-metadata'
import { StrainType } from '@prisma/client'
import { CreateStrainDTO } from './create-strain.dto'

describe('CreateStrainDTO', () => {
  it('maps optional profile fields into the Prisma create input', () => {
    const dto = Object.assign(new CreateStrainDTO(), {
      name: 'OG Kush',
      type: StrainType.HYBRID,
      genetics: 'OG x Kush',
      thc: 20,
      cbd: 1,
      floweringTime: '8 weeks',
      description: 'Classic',
      dateAdded: '2026-01-01',
      effects: 'Relaxed',
      terpenes: 'Myrcene',
      medicalUses: 'Stress',
    })

    const entity = dto.toEntity('user-1')

    expect(entity.effects).toBe('Relaxed')
    expect(entity.terpenes).toBe('Myrcene')
    expect(entity.medicalUses).toBe('Stress')
    expect(entity.genetics).toBe('OG x Kush')
    expect(entity.user).toEqual({ connect: { id: 'user-1' } })
  })
})
