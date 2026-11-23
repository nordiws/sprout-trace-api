import { PaginationDTO } from './pagination.dto'

describe('PaginationDTO', () => {
  it('maps the first page', () => {
    expect(PaginationDTO.mapper(1, 10, 25)).toEqual({
      page: 1,
      limit: 10,
      total: 25,
      totalPages: 3,
      hasNext: true,
      hasPrevious: false,
    })
  })

  it('maps a middle page', () => {
    expect(PaginationDTO.mapper(2, 10, 25)).toEqual({
      page: 2,
      limit: 10,
      total: 25,
      totalPages: 3,
      hasNext: true,
      hasPrevious: true,
    })
  })

  it('maps the last page', () => {
    expect(PaginationDTO.mapper(3, 10, 25)).toEqual({
      page: 3,
      limit: 10,
      total: 25,
      totalPages: 3,
      hasNext: false,
      hasPrevious: true,
    })
  })

  it('maps an exact page boundary', () => {
    expect(PaginationDTO.mapper(2, 10, 20)).toEqual({
      page: 2,
      limit: 10,
      total: 20,
      totalPages: 2,
      hasNext: false,
      hasPrevious: true,
    })
  })

  it('maps an empty result set', () => {
    expect(PaginationDTO.mapper(1, 10, 0)).toEqual({
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 0,
      hasNext: false,
      hasPrevious: false,
    })
  })

  it('normalizes a non-positive limit', () => {
    expect(PaginationDTO.mapper(1, 0, 5)).toEqual({
      page: 1,
      limit: 1,
      total: 5,
      totalPages: 5,
      hasNext: true,
      hasPrevious: false,
    })
  })

  it('handles invalid page, limit, and total values safely', () => {
    expect(PaginationDTO.mapper(-1, 0, -5)).toEqual({
      page: 1,
      limit: 1,
      total: 0,
      totalPages: 0,
      hasNext: false,
      hasPrevious: false,
    })
  })
})
