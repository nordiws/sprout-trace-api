import { Type } from 'class-transformer'
import { IsDateString, IsInt, IsOptional, Max, Min } from 'class-validator'

export const DEFAULT_HARVEST_PLANTS_LIMIT = 10
export const DEFAULT_HARVEST_TIMELINE_LIMIT = 10

export class HarvestDetailsQueryDTO {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  plantsPage?: number = 1

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  plantsLimit?: number = DEFAULT_HARVEST_PLANTS_LIMIT

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  timelinePage?: number = 1

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  timelineLimit?: number = DEFAULT_HARVEST_TIMELINE_LIMIT

  @IsOptional()
  @IsDateString()
  timelineFrom?: string

  @IsOptional()
  @IsDateString()
  timelineTo?: string
}
