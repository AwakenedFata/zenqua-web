import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

describe('Underwater WebGL2 shader Green Computing & Smoothmax budget (DEC-024 2nd Amendment)', () => {
  it('stays <= 8 KB gzipped, zero external dependencies, adaptive DPR & visibility pause, no 33ms stutter or loseContext poison', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const srcPath = resolve(here, 'water-shader.ts');
    const source = readFileSync(srcPath, 'utf8');
    const gzBytes = gzipSync(Buffer.from(source, 'utf8'), { level: 9 }).byteLength;

    expect(gzBytes).toBeLessThanOrEqual(8192);
    expect(source).not.toMatch(/from\s+['"]three['"]/i);
    expect(source).not.toMatch(/@react-three\/fiber/i);
    expect(source).not.toContain('now - lastFrame >= 33.0');
    expect(source).not.toContain('WEBGL_lose_context');
    expect(source).toContain('isTouchOrNarrow ? 1.0 : 1.5');
    expect(source).toContain('Math.min(rawDpr, baseCap) * resScale');
    expect(source).toContain('visibilitychange');
  });
});
