import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { IntelligenceModule } from '../intelligence/intelligence.module.js';
import { HouseholdsController } from './households.controller.js';
import { InvitationsController } from './invitations.controller.js';

@Module({
  imports: [AuthModule, IntelligenceModule],
  controllers: [HouseholdsController, InvitationsController],
})
export class HouseholdsModule {}
