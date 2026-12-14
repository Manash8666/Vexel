export interface SelfDbConfig {
  url: string;
  apiKey: string;
  dbUrl?: string;
}

export interface SelfDbHealthResult {
  ok: boolean;
  status: number;
  service?: string;
  error?: string;
}

export interface SelfDbUser {
  id: string;
  email: string;
  role?: string;
  [key: string]: unknown;
}

export interface SelfDbAuthResponse {
  access_token: string;
  refresh_token?: string;
  token_type?: string;
  user?: SelfDbUser;
}

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

export function getSelfDbConfigFromEnv(): SelfDbConfig | null {
  const url = process.env.SELFDB_URL?.trim();
  const apiKey = process.env.SELFDB_API_KEY?.trim();
  const dbUrl = process.env.SELFDB_DB_URL?.trim();

  if (!url || !apiKey) {
    return null;
  }

  return {
    url: normalizeBaseUrl(url),
    apiKey,
    ...(dbUrl ? { dbUrl } : {}),
  };
}

export async function checkSelfDbHealth(
  config: SelfDbConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<SelfDbHealthResult> {
  const baseUrl = normalizeBaseUrl(config.url);
  if (!/^https?:\/\//i.test(baseUrl)) {
    return {
      ok: false,
      status: 0,
      error: 'SelfDB URL must begin with http:// or https://',
    };
  }

  try {
    const response = await fetchImpl(`${baseUrl}/health`, {
      method: 'GET',
      headers: {
        'X-API-Key': config.apiKey,
        Accept: 'application/json',
      },
      cache: 'no-store',
    });

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: `SelfDB responded with HTTP ${response.status}`,
      };
    }

    const payload = (await response.json().catch(() => ({}))) as { status?: string; service?: string };
    return {
      ok: true,
      status: response.status,
      service: payload.service ?? payload.status ?? 'selfdb',
    };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      error: error instanceof Error ? error.message : 'Unable to reach SelfDB server',
    };
  }
}

/**
 * Typed HTTP adapter for SelfDB (https://github.com/Selfdb-io/SelfDB)
 * covering auth, dynamic tables, SQL, and bucket/file storage endpoints.
 */
export class SelfDbClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly fetchImpl: typeof fetch;

  constructor(config: SelfDbConfig, fetchImpl: typeof fetch = fetch) {
    this.baseUrl = normalizeBaseUrl(config.url);
    this.apiKey = config.apiKey;
    this.fetchImpl = fetchImpl;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit & { bearerToken?: string } = {},
  ): Promise<T> {
    const { bearerToken, headers, ...rest } = options;
    const mergedHeaders = new Headers(headers);
    mergedHeaders.set('X-API-Key', this.apiKey);
    if (bearerToken) {
      mergedHeaders.set('Authorization', `Bearer ${bearerToken}`);
    }
    if (!mergedHeaders.has('Content-Type') && rest.body && !(rest.body instanceof FormData)) {
      mergedHeaders.set('Content-Type', 'application/json');
    }

    const response = await this.fetchImpl(`${this.baseUrl}${endpoint}`, {
      ...rest,
      headers: mergedHeaders,
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => response.statusText);
      throw new Error(`SelfDB ${response.status}: ${errorText || response.statusText}`);
    }

    return (await response.json()) as T;
  }

  register(email: string, password: string, metadata?: Record<string, unknown>): Promise<SelfDbAuthResponse> {
    return this.request<SelfDbAuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, metadata }),
    });
  }

  login(email: string, password: string): Promise<SelfDbAuthResponse> {
    return this.request<SelfDbAuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  refreshToken(refreshToken: string): Promise<SelfDbAuthResponse> {
    return this.request<SelfDbAuthResponse>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
  }

  getMe(bearerToken: string): Promise<SelfDbUser> {
    return this.request<SelfDbUser>('/auth/me', {
      method: 'GET',
      bearerToken,
    });
  }

  listTables(bearerToken?: string): Promise<Array<{ name: string; [key: string]: unknown }>> {
    return this.request('/api/v1/tables', { method: 'GET', bearerToken });
  }

  queryTableData<T = Record<string, unknown>>(
    tableName: string,
    queryParams?: Record<string, string | number>,
    bearerToken?: string,
  ): Promise<T[]> {
    const qs = queryParams
      ? `?${new URLSearchParams(Object.entries(queryParams).map(([k, v]) => [k, String(v)])).toString()}`
      : '';
    return this.request<T[]>(`/api/v1/tables/${encodeURIComponent(tableName)}/data${qs}`, {
      method: 'GET',
      bearerToken,
    });
  }

  insertTableRow<T = Record<string, unknown>>(
    tableName: string,
    row: Record<string, unknown>,
    bearerToken?: string,
  ): Promise<T> {
    return this.request<T>(`/api/v1/tables/${encodeURIComponent(tableName)}/data`, {
      method: 'POST',
      body: JSON.stringify(row),
      bearerToken,
    });
  }

  updateTableRow<T = Record<string, unknown>>(
    tableName: string,
    rowId: string,
    updates: Record<string, unknown>,
    bearerToken?: string,
  ): Promise<T> {
    return this.request<T>(
      `/api/v1/tables/${encodeURIComponent(tableName)}/data/${encodeURIComponent(rowId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(updates),
        bearerToken,
      },
    );
  }

  deleteTableRow(tableName: string, rowId: string, bearerToken?: string): Promise<void> {
    return this.request<void>(
      `/api/v1/tables/${encodeURIComponent(tableName)}/data/${encodeURIComponent(rowId)}`,
      {
        method: 'DELETE',
        bearerToken,
      },
    );
  }

  executeSql<T = unknown>(
    query: string,
    params: unknown[] = [],
    bearerToken?: string,
  ): Promise<{ rows: T[] }> {
    return this.request<{ rows: T[] }>('/api/v1/sql', {
      method: 'POST',
      body: JSON.stringify({ query, params }),
      bearerToken,
    });
  }

  listBuckets(bearerToken?: string): Promise<Array<{ name: string; public?: boolean }>> {
    return this.request('/api/v1/buckets', { method: 'GET', bearerToken });
  }

  getFileUrl(bucket: string, filePath: string): string {
    const cleanPath = filePath.replace(/^\/+/, '');
    return `${this.baseUrl}/api/v1/files/${encodeURIComponent(bucket)}/${cleanPath}`;
  }
}
