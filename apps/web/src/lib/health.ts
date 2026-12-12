import { type HealthResponse, isHealthResponse, REQUEST_ID_HEADER } from '@zenqua/api-contract';

export type HealthCheckResult = { ok: true; data: HealthResponse } | { ok: false; reason: string };

export async function fetchApiHealth(
  apiBaseUrl: string,
  fetchImpl: typeof fetch = fetch,
): Promise<HealthCheckResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);

  try {
    const response = await fetchImpl(`${apiBaseUrl}/health`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        [REQUEST_ID_HEADER]: `web-${Date.now()}`,
      },
      cache: 'no-store',
      signal: controller.signal,
    });

    if (!response.ok) {
      return { ok: false, reason: `HTTP ${response.status}` };
    }

    const body: unknown = await response.json();
    if (!isHealthResponse(body)) {
      return { ok: false, reason: 'Unexpected health payload' };
    }

    return { ok: true, data: body };
  } catch {
    return { ok: false, reason: 'API unreachable' };
  } finally {
    clearTimeout(timeout);
  }
}
