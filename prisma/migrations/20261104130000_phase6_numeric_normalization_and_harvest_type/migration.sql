-- Phase 6: normalize numeric fields and rename HarvestType values.
--
-- Unit conventions:
--   Strain.thc / Strain.cbd      percentage
--   Harvest.totalYield           grams
--   Plant.wetWeight / dryWeight  grams
--   Plant.temperature            Celsius
--   Plant.humidity               percentage
--   Plant.ec                     mS/cm
--
-- Existing text values are parsed by extracting the first numeric token.
-- Values containing "kg" are converted to grams. Unparseable values become NULL.

-- IMP-07: rename the Spanish enum values while preserving existing rows.
ALTER TYPE "HarvestType" RENAME VALUE 'FOTO_PERIODICA' TO 'PHOTOPERIOD';
ALTER TYPE "HarvestType" RENAME VALUE 'AUTOMATICA' TO 'AUTOFLOWER';

-- IMP-08: Strain THC/CBD percentages.
ALTER TABLE "Strain"
  ALTER COLUMN "thc" TYPE DECIMAL(6, 2)
  USING NULLIF(
    substring(replace("thc", ',', '.') from '[-+]?[0-9]*[.]?[0-9]+'),
    ''
  )::numeric;
ALTER TABLE "Strain" ALTER COLUMN "thc" DROP NOT NULL;

ALTER TABLE "Strain"
  ALTER COLUMN "cbd" TYPE DECIMAL(6, 2)
  USING NULLIF(
    substring(replace("cbd", ',', '.') from '[-+]?[0-9]*[.]?[0-9]+'),
    ''
  )::numeric;
ALTER TABLE "Strain" ALTER COLUMN "cbd" DROP NOT NULL;

-- IMP-08: Seed harvest year.
ALTER TABLE "Seed"
  ALTER COLUMN "harvestYear" TYPE INTEGER
  USING NULLIF(substring("harvestYear" from '[0-9]{4}'), '')::integer;
ALTER TABLE "Seed" ALTER COLUMN "harvestYear" DROP NOT NULL;

-- IMP-08: Harvest total yield, normalized to grams.
ALTER TABLE "Harvest"
  ALTER COLUMN "totalYield" TYPE DECIMAL(12, 2)
  USING CASE
    WHEN lower("totalYield") LIKE '%kg%' THEN
      (
        NULLIF(
          substring(replace("totalYield", ',', '.') from '[-+]?[0-9]*[.]?[0-9]+'),
          ''
        )::numeric
      ) * 1000
    ELSE
      NULLIF(
        substring(replace("totalYield", ',', '.') from '[-+]?[0-9]*[.]?[0-9]+'),
        ''
      )::numeric
  END;

-- IMP-08: Plant environment and weight fields.
ALTER TABLE "Plant"
  ALTER COLUMN "wetWeight" TYPE DECIMAL(12, 2)
  USING CASE
    WHEN lower("wetWeight") LIKE '%kg%' THEN
      (
        NULLIF(
          substring(replace("wetWeight", ',', '.') from '[-+]?[0-9]*[.]?[0-9]+'),
          ''
        )::numeric
      ) * 1000
    ELSE
      NULLIF(
        substring(replace("wetWeight", ',', '.') from '[-+]?[0-9]*[.]?[0-9]+'),
        ''
      )::numeric
  END;

ALTER TABLE "Plant"
  ALTER COLUMN "dryWeight" TYPE DECIMAL(12, 2)
  USING CASE
    WHEN lower("dryWeight") LIKE '%kg%' THEN
      (
        NULLIF(
          substring(replace("dryWeight", ',', '.') from '[-+]?[0-9]*[.]?[0-9]+'),
          ''
        )::numeric
      ) * 1000
    ELSE
      NULLIF(
        substring(replace("dryWeight", ',', '.') from '[-+]?[0-9]*[.]?[0-9]+'),
        ''
      )::numeric
  END;

ALTER TABLE "Plant"
  ALTER COLUMN "ph" TYPE DECIMAL(4, 2)
  USING NULLIF(
    substring(replace("ph", ',', '.') from '[-+]?[0-9]*[.]?[0-9]+'),
    ''
  )::numeric;

ALTER TABLE "Plant"
  ALTER COLUMN "ec" TYPE DECIMAL(6, 2)
  USING NULLIF(
    substring(replace("ec", ',', '.') from '[-+]?[0-9]*[.]?[0-9]+'),
    ''
  )::numeric;

ALTER TABLE "Plant"
  ALTER COLUMN "temperature" TYPE DECIMAL(5, 2)
  USING NULLIF(
    substring(replace("temperature", ',', '.') from '[-+]?[0-9]*[.]?[0-9]+'),
    ''
  )::numeric;

ALTER TABLE "Plant"
  ALTER COLUMN "humidity" TYPE DECIMAL(5, 2)
  USING NULLIF(
    substring(replace("humidity", ',', '.') from '[-+]?[0-9]*[.]?[0-9]+'),
    ''
  )::numeric;
