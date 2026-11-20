-- Phase 7: traceability model.
--
-- Goals:
--   * Plant provenance is Seed -> Strain; Plant.strainId is removed.
--   * Plants cannot move between harvests.
--   * Growth logs are harvest-scoped with optional plant attribution.
--   * Germination is derived from seed-propagated plants.
--   * Remaining numeric strings are normalized.
--
-- This migration validates existing data before dropping or constraining
-- columns. It is intentionally strict: run it against a backup first.

-- 1. Plant propagation type (seed-grown vs clone).
CREATE TYPE "PlantPropagationType" AS ENUM ('SEED', 'CLONE');

ALTER TABLE "Plant"
  ADD COLUMN "propagationType" "PlantPropagationType" NOT NULL DEFAULT 'SEED',
  ADD COLUMN "motherPlantId" TEXT;

-- 2. Ensure every plant's denormalized strain matches its seed before dropping it.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "Plant" p
    JOIN "Seed" s ON s.id = p."seedId"
    WHERE p."strainId" <> s."strainId"
  ) THEN
    RAISE EXCEPTION
      'Phase 7 aborted: at least one Plant.strainId differs from its Seed.strainId. Resolve the mismatches before migrating.';
  END IF;
END $$;

ALTER TABLE "Plant" DROP CONSTRAINT IF EXISTS "Plant_strainId_fkey";
DROP INDEX IF EXISTS "Plant_strainId_idx";
ALTER TABLE "Plant" DROP COLUMN "strainId";

-- 3. Rename plant fields to explicit, unit-bearing names.
ALTER TABLE "Plant" RENAME COLUMN "expectedHarvest" TO "expectedHarvestDate";
ALTER TABLE "Plant" RENAME COLUMN "expectedFlowering" TO "expectedFloweringDate";
ALTER TABLE "Plant" RENAME COLUMN "height" TO "heightCm";
ALTER TABLE "Plant" RENAME COLUMN "lastWatered" TO "lastWateredAt";
ALTER TABLE "Plant" RENAME COLUMN "nextWatering" TO "nextWateringAt";

-- Legacy watering values are free text; keep parseable ISO-like dates and null the rest.
ALTER TABLE "Plant"
  ALTER COLUMN "lastWateredAt" TYPE TIMESTAMP(3)
  USING CASE
    WHEN "lastWateredAt" ~ '^\s*[0-9]{4}-[0-9]{2}-[0-9]{2}' THEN "lastWateredAt"::timestamp
    ELSE NULL
  END;

ALTER TABLE "Plant"
  ALTER COLUMN "nextWateringAt" TYPE TIMESTAMP(3)
  USING CASE
    WHEN "nextWateringAt" ~ '^\s*[0-9]{4}-[0-9]{2}-[0-9]{2}' THEN "nextWateringAt"::timestamp
    ELSE NULL
  END;

-- 4. Normalize remaining numeric strings.
ALTER TABLE "GrowthMeasurementLog"
  ALTER COLUMN "temperature" TYPE DECIMAL(5, 2)
  USING NULLIF(
    substring(replace("temperature", ',', '.') from '[-+]?[0-9]*[.]?[0-9]+'),
    ''
  )::numeric;

ALTER TABLE "GrowthMeasurementLog"
  ALTER COLUMN "humidity" TYPE DECIMAL(5, 2)
  USING NULLIF(
    substring(replace("humidity", ',', '.') from '[-+]?[0-9]*[.]?[0-9]+'),
    ''
  )::numeric;

ALTER TABLE "GrowthMeasurementLog"
  ALTER COLUMN "ph" TYPE DECIMAL(4, 2)
  USING NULLIF(
    substring(replace("ph", ',', '.') from '[-+]?[0-9]*[.]?[0-9]+'),
    ''
  )::numeric;

ALTER TABLE "GrowthMeasurementLog"
  ALTER COLUMN "ec" TYPE DECIMAL(6, 2)
  USING NULLIF(
    substring(replace("ec", ',', '.') from '[-+]?[0-9]*[.]?[0-9]+'),
    ''
  )::numeric;

ALTER TABLE "NutrientLog"
  ALTER COLUMN "ecValue" TYPE DECIMAL(6, 2)
  USING NULLIF(
    substring(replace("ecValue", ',', '.') from '[-+]?[0-9]*[.]?[0-9]+'),
    ''
  )::numeric;

ALTER TABLE "Harvest"
  ALTER COLUMN "dryingTemperature" TYPE DECIMAL(5, 2)
  USING NULLIF(
    substring(replace("dryingTemperature", ',', '.') from '[-+]?[0-9]*[.]?[0-9]+'),
    ''
  )::numeric;

ALTER TABLE "Harvest"
  ALTER COLUMN "dryingHumidity" TYPE DECIMAL(5, 2)
  USING NULLIF(
    substring(replace("dryingHumidity", ',', '.') from '[-+]?[0-9]*[.]?[0-9]+'),
    ''
  )::numeric;

