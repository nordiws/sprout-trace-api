import { ArrayMaxSize, ArrayMinSize, IsArray, IsUUID } from 'class-validator'
import { ApiProperty } from '@nestjs/swagger'

export const BATCH_DELETE_MAX_IDS = 100

export class BatchDeleteDTO {
  @ApiProperty({
    type: [String],
    example: ['00000000-0000-4000-8000-000000000001'],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(BATCH_DELETE_MAX_IDS)
  @IsUUID(undefined, { each: true })
  ids: string[]
}

export const BATCH_DELETE_ERROR_CODES = {
  NOT_FOUND: 'NOT_FOUND',
  HAS_ACTIVE_PLANTS: 'HAS_ACTIVE_PLANTS',
  HAS_ACTIVE_DEPENDENTS: 'HAS_ACTIVE_DEPENDENTS',
  DELETE_FAILED: 'DELETE_FAILED',
} as const

export type BatchDeleteErrorCode =
  (typeof BATCH_DELETE_ERROR_CODES)[keyof typeof BATCH_DELETE_ERROR_CODES]

export class BatchDeleteFailureDTO {
  @ApiProperty({ example: 'uuid' })
  id: string

  @ApiProperty({
    enum: Object.values(BATCH_DELETE_ERROR_CODES),
    example: BATCH_DELETE_ERROR_CODES.HAS_ACTIVE_PLANTS,
  })
  code: BatchDeleteErrorCode

  @ApiProperty({ example: 'Harvest has active plants' })
  message: string
}

export class BatchDeleteResponseDTO {
  @ApiProperty({ type: [String] })
  deleted: string[]

  @ApiProperty({ type: [BatchDeleteFailureDTO] })
  failed: BatchDeleteFailureDTO[]
}
