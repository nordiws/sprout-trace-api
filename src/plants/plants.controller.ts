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
import { PlantFiltersDTO } from './dto/plant-filter.dto'
import { CreatePlantDTO } from './dto/create-plant.dto'
import { UpdatePlantDTO } from './dto/update-plant.dto'
import { CreatePlantGrowthLogDTO } from './dto/create-plant-growth.dto'
import { CurrentUser } from 'src/auth/decorators/current-user.decorator'
import { PlantsService } from './plants.service'
import { PlantGrowthLogDTOFactory } from './dto/plant-growth-log.dto.factory'
import type { CurrentUserContext } from 'src/auth/types/auth.type'
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger'
import { PlantResponseDTO } from './dto/plant-response.dto'
import { PlantDetailsDTO } from './dto/plant-details.dto'
import { PlantDTO } from './dto/plant.dto'
import { PlantDetailsQueryDTO } from './dto/plant-details-query.dto'
import { PlantGrowthLogDTO } from './dto/plant-growth-log.dto'
import { PlantGrowthLogFilterDTO } from './dto/plant-growth-log-filter.dto'
import { GrowthLogResponseDTO } from './dto/growth-log-response.dto'
import {
  BatchDeleteDTO,
  BatchDeleteResponseDTO,
} from 'src/common/dto/batch-delete.dto'

@ApiTags('plants')
@ApiBearerAuth()
@Controller('plants')
export class PlantsController {
  constructor(private readonly plantsService: PlantsService) {}

  @Get()
  @ApiOperation({ summary: 'List plants' })
  @ApiOkResponse({ type: PlantResponseDTO })
  findAll(
    @CurrentUser() user: CurrentUserContext,
    @Query() filters: PlantFiltersDTO,
  ) {
    return this.plantsService.findAll(user.id, filters)
  }

  @Get(':id/growth-logs')
  @ApiOperation({ summary: 'List growth logs for a plant' })
  @ApiOkResponse({ type: GrowthLogResponseDTO })
  findGrowthLogs(
    @CurrentUser() user: CurrentUserContext,
    @Param('id', new ParseUUIDPipe()) plantId: string,
    @Query() filters: PlantGrowthLogFilterDTO,
  ) {
    return this.plantsService.findPlantGrowthLogs(user.id, plantId, filters)
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get plant details' })
  @ApiOkResponse({ type: PlantDetailsDTO })
  findOne(
    @CurrentUser() user: CurrentUserContext,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() filters: PlantDetailsQueryDTO,
  ) {
    return this.plantsService.findOne(user.id, id, filters)
  }

  @Post('batch-delete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft delete multiple plants' })
  @ApiOkResponse({ type: BatchDeleteResponseDTO })
  batchDelete(
    @CurrentUser() user: CurrentUserContext,
    @Body() dto: BatchDeleteDTO,
  ) {
    return this.plantsService.batchDelete(user.id, dto.ids)
  }

  @Post()
  @ApiOperation({ summary: 'Create a plant' })
  @ApiCreatedResponse({ type: PlantDTO })
  create(@CurrentUser() user: CurrentUserContext, @Body() dto: CreatePlantDTO) {
    return this.plantsService.create(user.id, dto)
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a plant' })
  @ApiOkResponse({ type: PlantDTO })
  update(
    @CurrentUser() user: CurrentUserContext,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdatePlantDTO,
  ) {
    return this.plantsService.update(user.id, id, dto)
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete a plant' })
  @ApiOkResponse({ description: 'Plant soft deleted' })
  remove(
    @CurrentUser() user: CurrentUserContext,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.plantsService.softDelete(user.id, id)
  }

  @Post(':id/growth-logs')
  @ApiOperation({ summary: 'Add a growth log to a plant' })
  @ApiCreatedResponse({
    type: PlantGrowthLogDTO,
    description: 'Growth log created',
  })
  addGrowthLog(
    @CurrentUser() user: CurrentUserContext,
    @Param('id', new ParseUUIDPipe()) plantId: string,
    @Body() dto: CreatePlantGrowthLogDTO,
  ) {
    const domainDto = PlantGrowthLogDTOFactory.createFromDTO(dto)
    return this.plantsService.addGrowthLog(user.id, plantId, domainDto) // No change needed here
  }
}
