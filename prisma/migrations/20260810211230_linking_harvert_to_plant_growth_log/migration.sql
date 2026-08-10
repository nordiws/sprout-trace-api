/*
  Warnings:

  - Added the required column `harvestId` to the `PlantGrowthLog` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "PlantGrowthLog" DROP CONSTRAINT "PlantGrowthLog_plantId_fkey";

-- AlterTable
ALTER TABLE "PlantGrowthLog" ADD COLUMN     "harvestId" TEXT NOT NULL,
ALTER COLUMN "plantId" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "PlantGrowthLog_harvestId_idx" ON "PlantGrowthLog"("harvestId");

-- AddForeignKey
ALTER TABLE "PlantGrowthLog" ADD CONSTRAINT "PlantGrowthLog_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlantGrowthLog" ADD CONSTRAINT "PlantGrowthLog_harvestId_fkey" FOREIGN KEY ("harvestId") REFERENCES "Harvest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
