import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { UpdateUserSettingsDTO } from './update-user-settings.dto'

describe('UpdateUserSettingsDTO', () => {
  const validateDto = (payload: Record<string, unknown>) =>
    validate(plainToInstance(UpdateUserSettingsDTO, payload))

  it('accepts every valid value', async () => {
    const errors = await validateDto({
      emailNotifications: false,
      pushNotifications: true,
      language: 'es',
      theme: 'dark',
      unitSystem: 'imperial',
    })

    expect(errors).toHaveLength(0)
  })

  it('accepts an empty body', async () => {
    const errors = await validateDto({})

    expect(errors).toHaveLength(0)
  })

  it.each([
    ['language', 'fr', 'isIn'],
    ['theme', 'blue', 'isIn'],
    ['unitSystem', 'si', 'isIn'],
    ['emailNotifications', 'yes', 'isBoolean'],
    ['pushNotifications', 1, 'isBoolean'],
  ])('rejects invalid %s values', async (property, value, constraint) => {
    const errors = await validateDto({ [property]: value })

    expect(errors).toContainEqual(
      expect.objectContaining({
        property,
        constraints: expect.objectContaining({
          [constraint]: expect.any(String),
        }),
      }),
    )
  })

  it.each([
    'emailNotifications',
    'pushNotifications',
    'language',
    'theme',
    'unitSystem',
  ])('rejects null for %s', async (property) => {
    const errors = await validateDto({ [property]: null })

    expect(errors).toContainEqual(expect.objectContaining({ property }))
  })
})
