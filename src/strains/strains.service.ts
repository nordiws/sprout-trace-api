import { PaginationDTO } from 'src/common/dto/pagination.dto'
import { StrainFiltersDTO } from './dto/strain-filter.dto'
import { StrainResponseDTO } from './dto/strain-response.dto'
import { StrainDTO } from './dto/strain.dto'
import { StrainsRepository } from './repository/strains.repository'
import { CreateStrainDTO } from './dto/create-strain.dto'
import { UpdateStrainDTO } from './dto/update-strain.dto'
import { StrainDetailsDTO } from './dto/strain-details.dto'
import { Strain } from '@prisma/client'
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { StrainItemDTO } from './dto/strain-item.dto'
import {
  BATCH_DELETE_ERROR_CODES,
  BatchDeleteResponseDTO,
} from 'src/common/dto/batch-delete.dto'
import { runBatchDelete } from 'src/common/utils/batch-delete.util'

@Injectable()
export class StrainsService {
  constructor(private readonly strainsRepository: StrainsRepository) {}

  async findAll(
    userId: string,
    filters: StrainFiltersDTO,
  ): Promise<StrainResponseDTO> {
    const { total, data } = await this.strainsRepository.findAll(
      userId,
      filters,
    )

    const pagination = PaginationDTO.mapper(filters.page, filters.limit, total)

    return StrainResponseDTO.mapper(
      data.map(StrainItemDTO.fromEntity),
      pagination,
    )
  }

  async findOne(userId: string, id: string): Promise<StrainDetailsDTO> {
    const strain = await this.strainsRepository.findByIdWithPlants(userId, id)
    if (!strain) {
      throw new NotFoundException('Strain not found')
    }
    return StrainDetailsDTO.fromEntity(strain)
  }

  async create(userId: string, dto: CreateStrainDTO): Promise<StrainDTO> {
    const existing = await this.strainsRepository.findByName(userId, dto.name)

    if (existing) {
      if (existing.active) {
        throw new ConflictException('A strain with this name already exists')
      }

      const restored = await this.strainsRepository.restore(
        userId,
        existing.id,
        dto.toEntity(userId),
      )
      return StrainDTO.fromEntity(restored)
    }

    const strain = await this.strainsRepository.create(dto.toEntity(userId))
    return StrainDTO.fromEntity(strain)
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateStrainDTO,
  ): Promise<StrainDTO> {
    await this.getStrain(userId, id)
    const updatedStrain = await this.strainsRepository.update(userId, id, dto)
    return StrainDTO.fromEntity(updatedStrain)
  }

  async batchDelete(
    userId: string,
    ids: string[],
  ): Promise<BatchDeleteResponseDTO> {
    return runBatchDelete(
      ids,
      (id) => this.softDelete(userId, id),
      BATCH_DELETE_ERROR_CODES.HAS_ACTIVE_DEPENDENTS,
    )
  }

  async softDelete(userId: string, id: string): Promise<void> {
    await this.getStrain(userId, id)

    if (await this.strainsRepository.hasActiveDependents(userId, id)) {
      throw new ConflictException(
        'Cannot delete strain while active plants or seeds reference it',
      )
    }

    await this.strainsRepository.softDelete(userId, id)
  }

  private async getStrain(userId: string, id: string): Promise<Strain> {
    const strain = await this.strainsRepository.findOne(userId, id)
    if (!strain) {
      throw new NotFoundException('Strain not found')
    }
    return strain
  }
}
