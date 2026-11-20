-- Remove the redundant index on the User primary key.
DROP INDEX "User_id_idx";

-- Plant growth-log detail queries filter and order by plant/date.
DROP INDEX "PlantGrowthLog_plantId_idx";
DROP INDEX "PlantGrowthLog_date_idx";
CREATE INDEX "PlantGrowthLog_plantId_date_idx" ON "PlantGrowthLog"("plantId", "date");

-- Harvest timelines are always read for one harvest in date order.
DROP INDEX "HarvestTimeline_harvestId_idx";
CREATE INDEX "HarvestTimeline_harvestId_date_idx" ON "HarvestTimeline"("harvestId", "date");
