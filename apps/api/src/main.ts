import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.factory.js';
import { createAppLogger } from './common/logging/logger.js';
import { parseApiEnv } from './config/env.schema.js';

function loadLocalEnvIfPresent(): void {
  if (process.env.NODE_ENV === 'production') return;
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [resolve(here, '../../../.env'), resolve(here, '../.env')];
  for (const envPath of candidates) {
    if (existsSync(envPath) && typeof process.loadEnvFile === 'function') {
      process.loadEnvFile(envPath);
      return;
    }
  }
}

async function bootstrap(): Promise<void> {
  loadLocalEnvIfPresent();
  const config = parseApiEnv(process.env);
  const logger = createAppLogger(config);
  const app = await createApp(config);

  await app.listen(config.apiPort, config.apiHost);
  logger.info(
    { host: config.apiHost, port: config.apiPort, env: config.appEnv },
    'ZenQua API listening',
  );
}

void bootstrap();
