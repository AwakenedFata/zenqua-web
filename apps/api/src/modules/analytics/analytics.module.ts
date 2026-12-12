import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { IntelligenceModule } from '../intelligence/intelligence.module.js';
import { AnalyticsController } from './analytics.controller.js';

@Module({
  imports: [AuthModule, IntelligenceModule],
  controllers: [AnalyticsController],
})
export class AnalyticsModule {}
