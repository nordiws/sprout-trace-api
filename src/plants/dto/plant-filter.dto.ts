import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator'
import { PlantHealth, PlantPropagationType, PlantStatus } from '@prisma/client'
import { ApiProperty } from '@nestjs/swagger'
import { PaginationFilterDTO } from 'src/common/dto/pagination-filter.dto'

export class PlantFiltersDTO extends PaginationFilterDTO {
  @ApiProperty({ enum: PlantStatus, required: false })
  @IsOptional()
  @IsEnum(PlantStatus)
  status?: PlantStatus

  @ApiProperty({ enum: PlantHealth, required: false })
  @IsOptional()
  @IsEnum(PlantHealth)
  health?: PlantHealth

  @ApiProperty({ enum: PlantPropagationType, required: false })
  @IsOptional()
  @IsEnum(PlantPropagationType)
  propagationType?: PlantPropagationType

  @IsOptional()
  @IsUUID()
  strainId?: string

  @IsOptional()
  @IsUUID()
  harvestId?: string

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string
}
