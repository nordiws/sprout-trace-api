import type { ExecutionContext } from '@nestjs/common'
import type { Request, Response } from 'express'
import { lastValueFrom, of } from 'rxjs'
import { LoggingInterceptor } from './logging.interceptor'

describe('LoggingInterceptor', () => {
  const interceptor = new LoggingInterceptor()
  const requestIdHeader = 'x-request-id'
  const incomingRequestId = 'incoming-id'

  const createContext = (headers: Record<string, string> = {}) => {
    const request = {
      method: 'GET',
      url: '/api/v1/plants',
      headers,
    } as unknown as Request
    const response = {
      statusCode: 200,
      setHeader: jest.fn(),
    } as unknown as Response

    return {
      context: {
        switchToHttp: () => ({
          getRequest: () => request,
          getResponse: () => response,
        }),
      } as unknown as ExecutionContext,
      request,
      response,
    }
  }

  it('reuses an incoming request id', async () => {
    const { context, request, response } = createContext({
      [requestIdHeader]: incomingRequestId,
    })

    await lastValueFrom(
      interceptor.intercept(context, {
        handle: () => of('ok'),
      }),
    )

    expect(request.id).toBe(incomingRequestId)
    expect(response.setHeader).toHaveBeenCalledWith(
      requestIdHeader,
      incomingRequestId,
    )
  })

  it('generates a request id when one is missing', async () => {
    const { context, request, response } = createContext()

    await lastValueFrom(
      interceptor.intercept(context, {
        handle: () => of('ok'),
      }),
    )

    expect(request.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    )
    expect(response.setHeader).toHaveBeenCalledWith(requestIdHeader, request.id)
  })
})
