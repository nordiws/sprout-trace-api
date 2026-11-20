import { IsInt, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator'
import { Type } from 'class-transformer'
import { PaginationFilterDTO } from 'src/common/dto/pagination-filter.dto'

export class SeedFiltersDTO extends PaginationFilterDTO {
  @IsOptional()
  @IsUUID()
  strainId?: string

  @IsOptional()
  @IsString()
  country?: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  harvestYear?: number

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string
}
