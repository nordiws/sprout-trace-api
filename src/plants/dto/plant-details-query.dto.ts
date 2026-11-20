import { Type } from 'class-transformer'
import { IsDateString, IsInt, IsOptional, Max, Min } from 'class-validator'

export const DEFAULT_PLANT_LOGS_LIMIT = 10

export class PlantDetailsQueryDTO {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  logsPage?: number = 1

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  logsLimit?: number = DEFAULT_PLANT_LOGS_LIMIT

  @IsOptional()
  @IsDateString()
  logsFrom?: string

  @IsOptional()
  @IsDateString()
  logsTo?: string
}
