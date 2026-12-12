import { Module } from '@nestjs/common';
import { EndpointRateLimitService } from './endpoint-rate-limit.service.js';
import { WaterIntelligenceService } from './water-intelligence.service.js';

@Module({
  providers: [WaterIntelligenceService, EndpointRateLimitService],
  exports: [WaterIntelligenceService, EndpointRateLimitService],
})
export class IntelligenceModule {}
