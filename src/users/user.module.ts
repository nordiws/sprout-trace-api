import { Module } from '@nestjs/common'
import { UserService } from './user.service'
import { UserRepository } from './repository/user.repository'
import { UsersController } from './users.controller'

@Module({
  providers: [UserService, UserRepository],
  controllers: [UsersController],
  exports: [UserService],
})
export class UserModule {}
