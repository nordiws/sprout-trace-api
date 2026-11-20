import { StrainWithPlantsHarvests } from '../repository/strains.repository.types'
import { StrainDTO } from './strain.dto'

export class StrainDetailsDTO extends StrainDTO {
  activePlants: number
  totalHarvests?: number

  static fromEntity(entity: StrainWithPlantsHarvests): StrainDetailsDTO {
    const dto = new StrainDetailsDTO()
    Object.assign(dto, StrainDTO.fromEntity(entity))

    const plants = (entity.seeds ?? []).flatMap((seed) => seed.plants ?? [])
    dto.activePlants = plants.filter((plant) => plant.active).length
    dto.totalHarvests = new Set(
      plants.map((plant) => plant.harvest?.id ?? plant.harvestId),
    ).size

    return dto
  }
}
