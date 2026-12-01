import { Module } from '@nestjs/common'
import { MediaModule } from 'src/media/media.module'
import { UserService } from './user.service'
import { UserRepository } from './repository/user.repository'
import { UsersController } from './users.controller'

@Module({
  imports: [MediaModule],
  providers: [UserService, UserRepository],
  controllers: [UsersController],
  exports: [UserService],
})
export class UserModule {}