ALTER TABLE "Harvest"
  ALTER COLUMN "moistureContent" TYPE DECIMAL(5, 2)
  USING NULLIF(
    substring(replace("moistureContent", ',', '.') from '[-+]?[0-9]*[.]?[0-9]+'),
    ''
  )::numeric;

ALTER TABLE "Harvest"
  ALTER COLUMN "trimLoss" TYPE DECIMAL(12, 2)
  USING NULLIF(
    substring(replace("trimLoss", ',', '.') from '[-+]?[0-9]*[.]?[0-9]+'),
    ''
  )::numeric;

ALTER TABLE "Seed"
  ALTER COLUMN "daysTillHarvest" TYPE INTEGER
  USING NULLIF(substring("daysTillHarvest" from '[0-9]+'), '')::integer;
ALTER TABLE "Seed" ALTER COLUMN "daysTillHarvest" DROP NOT NULL;

-- 5. Germination is derived from plants; legacy stored values are removed.
ALTER TABLE "Seed" DROP COLUMN "germinated";
ALTER TABLE "Seed" DROP COLUMN "germinationRate";

-- 6. Legacy duplicate/typo columns.
ALTER TABLE "Seed" DROP COLUMN "flavorProfile";
ALTER TABLE "Strain" DROP COLUMN "gennetics";

-- 7. Audit timestamps for append-only child rows.
ALTER TABLE "GrowthMeasurementLog"
  ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "NutrientLog"
  ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "TreatmentLog"
  ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "PestLog"
  ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "TrainingLog"
  ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "HarvestTimeline"
  ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- 8. Unique seed identifiers. Abort with a clear message on duplicates.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "Seed"
    GROUP BY "userId", "inscriptionCode"
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION
      'Phase 7 aborted: duplicate Seed.inscriptionCode values exist for the same user.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM "Seed"
    WHERE "batchNumber" IS NOT NULL
    GROUP BY "userId", "strainId", "batchNumber"
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION
      'Phase 7 aborted: duplicate Seed.batchNumber values exist for the same user and strain.';
  END IF;
END $$;

CREATE UNIQUE INDEX "Seed_userId_inscriptionCode_key"
  ON "Seed"("userId", "inscriptionCode");
CREATE UNIQUE INDEX "Seed_userId_strainId_batchNumber_key"
  ON "Seed"("userId", "strainId", "batchNumber");

-- 9. Clone provenance.
CREATE INDEX "Plant_motherPlantId_idx" ON "Plant"("motherPlantId");
ALTER TABLE "Plant"
  ADD CONSTRAINT "Plant_motherPlantId_fkey"
  FOREIGN KEY ("motherPlantId") REFERENCES "Plant"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- 10. Growth-log / plant / harvest consistency.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "PlantGrowthLog" l
    JOIN "Plant" p ON p.id = l."plantId"
    WHERE l."plantId" IS NOT NULL
      AND p."harvestId" <> l."harvestId"
  ) THEN
    RAISE EXCEPTION
      'Phase 7 aborted: at least one PlantGrowthLog.harvestId differs from its Plant.harvestId. Resolve the mismatches before migrating.';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION "check_plant_growth_log_plant_harvest"()
RETURNS trigger AS $$
BEGIN
  IF NEW."plantId" IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM "Plant" p
      WHERE p.id = NEW."plantId"
        AND p."harvestId" = NEW."harvestId"
    ) THEN
      RAISE EXCEPTION
        'PlantGrowthLog.plantId % does not belong to harvest %',
        NEW."plantId",
        NEW."harvestId";
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "PlantGrowthLog_plant_harvest_check" ON "PlantGrowthLog";
CREATE TRIGGER "PlantGrowthLog_plant_harvest_check"
BEFORE INSERT OR UPDATE ON "PlantGrowthLog"
FOR EACH ROW EXECUTE FUNCTION "check_plant_growth_log_plant_harvest"();

DROP INDEX IF EXISTS "PlantGrowthLog_harvestId_idx";
CREATE INDEX "PlantGrowthLog_harvestId_date_idx"
  ON "PlantGrowthLog"("harvestId", "date");

