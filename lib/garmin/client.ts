import type {
  GarminActivitySummary,
  GarminDailySummaryV1,
  GarminDailySummaryV2,
} from "./types";

export const GARMIN_PERSONAL_API_BASE = "https://personal.connectapi.garmin.com";
const TOKEN_PATH = "/personalapitoken-service/personal-api/personal-api-key/token";
const TOKEN_REFRESH_MARGIN_MS = 60 * 60 * 1000; // 1h
const TOKEN_FALLBACK_TTL_MS = 23 * 60 * 60 * 1000; // 23h
const REQUEST_TIMEOUT_MS = 15_000;

export class GarminApiError extends Error {
  status?: number;
  kind?: "key_refused" | "rate_limited" | "network" | "api";

  constructor(
    message: string,
    options?: {
      status?: number;
      kind?: "key_refused" | "rate_limited" | "network" | "api";
    }
  ) {
    super(message);
    this.name = "GarminApiError";
    this.status = options?.status;
    this.kind = options?.kind;
  }
}

export function decodeJwtExpiryMs(token: string): number | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const normalized = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(
      Math.ceil(normalized.length / 4) * 4,
      "="
    );
    const payload = JSON.parse(
      Buffer.from(padded, "base64").toString("utf8")
    ) as { exp?: number };
    return typeof payload.exp === "number" && Number.isFinite(payload.exp)
      ? payload.exp * 1000
      : null;
  } catch {
    return null;
  }
}

