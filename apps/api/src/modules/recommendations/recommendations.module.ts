import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { IntelligenceModule } from '../intelligence/intelligence.module.js';
import { RecommendationsController } from './recommendations.controller.js';

@Module({
  imports: [AuthModule, IntelligenceModule, AiModule],
  controllers: [RecommendationsController],
})
export class RecommendationsModule {}
