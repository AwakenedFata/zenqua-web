// Prisma 7.x Standard Configuration (DEC-015)
// Uses DIRECT_URL strictly for explicit Prisma CLI migrations (never shared transaction pooler port 6543).
import { defineConfig, env } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: env('DIRECT_URL'),
  },
});
