import { Type } from 'class-transformer'
import { IsInt, IsOptional, Max, Min } from 'class-validator'

export const DEFAULT_DASHBOARD_MONTHS = 6
export const DEFAULT_UPCOMING_PLANTS_LIMIT = 5

export class DashboardSummaryQueryDTO {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(24)
  months?: number = DEFAULT_DASHBOARD_MONTHS

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  upcomingLimit?: number = DEFAULT_UPCOMING_PLANTS_LIMIT
}
