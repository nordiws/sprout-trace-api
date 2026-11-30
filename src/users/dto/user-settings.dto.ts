import { UserSettings } from '@prisma/client'
import { ApiProperty } from '@nestjs/swagger'

export class UserSettingsDTO {
  @ApiProperty({ example: true })
  emailNotifications: boolean

  @ApiProperty({ example: false })
  pushNotifications: boolean

  @ApiProperty({ example: 'en', enum: ['en', 'es'] })
  language: string

  @ApiProperty({ example: 'system', enum: ['light', 'dark', 'system'] })
  theme: string

  @ApiProperty({ example: 'metric', enum: ['metric', 'imperial'] })
  unitSystem: string

  static fromEntity(entity: UserSettings | null): UserSettingsDTO {
    return {
      emailNotifications: entity?.emailNotifications ?? true,
      pushNotifications: entity?.pushNotifications ?? false,
      language: entity?.language ?? 'en',
      theme: entity?.theme ?? 'system',
      unitSystem: entity?.unitSystem ?? 'metric',
    }
  }
}
