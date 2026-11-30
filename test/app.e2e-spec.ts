import { INestApplication, ValidationPipe } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import * as admin from 'firebase-admin'
import request from 'supertest'
import { App } from 'supertest/types'
import { AppModule } from '../src/app.module'
import { PrismaService } from '../src/prisma/prisma.service'

jest.mock('firebase-admin', () => {
  const verifyIdToken = jest.fn()

  return {
    auth: jest.fn(() => ({ verifyIdToken })),
    __verifyIdToken: verifyIdToken,
  }
})

const mockVerifyIdToken = (admin as unknown as { __verifyIdToken: jest.Mock })
  .__verifyIdToken

type SignatureResponse = {
  folder: string
}

type PlantResponse = {
  imagePublicId?: string
}

type PlantListResponse = {
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNext: boolean
    hasPrevious: boolean
  }
  data: Array<{
    id: string
    code: string
    strainName: string
    harvestName: string
    imagePublicId?: string
  }>
}

type PrismaMock = {
  $queryRaw: jest.Mock
  $transaction: jest.Mock
  user: {
    findUnique: jest.Mock
    update: jest.Mock
    upsert: jest.Mock
  }
  seed: {
    findFirst: jest.Mock
  }
  harvest: {
    findFirst: jest.Mock
  }
  plant: {
    count: jest.Mock
    findMany: jest.Mock
    findFirst: jest.Mock
    create: jest.Mock
    update: jest.Mock
  }
}

