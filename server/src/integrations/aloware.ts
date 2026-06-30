import { env } from '../env.js';

/**
 * Thin typed client over the Aloware REST API.
 *
 * Aloware authenticates with an `api_token`. The documented endpoints live
 * under `${ALOWARE_BASE_URL}/api/v1/...` (for example the Users API at
 * `/api/v1/webhook/users?api_token=...`). Bulk call/SMS history reads are not
 * fully documented publicly; the methods below cover the known shapes and the
 * webhook receiver (see routes/webhooks.ts) handles real-time events.
 */

export interface AlowareUser {
  id: number | string;
  name?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
}

export interface AlowareCall {
  id: number | string;
  direction?: string;
  duration?: number; // seconds
  disposition_status?: string;
  status?: string;
  created_at?: string;
  user_id?: number | string;
  contact_id?: number | string;
  contact?: AlowareContact;
}

export interface AlowareMessage {
  id: number | string;
  direction?: string;
  body?: string;
  created_at?: string;
  user_id?: number | string;
  contact_id?: number | string;
  contact?: AlowareContact;
}

export interface AlowareContact {
  id: number | string;
  first_name?: string;
  last_name?: string;
  email?: string;
  phone_number?: string;
  phone?: string;
}

interface RequestOptions {
  query?: Record<string, string | number | undefined>;
  retries?: number;
}

export class AlowareClient {
  constructor(
    private readonly baseUrl = env.ALOWARE_BASE_URL,
    private readonly token = env.ALOWARE_API_TOKEN,
  ) {}

  /** GET a path under /api/v1 with the api_token injected and basic retry. */
  private async get<T>(path: string, opts: RequestOptions = {}): Promise<T> {
    const retries = opts.retries ?? 2;
    const url = new URL(`${this.baseUrl}/api/v1/${path.replace(/^\/+/, '')}`);
    url.searchParams.set('api_token', this.token);
    for (const [k, v] of Object.entries(opts.query ?? {})) {
      if (v !== undefined) url.searchParams.set(k, String(v));
    }

    let lastErr: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const res = await fetch(url, {
          headers: { Accept: 'application/json', Authorization: `Bearer ${this.token}` },
        });
        if (res.status === 429 || res.status >= 500) {
          throw new Error(`Aloware ${res.status} on ${path}`);
        }
        if (!res.ok) {
          throw new Error(`Aloware request failed ${res.status} on ${path}`);
        }
        return (await res.json()) as T;
      } catch (err) {
        lastErr = err;
        if (attempt < retries) {
          await sleep(2 ** attempt * 250);
        }
      }
    }
    throw lastErr;
  }

  /** List agents/users (Sales Coaches). */
  async listUsers(): Promise<AlowareUser[]> {
    const data = await this.get<AlowareUser[] | { data: AlowareUser[] }>('webhook/users');
    return unwrap(data);
  }

  /** List recent calls. `page` is 1-based; pass `since` (ISO) for incremental pulls. */
  async listCalls(params: { page?: number; since?: string } = {}): Promise<AlowareCall[]> {
    const data = await this.get<AlowareCall[] | { data: AlowareCall[] }>('calls', {
      query: { page: params.page, from_date: params.since },
    });
    return unwrap(data);
  }

  /** List recent SMS/messages. */
  async listMessages(params: { page?: number; since?: string } = {}): Promise<AlowareMessage[]> {
    const data = await this.get<AlowareMessage[] | { data: AlowareMessage[] }>('messages', {
      query: { page: params.page, from_date: params.since },
    });
    return unwrap(data);
  }
}

function unwrap<T>(data: T[] | { data: T[] }): T[] {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray((data as { data: T[] }).data)) return (data as { data: T[] }).data;
  return [];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const aloware = new AlowareClient();
