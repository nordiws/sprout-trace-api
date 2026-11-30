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
import { CurrentUser } from 'src/auth/decorators/current-user.decorator'
import type { CurrentUserContext } from 'src/auth/types/auth.type'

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
  getSignature(
    @CurrentUser() user: CurrentUserContext,
    @Param() params: GetSignatureDto,
  ) {
    return this.mediaService.getStorageSignature(params.folder, user.id)
  }
}
