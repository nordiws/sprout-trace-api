import { Controller, Get, Param } from '@nestjs/common'
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger'
import { MediaService } from './media.service'
import { GetSignatureDto } from '../common/dto/get-signature.dto'
import { StorageSignatureResponseDTO } from './dto/storage-signature-response.dto'

@ApiTags('media')
@ApiBearerAuth()
@Controller('media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Get('signature/:folder')
  @ApiOperation({ summary: 'Get a Cloudinary upload signature' })
  @ApiOkResponse({
    type: StorageSignatureResponseDTO,
    description: 'Upload signature',
  })
  getSignature(@Param() params: GetSignatureDto) {
    return this.mediaService.getStorageSignature(params.folder)
  }
}
