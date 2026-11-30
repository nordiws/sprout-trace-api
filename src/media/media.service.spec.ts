import { Test, TestingModule } from '@nestjs/testing'
import { MediaService } from './media.service'
import { MediaFolder } from 'src/common/enums/media.enum'

describe('MediaService', () => {
  let service: MediaService
  let mediaProvider: any

  beforeEach(async () => {
    const mockMediaProvider = {
      generateSignature: jest.fn(),
      deleteAsset: jest.fn(),
    }

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MediaService,
        {
          provide: 'MEDIA_PROVIDER',
          useValue: mockMediaProvider,
        },
      ],
    }).compile()

    service = module.get<MediaService>(MediaService)
    mediaProvider = module.get('MEDIA_PROVIDER')
  })

  it('should be defined', () => {
    expect(service).toBeDefined()
  })

  describe('getStorageSignature', () => {
    it('should call generateSignature with the correct folder', () => {
      const folder = MediaFolder.PLANTS
      const userId = 'user-1'
      const expectedSignature = { signature: 'mock-sig', timestamp: 123456789 }
      mediaProvider.generateSignature.mockReturnValue(expectedSignature)

      const result = service.getStorageSignature(folder, userId)

      expect(mediaProvider.generateSignature).toHaveBeenCalledWith(
        folder,
        userId,
      )
      expect(result).toBe(expectedSignature)
    })
  })

  describe('deleteAsset', () => {
    it('should delegate to the media provider', async () => {
      const publicId = 'plants/user-1/image'
      mediaProvider.deleteAsset.mockResolvedValue(undefined)

      await service.deleteAsset(publicId)

      expect(mediaProvider.deleteAsset).toHaveBeenCalledWith(publicId)
    })
  })
})
