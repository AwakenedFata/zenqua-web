import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { GoalsController } from './goals.controller.js';

@Module({
  imports: [AuthModule],
  controllers: [GoalsController],
})
export class GoalsModule {}
