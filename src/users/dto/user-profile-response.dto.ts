import { ApiProperty } from '@nestjs/swagger'
import { UserWithSettings } from '../repository/user.repository.types'
import { UserSettingsDTO } from './user-settings.dto'

export class UserProfileResponseDTO {
  @ApiProperty({ example: 'uuid' })
  id: string

  @ApiProperty({ example: 'Jane', required: false })
  name?: string

  @ApiProperty({ example: 'jane@example.com', required: false })
  email?: string

  @ApiProperty({ example: null, nullable: true, required: false })
  telephone?: string | null

  @ApiProperty({ type: UserSettingsDTO })
  settings: UserSettingsDTO

  static fromEntity(user: UserWithSettings): UserProfileResponseDTO {
    return {
      id: user.id,
      name: user.name ?? undefined,
      email: user.email ?? undefined,
      telephone: user.telephone ?? null,
      settings: UserSettingsDTO.fromEntity(user.settings),
    }
  }
}
