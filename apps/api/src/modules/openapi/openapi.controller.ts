import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Controller, Get } from '@nestjs/common';
import { parse } from 'yaml';

const here = dirname(fileURLToPath(import.meta.url));
// Works seamlessly from both src/ (tsx/vitest) and dist/ (compiled node)
const openapiPath = resolve(here, '../../../../../packages/api-contract/openapi.yaml');
const parsedSpec: unknown = parse(readFileSync(openapiPath, 'utf8'));

@Controller('openapi.json')
export class OpenApiController {
  @Get()
  getOpenApiSpec(): unknown {
    return parsedSpec;
  }
}
