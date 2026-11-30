import { Module } from '@nestjs/common'
import { PlantsController } from './plants.controller'
import { PlantsRepository } from './repository/plants.repository'
import { PlantsService } from './plants.service'
import { PlantGrowthLogRepository } from './repository/plants-growth-log.repository'
import { MediaModule } from 'src/media/media.module'

@Module({
  imports: [MediaModule],
  providers: [PlantsService, PlantsRepository, PlantGrowthLogRepository],
  controllers: [PlantsController],
  exports: [PlantsService],
})
export class PlantsModule {}
