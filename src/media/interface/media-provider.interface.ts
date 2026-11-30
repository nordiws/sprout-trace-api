import { MediaFolder } from 'src/common/enums/media.enum'

export interface StorageSignatureResponse {
  signature: string
  timestamp: number
  folder: string
  uploadUrl?: string
  apiKey?: string
}

export interface IMediaProvider {
  generateSignature(
    folder: MediaFolder,
    userId: string,
  ): Promise<StorageSignatureResponse>
  deleteAsset(publicId: string): Promise<void>
}
