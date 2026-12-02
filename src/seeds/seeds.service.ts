import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { Seed, Prisma } from '@prisma/client'
import { SeedsRepository } from './repository/seeds.repository'
import { PaginationDTO } from 'src/common/dto/pagination.dto'
import { SeedFiltersDTO } from './dto/seed-filter.dto'
import { SeedItemDTO } from './dto/seed-item.dto'
import { SeedResponseDTO } from './dto/seed-response.dto'
import { SeedDetailsDTO } from './dto/seed-details.dto'
import { CreateSeedDTO } from './dto/create-seed.dto'
import { UpdateSeedDTO } from './dto/update-seed.dto'
import { OwnershipService } from 'src/common/services/ownership.service'
import {
  BATCH_DELETE_ERROR_CODES,
  BatchDeleteResponseDTO,
} from 'src/common/dto/batch-delete.dto'
import { runBatchDelete } from 'src/common/utils/batch-delete.util'

@Injectable()
export class SeedsService {
  constructor(
    private readonly seedsRepository: SeedsRepository,
    private readonly ownershipService: OwnershipService,
  ) {}

  async findAll(
    userId: string,
    filters: SeedFiltersDTO,
  ): Promise<SeedResponseDTO> {
    const { data, total } = await this.seedsRepository.findAll(userId, filters)
    const pagination = PaginationDTO.mapper(filters.page, filters.limit, total)
    return SeedResponseDTO.mapper(data.map(SeedItemDTO.fromEntity), pagination)
  }

  async findOne(userId: string, id: string): Promise<SeedDetailsDTO> {
    const seed = await this.seedsRepository.findByIdWithStrain(userId, id)
    if (!seed) {
      throw new NotFoundException('Seed not found')
    }
    return SeedDetailsDTO.fromEntity(seed)
  }

  async create(userId: string, dto: CreateSeedDTO): Promise<SeedDetailsDTO> {
    await this.ownershipService.assertStrainOwned(userId, dto.strainId)
    this.assertSeedDates(dto.processingDate, dto.expirationDate)

    const seed = await this.seedsRepository.create(dto.toEntity(userId))
    return SeedDetailsDTO.fromEntity(seed)
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateSeedDTO,
  ): Promise<SeedDetailsDTO> {
    const existing = await this.getSeed(userId, id)

    if (dto.strainId && dto.strainId !== existing.strainId) {
      if (await this.seedsRepository.hasActiveDependents(userId, id)) {
        throw new ConflictException(
          'Cannot change seed strain while active plants reference it',
        )
      }
      await this.ownershipService.assertStrainOwned(userId, dto.strainId)
    }

    this.assertSeedDates(
      dto.processingDate ?? existing.processingDate?.toISOString(),
      dto.expirationDate === undefined
        ? existing.expirationDate?.toISOString()
        : dto.expirationDate,
    )

    const { strainId, ...data } = dto
    const updateInput: Prisma.SeedUpdateInput = {
      ...data,
      ...(strainId ? { strain: { connect: { id: strainId } } } : {}),
    }

    const seed = await this.seedsRepository.update(userId, id, updateInput)
    return SeedDetailsDTO.fromEntity(seed)
  }

  async batchDelete(
    userId: string,
    ids: string[],
  ): Promise<BatchDeleteResponseDTO> {
    return runBatchDelete(
      ids,
      (id) => this.softDelete(userId, id),
      BATCH_DELETE_ERROR_CODES.HAS_ACTIVE_PLANTS,
    )
  }

  async softDelete(userId: string, id: string): Promise<void> {
    await this.getSeed(userId, id)

    if (await this.seedsRepository.hasActiveDependents(userId, id)) {
      throw new ConflictException(
        'Cannot delete seed while active plants reference it',
      )
    }

    await this.seedsRepository.softDelete(userId, id)
  }

  private async getSeed(userId: string, id: string): Promise<Seed> {
    const seed = await this.seedsRepository.findOne(userId, id)
    if (!seed) {
      throw new NotFoundException('Seed not found')
    }
    return seed
  }

  private assertSeedDates(
    processingDate: string | null | undefined,
    expirationDate: string | null | undefined,
  ): void {
    if (!processingDate || !expirationDate) {
      return
    }

    if (new Date(expirationDate) < new Date(processingDate)) {
      throw new BadRequestException(
        'expirationDate cannot be before processingDate',
      )
    }
  }
}
