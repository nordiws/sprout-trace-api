import { Controller, Get, ServiceUnavailableException } from '@nestjs/common'
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger'
import { AppService } from './app.service'
import { Public } from './auth/decorators/public.decorator'
import { PrismaService } from './prisma/prisma.service'

@ApiTags('health')
@Controller()
@Public()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Greeting / liveness check' })
  @ApiOkResponse({ type: String })
  getHello(): string {
    return this.appService.getHello()
  }

  @Get('health')
  @ApiOperation({ summary: 'Readiness check with database ping' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', example: 'ok' },
        database: { type: 'string', example: 'up' },
      },
    },
  })
  @ApiServiceUnavailableResponse({ description: 'Database unavailable' })
  async getHealth(): Promise<{ status: 'ok'; database: 'up' }> {
    try {
      await this.prisma.$queryRaw`SELECT 1`
      return { status: 'ok', database: 'up' }
    } catch {
      throw new ServiceUnavailableException('Database unavailable')
    }
  }
}
