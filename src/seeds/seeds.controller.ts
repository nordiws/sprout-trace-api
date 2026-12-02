import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common'
import { SeedFiltersDTO } from './dto/seed-filter.dto'
import { CreateSeedDTO } from './dto/create-seed.dto'
import { UpdateSeedDTO } from './dto/update-seed.dto'
import { CurrentUser } from 'src/auth/decorators/current-user.decorator'
import { SeedsService } from './seeds.service'
import type { CurrentUserContext } from 'src/auth/types/auth.type'
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger'
import { SeedResponseDTO } from './dto/seed-response.dto'
import { SeedDetailsDTO } from './dto/seed-details.dto'
import {
  BatchDeleteDTO,
  BatchDeleteResponseDTO,
} from 'src/common/dto/batch-delete.dto'

@ApiTags('seeds')
@ApiBearerAuth()
@Controller('seeds')
export class SeedsController {
  constructor(private readonly seedsService: SeedsService) {}

  @Get()
  @ApiOperation({ summary: 'List seeds' })
  @ApiOkResponse({ type: SeedResponseDTO })
  findAll(
    @CurrentUser() user: CurrentUserContext,
    @Query() filters: SeedFiltersDTO,
  ) {
    return this.seedsService.findAll(user.id, filters)
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get seed details' })
  @ApiOkResponse({ type: SeedDetailsDTO })
  findOne(
    @CurrentUser() user: CurrentUserContext,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.seedsService.findOne(user.id, id)
  }

  @Post('batch-delete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft delete multiple seeds' })
  @ApiOkResponse({ type: BatchDeleteResponseDTO })
  batchDelete(
    @CurrentUser() user: CurrentUserContext,
    @Body() dto: BatchDeleteDTO,
  ) {
    return this.seedsService.batchDelete(user.id, dto.ids)
  }

  @Post()
  @ApiOperation({ summary: 'Create a seed' })
  @ApiCreatedResponse({ type: SeedDetailsDTO })
  create(@CurrentUser() user: CurrentUserContext, @Body() dto: CreateSeedDTO) {
    return this.seedsService.create(user.id, dto)
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a seed' })
  @ApiOkResponse({ type: SeedDetailsDTO })
  update(
    @CurrentUser() user: CurrentUserContext,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateSeedDTO,
  ) {
    return this.seedsService.update(user.id, id, dto)
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete a seed' })
  @ApiOkResponse({ description: 'Seed soft deleted' })
  remove(
    @CurrentUser() user: CurrentUserContext,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.seedsService.softDelete(user.id, id)
  }
}
