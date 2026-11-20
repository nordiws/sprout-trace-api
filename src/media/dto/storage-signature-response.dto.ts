import { MediaFolder } from 'src/common/enums/media.enum'

export class StorageSignatureResponseDTO {
  signature: string
  timestamp: number
  folder: MediaFolder
  uploadUrl?: string
  apiKey?: string
}
