export interface CurrentUserContext {
  id: string
  email?: string
  roles?: string[]
  username?: string
  authTime?: number
}
