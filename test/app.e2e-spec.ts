import { INestApplication, ValidationPipe } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import * as admin from 'firebase-admin'
import request from 'supertest'
import { App } from 'supertest/types'
import { AppModule } from '../src/app.module'
import { PrismaService } from '../src/prisma/prisma.service'

jest.mock('firebase-admin', () => {
  const verifyIdToken = jest.fn()
  const deleteUser = jest.fn()

  return {
    auth: jest.fn(() => ({ verifyIdToken, deleteUser })),
    __verifyIdToken: verifyIdToken,
    __deleteUser: deleteUser,
  }
})

const mockVerifyIdToken = (admin as unknown as { __verifyIdToken: jest.Mock })
  .__verifyIdToken
const mockDeleteUser = (admin as unknown as { __deleteUser: jest.Mock })
  .__deleteUser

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

type UserProfileResponse = {
  id: string
  name?: string
  email?: string
  telephone?: string | null
  settings: {
    emailNotifications: boolean
    pushNotifications: boolean
    language: string
    theme: string
    unitSystem: string
  }
}

type PrismaMock = {
  $queryRaw: jest.Mock
  $transaction: jest.Mock
  user: {
    findUnique: jest.Mock
    update: jest.Mock
    upsert: jest.Mock
  }
  userSettings: {
    findUnique: jest.Mock
    upsert: jest.Mock
    deleteMany: jest.Mock
  }
  seed: {
    findFirst: jest.Mock
    updateMany: jest.Mock
  }
  harvest: {
    findFirst: jest.Mock
    updateMany: jest.Mock
  }
  strain: {
    updateMany: jest.Mock
  }
  plant: {
    count: jest.Mock
    findMany: jest.Mock
    findFirst: jest.Mock
    create: jest.Mock
    update: jest.Mock
    updateMany: jest.Mock
  }
}

