import { Controller, Get } from '@nestjs/common'
import {
  GrowDifficulty,
  HarvestStatus,
  HarvestTimelineEvent,
  HarvestType,
  NutrientApplicationMethod,
  PestSeverity,
  PestType,
  PlantGrowthLogType,
  PlantHealth,
  PlantPhase,
  PlantPropagationType,
  PlantStatus,
  QualityGrade,
  StrainType,
  TrainingIntensity,
  TrainingTechnique,
  TreatmentType,
  YieldLevel,
} from '@prisma/client'
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger'
import { MediaFolder } from 'src/common/enums/media.enum'

export type DomainEnumMap = {
  strainType: StrainType[]
  growDifficulty: GrowDifficulty[]
  yieldLevel: YieldLevel[]
  harvestStatus: HarvestStatus[]
  harvestType: HarvestType[]
  qualityGrade: QualityGrade[]
  harvestTimelineEvent: HarvestTimelineEvent[]
  plantStatus: PlantStatus[]
  plantHealth: PlantHealth[]
  plantPhase: PlantPhase[]
  plantPropagationType: PlantPropagationType[]
  plantGrowthLogType: PlantGrowthLogType[]
  nutrientApplicationMethod: NutrientApplicationMethod[]
  trainingTechnique: TrainingTechnique[]
  trainingIntensity: TrainingIntensity[]
  pestType: PestType[]
  pestSeverity: PestSeverity[]
  treatmentType: TreatmentType[]
  mediaFolder: MediaFolder[]
}

@ApiTags('metadata')
@ApiBearerAuth()
@Controller('metadata')
export class MetadataController {
  @Get('harvest-timeline-events')
  @ApiOperation({ summary: 'List harvest timeline event types' })
  @ApiOkResponse({ type: [String] })
  getHarvestTimelineEvents(): HarvestTimelineEvent[] {
    return Object.values(HarvestTimelineEvent)
  }

  @Get('enums')
  @ApiOperation({ summary: 'List all domain enum values' })
  @ApiOkResponse({
    description: 'All domain enum values',
    schema: {
      type: 'object',
      additionalProperties: {
        type: 'array',
        items: { type: 'string' },
      },
    },
  })
  getEnums(): DomainEnumMap {
    return {
      strainType: Object.values(StrainType),
      growDifficulty: Object.values(GrowDifficulty),
      yieldLevel: Object.values(YieldLevel),
      harvestStatus: Object.values(HarvestStatus),
      harvestType: Object.values(HarvestType),
      qualityGrade: Object.values(QualityGrade),
      harvestTimelineEvent: Object.values(HarvestTimelineEvent),
      plantStatus: Object.values(PlantStatus),
      plantHealth: Object.values(PlantHealth),
      plantPhase: Object.values(PlantPhase),
      plantPropagationType: Object.values(PlantPropagationType),
      plantGrowthLogType: Object.values(PlantGrowthLogType),
      nutrientApplicationMethod: Object.values(NutrientApplicationMethod),
      trainingTechnique: Object.values(TrainingTechnique),
      trainingIntensity: Object.values(TrainingIntensity),
      pestType: Object.values(PestType),
      pestSeverity: Object.values(PestSeverity),
      treatmentType: Object.values(TreatmentType),
      mediaFolder: Object.values(MediaFolder),
    }
  }
}
