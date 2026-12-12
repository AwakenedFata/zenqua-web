import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { API_CONFIG, type ApiConfig } from '../config/env.schema.js';
import { PrismaClient } from '../generated/prisma/client.js';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  readonly pool: Pool;
  readonly adapter: PrismaPg;
  /**
   * Internal Prisma 7 client bound to least-privilege zenqua_app_runtime (NOBYPASSRLS).
   * Domain modules MUST execute queries strictly through TenantDbService transaction helpers —
   * never bypassing transaction-scoped RLS context via global prisma queries (DEC-013).
   */
  readonly prisma: PrismaClient;

  constructor(@Inject(API_CONFIG) config: ApiConfig) {
    this.pool = new Pool({
      connectionString: config.databaseUrl,
      max: config.dbPoolMax,
      idleTimeoutMillis: config.dbPoolIdleTimeoutMs,
      connectionTimeoutMillis: config.dbPoolConnectionTimeoutMs,
    });
    this.adapter = new PrismaPg(this.pool);
    this.prisma = new PrismaClient({ adapter: this.adapter });
  }

  async ping(): Promise<boolean> {
    try {
      const result = await this.pool.query<{ ok: number }>('SELECT 1 AS ok');
      return result.rows[0]?.ok === 1;
    } catch {
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.prisma.$disconnect();
    await this.pool.end();
  }
}
