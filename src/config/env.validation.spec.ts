import {
  getCorsOrigins,
  getDatabasePoolMax,
  validateEnv,
} from './env.validation'

const validEnv: NodeJS.ProcessEnv = {
  DATABASE_URL: 'postgres://localhost/sprout',
  FIREBASE_PROJECT_ID: 'project',
  FIREBASE_CLIENT_EMAIL: 'firebase@example.com',
  FIREBASE_PRIVATE_KEY: 'key',
  CLOUDINARY_CLOUD_NAME: 'cloud',
  CLOUDINARY_API_KEY: 'api-key',
  CLOUDINARY_API_SECRET: 'secret',
  CLOUDINARY_UPLOAD_URL: 'https://res.cloudinary.com/cloud/image/upload',
}

describe('validateEnv', () => {
  it('accepts a complete environment', () => {
    expect(() => validateEnv(validEnv)).not.toThrow()
  })

  it('rejects missing required variables', () => {
    expect(() => validateEnv({})).toThrow(
      'Missing required environment variables',
    )
  })

  it('rejects an invalid port', () => {
    expect(() => validateEnv({ ...validEnv, PORT: 'not-a-port' })).toThrow(
      'PORT must be an integer between 1 and 65535',
    )
  })

  it('rejects an empty CORS allowlist when the variable is set', () => {
    expect(() => validateEnv({ ...validEnv, CORS_ORIGINS: ' , ' })).toThrow(
      'CORS_ORIGINS must contain at least one origin when set',
    )
  })

  it('rejects an invalid database pool size', () => {
    expect(() => validateEnv({ ...validEnv, DATABASE_POOL_MAX: '0' })).toThrow(
      'DATABASE_POOL_MAX must be a positive integer',
    )
  })
})

describe('getDatabasePoolMax', () => {
  it('defaults to 10 when unset', () => {
    expect(getDatabasePoolMax({})).toBe(10)
  })

  it('parses a configured pool size', () => {
    expect(getDatabasePoolMax({ DATABASE_POOL_MAX: '25' })).toBe(25)
  })

  it('rejects a non-integer pool size', () => {
    expect(() => getDatabasePoolMax({ DATABASE_POOL_MAX: '1.5' })).toThrow(
      'DATABASE_POOL_MAX must be a positive integer',
    )
  })
})

describe('getCorsOrigins', () => {
  it('parses and trims a comma-separated allowlist', () => {
    expect(
      getCorsOrigins({
        CORS_ORIGINS: 'https://app.example.com, https://admin.example.com',
      }),
    ).toEqual(['https://app.example.com', 'https://admin.example.com'])
  })

  it('returns an empty list when unset', () => {
    expect(getCorsOrigins({})).toEqual([])
  })
})
