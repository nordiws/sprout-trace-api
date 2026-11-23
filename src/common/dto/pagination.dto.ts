import { ApiProperty } from '@nestjs/swagger'

export class PaginationDTO {
  @ApiProperty({ example: 1 })
  page: number

  @ApiProperty({ example: 10 })
  limit: number

  @ApiProperty({ example: 42 })
  total: number

  @ApiProperty({
    example: 5,
    description: 'Total pages; 0 when there are no rows',
  })
  totalPages: number

  @ApiProperty({ example: true })
  hasNext: boolean

  @ApiProperty({ example: false })
  hasPrevious: boolean

  static mapper(page: number, limit: number, total: number): PaginationDTO {
    const safePage = Number.isFinite(page) && page > 0 ? Math.floor(page) : 1
    const safeLimit =
      Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 1
    const safeTotal =
      Number.isFinite(total) && total >= 0 ? Math.floor(total) : 0
    const totalPages = safeTotal === 0 ? 0 : Math.ceil(safeTotal / safeLimit)

    return {
      page: safePage,
      limit: safeLimit,
      total: safeTotal,
      totalPages,
      hasNext: safePage < totalPages,
      hasPrevious: safePage > 1,
    }
  }
}
