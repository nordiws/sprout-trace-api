import { randomUUID } from 'crypto'
import { Test } from '@nestjs/testing'
import { UsersController } from './users.controller'
import { UserService } from './user.service'
import type { CurrentUserContext } from 'src/auth/types/auth.type'
import type { UpdateProfileDTO } from './dto/update-profile.dto'
import type { UpdateUserSettingsDTO } from './dto/update-user-settings.dto'

jest.mock('src/auth/decorators/current-user.decorator', () => ({
  CurrentUser: () => (_target: any, _key: string, index: number) => {
    Reflect.defineMetadata('custom:currentUserIndex', index, _target)
  },
}))

describe('UsersController', () => {
  let controller: UsersController
  let service: jest.Mocked<UserService>

  const userId = randomUUID()
  const user: CurrentUserContext = {
    id: userId,
    email: 'test@gmail.com',
  }

  beforeEach(async () => {
    const mockService: jest.Mocked<UserService> = {
      resolveFromExternalIdentity: jest.fn(),
      getProfile: jest.fn(),
      updateProfile: jest.fn(),
      updateSettings: jest.fn(),
      deleteAccount: jest.fn(),
    } as any

    const module = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        {
          provide: UserService,
          useValue: mockService,
        },
      ],
    }).compile()

    controller = module.get(UsersController)
    service = module.get(UserService)
  })

  it('should be defined', () => {
    expect(controller).toBeDefined()
  })

  it('should call getProfile with the user id', async () => {
    const expected = { id: userId, settings: {} }
    service.getProfile.mockResolvedValue(expected as any)

    const result = await controller.getMe(user)

    expect(service.getProfile).toHaveBeenCalledWith(userId)
    expect(result).toEqual(expected)
  })

  it('should call updateProfile with the user id and dto', async () => {
    const dto: UpdateProfileDTO = { name: 'Jane' }
    const expected = { id: userId, name: 'Jane' }
    service.updateProfile.mockResolvedValue(expected as any)

    const result = await controller.updateMe(user, dto)

    expect(service.updateProfile).toHaveBeenCalledWith(userId, dto)
    expect(result).toEqual(expected)
  })

  it('should call updateSettings with the user id and dto', async () => {
    const dto: UpdateUserSettingsDTO = { theme: 'dark' }
    const expected = { theme: 'dark' }
    service.updateSettings.mockResolvedValue(expected as any)

    const result = await controller.updateSettings(user, dto)

    expect(service.updateSettings).toHaveBeenCalledWith(userId, dto)
    expect(result).toEqual(expected)
  })

  describe('deleteMe', () => {
    it('deletes the account when authentication is fresh', async () => {
      const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000)
      service.deleteAccount.mockResolvedValue()

      await controller.deleteMe({
        ...user,
        authTime: 1_700_000_000 - 10,
      })

      expect(service.deleteAccount).toHaveBeenCalledWith(userId)
      nowSpy.mockRestore()
    })

    it('rejects a stale authentication', async () => {
      const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000)

      await expect(
        controller.deleteMe({
          ...user,
          authTime: 1_700_000_000 - 301,
        }),
      ).rejects.toThrow('Reauthentication required')

      expect(service.deleteAccount).not.toHaveBeenCalled()
      nowSpy.mockRestore()
    })

    it('rejects a missing authentication time', async () => {
      await expect(controller.deleteMe(user)).rejects.toThrow(
        'Reauthentication required',
      )

      expect(service.deleteAccount).not.toHaveBeenCalled()
    })
  })
})
