import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common'
import { Prisma } from '@prisma/client'
import type { Request, Response } from 'express'

const STATUS_TEXT: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Unprocessable Entity',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
}

type MappedError = {
  status: number
  error: string
  message: string | string[]
}

type ErrorResponse = {
  statusCode: number
  error: string
  message: string | string[]
  path: string
  requestId?: string
  timestamp: string
}

function isPrismaKnownError(
  exception: unknown,
): exception is Prisma.PrismaClientKnownRequestError {
  if (exception instanceof Prisma.PrismaClientKnownRequestError) {
    return true
  }

  return (
    typeof exception === 'object' &&
    exception !== null &&
    'code' in exception &&
    typeof exception.code === 'string' &&
    exception.code.startsWith('P')
  )
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name)

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp()
    const response = ctx.getResponse<Response>()
    const request = ctx.getRequest<Request>()
    const mapped = this.mapException(exception)

    if (mapped.status >= 500) {
      const stack = exception instanceof Error ? exception.stack : undefined
      this.logger.error(
        `${request.method} ${request.url} failed with ${mapped.status}`,
        stack,
      )
    }

    const body: ErrorResponse = {
      statusCode: mapped.status,
      error: mapped.error,
      message: mapped.message,
      path: request.url,
      requestId: request.id,
      timestamp: new Date().toISOString(),
    }

    response.status(mapped.status).json(body)
  }

  private mapException(exception: unknown): MappedError {
    if (isPrismaKnownError(exception)) {
      return this.mapPrismaException(exception)
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus()
      const response = exception.getResponse()

      if (typeof response === 'string') {
        return {
          status,
          error: STATUS_TEXT[status] ?? 'Error',
          message: response,
        }
      }

      const payload = response as {
        error?: unknown
        message?: unknown
      }
      const message =
        typeof payload.message === 'string' || Array.isArray(payload.message)
          ? payload.message
          : exception.message

      return {
        status,
        error:
          typeof payload.error === 'string'
            ? payload.error
            : (STATUS_TEXT[status] ?? 'Error'),
        message,
      }
    }

    return {
      status: 500,
      error: STATUS_TEXT[500],
      message: 'Internal server error',
    }
  }

  private mapPrismaException(
    exception: Prisma.PrismaClientKnownRequestError,
  ): MappedError {
    switch (exception.code) {
      case 'P2002': {
        const target = exception.meta?.target
        const fields = Array.isArray(target)
          ? target.join(', ')
          : typeof target === 'string'
            ? target
            : undefined

        return {
          status: 409,
          error: STATUS_TEXT[409],
          message: fields
            ? `A record with this ${fields} already exists`
            : 'A record with this value already exists',
        }
      }
      case 'P2025':
        return {
          status: 404,
          error: STATUS_TEXT[404],
          message: 'Record not found',
        }
      case 'P2003':
        return {
          status: 400,
          error: STATUS_TEXT[400],
          message: 'Related record not found or still referenced',
        }
      case 'P2014':
        return {
          status: 400,
          error: STATUS_TEXT[400],
          message: 'The change would violate a required relation',
        }
      case 'P2011':
        return {
          status: 400,
          error: STATUS_TEXT[400],
          message: 'A required value is missing',
        }
      case 'P2023':
        return {
          status: 400,
          error: STATUS_TEXT[400],
          message: 'Invalid identifier format',
        }
      default:
        return {
          status: 500,
          error: STATUS_TEXT[500],
          message: 'Database request failed',
        }
    }
  }
}