-- 11. Range and ordering checks. NOT VALID keeps legacy rows from blocking the
-- migration while still enforcing the rules for new writes.
ALTER TABLE "Plant"
  ADD CONSTRAINT "Plant_ph_range" CHECK ("ph" IS NULL OR ("ph" >= 0 AND "ph" <= 14)) NOT VALID,
  ADD CONSTRAINT "Plant_humidity_range" CHECK ("humidity" IS NULL OR ("humidity" >= 0 AND "humidity" <= 100)) NOT VALID,
  ADD CONSTRAINT "Plant_heightCm_non_negative" CHECK ("heightCm" IS NULL OR "heightCm" >= 0) NOT VALID,
  ADD CONSTRAINT "Plant_weights_non_negative" CHECK (
    ("wetWeight" IS NULL OR "wetWeight" >= 0)
    AND ("dryWeight" IS NULL OR "dryWeight" >= 0)
  ) NOT VALID,
  ADD CONSTRAINT "Plant_dates_ordered" CHECK (
    ("floweringDate" IS NULL OR "floweringDate" >= "plantedDate")
    AND ("expectedFloweringDate" IS NULL OR "expectedFloweringDate" >= "plantedDate")
    AND ("expectedHarvestDate" >= "plantedDate")
  ) NOT VALID;

ALTER TABLE "Strain"
  ADD CONSTRAINT "Strain_thc_range" CHECK ("thc" IS NULL OR ("thc" >= 0 AND "thc" <= 100)) NOT VALID,
  ADD CONSTRAINT "Strain_cbd_range" CHECK ("cbd" IS NULL OR ("cbd" >= 0 AND "cbd" <= 100)) NOT VALID;

ALTER TABLE "Harvest"
  ADD CONSTRAINT "Harvest_totalYield_non_negative" CHECK ("totalYield" IS NULL OR "totalYield" >= 0) NOT VALID,
  ADD CONSTRAINT "Harvest_dryingTemperature_range" CHECK (
    "dryingTemperature" IS NULL OR ("dryingTemperature" >= -50 AND "dryingTemperature" <= 100)
  ) NOT VALID,
  ADD CONSTRAINT "Harvest_dryingHumidity_range" CHECK (
    "dryingHumidity" IS NULL OR ("dryingHumidity" >= 0 AND "dryingHumidity" <= 100)
  ) NOT VALID,
  ADD CONSTRAINT "Harvest_moistureContent_range" CHECK (
    "moistureContent" IS NULL OR ("moistureContent" >= 0 AND "moistureContent" <= 100)
  ) NOT VALID,
  ADD CONSTRAINT "Harvest_trimLoss_non_negative" CHECK ("trimLoss" IS NULL OR "trimLoss" >= 0) NOT VALID,
  ADD CONSTRAINT "Harvest_dates_ordered" CHECK ("endDate" IS NULL OR "endDate" >= "startDate") NOT VALID;

ALTER TABLE "Seed"
  ADD CONSTRAINT "Seed_totalSeeds_positive" CHECK ("totalSeeds" >= 1) NOT VALID,
  ADD CONSTRAINT "Seed_harvestYear_range" CHECK (
    "harvestYear" IS NULL OR ("harvestYear" >= 1900 AND "harvestYear" <= 2100)
  ) NOT VALID,
  ADD CONSTRAINT "Seed_daysTillHarvest_non_negative" CHECK (
    "daysTillHarvest" IS NULL OR "daysTillHarvest" >= 0
  ) NOT VALID,
  ADD CONSTRAINT "Seed_dates_ordered" CHECK (
    "expirationDate" IS NULL OR "processingDate" IS NULL OR "expirationDate" >= "processingDate"
  ) NOT VALID;

ALTER TABLE "GrowthMeasurementLog"
  ADD CONSTRAINT "GrowthMeasurementLog_heightCm_non_negative" CHECK ("heightCm" IS NULL OR "heightCm" >= 0) NOT VALID,
  ADD CONSTRAINT "GrowthMeasurementLog_widthCm_non_negative" CHECK ("widthCm" IS NULL OR "widthCm" >= 0) NOT VALID,
  ADD CONSTRAINT "GrowthMeasurementLog_nodeCount_non_negative" CHECK ("nodeCount" IS NULL OR "nodeCount" >= 0) NOT VALID,
  ADD CONSTRAINT "GrowthMeasurementLog_vigorScore_non_negative" CHECK ("vigorScore" IS NULL OR "vigorScore" >= 0) NOT VALID,
  ADD CONSTRAINT "GrowthMeasurementLog_temperature_range" CHECK (
    "temperature" IS NULL OR ("temperature" >= -50 AND "temperature" <= 100)
  ) NOT VALID,
  ADD CONSTRAINT "GrowthMeasurementLog_humidity_range" CHECK (
    "humidity" IS NULL OR ("humidity" >= 0 AND "humidity" <= 100)
  ) NOT VALID,
  ADD CONSTRAINT "GrowthMeasurementLog_ph_range" CHECK ("ph" IS NULL OR ("ph" >= 0 AND "ph" <= 14)) NOT VALID,
  ADD CONSTRAINT "GrowthMeasurementLog_ec_non_negative" CHECK ("ec" IS NULL OR "ec" >= 0) NOT VALID;

ALTER TABLE "NutrientLog"
  ADD CONSTRAINT "NutrientLog_ecValue_non_negative" CHECK ("ecValue" IS NULL OR "ecValue" >= 0) NOT VALID;
