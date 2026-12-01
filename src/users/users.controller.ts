import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  UnauthorizedException,
} from '@nestjs/common'
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger'
import { CurrentUser } from 'src/auth/decorators/current-user.decorator'
import type { CurrentUserContext } from 'src/auth/types/auth.type'
import { UpdateProfileDTO } from './dto/update-profile.dto'
import { UpdateUserSettingsDTO } from './dto/update-user-settings.dto'
import { UserProfileResponseDTO } from './dto/user-profile-response.dto'
import { UserSettingsDTO } from './dto/user-settings.dto'
import { UserService } from './user.service'

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly userService: UserService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get the current user profile' })
  @ApiOkResponse({ type: UserProfileResponseDTO })
  getMe(@CurrentUser() user: CurrentUserContext) {
    return this.userService.getProfile(user.id)
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update the current user profile' })
  @ApiOkResponse({ type: UserProfileResponseDTO })
  updateMe(
    @CurrentUser() user: CurrentUserContext,
    @Body() dto: UpdateProfileDTO,
  ) {
    return this.userService.updateProfile(user.id, dto)
  }

  @Patch('me/settings')
  @ApiOperation({ summary: 'Update the current user settings' })
  @ApiOkResponse({ type: UserSettingsDTO })
  updateSettings(
    @CurrentUser() user: CurrentUserContext,
    @Body() dto: UpdateUserSettingsDTO,
  ) {
    return this.userService.updateSettings(user.id, dto)
  }

  @Delete('me')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete the current account' })
  @ApiNoContentResponse({ description: 'Account deleted' })
  async deleteMe(@CurrentUser() user: CurrentUserContext): Promise<void> {
    this.assertRecentAuth(user.authTime)
    await this.userService.deleteAccount(user.id)
  }

  private assertRecentAuth(authTime?: number): void {
    if (!authTime) {
      throw new UnauthorizedException('Reauthentication required')
    }

    const now = Math.floor(Date.now() / 1000)
    if (now - authTime > 300) {
      throw new UnauthorizedException('Reauthentication required')
    }
  }
}
