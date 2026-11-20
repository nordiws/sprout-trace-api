const REQUIRED_ENV_KEYS = [
  'DATABASE_URL',
  'FIREBASE_PROJECT_ID',
  'FIREBASE_CLIENT_EMAIL',
  'FIREBASE_PRIVATE_KEY',
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
  'CLOUDINARY_UPLOAD_URL',
] as const

export function validateEnv(env: NodeJS.ProcessEnv = process.env): void {
  const missing = REQUIRED_ENV_KEYS.filter((key) => !env[key]?.trim())

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}`,
    )
  }

  const port = Number(env.PORT ?? 3000)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535')
  }

  if (env.CORS_ORIGINS !== undefined && getCorsOrigins(env).length === 0) {
    throw new Error('CORS_ORIGINS must contain at least one origin when set')
  }

  getDatabasePoolMax(env)
}

export function getDatabasePoolMax(
  env: NodeJS.ProcessEnv = process.env,
): number {
  const raw = env.DATABASE_POOL_MAX?.trim()

  if (!raw) {
    return 10
  }

  const max = Number(raw)
  if (!Number.isInteger(max) || max < 1) {
    throw new Error('DATABASE_POOL_MAX must be a positive integer')
  }

  return max
}

export function getCorsOrigins(env: NodeJS.ProcessEnv = process.env): string[] {
  return (env.CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
}
