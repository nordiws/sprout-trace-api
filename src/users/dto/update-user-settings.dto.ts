import { ApiProperty } from '@nestjs/swagger'
import { IsBoolean, IsIn, ValidateIf } from 'class-validator'

export class UpdateUserSettingsDTO {
  @ApiProperty({ required: false })
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  emailNotifications?: boolean

  @ApiProperty({ required: false })
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  pushNotifications?: boolean

  @ApiProperty({ required: false, enum: ['en', 'es'] })
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(['en', 'es'])
  language?: string

  @ApiProperty({ required: false, enum: ['light', 'dark', 'system'] })
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(['light', 'dark', 'system'])
  theme?: string

  @ApiProperty({ required: false, enum: ['metric', 'imperial'] })
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(['metric', 'imperial'])
  unitSystem?: string
}
