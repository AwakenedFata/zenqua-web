import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { IntelligenceModule } from '../intelligence/intelligence.module.js';
import { ReadingsController } from './readings.controller.js';

@Module({
  imports: [AuthModule, IntelligenceModule],
  controllers: [ReadingsController],
})
export class ReadingsModule {}
