import { type DynamicModule, Global, Module } from '@nestjs/common';
import { type Logger } from 'pino';
import { APP_LOGGER } from './common/logging/logger.js';
import { API_CONFIG, type ApiConfig } from './config/env.schema.js';
import { DatabaseService } from './database/database.service.js';
import { TenantDbService } from './database/tenant-db.service.js';
import { AiModule } from './modules/ai/ai.module.js';
import { AlertsModule } from './modules/alerts/alerts.module.js';
import { AnalyticsModule } from './modules/analytics/analytics.module.js';
import { AuditModule } from './modules/audit/audit.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { GoalsModule } from './modules/goals/goals.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { HouseholdsModule } from './modules/households/households.module.js';
import { IntelligenceModule } from './modules/intelligence/intelligence.module.js';
import { MetersModule } from './modules/meters/meters.module.js';
import { OpenApiModule } from './modules/openapi/openapi.module.js';
import { ReadingsModule } from './modules/readings/readings.module.js';
import { RecommendationsModule } from './modules/recommendations/recommendations.module.js';
import { ReportsModule } from './modules/reports/reports.module.js';
import { UsersModule } from './modules/users/users.module.js';

export interface AppModuleOptions {
  config: ApiConfig;
  logger: Logger;
  databaseOverride?: DatabaseService;
}

@Global()
@Module({})
export class AppModule {
  static register(options: AppModuleOptions): DynamicModule {
    return {
      module: AppModule,
      imports: [
        AuthModule,
        AuditModule,
        IntelligenceModule,
        HealthModule,
        OpenApiModule,
        UsersModule,
        HouseholdsModule,
        MetersModule,
        ReadingsModule,
        GoalsModule,
        AnalyticsModule,
        AlertsModule,
        AiModule,
        RecommendationsModule,
        ReportsModule,
      ],
      providers: [
        { provide: API_CONFIG, useValue: options.config },
        { provide: APP_LOGGER, useValue: options.logger },
        options.databaseOverride
          ? { provide: DatabaseService, useValue: options.databaseOverride }
          : DatabaseService,
        TenantDbService,
      ],
      exports: [API_CONFIG, APP_LOGGER, DatabaseService, TenantDbService],
    };
  }
}
