import { HarvestTimeline, HarvestTimelineEvent } from '@prisma/client'
import { ApiProperty } from '@nestjs/swagger'

export class HarvestTimelineDTO {
  id: string
  date: string
  @ApiProperty({ enum: HarvestTimelineEvent })
  event: HarvestTimelineEvent
  description?: string
  createdAt: string

  static fromEntity(entity: HarvestTimeline): HarvestTimelineDTO {
    return {
      id: entity.id,
      date: entity.date.toISOString(),
      event: entity.event,
      description: entity.description ?? undefined,
      createdAt: entity.createdAt.toISOString(),
    }
  }
}
