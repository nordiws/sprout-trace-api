import { Pool } from 'pg'
import { PrismaService } from './prisma.service'

jest.mock('@prisma/client', () => {
  return {
    PrismaClient: class {
      $connect = jest.fn()
      $disconnect = jest.fn()
    },
  }
})

jest.mock('@prisma/adapter-pg', () => ({
  PrismaPg: jest.fn(),
}))

jest.mock('pg', () => ({
  Pool: jest.fn().mockImplementation(() => ({
    end: jest.fn(),
  })),
}))

describe('PrismaService', () => {
  const connectionString = 'postgres://test'
  let service: PrismaService

  beforeEach(() => {
    jest.clearAllMocks()
    process.env.DATABASE_URL = connectionString
    delete process.env.DATABASE_POOL_MAX
    service = new PrismaService()
  })

  it('should be defined', () => {
    expect(service).toBeDefined()
  })

  it('should configure the pg pool with a bounded default size', () => {
    expect(Pool).toHaveBeenCalledWith({
      connectionString,
      max: 10,
    })
  })

  it('should use a configured pool size', () => {
    process.env.DATABASE_POOL_MAX = '25'

    new PrismaService()

    expect(Pool).toHaveBeenLastCalledWith({
      connectionString,
      max: 25,
    })
  })

  it('should call $connect on module init', async () => {
    const connectSpy = jest.spyOn(service, '$connect').mockResolvedValue()

    await service.onModuleInit()

    expect(connectSpy).toHaveBeenCalled()
  })

  it('should disconnect Prisma and close the pg pool on module destroy', async () => {
    const disconnectSpy = jest.spyOn(service, '$disconnect').mockResolvedValue()
    const pool = (service as any).pool

    await service.onModuleDestroy()

    expect(disconnectSpy).toHaveBeenCalled()
    expect(pool.end).toHaveBeenCalled()
  })
})
