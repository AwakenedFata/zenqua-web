import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

describe('Underwater WebGL2 shader Green Computing budget (DEC-024 Amended)', () => {
  it('stays <= 8 KB gzipped with zero external dependencies and enforces <= 30 FPS & DPR <= 1.5', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const srcPath = resolve(here, 'water-shader.ts');
    const source = readFileSync(srcPath, 'utf8');
    const gzBytes = gzipSync(Buffer.from(source, 'utf8'), { level: 9 }).byteLength;

    expect(gzBytes).toBeLessThanOrEqual(8192);
    expect(source).not.toMatch(/from\s+['"]three['"]/i);
    expect(source).not.toMatch(/@react-three\/fiber/i);
    expect(source).toContain('Math.min(window.devicePixelRatio || 1, 1.5)');
    expect(source).toContain('now - lastFrame >= 33.0');
    expect(source).toContain('IntersectionObserver');
    expect(source).toContain('visibilitychange');
  });
});
