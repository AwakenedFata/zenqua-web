import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { IntelligenceModule } from '../intelligence/intelligence.module.js';
import { AlertsController } from './alerts.controller.js';

@Module({
  imports: [AuthModule, IntelligenceModule],
  controllers: [AlertsController],
})
export class AlertsModule {}
