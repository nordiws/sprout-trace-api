import { Test } from '@nestjs/testing'
import { DashboardController } from './dashboard.controller'
import { DashboardService } from './dashboard.service'

describe('DashboardController', () => {
  let controller: DashboardController
  let service: jest.Mocked<DashboardService>

  const user = { id: 'u1' }

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      controllers: [DashboardController],
      providers: [
        {
          provide: DashboardService,
          useValue: { getSummary: jest.fn() },
        },
      ],
    }).compile()

    controller = module.get(DashboardController)
    service = module.get(DashboardService)
  })

  it('passes the current user and query to the service', async () => {
    const summary = { counts: {} } as any
    service.getSummary.mockResolvedValue(summary)

    const result = await controller.getSummary(user, { months: 3 })

    expect(service.getSummary).toHaveBeenCalledWith('u1', { months: 3 })
    expect(result).toBe(summary)
  })
})
