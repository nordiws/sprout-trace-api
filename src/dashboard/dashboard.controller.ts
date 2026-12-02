import { Controller, Get, Query } from '@nestjs/common'
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger'
import { CurrentUser } from 'src/auth/decorators/current-user.decorator'
import type { CurrentUserContext } from 'src/auth/types/auth.type'
import { DashboardService } from './dashboard.service'
import { DashboardSummaryQueryDTO } from './dto/dashboard-summary-query.dto'
import { DashboardSummaryDTO } from './dto/dashboard-summary.dto'

@ApiTags('dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('summary')
  @ApiOperation({ summary: 'Get the dashboard summary' })
  @ApiOkResponse({ type: DashboardSummaryDTO })
  getSummary(
    @CurrentUser() user: CurrentUserContext,
    @Query() query: DashboardSummaryQueryDTO,
  ): Promise<DashboardSummaryDTO> {
    return this.dashboardService.getSummary(user.id, query)
  }
}
