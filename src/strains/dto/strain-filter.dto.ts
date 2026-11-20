import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator'
import { StrainType } from '@prisma/client'
import { ApiProperty } from '@nestjs/swagger'
import { PaginationFilterDTO } from 'src/common/dto/pagination-filter.dto'

export class StrainFiltersDTO extends PaginationFilterDTO {
  @ApiProperty({ enum: StrainType, required: false })
  @IsOptional()
  @IsEnum(StrainType)
  type?: StrainType

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string
}
