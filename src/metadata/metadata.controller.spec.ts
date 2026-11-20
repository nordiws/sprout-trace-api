import { Test, TestingModule } from '@nestjs/testing'
import { MetadataController } from './metadata.controller'
import { HarvestTimelineEvent, HarvestType, PlantStatus } from '@prisma/client'
import { MediaFolder } from 'src/common/enums/media.enum'

describe('MetadataController', () => {
  let controller: MetadataController

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MetadataController],
    }).compile()

    controller = module.get<MetadataController>(MetadataController)
  })

  it('should be defined', () => {
    expect(controller).toBeDefined()
  })

  it('should return all HarvestTimelineEvent enum values', () => {
    const result = controller.getHarvestTimelineEvents()

    expect(Array.isArray(result)).toBe(true)
    expect(result).toEqual(Object.values(HarvestTimelineEvent))
  })

  it('should return every domain enum used by the API', () => {
    const result = controller.getEnums()

    expect(result.plantStatus).toEqual(Object.values(PlantStatus))
    expect(result.harvestType).toEqual(Object.values(HarvestType))
    expect(result.mediaFolder).toEqual(Object.values(MediaFolder))
    expect(Object.keys(result)).toHaveLength(19)
  })
})
