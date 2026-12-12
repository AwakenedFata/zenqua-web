import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { MetersController } from './meters.controller.js';

@Module({
  imports: [AuthModule],
  controllers: [MetersController],
})
export class MetersModule {}
