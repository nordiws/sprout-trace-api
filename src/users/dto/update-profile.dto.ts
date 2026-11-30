import { ApiProperty } from '@nestjs/swagger'
import { Transform, TransformFnParams } from 'class-transformer'
import {
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator'

export class UpdateProfileDTO {
  @ApiProperty({
    required: false,
    maxLength: 120,
    description: 'Display name; cannot be null or whitespace only',
  })
  @ValidateIf((_, value) => value !== undefined)
  @Transform(({ value }: TransformFnParams): unknown =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string

  @ApiProperty({
    required: false,
    nullable: true,
    maxLength: 32,
    description: 'Telephone number; null clears the stored value',
  })
  @IsOptional()
  @Transform(({ value }: TransformFnParams): unknown =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(32)
  telephone?: string | null
}
