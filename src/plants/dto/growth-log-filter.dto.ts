import { PlantGrowthLogType } from '@prisma/client'
import { ApiProperty } from '@nestjs/swagger'
import { IsDateString, IsEnum, IsOptional, IsUUID } from 'class-validator'
import { PaginationFilterDTO } from 'src/common/dto/pagination-filter.dto'

export class GrowthLogFilterDTO extends PaginationFilterDTO {
  @ApiProperty({ enum: PlantGrowthLogType, required: false })
  @IsOptional()
  @IsEnum(PlantGrowthLogType)
  type?: PlantGrowthLogType

  @IsOptional()
  @IsUUID()
  plantId?: string

  @IsOptional()
  @IsDateString()
  from?: string

  @IsOptional()
  @IsDateString()
  to?: string
}