describe('Sprout Trace API (e2e)', () => {
  let app: INestApplication<App>
  let prisma: PrismaMock

  const mediaProvider = {
    generateSignature: jest.fn(),
    deleteAsset: jest.fn(),
  }

  const user = {
    id: 'user-1',
    externalId: 'firebase-1',
    email: 'api@example.com',
    name: 'api',
    active: true,
  }

  const bearerToken = 'Bearer test-token'
  const plantsPath = '/api/v1/plants'
  const plantId = '00000000-0000-4000-8000-000000000010'
  const seedId = '00000000-0000-4000-8000-000000000001'
  const harvestId = '00000000-0000-4000-8000-000000000002'

  const plant = {
    id: plantId,
    userId: user.id,
    code: 'P001',
    seedId: 'seed-1',
    harvestId: 'harvest-1',
    status: 'VEGETATIVE',
    plantedDate: new Date('2026-01-01T00:00:00.000Z'),
    expectedHarvestDate: new Date('2026-03-01T00:00:00.000Z'),
    expectedFloweringDate: null,
    floweringDate: null,
    heightCm: 10,
    health: 'GOOD',
    location: 'Tent',
    imageUrl: null,
    imagePublicId: null,
    lightCycle: '18/6',
    notes: null,
    propagationType: 'SEED',
    motherPlantId: null,
    lastWateredAt: null,
    nextWateringAt: null,
    active: true,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    seed: {
      id: 'seed-1',
      name: 'Seed 1',
      strain: { id: 'strain-1', name: 'Blue Dream' },
    },
    harvest: { id: 'harvest-1', name: 'Harvest 1' },
  }

  beforeAll(async () => {
    prisma = {
      $queryRaw: jest.fn(),
      $transaction: jest.fn((operations: Promise<unknown>[]) =>
        Promise.all(operations),
      ),
      user: {
        findUnique: jest.fn(),
        update: jest.fn(),
        upsert: jest.fn(),
      },
      seed: {
        findFirst: jest.fn(),
      },
      harvest: {
        findFirst: jest.fn(),
      },
      plant: {
        count: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    }

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideProvider('MEDIA_PROVIDER')
      .useValue(mediaProvider)
      .compile()

    app = moduleFixture.createNestApplication()
    app.setGlobalPrefix('api/v1')
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }))
    await app.init()
  })

  beforeEach(() => {
    jest.clearAllMocks()

    mockVerifyIdToken.mockResolvedValue({
      uid: user.externalId,
      email: user.email,
      name: user.name,
    })
    prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }])
    prisma.user.findUnique.mockResolvedValue(user)
    prisma.seed.findFirst.mockResolvedValue({ id: seedId })
    prisma.harvest.findFirst.mockResolvedValue({ id: harvestId })
    prisma.plant.count.mockResolvedValue(1)
    prisma.plant.findMany.mockResolvedValue([plant])
    prisma.plant.findFirst.mockResolvedValue(plant)
  })

  afterAll(async () => {
    await app.close()
  })

  it('GET /api/v1 returns the greeting', () => {
    return request(app.getHttpServer())
      .get('/api/v1')
      .expect(200)
      .expect('Hello World!')
  })

  it('GET /api/v1/health reports the database as up', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200)

    expect(response.body).toEqual({ status: 'ok', database: 'up' })
  })

  it('GET /api/v1/health returns 503 when the database ping fails', async () => {
    prisma.$queryRaw.mockRejectedValue(new Error('connection refused'))

    await request(app.getHttpServer()).get('/api/v1/health').expect(503)
  })

  it('GET /api/v1/plants requires a bearer token', () => {
    return request(app.getHttpServer()).get(plantsPath).expect(401)
  })

  it('GET /api/v1/plants returns a paginated list for an authenticated user', async () => {
    const imagePublicId = `plants/${user.id}/plant-image`
    prisma.plant.findMany.mockResolvedValue([{ ...plant, imagePublicId }])

    const response = await request(app.getHttpServer())
      .get(plantsPath)
      .set('Authorization', bearerToken)
      .expect(200)

    const body = response.body as PlantListResponse

    expect(body.pagination).toEqual({
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1,
      hasNext: false,
      hasPrevious: false,
    })
    expect(body.data).toHaveLength(1)
    expect(body.data[0]).toMatchObject({
      id: plant.id,
      code: plant.code,
      strainName: plant.seed.strain.name,
      harvestName: plant.harvest.name,
      imagePublicId,
    })
    expect(prisma.plant.count).toHaveBeenCalled()
    expect(prisma.plant.findMany).toHaveBeenCalled()
  })

  it('GET /api/v1/plants filters by propagation type', async () => {
    await request(app.getHttpServer())
      .get(`${plantsPath}?propagationType=CLONE`)
      .set('Authorization', bearerToken)
      .expect(200)

    const expectedWhere = {
      userId: user.id,
      active: true,
      propagationType: 'CLONE',
    }

    expect(prisma.plant.count).toHaveBeenCalledWith({ where: expectedWhere })
    expect(prisma.plant.findMany).toHaveBeenCalledWith({
      where: expectedWhere,
      skip: 0,
      take: 10,
      orderBy: { createdAt: 'desc' },
      include: {
        seed: {
          include: {
            strain: true,
          },
        },
        harvest: true,
      },
    })
  })

  it('GET /api/v1/plants rejects an invalid propagation type', () => {
    return request(app.getHttpServer())
      .get(`${plantsPath}?propagationType=GRAFT`)
      .set('Authorization', bearerToken)
      .expect(400)
  })

  it('GET /api/v1/media/signature/plants scopes the folder to the user', async () => {
    const folder = `plants/${user.id}`
    mediaProvider.generateSignature.mockResolvedValue({
      signature: 'sig',
      timestamp: 1,
      folder,
    })

    const response = await request(app.getHttpServer())
      .get('/api/v1/media/signature/plants')
      .set('Authorization', bearerToken)
      .expect(200)

    const body = response.body as SignatureResponse

    expect(body.folder).toBe(folder)
    expect(mediaProvider.generateSignature).toHaveBeenCalledWith(
      'plants',
      user.id,
    )
  })

  it('POST /api/v1/plants stores an owned image public ID', async () => {
    const imagePublicId = `plants/${user.id}/plant-image`
    prisma.plant.create.mockResolvedValue({ ...plant, imagePublicId })

    const response = await request(app.getHttpServer())
      .post(plantsPath)
      .set('Authorization', bearerToken)
      .send({
        plantedDate: '2026-01-01',
        expectedHarvestDate: '2026-03-01',
        location: 'Tent',
        seedId,
        harvestId,
        imagePublicId,
      })
      .expect(201)

    const body = response.body as PlantResponse
    const createCalls = prisma.plant.create.mock.calls as unknown as unknown[][]
    const createCall = createCalls[0]?.[0] as {
      data: { imagePublicId?: string }
    }

    expect(body.imagePublicId).toBe(imagePublicId)
    expect(createCall.data.imagePublicId).toBe(imagePublicId)
    expect(mediaProvider.deleteAsset).not.toHaveBeenCalled()
  })

  it('POST /api/v1/plants rejects an image public ID from another user', async () => {
    await request(app.getHttpServer())
      .post(plantsPath)
      .set('Authorization', bearerToken)
      .send({
        plantedDate: '2026-01-01',
        expectedHarvestDate: '2026-03-01',
        location: 'Tent',
        seedId,
        harvestId,
        imagePublicId: 'plants/other-user/plant-image',
      })
      .expect(400)

    expect(prisma.plant.create).not.toHaveBeenCalled()
  })

  it('PATCH /api/v1/plants/:id deletes the replaced image', async () => {
    const previousPublicId = `plants/${user.id}/old-image`
    const nextPublicId = `plants/${user.id}/new-image`
    prisma.plant.findFirst.mockResolvedValue({
      ...plant,
      imagePublicId: previousPublicId,
    })
    prisma.plant.update.mockResolvedValue({
      ...plant,
      imagePublicId: nextPublicId,
    })

    const response = await request(app.getHttpServer())
      .patch(`/api/v1/plants/${plantId}`)
      .set('Authorization', bearerToken)
      .send({ imagePublicId: nextPublicId })
      .expect(200)

    const body = response.body as PlantResponse

    expect(body.imagePublicId).toBe(nextPublicId)
    expect(mediaProvider.deleteAsset).toHaveBeenCalledWith(previousPublicId)
  })

  it('DELETE /api/v1/plants/:id deletes the stored image', async () => {
    const imagePublicId = `plants/${user.id}/plant-image`
    prisma.plant.findFirst.mockResolvedValue({ ...plant, imagePublicId })
    prisma.plant.update.mockResolvedValue({ ...plant, active: false })

    await request(app.getHttpServer())
      .delete(`/api/v1/plants/${plantId}`)
      .set('Authorization', bearerToken)
      .expect(200)

    expect(mediaProvider.deleteAsset).toHaveBeenCalledWith(imagePublicId)
  })
})
