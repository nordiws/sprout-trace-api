import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator'
import { HarvestStatus, HarvestType } from '@prisma/client'
import { ApiProperty } from '@nestjs/swagger'
import { PaginationFilterDTO } from 'src/common/dto/pagination-filter.dto'

export class HarvestFiltersDTO extends PaginationFilterDTO {
  @ApiProperty({ enum: HarvestStatus, required: false })
  @IsOptional()
  @IsEnum(HarvestStatus)
  status?: HarvestStatus

  @ApiProperty({ enum: HarvestType, required: false })
  @IsOptional()
  @IsEnum(HarvestType)
  harvestType?: HarvestType

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string
}
