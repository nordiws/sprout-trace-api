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
import { HarvestFiltersDTO } from './dto/harvest-filter.dto'
import { CreateHarvestDTO } from './dto/create-harvest.dto'
import { UpdateHarvestDTO } from './dto/update-harvest.dto'
import { CreateHarvestTimelineDTO } from './dto/create-harvest-timeline.dto'
import { HarvestsService } from './harvests.service'
import { CurrentUser } from 'src/auth/decorators/current-user.decorator'
import type { CurrentUserContext } from 'src/auth/types/auth.type'
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger'
import { HarvestResponseDTO } from './dto/harvest-response.dto'
import { HarvestDetailsDTO } from './dto/harvest-details.dto'
import { HarvestDetailsQueryDTO } from './dto/harvest-details-query.dto'
import { CreatePlantGrowthLogDTO } from 'src/plants/dto/create-plant-growth.dto'
import { PlantGrowthLogDTOFactory } from 'src/plants/dto/plant-growth-log.dto.factory'
import { GrowthLogFilterDTO } from 'src/plants/dto/growth-log-filter.dto'
import { GrowthLogResponseDTO } from 'src/plants/dto/growth-log-response.dto'
import { PlantGrowthLogDTO } from 'src/plants/dto/plant-growth-log.dto'
import { PlantsService } from 'src/plants/plants.service'
import { HarvestTimelineDTO } from './dto/harvest-timeline.dto'
import { HarvestPlantsQueryDTO } from './dto/harvest-plants-query.dto'
import { HarvestTimelineQueryDTO } from './dto/harvest-timeline-query.dto'
import { HarvestTimelineResponseDTO } from './dto/harvest-timeline-response.dto'
import { PlantResponseDTO } from 'src/plants/dto/plant-response.dto'
import {
  BatchDeleteDTO,
  BatchDeleteResponseDTO,
} from 'src/common/dto/batch-delete.dto'

@ApiTags('harvests')
@ApiBearerAuth()
@Controller('harvests')
export class HarvestsController {
  constructor(
    private readonly harvestsService: HarvestsService,
    private readonly plantsService: PlantsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List harvests' })
  @ApiOkResponse({ type: HarvestResponseDTO })
  findAll(
    @CurrentUser() user: CurrentUserContext,
    @Query() filters: HarvestFiltersDTO,
  ) {
    return this.harvestsService.findAll(user.id, filters)
  }

  @Get(':id/plants')
  @ApiOperation({ summary: 'List plants in a harvest' })
  @ApiOkResponse({ type: PlantResponseDTO })
  findPlants(
    @CurrentUser() user: CurrentUserContext,
    @Param('id', new ParseUUIDPipe()) harvestId: string,
    @Query() filters: HarvestPlantsQueryDTO,
  ) {
    return this.harvestsService.findPlants(user.id, harvestId, filters)
  }

  @Get(':id/timeline')
  @ApiOperation({ summary: 'List timeline events for a harvest' })
  @ApiOkResponse({ type: HarvestTimelineResponseDTO })
  findTimeline(
    @CurrentUser() user: CurrentUserContext,
    @Param('id', new ParseUUIDPipe()) harvestId: string,
    @Query() filters: HarvestTimelineQueryDTO,
  ) {
    return this.harvestsService.findTimeline(user.id, harvestId, filters)
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get harvest details' })
  @ApiOkResponse({ type: HarvestDetailsDTO })
  findOne(
    @CurrentUser() user: CurrentUserContext,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() filters: HarvestDetailsQueryDTO,
  ) {
    return this.harvestsService.findOne(user.id, id, filters)
  }

  @Post('batch-delete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft delete multiple harvests' })
  @ApiOkResponse({ type: BatchDeleteResponseDTO })
  batchDelete(
    @CurrentUser() user: CurrentUserContext,
    @Body() dto: BatchDeleteDTO,
  ) {
    return this.harvestsService.batchDelete(user.id, dto.ids)
  }

  @Post()
  @ApiOperation({ summary: 'Create a harvest' })
  @ApiCreatedResponse({ type: HarvestDetailsDTO })
  create(
    @CurrentUser() user: CurrentUserContext,
    @Body() dto: CreateHarvestDTO,
  ) {
    return this.harvestsService.create(user.id, dto)
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a harvest' })
  @ApiOkResponse({ type: HarvestDetailsDTO })
  update(
    @CurrentUser() user: CurrentUserContext,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateHarvestDTO,
  ) {
    return this.harvestsService.update(user.id, id, dto)
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete a harvest' })
  @ApiOkResponse({ description: 'Harvest soft deleted' })
  remove(
    @CurrentUser() user: CurrentUserContext,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.harvestsService.softDelete(user.id, id)
  }

  @Post(':id/timeline')
  @ApiOperation({ summary: 'Add a timeline event to a harvest' })
  @ApiCreatedResponse({
    type: HarvestTimelineDTO,
    description: 'Timeline event created',
  })
  addTimelineEvent(
    @CurrentUser() user: CurrentUserContext,
    @Param('id', new ParseUUIDPipe()) harvestId: string,
    @Body() dto: CreateHarvestTimelineDTO,
  ) {
    return this.harvestsService.addTimelineEvent(user.id, harvestId, dto)
  }

  @Post(':id/growth-logs')
  @ApiOperation({ summary: 'Add a harvest-level growth log' })
  @ApiCreatedResponse({
    type: PlantGrowthLogDTO,
    description: 'Growth log created',
  })
  addGrowthLog(
    @CurrentUser() user: CurrentUserContext,
    @Param('id', new ParseUUIDPipe()) harvestId: string,
    @Body() dto: CreatePlantGrowthLogDTO,
  ) {
    const domainDto = PlantGrowthLogDTOFactory.createFromDTO(dto)
    return this.plantsService.addHarvestGrowthLog(
      user.id,
      harvestId,
      dto.plantId,
      domainDto,
    )
  }

  @Get(':id/growth-logs')
  @ApiOperation({ summary: 'List growth logs for a harvest' })
  @ApiOkResponse({ type: GrowthLogResponseDTO })
  findGrowthLogs(
    @CurrentUser() user: CurrentUserContext,
    @Param('id', new ParseUUIDPipe()) harvestId: string,
    @Query() filters: GrowthLogFilterDTO,
  ) {
    return this.plantsService.findHarvestGrowthLogs(user.id, harvestId, filters)
  }
}
