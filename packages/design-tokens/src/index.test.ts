import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ZENQUA_COLORS, ZENQUA_SHADER_BUDGET, ZENQUA_TOKENS_VERSION } from './index.js';

const here = dirname(fileURLToPath(import.meta.url));
const tokensJson = JSON.parse(readFileSync(resolve(here, '../tokens.json'), 'utf8')) as {
  meta: { version: string };
  themes: {
    light: {
      color: {
        brand: { primary: { value: string } };
        status: {
          warning: { fg: { value: string } };
          success: { fg: { value: string } };
          danger: { fg: { value: string } };
        };
        underwater: { inkPrimary: { value: string }; ctaPrimary: { value: string } };
      };
    };
  };
};

describe('@zenqua/design-tokens', () => {
  it('stays synchronized with canonical tokens.json version and WCAG-revised values', () => {
    expect(ZENQUA_TOKENS_VERSION).toBe(tokensJson.meta.version);
    expect(ZENQUA_COLORS.brand.primary).toBe(tokensJson.themes.light.color.brand.primary.value);
    expect(ZENQUA_COLORS.status.warning.fg).toBe(
      tokensJson.themes.light.color.status.warning.fg.value,
    );
    expect(ZENQUA_COLORS.status.success.fg).toBe(
      tokensJson.themes.light.color.status.success.fg.value,
    );
    expect(ZENQUA_COLORS.status.danger.fg).toBe(
      tokensJson.themes.light.color.status.danger.fg.value,
    );
    expect(ZENQUA_COLORS.underwater.inkPrimary).toBe(
      tokensJson.themes.light.color.underwater.inkPrimary.value,
    );
    expect(ZENQUA_COLORS.underwater.ctaPrimary).toBe(
      tokensJson.themes.light.color.underwater.ctaPrimary.value,
    );
  });

  it('enforces DEC-024 Option A Green Computing shader budget bounds', () => {
    expect(ZENQUA_SHADER_BUDGET.maxDpr).toBeLessThanOrEqual(1.5);
    expect(ZENQUA_SHADER_BUDGET.targetFps).toBeLessThanOrEqual(30);
    expect(ZENQUA_SHADER_BUDGET.autoPauseOnHiddenTab).toBe(true);
    expect(ZENQUA_SHADER_BUDGET.autoPauseOffscreen).toBe(true);
  });
});
