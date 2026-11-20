import { SeedWithStrain } from '../repository/seeds.repository.types'
import { SeedItemDTO } from './seed-item.dto'

export class SeedDetailsDTO extends SeedItemDTO {
  code: string

  viabilityTest: string | null
  supplier: string | null
  batchNumber: string | null
  feminized: boolean | null
  autoflowering: boolean | null
  parentGeneration: string | null
  collectionMethod: string | null
  processingDate: string | null
  expirationDate: string | null
  storageConditions: string | null

  static fromEntity(entity: SeedWithStrain): SeedDetailsDTO {
    return {
      ...SeedItemDTO.fromEntity(entity),
      code: entity.code,
      viabilityTest: entity.viabilityTest,
      supplier: entity.supplier,
      batchNumber: entity.batchNumber,
      feminized: entity.feminized,
      autoflowering: entity.autoflowering,
      parentGeneration: entity.parentGeneration,
      collectionMethod: entity.collectionMethod,
      processingDate: entity.processingDate?.toISOString() ?? null,
      expirationDate: entity.expirationDate?.toISOString() ?? null,
      storageConditions: entity.storageConditions,
    }
  }
}
