import { createServer, type Server } from 'node:http';
import { type AddressInfo } from 'node:net';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAppLogger } from '../../common/logging/logger.js';
import { parseApiEnv } from '../../config/env.schema.js';
import { JwtVerifierService } from './jwt-verifier.service.js';

describe('JwtVerifierService (Real ES256 JWKS Verification)', () => {
  let jwksServer: Server;
  let jwksUrl: string;
  type KeyLike = Awaited<ReturnType<typeof generateKeyPair>>['privateKey'];
  let privateKey: KeyLike;
  let wrongPrivateKey: KeyLike;
  let verifier: JwtVerifierService;
  const issuer = 'https://zenqua-test.supabase.co/auth/v1';

  beforeAll(async () => {
    const pair = await generateKeyPair('ES256');
    privateKey = pair.privateKey;
    const publicJwk = await exportJWK(pair.publicKey);
    publicJwk.kid = 'zenqua-es256-test-key';
    publicJwk.alg = 'ES256';
    publicJwk.use = 'sig';

    const wrongPair = await generateKeyPair('ES256');
    wrongPrivateKey = wrongPair.privateKey;

    jwksServer = createServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ keys: [publicJwk] }));
    });
    await new Promise<void>((resolve) => jwksServer.listen(0, '127.0.0.1', resolve));
    const port = (jwksServer.address() as AddressInfo).port;
    jwksUrl = `http://127.0.0.1:${port}/.well-known/jwks.json`;

    const config = parseApiEnv({
      APP_ENV: 'test',
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      DATABASE_URL:
        'postgresql://zenqua_app_runtime:zenqua_local_runtime_pass@localhost:5433/zenqua_test?schema=public',
      SUPABASE_JWT_ISSUER: issuer,
      SUPABASE_JWKS_URL: jwksUrl,
      SUPABASE_JWT_AUDIENCE: 'authenticated',
    });

    verifier = new JwtVerifierService(config, createAppLogger(config));
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => jwksServer.close(() => resolve()));
  });

  it('verifies a valid ES256 Supabase-shaped JWT with UUID sub, iss, aud, and exp', async () => {
    const userId = '11111111-1111-4111-8111-111111111111';
    const token = await new SignJWT({ email: 'sari@example.com', role: 'authenticated' })
      .setProtectedHeader({ alg: 'ES256', kid: 'zenqua-es256-test-key' })
      .setSubject(userId)
      .setIssuer(issuer)
      .setAudience('authenticated')
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(privateKey);

    const user = await verifier.verifyBearerToken(token, 'req-jwt-ok');
    expect(user).toEqual({
      userId,
      email: 'sari@example.com',
      role: 'authenticated',
    });
  });

  it('fails closed (401) on expired, wrong-issuer, wrong-audience, wrong-key, and non-UUID sub tokens', async () => {
    const expired = await new SignJWT({})
      .setProtectedHeader({ alg: 'ES256', kid: 'zenqua-es256-test-key' })
      .setSubject('11111111-1111-4111-8111-111111111111')
      .setIssuer(issuer)
      .setAudience('authenticated')
      .setExpirationTime('-10s')
      .sign(privateKey);

    const wrongIss = await new SignJWT({})
      .setProtectedHeader({ alg: 'ES256', kid: 'zenqua-es256-test-key' })
      .setSubject('11111111-1111-4111-8111-111111111111')
      .setIssuer('https://evil.example/auth/v1')
      .setAudience('authenticated')
      .setExpirationTime('5m')
      .sign(privateKey);

    const wrongAud = await new SignJWT({})
      .setProtectedHeader({ alg: 'ES256', kid: 'zenqua-es256-test-key' })
      .setSubject('11111111-1111-4111-8111-111111111111')
      .setIssuer(issuer)
      .setAudience('service_role')
      .setExpirationTime('5m')
      .sign(privateKey);

    const wrongKey = await new SignJWT({})
      .setProtectedHeader({ alg: 'ES256', kid: 'zenqua-es256-test-key' })
      .setSubject('11111111-1111-4111-8111-111111111111')
      .setIssuer(issuer)
      .setAudience('authenticated')
      .setExpirationTime('5m')
      .sign(wrongPrivateKey);

    const nonUuidSub = await new SignJWT({})
      .setProtectedHeader({ alg: 'ES256', kid: 'zenqua-es256-test-key' })
      .setSubject('not-a-uuid')
      .setIssuer(issuer)
      .setAudience('authenticated')
      .setExpirationTime('5m')
      .sign(privateKey);

    await expect(verifier.verifyBearerToken(expired)).rejects.toThrow(/Invalid or expired/);
    await expect(verifier.verifyBearerToken(wrongIss)).rejects.toThrow(/Invalid or expired/);
    await expect(verifier.verifyBearerToken(wrongAud)).rejects.toThrow(/Invalid or expired/);
    await expect(verifier.verifyBearerToken(wrongKey)).rejects.toThrow(/Invalid or expired/);
    await expect(verifier.verifyBearerToken(nonUuidSub)).rejects.toThrow(/Invalid authentication/);
  });
});
