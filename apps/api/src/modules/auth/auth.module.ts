import { Module } from '@nestjs/common';
import { AuthGuard } from './auth.guard.js';
import { JwtVerifierService } from './jwt-verifier.service.js';

@Module({
  providers: [JwtVerifierService, AuthGuard],
  exports: [JwtVerifierService, AuthGuard],
})
export class AuthModule {}
