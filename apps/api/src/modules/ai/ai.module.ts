import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { IntelligenceModule } from '../intelligence/intelligence.module.js';
import { AiResilienceService } from './ai-resilience.service.js';
import { AiController } from './ai.controller.js';
import { GroqGatewayService } from './groq-gateway.service.js';
import { TirtaAiService } from './tirta-ai.service.js';

@Module({
  imports: [AuthModule, AuditModule, IntelligenceModule],
  controllers: [AiController],
  providers: [AiResilienceService, GroqGatewayService, TirtaAiService],
  exports: [AiResilienceService, GroqGatewayService, TirtaAiService],
})
export class AiModule {}
