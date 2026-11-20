import { HarvestTimelineEvent } from '@prisma/client'
import { HarvestTimelineDTO } from './harvest-timeline.dto'

describe('HarvestTimelineDTO', () => {
  const timelineId = 'timeline-1'
  const eventDate = '2026-01-02T03:04:05.000Z'

  it('maps dates to ISO strings', () => {
    const entity = {
      id: timelineId,
      date: new Date(eventDate),
      event: HarvestTimelineEvent.SEED_PLANTED,
      description: 'Seeds planted',
      harvestId: 'harvest-1',
      createdAt: new Date(eventDate),
    }

    expect(HarvestTimelineDTO.fromEntity(entity)).toEqual({
      id: timelineId,
      date: eventDate,
      event: HarvestTimelineEvent.SEED_PLANTED,
      description: 'Seeds planted',
      createdAt: eventDate,
    })
  })

  it('omits missing descriptions', () => {
    const entity = {
      id: timelineId,
      date: new Date(eventDate),
      event: HarvestTimelineEvent.SEED_PLANTED,
      description: null,
      harvestId: 'harvest-1',
      createdAt: new Date(eventDate),
    }

    expect(HarvestTimelineDTO.fromEntity(entity).description).toBeUndefined()
  })
})
