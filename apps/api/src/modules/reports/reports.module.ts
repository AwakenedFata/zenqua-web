import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { IntelligenceModule } from '../intelligence/intelligence.module.js';
import { ReportsController } from './reports.controller.js';

@Module({
  imports: [AuthModule, IntelligenceModule],
  controllers: [ReportsController],
})
export class ReportsModule {}
