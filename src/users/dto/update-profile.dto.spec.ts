import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { UpdateProfileDTO } from './update-profile.dto'

describe('UpdateProfileDTO', () => {
  const validateDto = (payload: Record<string, unknown>) =>
    validate(plainToInstance(UpdateProfileDTO, payload))

  it('accepts a name and telephone', async () => {
    const errors = await validateDto({
      name: 'Jane',
      telephone: '+1 555 0100',
    })

    expect(errors).toHaveLength(0)
  })

  it('trims the name and telephone', () => {
    const dto = plainToInstance(UpdateProfileDTO, {
      name: '  Jane  ',
      telephone: '  555  ',
    })

    expect(dto.name).toBe('Jane')
    expect(dto.telephone).toBe('555')
  })

  it('rejects a non-string name', async () => {
    const errors = await validateDto({ name: 123 })

    expect(errors).toContainEqual(
      expect.objectContaining({
        property: 'name',
        constraints: expect.objectContaining({ isString: expect.any(String) }),
      }),
    )
  })

  it('rejects a null name', async () => {
    const errors = await validateDto({ name: null })

    expect(errors).toContainEqual(
      expect.objectContaining({
        property: 'name',
        constraints: expect.objectContaining({ isString: expect.any(String) }),
      }),
    )
  })

  it('rejects a whitespace-only name after trimming', async () => {
    const errors = await validateDto({ name: '   ' })

    expect(errors).toContainEqual(
      expect.objectContaining({
        property: 'name',
        constraints: expect.objectContaining({
          minLength: expect.any(String),
        }),
      }),
    )
  })

  it('enforces the name max length', async () => {
    const errors = await validateDto({ name: 'a'.repeat(121) })

    expect(errors).toContainEqual(
      expect.objectContaining({
        property: 'name',
        constraints: expect.objectContaining({
          maxLength: expect.any(String),
        }),
      }),
    )
  })

  it('accepts null to clear the telephone', async () => {
    const errors = await validateDto({ telephone: null })

    expect(errors).toHaveLength(0)
  })

  it('rejects a non-string telephone', async () => {
    const errors = await validateDto({ telephone: 555 })

    expect(errors).toContainEqual(
      expect.objectContaining({
        property: 'telephone',
        constraints: expect.objectContaining({ isString: expect.any(String) }),
      }),
    )
  })

  it('accepts an empty body', async () => {
    const errors = await validateDto({})

    expect(errors).toHaveLength(0)
  })
})
