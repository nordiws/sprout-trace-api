import { Injectable } from '@nestjs/common'
import { v2 as cloudinary } from 'cloudinary'
import {
  IMediaProvider,
  StorageSignatureResponse,
} from '../interface/media-provider.interface'
import dotenv from 'dotenv'
import { MediaFolder } from 'src/common/enums/media.enum'

dotenv.config()

@Injectable()
export class CloudinaryProvider implements IMediaProvider {
  constructor() {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
      signature_algorithm: 'sha256',
    })
  }

  generateSignature(
    folder: MediaFolder,
    userId: string,
  ): Promise<StorageSignatureResponse> {
    const timestamp = Math.round(new Date().getTime() / 1000)
    const scopedFolder = `${folder}/${userId}`

    const paramsToSign = { timestamp, folder: scopedFolder }

    const signature = cloudinary.utils.api_sign_request(
      paramsToSign,
      process.env.CLOUDINARY_API_SECRET || '',
    )

    return Promise.resolve({
      signature,
      timestamp,
      folder: scopedFolder,
      uploadUrl: process.env.CLOUDINARY_UPLOAD_URL,
      apiKey: process.env.CLOUDINARY_API_KEY,
    })
  }

  async deleteAsset(publicId: string): Promise<void> {
    await cloudinary.uploader.destroy(publicId, { invalidate: true })
  }
}
