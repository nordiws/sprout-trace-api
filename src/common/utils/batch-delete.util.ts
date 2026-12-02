import { ConflictException, NotFoundException } from '@nestjs/common'
import {
  BATCH_DELETE_ERROR_CODES,
  BatchDeleteErrorCode,
  BatchDeleteResponseDTO,
} from '../dto/batch-delete.dto'

export async function runBatchDelete(
  ids: string[],
  remove: (id: string) => Promise<void>,
  conflictCode: BatchDeleteErrorCode = BATCH_DELETE_ERROR_CODES.HAS_ACTIVE_DEPENDENTS,
): Promise<BatchDeleteResponseDTO> {
  const result: BatchDeleteResponseDTO = { deleted: [], failed: [] }

  for (const id of [...new Set(ids)]) {
    try {
      await remove(id)
      result.deleted.push(id)
    } catch (error) {
      result.failed.push({
        id,
        code:
          error instanceof NotFoundException
            ? BATCH_DELETE_ERROR_CODES.NOT_FOUND
            : error instanceof ConflictException
              ? conflictCode
              : BATCH_DELETE_ERROR_CODES.DELETE_FAILED,
        message: error instanceof Error ? error.message : 'Delete failed',
      })
    }
  }

  return result
}
