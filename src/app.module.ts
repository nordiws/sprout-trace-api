import { Module } from '@nestjs/common'
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core'
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler'
import { AppController } from './app.controller'
import { AppService } from './app.service'
import { PlantsModule } from './plants/plants.module'
import { SeedsModule } from './seeds/seeds.module'
import { StrainsModule } from './strains/strains.module'
import { HarvestsModule } from './harvests/harvests.module'
import { MetadataModule } from './metadata/metadata.module'
import { DashboardModule } from './dashboard/dashboard.module'
import { PrismaModule } from './prisma/prisma.module'
import { UserModule } from './users/user.module'
import { AuthModule } from './auth/auth.module'
import { MediaModule } from './media/media.module'
import { OwnershipModule } from './common/ownership.module'
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter'
import { LoggingInterceptor } from './common/interceptors/logging.interceptor'

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 100,
      },
    ]),
    OwnershipModule,
    PlantsModule,
    SeedsModule,
    StrainsModule,
    HarvestsModule,
    MetadataModule,
    DashboardModule,
    PrismaModule,
    UserModule,
    AuthModule,
    MediaModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: LoggingInterceptor,
    },
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
