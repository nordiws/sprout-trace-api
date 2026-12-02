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
import { CreateStrainDTO } from './dto/create-strain.dto'
import { UpdateStrainDTO } from './dto/update-strain.dto'
import { StrainFiltersDTO } from './dto/strain-filter.dto'
import { CurrentUser } from 'src/auth/decorators/current-user.decorator'
import type { CurrentUserContext } from 'src/auth/types/auth.type'
import { StrainsService } from './strains.service'
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger'
import { StrainResponseDTO } from './dto/strain-response.dto'
import { StrainDetailsDTO } from './dto/strain-details.dto'
import { StrainDTO } from './dto/strain.dto'
import {
  BatchDeleteDTO,
  BatchDeleteResponseDTO,
} from 'src/common/dto/batch-delete.dto'

@ApiTags('strains')
@ApiBearerAuth()
@Controller('strains')
export class StrainsController {
  constructor(private readonly strainsService: StrainsService) {}

  @Get()
  @ApiOperation({ summary: 'List strains' })
  @ApiOkResponse({ type: StrainResponseDTO })
  findAll(
    @CurrentUser() user: CurrentUserContext,
    @Query() filters: StrainFiltersDTO,
  ) {
    return this.strainsService.findAll(user.id, filters)
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get strain details' })
  @ApiOkResponse({ type: StrainDetailsDTO })
  findOne(
    @CurrentUser() user: CurrentUserContext,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.strainsService.findOne(user.id, id)
  }

  @Post('batch-delete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft delete multiple strains' })
  @ApiOkResponse({ type: BatchDeleteResponseDTO })
  batchDelete(
    @CurrentUser() user: CurrentUserContext,
    @Body() dto: BatchDeleteDTO,
  ) {
    return this.strainsService.batchDelete(user.id, dto.ids)
  }

  @Post()
  @ApiOperation({ summary: 'Create a strain' })
  @ApiCreatedResponse({ type: StrainDTO })
  create(
    @CurrentUser() user: CurrentUserContext,
    @Body() dto: CreateStrainDTO,
  ) {
    return this.strainsService.create(user.id, dto)
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a strain' })
  @ApiOkResponse({ type: StrainDTO })
  update(
    @CurrentUser() user: CurrentUserContext,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateStrainDTO,
  ) {
    return this.strainsService.update(user.id, id, dto)
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete a strain' })
  @ApiOkResponse({ description: 'Strain soft deleted' })
  remove(
    @CurrentUser() user: CurrentUserContext,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.strainsService.softDelete(user.id, id)
  }
}
