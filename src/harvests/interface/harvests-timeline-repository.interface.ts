import { HarvestTimeline, Prisma } from '@prisma/client'

export interface IHarvestsTimelineRepository {
  addEvent(data: Prisma.HarvestTimelineCreateInput): Promise<HarvestTimeline>
}
