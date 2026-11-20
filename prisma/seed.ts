/**
 * Idempotent demo fixtures for local development.
 *
 * The script is safe to run repeatedly: every record is upserted by a stable
 * unique key (externalId, code, or id). It refuses to run in production unless
 * SEED_DEMO_DATA=true is set explicitly.
 */
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'

const DEMO_USER_EXTERNAL_ID = 'sprout-trace-demo-user'

const DEMO_IDS = {
  blueDreamLog: '11111111-1111-4111-8111-111111111111',
  blueDreamMeasurement: '11111111-1111-4111-8111-111111111112',
  northernLightsLog: '22222222-2222-4222-8222-222222222221',
  northernLightsNutrient: '22222222-2222-4222-8222-222222222222',
  springSeedPlanted: '33333333-3333-4333-8333-333333333331',
  springVegetative: '33333333-3333-4333-8333-333333333332',
  springFlowering: '33333333-3333-4333-8333-333333333333',
  autoHarvestStarted: '44444444-4444-4444-8444-444444444441',
  autoDryingComplete: '44444444-4444-4444-8444-444444444442',
  autoCuringComplete: '44444444-4444-4444-8444-444444444443',
} as const

function assertSafeEnvironment(): void {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required to seed demo data.')
  }

  if (
    process.env.NODE_ENV === 'production' &&
    process.env.SEED_DEMO_DATA !== 'true'
  ) {
    throw new Error(
      'Refusing to seed demo data in production. Set SEED_DEMO_DATA=true to override.',
    )
  }
}

