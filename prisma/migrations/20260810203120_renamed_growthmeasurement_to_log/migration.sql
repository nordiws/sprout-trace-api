/*
  Warnings:

  - You are about to drop the `GrowthMeasurement` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "GrowthMeasurement" DROP CONSTRAINT "GrowthMeasurement_logId_fkey";

-- DropTable
DROP TABLE "GrowthMeasurement";

-- CreateTable
CREATE TABLE "GrowthMeasurementLog" (
    "id" TEXT NOT NULL,
    "heightCm" INTEGER,
    "widthCm" INTEGER,
    "nodeCount" INTEGER,
    "leafColor" TEXT,
    "vigorScore" INTEGER,
    "temperature" TEXT,
    "humidity" TEXT,
    "ph" TEXT,
    "ec" TEXT,
    "logId" TEXT NOT NULL,

    CONSTRAINT "GrowthMeasurementLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GrowthMeasurementLog_logId_key" ON "GrowthMeasurementLog"("logId");

-- AddForeignKey
ALTER TABLE "GrowthMeasurementLog" ADD CONSTRAINT "GrowthMeasurementLog_logId_fkey" FOREIGN KEY ("logId") REFERENCES "PlantGrowthLog"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
