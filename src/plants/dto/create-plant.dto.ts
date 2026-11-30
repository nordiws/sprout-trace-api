import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator'
import { Prisma } from '@prisma/client'
import { PlantHealth, PlantPropagationType, PlantStatus } from '@prisma/client'
import { ApiProperty } from '@nestjs/swagger'
import { EntityCodePrefix } from 'src/common/enums/entity-code-prefix.enum'
import { generateCode } from 'src/common/utils/string.util'

export class CreatePlantDTO {
  @ApiProperty({ enum: PlantStatus, required: false })
  @IsOptional()
  @IsEnum(PlantStatus)
  status: PlantStatus

  @IsDateString()
  plantedDate: string

  @ApiProperty({ required: false, nullable: true, type: String })
  @IsOptional()
  @IsDateString()
  floweringDate?: string | null

  @IsDateString()
  expectedHarvestDate: string

  @ApiProperty({ required: false, nullable: true, type: String })
  @IsOptional()
  @IsDateString()
  expectedFloweringDate?: string | null

  @IsOptional()
  @IsInt()
  @Min(0)
  heightCm?: number

  @ApiProperty({ enum: PlantHealth, required: false })
  @IsOptional()
  @IsEnum(PlantHealth)
  health: PlantHealth

  @IsString()
  location: string

  @IsOptional()
  @IsString()
  notes?: string

  @IsOptional()
  @IsString()
  imageUrl?: string

  @ApiProperty({ required: false, nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  imagePublicId?: string | null

  @IsUUID()
  seedId: string

  @IsUUID()
  harvestId: string

  @IsOptional()
  @IsUUID()
  motherPlantId?: string

  @ApiProperty({ enum: PlantPropagationType, required: false })
  @IsOptional()
  @IsEnum(PlantPropagationType)
  propagationType?: PlantPropagationType

  @IsOptional()
  @IsString()
  lightCycle?: string

  toEntity(userId: string): Prisma.PlantCreateInput {
    return {
      code: generateCode(EntityCodePrefix.PLANT),
      status: this.status || PlantStatus.SEEDLING,
      plantedDate: new Date(this.plantedDate),
      floweringDate: this.floweringDate ? new Date(this.floweringDate) : null,
      expectedHarvestDate: new Date(this.expectedHarvestDate),
      expectedFloweringDate: this.expectedFloweringDate
        ? new Date(this.expectedFloweringDate)
        : null,
      heightCm: this.heightCm,
      health: this.health ?? PlantHealth.GOOD,
      location: this.location,
      notes: this.notes,
      imageUrl: this.imageUrl,
      imagePublicId: this.imagePublicId,
      lightCycle: this.lightCycle,
      propagationType: this.propagationType ?? PlantPropagationType.SEED,
      user: { connect: { id: userId } },
      harvest: { connect: { id: this.harvestId } },
      seed: { connect: { id: this.seedId } },
      ...(this.motherPlantId && {
        motherPlant: { connect: { id: this.motherPlantId } },
      }),
    }
  }
}
