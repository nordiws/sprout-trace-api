import { PaginationDTO } from 'src/common/dto/pagination.dto'
import { PlantGrowthLogDTO } from './plant-growth-log.dto'

export class GrowthLogResponseDTO {
  pagination: PaginationDTO
  data: PlantGrowthLogDTO[]
}
