import { User, UserSettings } from '@prisma/client'

export type UserWithSettings = User & {
  settings: UserSettings | null
}

export type UserSettingsInput = {
  emailNotifications?: boolean
  pushNotifications?: boolean
  language?: string
  theme?: string
  unitSystem?: string
}

export type UserProfileInput = {
  name?: string
  telephone?: string | null
}
