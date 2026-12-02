import { IsDateString, IsOptional } from 'class-validator'
import { PaginationFilterDTO } from 'src/common/dto/pagination-filter.dto'

export class HarvestTimelineQueryDTO extends PaginationFilterDTO {
  @IsOptional()
  @IsDateString()
  from?: string

  @IsOptional()
  @IsDateString()
  to?: string
}
