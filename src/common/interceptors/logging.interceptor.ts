import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common'
import { randomUUID } from 'crypto'
import type { Request, Response } from 'express'
import { Observable, finalize } from 'rxjs'

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LoggingInterceptor.name)

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp()
    const request = http.getRequest<Request>()
    const response = http.getResponse<Response>()
    const header = request.headers['x-request-id']
    const requestId = Array.isArray(header) ? header[0] : header || randomUUID()

    request.id = requestId
    response.setHeader('x-request-id', requestId)

    const startedAt = Date.now()

    return next.handle().pipe(
      finalize(() => {
        const duration = Date.now() - startedAt
        this.logger.log(
          `${request.method} ${request.url} ${response.statusCode} ${duration}ms requestId=${requestId}`,
        )
      }),
    )
  }
}