export function parseTokenBody(text: string): {
  token: string;
  expiresAt: Date;
} {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new GarminApiError("Garmin retornou um token vazio.", {
      kind: "api",
    });
  }

  let token: string | undefined;
  let expiresInSec: number | null = null;

  if (trimmed.startsWith("{")) {
    const parsed = JSON.parse(trimmed) as {
      access_token?: string;
      accessToken?: string;
      token?: string;
      expires_in?: number;
      expiresIn?: number;
    };
    token = parsed.access_token ?? parsed.accessToken ?? parsed.token;
    const rawExp = Number(parsed.expires_in ?? parsed.expiresIn);
    expiresInSec = Number.isFinite(rawExp) && rawExp > 0 ? rawExp : null;
  } else {
    token = trimmed.replace(/^"|"$/g, "");
  }

  if (!token || !/^[A-Za-z0-9._~+/=-]+$/.test(token)) {
    throw new GarminApiError("Formato de token Garmin inválido.", {
      kind: "api",
    });
  }

  const jwtExpMs = decodeJwtExpiryMs(token);
  const expMs =
    jwtExpMs ??
    (expiresInSec
      ? Date.now() + expiresInSec * 1000
      : Date.now() + TOKEN_FALLBACK_TTL_MS);

  return { token, expiresAt: new Date(expMs) };
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      cache: "no-store",
    });
  } catch (err) {
    throw new GarminApiError(
      err instanceof Error ? err.message : "Erro de rede ao conectar à Garmin.",
      { kind: "network" }
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function exchangeApiKeyForToken(apiKey: string): Promise<{
  token: string;
  expiresAt: Date;
}> {
  const cleaned = apiKey.trim();
  if (!cleaned) {
    throw new GarminApiError("Chave da Personal API não informada.", {
      kind: "key_refused",
    });
  }

  const res = await fetchWithTimeout(`${GARMIN_PERSONAL_API_BASE}${TOKEN_PATH}`, {
    method: "POST",
    headers: {
      Authorization: `ApiKey ${cleaned}`,
      Accept: "text/plain, application/json",
    },
  });

  const text = await res.text();
  if (res.status === 401 || res.status === 403) {
    throw new GarminApiError(
      "Chave da Garmin Personal API recusada, expirada ou revogada.",
      { status: res.status, kind: "key_refused" }
    );
  }
  if (!res.ok) {
    throw new GarminApiError(
      `Erro HTTP ${res.status} ao obter token da Garmin.`,
      { status: res.status, kind: "api" }
    );
  }

  return parseTokenBody(text);
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface GarminClientOptions {
  apiKey: string;
  cachedToken?: string | null;
  cachedTokenExpiresAt?: Date | null;
  onTokenRefreshed?: (token: string, expiresAt: Date) => Promise<void> | void;
}

export class GarminPersonalClient {
  private readonly apiKey: string;
  private token: string | null;
  private tokenExpiresAt: Date | null;
  private readonly onTokenRefreshed?: (
    token: string,
    expiresAt: Date
  ) => Promise<void> | void;

  constructor(options: GarminClientOptions) {
    this.apiKey = options.apiKey.trim();
    this.token = options.cachedToken || null;
    this.tokenExpiresAt = options.cachedTokenExpiresAt || null;
    this.onTokenRefreshed = options.onTokenRefreshed;
  }

  async getValidToken(forceRefresh: boolean = false): Promise<string> {
    if (
      !forceRefresh &&
      this.token &&
      this.tokenExpiresAt &&
      this.tokenExpiresAt.getTime() - TOKEN_REFRESH_MARGIN_MS > Date.now()
    ) {
      return this.token;
    }

    const { token, expiresAt } = await exchangeApiKeyForToken(this.apiKey);
    this.token = token;
    this.tokenExpiresAt = expiresAt;
    if (this.onTokenRefreshed) {
      await this.onTokenRefreshed(token, expiresAt);
    }
    return token;
  }

  async requestJson<T>(
    path: string,
    query?: Record<string, string | number | undefined | null>
  ): Promise<T> {
    const url = new URL(`${GARMIN_PERSONAL_API_BASE}${path}`);
    if (query) {
      for (const [k, v] of Object.entries(query)) {
        if (v !== undefined && v !== null && v !== "") {
          url.searchParams.set(k, String(v));
        }
      }
    }

    let refreshed = false;
    for (let attempt = 0; attempt < 3; attempt++) {
      const bearer = await this.getValidToken(false);
      const res = await fetchWithTimeout(url.toString(), {
        method: "GET",
        headers: {
          Authorization: `Bearer ${bearer}`,
          Accept: "application/json",
        },
      });

      if (res.status === 401 && !refreshed) {
        refreshed = true;
        await this.getValidToken(true);
        continue;
      }

      if ((res.status === 429 || res.status === 503) && attempt < 2) {
        const retryAfter = Number(res.headers.get("retry-after"));
        const delayMs =
          Number.isFinite(retryAfter) && retryAfter > 0
            ? Math.min(retryAfter * 1000, 5000)
            : 800 * (attempt + 1);
        await sleep(delayMs);
        continue;
      }

      if (!res.ok) {
        throw new GarminApiError(
          `Garmin API ${path} respondeu HTTP ${res.status}.`,
          {
            status: res.status,
            kind: res.status === 429 ? "rate_limited" : "api",
          }
        );
      }

      const bodyText = await res.text();
      if (!bodyText.trim()) return {} as T;
      return JSON.parse(bodyText) as T;
    }

    throw new GarminApiError(
      `Limite de tentativas excedido para ${path}.`,
      { kind: "rate_limited" }
    );
  }

  async getDailySummariesV2(
    startDate: string,
    endDate: string
  ): Promise<GarminDailySummaryV2[]> {
    const res = await this.requestJson<
      GarminDailySummaryV2[] | { data?: GarminDailySummaryV2[] }
    >("/usersummary-service/v2/dailysummaries", { startDate, endDate });

    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.data)) return res.data;
    return [];
  }

  async getDailySummaryV1(
    calendarDate: string
  ): Promise<GarminDailySummaryV1 | null> {
    try {
      const res = await this.requestJson<GarminDailySummaryV1>(
        "/usersummary-service/usersummary/daily",
        { calendarDate }
      );
      return res && typeof res === "object" ? res : null;
    } catch (err) {
      if (err instanceof GarminApiError && err.status === 404) {
        return null;
      }
      throw err;
    }
  }

  async searchActivities(params: {
    start?: number;
    limit?: number;
    startDate?: string;
    endDate?: string;
  }): Promise<GarminActivitySummary[]> {
    const res = await this.requestJson<
      GarminActivitySummary[] | { activityList?: GarminActivitySummary[] }
    >("/activitylist-service/activities/search/activities", {
      start: params.start ?? 0,
      limit: params.limit ?? 50,
      startDate: params.startDate,
      endDate: params.endDate,
    });

    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.activityList)) return res.activityList;
    return [];
  }
}
