import { ConflictException, NotFoundException } from '@nestjs/common'
import {
  BATCH_DELETE_ERROR_CODES,
  BATCH_DELETE_MAX_IDS,
  BatchDeleteDTO,
} from '../dto/batch-delete.dto'
import { runBatchDelete } from './batch-delete.util'

describe('runBatchDelete', () => {
  it('returns the deleted ids for a successful batch', async () => {
    const remove = jest.fn().mockResolvedValue(undefined)

    const result = await runBatchDelete(['a', 'b'], remove)

    expect(result).toEqual({ deleted: ['a', 'b'], failed: [] })
    expect(remove).toHaveBeenCalledTimes(2)
  })

  it('keeps processing after an item fails and maps each error code', async () => {
    const remove = jest
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new NotFoundException('missing'))
      .mockRejectedValueOnce(new ConflictException('in use'))
      .mockRejectedValueOnce(new Error('database exploded'))

    const result = await runBatchDelete(
      ['ok', 'missing', 'in-use', 'broken'],
      remove,
      BATCH_DELETE_ERROR_CODES.HAS_ACTIVE_PLANTS,
    )

    expect(result.deleted).toEqual(['ok'])
    expect(result.failed).toEqual([
      {
        id: 'missing',
        code: BATCH_DELETE_ERROR_CODES.NOT_FOUND,
        message: 'missing',
      },
      {
        id: 'in-use',
        code: BATCH_DELETE_ERROR_CODES.HAS_ACTIVE_PLANTS,
        message: 'in use',
      },
      {
        id: 'broken',
        code: BATCH_DELETE_ERROR_CODES.DELETE_FAILED,
        message: 'database exploded',
      },
    ])
  })

  it('deduplicates ids so an item is only processed once', async () => {
    const remove = jest.fn().mockResolvedValue(undefined)

    const result = await runBatchDelete(['a', 'a', 'b'], remove)

    expect(remove).toHaveBeenCalledTimes(2)
    expect(result.deleted).toEqual(['a', 'b'])
  })

  it('returns an all-failed batch instead of throwing', async () => {
    const remove = jest.fn().mockRejectedValue(new NotFoundException('missing'))

    const result = await runBatchDelete(['a', 'b'], remove)

    expect(result.deleted).toEqual([])
    expect(result.failed).toHaveLength(2)
  })
})

describe('BatchDeleteDTO', () => {
  it('declares a bounded id list', () => {
    const dto = new BatchDeleteDTO()
    dto.ids = ['00000000-0000-4000-8000-000000000001']

    expect(dto.ids).toHaveLength(1)
    expect(BATCH_DELETE_MAX_IDS).toBeGreaterThan(0)
  })
})