describe('Sprout Trace API (e2e)', () => {
  let app: INestApplication<App>
  let prisma: PrismaMock

  const mediaProvider = {
    generateSignature: jest.fn(),
    deleteAsset: jest.fn(),
  }

  const user: {
    id: string
    externalId: string
    email: string
    name: string | null
    telephone: string | null
    active: boolean
    settings: null
  } = {
    id: 'user-1',
    externalId: 'firebase-1',
    email: 'api@example.com',
    name: 'api',
    telephone: null,
    active: true,
    settings: null,
  }

  const bearerToken = 'Bearer test-token'
  const plantsPath = '/api/v1/plants'
  const usersMePath = '/api/v1/users/me'
  const usersMeSettingsPath = '/api/v1/users/me/settings'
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
      userSettings: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
        deleteMany: jest.fn(),
      },
      seed: {
        findFirst: jest.fn(),
        updateMany: jest.fn(),
      },
      harvest: {
        findFirst: jest.fn(),
        updateMany: jest.fn(),
      },
      strain: {
        updateMany: jest.fn(),
      },
      plant: {
        count: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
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

    user.name = 'api'
    user.telephone = null
    user.settings = null

    mockVerifyIdToken.mockResolvedValue({
      uid: user.externalId,
      email: user.email,
      name: user.name,
      auth_time: Math.floor(Date.now() / 1000),
    })
    mockDeleteUser.mockResolvedValue(undefined)
    prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }])
    prisma.user.findUnique.mockResolvedValue(user)
    prisma.user.update.mockResolvedValue(user)
    prisma.userSettings.findUnique.mockResolvedValue(null)
    prisma.userSettings.deleteMany.mockResolvedValue({ count: 1 })
    prisma.seed.findFirst.mockResolvedValue({ id: seedId })
    prisma.seed.updateMany.mockResolvedValue({ count: 1 })
    prisma.harvest.findFirst.mockResolvedValue({ id: harvestId })
    prisma.harvest.updateMany.mockResolvedValue({ count: 1 })
    prisma.strain.updateMany.mockResolvedValue({ count: 1 })
    prisma.plant.count.mockResolvedValue(1)
    prisma.plant.findMany.mockResolvedValue([plant])
    prisma.plant.findFirst.mockResolvedValue(plant)
    prisma.plant.updateMany.mockResolvedValue({ count: 1 })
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

  it('GET /api/v1/users/me returns the profile with default settings', async () => {
    const response = await request(app.getHttpServer())
      .get(usersMePath)
      .set('Authorization', bearerToken)
      .expect(200)

    expect(response.body).toEqual({
      id: user.id,
      name: 'api',
      email: user.email,
      telephone: null,
      settings: {
        emailNotifications: true,
        pushNotifications: false,
        language: 'en',
        theme: 'system',
        unitSystem: 'metric',
      },
    })
  })

  it('PATCH /api/v1/users/me updates the name and it survives the next request', async () => {
    prisma.user.update.mockImplementationOnce(
      (args: { data: { name?: string; telephone?: string | null } }) => {
        Object.assign(user, args.data)
        return Promise.resolve(user)
      },
    )

    const patchResponse = await request(app.getHttpServer())
      .patch(usersMePath)
      .set('Authorization', bearerToken)
      .send({ name: 'New Name' })
      .expect(200)

    const patchBody = patchResponse.body as UserProfileResponse

    expect(patchBody.name).toBe('New Name')
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: user.id },
      data: { name: 'New Name' },
    })

    const getResponse = await request(app.getHttpServer())
      .get(usersMePath)
      .set('Authorization', bearerToken)
      .expect(200)

    const getBody = getResponse.body as UserProfileResponse

    expect(getBody.name).toBe('New Name')
  })

  it('PATCH /api/v1/users/me rejects null and whitespace-only names', async () => {
    await request(app.getHttpServer())
      .patch(usersMePath)
      .set('Authorization', bearerToken)
      .send({ name: null })
      .expect(400)

    await request(app.getHttpServer())
      .patch(usersMePath)
      .set('Authorization', bearerToken)
      .send({ name: '   ' })
      .expect(400)

    expect(prisma.user.update).not.toHaveBeenCalled()
  })

  it('PATCH /api/v1/users/me/settings updates settings', async () => {
    const settings = {
      id: 'settings-1',
      userId: user.id,
      emailNotifications: true,
      pushNotifications: false,
      language: 'en',
      theme: 'dark',
      unitSystem: 'metric',
      createdAt: new Date(),
      updatedAt: new Date(),
    }
    prisma.userSettings.upsert.mockResolvedValue(settings)

    const response = await request(app.getHttpServer())
      .patch(usersMeSettingsPath)
      .set('Authorization', bearerToken)
      .send({ theme: 'dark' })
      .expect(200)

    expect(response.body).toEqual({
      emailNotifications: true,
      pushNotifications: false,
      language: 'en',
      theme: 'dark',
      unitSystem: 'metric',
    })
    expect(prisma.userSettings.upsert).toHaveBeenCalledWith({
      where: { userId: user.id },
      create: { userId: user.id, theme: 'dark' },
      update: { theme: 'dark' },
    })
  })

  it('PATCH /api/v1/users/me/settings rejects invalid and null values', async () => {
    await request(app.getHttpServer())
      .patch(usersMeSettingsPath)
      .set('Authorization', bearerToken)
      .send({ theme: 'blue' })
      .expect(400)

    await request(app.getHttpServer())
      .patch(usersMeSettingsPath)
      .set('Authorization', bearerToken)
      .send({ theme: null })
      .expect(400)

    expect(prisma.userSettings.upsert).not.toHaveBeenCalled()
  })

  it('GET /api/v1/users/me requires a bearer token', () => {
    return request(app.getHttpServer()).get(usersMePath).expect(401)
  })

  it('DELETE /api/v1/users/me requires a bearer token', () => {
    return request(app.getHttpServer()).delete(usersMePath).expect(401)
  })

  it('DELETE /api/v1/users/me rejects a stale authentication', async () => {
    mockVerifyIdToken.mockResolvedValue({
      uid: user.externalId,
      email: user.email,
      name: user.name,
      auth_time: Math.floor(Date.now() / 1000) - 301,
    })

    await request(app.getHttpServer())
      .delete(usersMePath)
      .set('Authorization', bearerToken)
      .expect(401)

    expect(prisma.user.update).not.toHaveBeenCalled()
    expect(mediaProvider.deleteAsset).not.toHaveBeenCalled()
    expect(mockDeleteUser).not.toHaveBeenCalled()
  })

  it('DELETE /api/v1/users/me soft deletes the account and cleans up', async () => {
    const imagePublicIds = [
      `plants/${user.id}/first`,
      `plants/${user.id}/second`,
    ]
    prisma.plant.findMany.mockResolvedValue(
      imagePublicIds.map((imagePublicId) => ({ imagePublicId })),
    )
    mediaProvider.deleteAsset.mockResolvedValue(undefined)

    await request(app.getHttpServer())
      .delete(usersMePath)
      .set('Authorization', bearerToken)
      .expect(204)

    expect(prisma.plant.updateMany).toHaveBeenCalledWith({
      where: { userId: user.id },
      data: { active: false },
    })
    expect(prisma.seed.updateMany).toHaveBeenCalledWith({
      where: { userId: user.id },
      data: { active: false },
    })
    expect(prisma.harvest.updateMany).toHaveBeenCalledWith({
      where: { userId: user.id },
      data: { active: false },
    })
    expect(prisma.strain.updateMany).toHaveBeenCalledWith({
      where: { userId: user.id },
      data: { active: false },
    })
    expect(prisma.userSettings.deleteMany).toHaveBeenCalledWith({
      where: { userId: user.id },
    })
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: user.id },
      data: {
        active: false,
        deletedAt: expect.any(Date) as unknown,
        email: null,
        name: null,
        telephone: null,
      },
    })
    expect(mediaProvider.deleteAsset).toHaveBeenCalledTimes(2)
    expect(mediaProvider.deleteAsset).toHaveBeenCalledWith(imagePublicIds[0])
    expect(mediaProvider.deleteAsset).toHaveBeenCalledWith(imagePublicIds[1])
    expect(mockDeleteUser).toHaveBeenCalledWith(user.externalId)
  })

  it('DELETE /api/v1/users/me returns 403 after the account is deleted', async () => {
    prisma.user.findUnique.mockResolvedValue({
      ...user,
      active: false,
      email: null,
      name: null,
      telephone: null,
    })

    await request(app.getHttpServer())
      .delete(usersMePath)
      .set('Authorization', bearerToken)
      .expect(403)

    expect(prisma.user.update).not.toHaveBeenCalled()
    expect(mockDeleteUser).not.toHaveBeenCalled()
  })

  it('allows a new sign-up with the same email after deletion', async () => {
    const newUser = {
      id: 'user-2',
      externalId: 'firebase-2',
      email: 'api@example.com',
      name: 'api',
      telephone: null,
      active: true,
      settings: null,
    }

    prisma.user.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(newUser)
    prisma.user.upsert.mockResolvedValue(newUser)
    mockVerifyIdToken.mockResolvedValue({
      uid: newUser.externalId,
      email: newUser.email,
      name: newUser.name,
      auth_time: Math.floor(Date.now() / 1000),
    })

    const response = await request(app.getHttpServer())
      .get(usersMePath)
      .set('Authorization', bearerToken)
      .expect(200)

    const body = response.body as UserProfileResponse

    expect(body.id).toBe(newUser.id)
    expect(body.email).toBe(newUser.email)
    expect(prisma.user.upsert).toHaveBeenCalledWith({
      where: { externalId: newUser.externalId },
      update: { email: newUser.email },
      create: {
        externalId: newUser.externalId,
        email: newUser.email,
        name: newUser.name,
        active: true,
      },
    })
  })
})
