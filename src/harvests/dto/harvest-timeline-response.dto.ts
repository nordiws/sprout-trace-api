import { PaginationDTO } from 'src/common/dto/pagination.dto'
import { HarvestTimelineDTO } from './harvest-timeline.dto'

export class HarvestTimelineResponseDTO {
  pagination: PaginationDTO
  data: HarvestTimelineDTO[]

  static mapper(
    timeline: HarvestTimelineDTO[],
    pagination: PaginationDTO,
  ): HarvestTimelineResponseDTO {
    return { pagination, data: timeline }
  }
}