async function main(): Promise<void> {
  assertSafeEnvironment()

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 1,
  })
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) })

  try {
    const user = await prisma.user.upsert({
      where: { externalId: DEMO_USER_EXTERNAL_ID },
      update: {
        email: 'demo@sprouttrace.local',
        name: 'Sprout Trace Demo',
        telephone: '+1-555-0100',
        active: true,
      },
      create: {
        externalId: DEMO_USER_EXTERNAL_ID,
        email: 'demo@sprouttrace.local',
        name: 'Sprout Trace Demo',
        telephone: '+1-555-0100',
        active: true,
      },
    })

    const blueDream = await prisma.strain.upsert({
      where: { code: 'DEMO-STR-BLUE-DREAM' },
      update: {
        name: 'Blue Dream',
        type: 'HYBRID',
        genetics: 'Blueberry x Haze',
        thc: 21.0,
        cbd: 0.1,
        floweringTime: '9-10 weeks',
        description:
          'Balanced sativa-leaning hybrid with sweet berry aromas and a creative, uplifting effect.',
        dateAdded: new Date('2026-01-15T00:00:00.000Z'),
        origin: 'California, USA',
        breeder: 'Humboldt Seed Company',
        difficulty: 'MODERATE',
        yield: 'HIGH',
        preferredEnv: 'Indoor or greenhouse',
        resistance: 'Good resistance to common molds',
        growthPattern: 'Tall, branching',
        effects: 'Creative, uplifting, relaxed',
        terpenes: 'Myrcene, pinene, caryophyllene',
        medicalUses: 'Stress, mild pain, low appetite',
        active: true,
        user: { connect: { id: user.id } },
      },
      create: {
        code: 'DEMO-STR-BLUE-DREAM',
        name: 'Blue Dream',
        type: 'HYBRID',
        genetics: 'Blueberry x Haze',
        thc: 21.0,
        cbd: 0.1,
        floweringTime: '9-10 weeks',
        description:
          'Balanced sativa-leaning hybrid with sweet berry aromas and a creative, uplifting effect.',
        dateAdded: new Date('2026-01-15T00:00:00.000Z'),
        origin: 'California, USA',
        breeder: 'Humboldt Seed Company',
        difficulty: 'MODERATE',
        yield: 'HIGH',
        preferredEnv: 'Indoor or greenhouse',
        resistance: 'Good resistance to common molds',
        growthPattern: 'Tall, branching',
        effects: 'Creative, uplifting, relaxed',
        terpenes: 'Myrcene, pinene, caryophyllene',
        medicalUses: 'Stress, mild pain, low appetite',
        user: { connect: { id: user.id } },
      },
    })

    const northernLights = await prisma.strain.upsert({
      where: { code: 'DEMO-STR-NORTHERN-LIGHTS-AUTO' },
      update: {
        name: 'Northern Lights Auto',
        type: 'INDICA_DOMINANT',
        genetics: 'Northern Lights x Ruderalis',
        thc: 18.5,
        cbd: 0.05,
        floweringTime: '8-9 weeks from seed',
        description:
          'Compact autoflower with earthy pine notes and a calm, body-focused effect.',
        dateAdded: new Date('2026-02-01T00:00:00.000Z'),
        origin: 'Netherlands',
        breeder: 'Sensi Seeds',
        difficulty: 'EASY',
        yield: 'MEDIUM',
        preferredEnv: 'Indoor, small space',
        resistance: 'Hardy and forgiving',
        growthPattern: 'Compact, bushy',
        effects: 'Calm, sleepy, relaxed',
        terpenes: 'Myrcene, terpinolene, pinene',
        medicalUses: 'Insomnia, pain, anxiety',
        active: true,
        user: { connect: { id: user.id } },
      },
      create: {
        code: 'DEMO-STR-NORTHERN-LIGHTS-AUTO',
        name: 'Northern Lights Auto',
        type: 'INDICA_DOMINANT',
        genetics: 'Northern Lights x Ruderalis',
        thc: 18.5,
        cbd: 0.05,
        floweringTime: '8-9 weeks from seed',
        description:
          'Compact autoflower with earthy pine notes and a calm, body-focused effect.',
        dateAdded: new Date('2026-02-01T00:00:00.000Z'),
        origin: 'Netherlands',
        breeder: 'Sensi Seeds',
        difficulty: 'EASY',
        yield: 'MEDIUM',
        preferredEnv: 'Indoor, small space',
        resistance: 'Hardy and forgiving',
        growthPattern: 'Compact, bushy',
        effects: 'Calm, sleepy, relaxed',
        terpenes: 'Myrcene, terpinolene, pinene',
        medicalUses: 'Insomnia, pain, anxiety',
        user: { connect: { id: user.id } },
      },
    })

    const blueDreamSeeds = await prisma.seed.upsert({
      where: { code: 'DEMO-SEED-BLUE-DREAM-2025' },
      update: {
        name: 'Blue Dream 2025 Batch',
        nombreCultivar: 'Blue Dream',
        country: 'United States',
        harvestYear: 2025,
        inscriptionCode: 'DEMO-BD-2025',
        flavor: 'Blueberry, sweet, herbal',
        daysTillHarvest: 63,
        dateAdded: new Date('2026-01-20T00:00:00.000Z'),
        totalSeeds: 10,
        supplier: 'Humboldt Seed Company',
        batchNumber: 'BD-2025-001',
        feminized: true,
        autoflowering: false,
        viabilityTest: 'Paper towel test, 8/10 germinated',
        storageConditions: 'Dark, dry, 4 C',
        expirationDate: new Date('2028-12-31T00:00:00.000Z'),
        parentGeneration: 'F1',
        collectionMethod: 'Hand collected',
        processingDate: new Date('2025-10-15T00:00:00.000Z'),
        active: true,
        user: { connect: { id: user.id } },
        strain: { connect: { id: blueDream.id } },
      },
      create: {
        code: 'DEMO-SEED-BLUE-DREAM-2025',
        name: 'Blue Dream 2025 Batch',
        nombreCultivar: 'Blue Dream',
        country: 'United States',
        harvestYear: 2025,
        inscriptionCode: 'DEMO-BD-2025',
        flavor: 'Blueberry, sweet, herbal',
        daysTillHarvest: 63,
        dateAdded: new Date('2026-01-20T00:00:00.000Z'),
        totalSeeds: 10,
        supplier: 'Humboldt Seed Company',
        batchNumber: 'BD-2025-001',
        feminized: true,
        autoflowering: false,
        viabilityTest: 'Paper towel test, 8/10 germinated',
        storageConditions: 'Dark, dry, 4 C',
        expirationDate: new Date('2028-12-31T00:00:00.000Z'),
        parentGeneration: 'F1',
        collectionMethod: 'Hand collected',
        processingDate: new Date('2025-10-15T00:00:00.000Z'),
        user: { connect: { id: user.id } },
        strain: { connect: { id: blueDream.id } },
      },
    })

    const northernLightsSeeds = await prisma.seed.upsert({
      where: { code: 'DEMO-SEED-NORTHERN-LIGHTS-AUTO-2026' },
      update: {
        name: 'Northern Lights Auto 2026 Batch',
        nombreCultivar: 'Northern Lights Auto',
        country: 'Netherlands',
        harvestYear: 2026,
        inscriptionCode: 'DEMO-NL-2026',
        flavor: 'Earthy, pine, sweet',
        daysTillHarvest: 56,
        dateAdded: new Date('2026-02-05T00:00:00.000Z'),
        totalSeeds: 5,
        supplier: 'Sensi Seeds',
        batchNumber: 'NL-AUTO-2026-004',
        feminized: true,
        autoflowering: true,
        viabilityTest: 'Soak test, 3/5 germinated',
        storageConditions: 'Dark, dry, 4 C',
        expirationDate: new Date('2029-06-30T00:00:00.000Z'),
        parentGeneration: 'F2',
        collectionMethod: 'Commercial',
        processingDate: new Date('2026-01-10T00:00:00.000Z'),
        active: true,
        user: { connect: { id: user.id } },
        strain: { connect: { id: northernLights.id } },
      },
      create: {
        code: 'DEMO-SEED-NORTHERN-LIGHTS-AUTO-2026',
        name: 'Northern Lights Auto 2026 Batch',
        nombreCultivar: 'Northern Lights Auto',
        country: 'Netherlands',
        harvestYear: 2026,
        inscriptionCode: 'DEMO-NL-2026',
        flavor: 'Earthy, pine, sweet',
        daysTillHarvest: 56,
        dateAdded: new Date('2026-02-05T00:00:00.000Z'),
        totalSeeds: 5,
        supplier: 'Sensi Seeds',
        batchNumber: 'NL-AUTO-2026-004',
        feminized: true,
        autoflowering: true,
        viabilityTest: 'Soak test, 3/5 germinated',
        storageConditions: 'Dark, dry, 4 C',
        expirationDate: new Date('2029-06-30T00:00:00.000Z'),
        parentGeneration: 'F2',
        collectionMethod: 'Commercial',
        processingDate: new Date('2026-01-10T00:00:00.000Z'),
        user: { connect: { id: user.id } },
        strain: { connect: { id: northernLights.id } },
      },
    })

    const springHarvest = await prisma.harvest.upsert({
      where: { code: 'DEMO-HARVEST-SPRING-2026' },
      update: {
        name: 'Spring 2026 Photoperiod Run',
        startDate: new Date('2026-03-01T00:00:00.000Z'),
        endDate: null,
        status: 'IN_PROGRESS',
        harvestType: 'PHOTOPERIOD',
        notes: 'Two Blue Dream plants in the flowering tent.',
        harvestMethod: null,
        dryingMethod: 'Hang dry',
        dryingLocation: 'Climate-controlled drying room',
        curingMethod: 'Glass jars, burped daily',
        qualityGrade: null,
        totalYield: null,
        dryingTemperature: 18,
        dryingHumidity: 55,
        moistureContent: null,
        trimLoss: null,
        active: true,
        user: { connect: { id: user.id } },
      },
      create: {
        code: 'DEMO-HARVEST-SPRING-2026',
        name: 'Spring 2026 Photoperiod Run',
        startDate: new Date('2026-03-01T00:00:00.000Z'),
        status: 'IN_PROGRESS',
        harvestType: 'PHOTOPERIOD',
        notes: 'Two Blue Dream plants in the flowering tent.',
        dryingMethod: 'Hang dry',
        dryingLocation: 'Climate-controlled drying room',
        curingMethod: 'Glass jars, burped daily',
        dryingTemperature: 18,
        dryingHumidity: 55,
        user: { connect: { id: user.id } },
      },
    })

    const autoHarvest = await prisma.harvest.upsert({
      where: { code: 'DEMO-HARVEST-AUTO-2026' },
      update: {
        name: 'Autoflower Trial 2026',
        startDate: new Date('2026-01-10T00:00:00.000Z'),
        endDate: new Date('2026-04-05T00:00:00.000Z'),
        status: 'COMPLETED',
        harvestType: 'AUTOFLOWER',
        notes: 'Completed Northern Lights Auto trial in a 2x2 tent.',
        harvestMethod: 'Wet trim',
        dryingMethod: 'Hang dry',
        dryingLocation: 'Drying tent',
        curingMethod: 'Glass jars, 14 days',
        qualityGrade: 'GOOD',
        totalYield: 420.5,
        dryingTemperature: 18,
        dryingHumidity: 55,
        moistureContent: 11,
        trimLoss: 35,
        active: true,
        user: { connect: { id: user.id } },
      },
      create: {
        code: 'DEMO-HARVEST-AUTO-2026',
        name: 'Autoflower Trial 2026',
        startDate: new Date('2026-01-10T00:00:00.000Z'),
        endDate: new Date('2026-04-05T00:00:00.000Z'),
        status: 'COMPLETED',
        harvestType: 'AUTOFLOWER',
        notes: 'Completed Northern Lights Auto trial in a 2x2 tent.',
        harvestMethod: 'Wet trim',
        dryingMethod: 'Hang dry',
        dryingLocation: 'Drying tent',
        curingMethod: 'Glass jars, 14 days',
        qualityGrade: 'GOOD',
        totalYield: 420.5,
        dryingTemperature: 18,
        dryingHumidity: 55,
        moistureContent: 11,
        trimLoss: 35,
        user: { connect: { id: user.id } },
      },
    })

    const blueDreamPlant = await prisma.plant.upsert({
      where: { code: 'DEMO-PLANT-BLUE-DREAM-01' },
      update: {
        status: 'FLOWERING',
        plantedDate: new Date('2026-03-01T00:00:00.000Z'),
        floweringDate: new Date('2026-04-01T00:00:00.000Z'),
        expectedHarvestDate: new Date('2026-06-01T00:00:00.000Z'),
        expectedFloweringDate: new Date('2026-04-01T00:00:00.000Z'),
        heightCm: 92,
        health: 'EXCELLENT',
        location: 'Flower tent A',
        notes: 'Mainlined plant with eight main colas.',
        lightCycle: '12/12',
        potSize: '15 L fabric pot',
        wetWeight: null,
        dryWeight: null,
        quality: null,
        ph: 6.35,
        ec: 1.45,
        temperature: 24.5,
        humidity: 48.0,
        nutrients: 'Flora Series',
        training: 'Mainlining and LST',
        lastWateredAt: new Date('2026-05-20T00:00:00.000Z'),
        nextWateringAt: new Date('2026-05-22T00:00:00.000Z'),
        active: true,
        user: { connect: { id: user.id } },
        seed: { connect: { id: blueDreamSeeds.id } },
        harvest: { connect: { id: springHarvest.id } },
      },
      create: {
        code: 'DEMO-PLANT-BLUE-DREAM-01',
        status: 'FLOWERING',
        plantedDate: new Date('2026-03-01T00:00:00.000Z'),
        floweringDate: new Date('2026-04-01T00:00:00.000Z'),
        expectedHarvestDate: new Date('2026-06-01T00:00:00.000Z'),
        expectedFloweringDate: new Date('2026-04-01T00:00:00.000Z'),
        heightCm: 92,
        health: 'EXCELLENT',
        location: 'Flower tent A',
        notes: 'Mainlined plant with eight main colas.',
        lightCycle: '12/12',
        potSize: '15 L fabric pot',
        ph: 6.35,
        ec: 1.45,
        temperature: 24.5,
        humidity: 48.0,
        nutrients: 'Flora Series',
        training: 'Mainlining and LST',
        lastWateredAt: new Date('2026-05-20T00:00:00.000Z'),
        nextWateringAt: new Date('2026-05-22T00:00:00.000Z'),
        user: { connect: { id: user.id } },
        seed: { connect: { id: blueDreamSeeds.id } },
        harvest: { connect: { id: springHarvest.id } },
      },
    })

    const northernLightsPlant = await prisma.plant.upsert({
      where: { code: 'DEMO-PLANT-NORTHERN-LIGHTS-01' },
      update: {
        status: 'HARVESTED',
        plantedDate: new Date('2026-01-10T00:00:00.000Z'),
        floweringDate: new Date('2026-02-15T00:00:00.000Z'),
        expectedHarvestDate: new Date('2026-03-20T00:00:00.000Z'),
        expectedFloweringDate: new Date('2026-02-15T00:00:00.000Z'),
        heightCm: 68,
        health: 'GOOD',
        location: 'Auto tent B',
        notes: 'Compact autoflower, harvested after 84 days from seed.',
        lightCycle: '20/4',
        potSize: '11 L fabric pot',
        wetWeight: 520.25,
        dryWeight: 118.75,
        quality: 'GOOD',
        ph: 6.4,
        ec: 1.6,
        temperature: 23.0,
        humidity: 52.0,
        nutrients: 'Flora Series',
        training: 'Light LST',
        lastWateredAt: new Date('2026-03-18T00:00:00.000Z'),
        nextWateringAt: null,
        active: true,
        user: { connect: { id: user.id } },
        seed: { connect: { id: northernLightsSeeds.id } },
        harvest: { connect: { id: autoHarvest.id } },
      },
      create: {
        code: 'DEMO-PLANT-NORTHERN-LIGHTS-01',
        status: 'HARVESTED',
        plantedDate: new Date('2026-01-10T00:00:00.000Z'),
        floweringDate: new Date('2026-02-15T00:00:00.000Z'),
        expectedHarvestDate: new Date('2026-03-20T00:00:00.000Z'),
        expectedFloweringDate: new Date('2026-02-15T00:00:00.000Z'),
        heightCm: 68,
        health: 'GOOD',
        location: 'Auto tent B',
        notes: 'Compact autoflower, harvested after 84 days from seed.',
        lightCycle: '20/4',
        potSize: '11 L fabric pot',
        wetWeight: 520.25,
        dryWeight: 118.75,
        quality: 'GOOD',
        ph: 6.4,
        ec: 1.6,
        temperature: 23.0,
        humidity: 52.0,
        nutrients: 'Flora Series',
        training: 'Light LST',
        lastWateredAt: new Date('2026-03-18T00:00:00.000Z'),
        user: { connect: { id: user.id } },
        seed: { connect: { id: northernLightsSeeds.id } },
        harvest: { connect: { id: autoHarvest.id } },
      },
    })

    await prisma.plantGrowthLog.upsert({
      where: { id: DEMO_IDS.blueDreamLog },
      update: {
        date: new Date('2026-05-18T00:00:00.000Z'),
        type: 'MEASUREMENT',
        phase: 'FLOWERING',
        notes: 'Week 7 flower check.',
        plant: { connect: { id: blueDreamPlant.id } },
        harvest: { connect: { id: springHarvest.id } },
      },
      create: {
        id: DEMO_IDS.blueDreamLog,
        date: new Date('2026-05-18T00:00:00.000Z'),
        type: 'MEASUREMENT',
        phase: 'FLOWERING',
        notes: 'Week 7 flower check.',
        plant: { connect: { id: blueDreamPlant.id } },
        harvest: { connect: { id: springHarvest.id } },
      },
    })

    await prisma.growthMeasurementLog.upsert({
      where: { logId: DEMO_IDS.blueDreamLog },
      update: {
        heightCm: 92,
        widthCm: 74,
        nodeCount: 18,
        leafColor: 'Deep green',
        vigorScore: 9,
        temperature: 24.5,
        humidity: 48,
        ph: 6.35,
        ec: 1.45,
      },
      create: {
        id: DEMO_IDS.blueDreamMeasurement,
        heightCm: 92,
        widthCm: 74,
        nodeCount: 18,
        leafColor: 'Deep green',
        vigorScore: 9,
        temperature: 24.5,
        humidity: 48,
        ph: 6.35,
        ec: 1.45,
        log: { connect: { id: DEMO_IDS.blueDreamLog } },
      },
    })

    await prisma.plantGrowthLog.upsert({
      where: { id: DEMO_IDS.northernLightsLog },
      update: {
        date: new Date('2026-02-20T00:00:00.000Z'),
        type: 'NUTRIENTS',
        phase: 'FLOWERING',
        notes: 'Flower week 1 feeding.',
        plant: { connect: { id: northernLightsPlant.id } },
        harvest: { connect: { id: autoHarvest.id } },
      },
      create: {
        id: DEMO_IDS.northernLightsLog,
        date: new Date('2026-02-20T00:00:00.000Z'),
        type: 'NUTRIENTS',
        phase: 'FLOWERING',
        notes: 'Flower week 1 feeding.',
        plant: { connect: { id: northernLightsPlant.id } },
        harvest: { connect: { id: autoHarvest.id } },
      },
    })

    await prisma.nutrientLog.upsert({
      where: { logId: DEMO_IDS.northernLightsLog },
      update: {
        nutrientName: 'FloraBloom',
        brand: 'General Hydroponics',
        dosage: '5 ml/L',
        method: 'HYDROPONIC',
        phAdjusted: true,
        ecValue: 1.6,
        runoffObserved: true,
      },
      create: {
        id: DEMO_IDS.northernLightsNutrient,
        nutrientName: 'FloraBloom',
        brand: 'General Hydroponics',
        dosage: '5 ml/L',
        method: 'HYDROPONIC',
        phAdjusted: true,
        ecValue: 1.6,
        runoffObserved: true,
        log: { connect: { id: DEMO_IDS.northernLightsLog } },
      },
    })

    const timelineEvents = [
      {
        id: DEMO_IDS.springSeedPlanted,
        date: new Date('2026-03-01T00:00:00.000Z'),
        event: 'SEED_PLANTED' as const,
        description: 'Blue Dream seeds planted in starter cubes.',
        harvestId: springHarvest.id,
      },
      {
        id: DEMO_IDS.springVegetative,
        date: new Date('2026-03-15T00:00:00.000Z'),
        event: 'VEGETATIVE_STARTED' as const,
        description: 'Seedlings moved under 18/6 lighting.',
        harvestId: springHarvest.id,
      },
      {
        id: DEMO_IDS.springFlowering,
        date: new Date('2026-04-01T00:00:00.000Z'),
        event: 'FLOWERING_STARTED' as const,
        description: 'Light cycle switched to 12/12.',
        harvestId: springHarvest.id,
      },
      {
        id: DEMO_IDS.autoHarvestStarted,
        date: new Date('2026-03-20T00:00:00.000Z'),
        event: 'HARVEST_STARTED' as const,
        description: 'Northern Lights Auto chopped at day 84.',
        harvestId: autoHarvest.id,
      },
      {
        id: DEMO_IDS.autoDryingComplete,
        date: new Date('2026-03-30T00:00:00.000Z'),
        event: 'DRYING_COMPLETE' as const,
        description: 'Branches dried to 11% moisture.',
        harvestId: autoHarvest.id,
      },
      {
        id: DEMO_IDS.autoCuringComplete,
        date: new Date('2026-04-05T00:00:00.000Z'),
        event: 'CURING_COMPLETE' as const,
        description: 'Cured for 14 days in glass jars.',
        harvestId: autoHarvest.id,
      },
    ]

    for (const timelineEvent of timelineEvents) {
      await prisma.harvestTimeline.upsert({
        where: { id: timelineEvent.id },
        update: {
          date: timelineEvent.date,
          event: timelineEvent.event,
          description: timelineEvent.description,
          harvest: { connect: { id: timelineEvent.harvestId } },
        },
        create: {
          id: timelineEvent.id,
          date: timelineEvent.date,
          event: timelineEvent.event,
          description: timelineEvent.description,
          harvest: { connect: { id: timelineEvent.harvestId } },
        },
      })
    }

    console.log('Demo fixtures seeded successfully.')
    console.log(`Demo user: ${user.email} (${user.externalId})`)
    console.log(
      `Strains: ${blueDream.name}, ${northernLights.name}; seeds: ${blueDreamSeeds.code}, ${northernLightsSeeds.code}`,
    )
    console.log(
      `Harvests: ${springHarvest.code}, ${autoHarvest.code}; plants: ${blueDreamPlant.code}, ${northernLightsPlant.code}`,
    )
  } finally {
    await prisma.$disconnect()
    await pool.end()
  }
}

void main().catch((error: unknown) => {
  console.error('Demo seed failed:', error)
  process.exitCode = 1
})
