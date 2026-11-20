import { BadRequestException, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { AllExceptionsFilter } from './all-exceptions.filter'

describe('AllExceptionsFilter', () => {
  const filter = new AllExceptionsFilter()
  let json: jest.Mock
  let status: jest.Mock
  let host: any

  beforeEach(() => {
    json = jest.fn()
    status = jest.fn().mockReturnValue({ json })
    host = {
      switchToHttp: () => ({
        getResponse: () => ({ status }),
        getRequest: () => ({
          method: 'GET',
          url: '/api/v1/test',
          id: 'request-1',
        }),
      }),
    }
  })

  const run = (exception: unknown) => {
    filter.catch(exception, host)
  }

  const prismaError = (code: string, meta?: Record<string, unknown>) =>
    ({
      code,
      meta,
      message: 'prisma error',
      stack: 'stack',
    }) as unknown as Prisma.PrismaClientKnownRequestError

  it('maps unique violations to 409', () => {
    run(prismaError('P2002', { target: ['name'] }))

    expect(status).toHaveBeenCalledWith(409)
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 409,
        error: 'Conflict',
        message: 'A record with this name already exists',
        path: '/api/v1/test',
        requestId: 'request-1',
      }),
    )
  })

  it('maps missing records to 404', () => {
    run(prismaError('P2025'))

    expect(status).toHaveBeenCalledWith(404)
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 404,
        message: 'Record not found',
      }),
    )
  })

  it('maps foreign-key violations to 400', () => {
    run(prismaError('P2003'))

    expect(status).toHaveBeenCalledWith(400)
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        message: 'Related record not found or still referenced',
      }),
    )
  })

  it('preserves HTTP exception messages and validation arrays', () => {
    run(
      new BadRequestException({
        message: ['name should not be empty'],
        error: 'Bad Request',
      }),
    )

    expect(status).toHaveBeenCalledWith(400)
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        error: 'Bad Request',
        message: ['name should not be empty'],
      }),
    )
  })

  it('maps string HTTP exceptions', () => {
    run(new NotFoundException('Harvest not found'))

    expect(status).toHaveBeenCalledWith(404)
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 404,
        message: 'Harvest not found',
      }),
    )
  })

  it('does not leak unknown error details', () => {
    run(new Error('database password leaked'))

    expect(status).toHaveBeenCalledWith(500)
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 500,
        error: 'Internal Server Error',
        message: 'Internal server error',
      }),
    )
  })
})
