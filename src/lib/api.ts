import { recordApiStart } from "@/lib/perf-monitor";

const GET_CACHE_TTL_MS = 30_000;
const REFERENCE_CACHE_TTL_MS = 5 * 60 * 1000;
const REFERENCE_DATA_PREFIXES = [
  "/api/proxy/settings/programs",
  "/api/proxy/settings/schools-list",
  "/api/proxy/settings/staff-contacts",
  "/api/proxy/settings/schools",
];

function isReferenceDataPath(path: string): boolean {
  return REFERENCE_DATA_PREFIXES.some((prefix) => path.startsWith(prefix));
}

const inFlightGets = new Map<string, Promise<unknown>>();
const responseCache = new Map<string, { data: unknown; expiresAt: number }>();

export function clearApiCache(pathPrefix?: string, opts?: { preserveReference?: boolean }): void {
  const preserveReference = opts?.preserveReference === true;
  if (pathPrefix) {
    for (const key of responseCache.keys()) {
      if (key.startsWith(pathPrefix) && !(preserveReference && isReferenceDataPath(key))) {
        responseCache.delete(key);
      }
    }
    return;
  }
  if (preserveReference) {
    for (const key of responseCache.keys()) {
      if (!isReferenceDataPath(key)) {
        responseCache.delete(key);
      }
    }
    return;
  }
  responseCache.clear();
}

class ApiError extends Error {
  status: number;
  code?: string;
  data?: unknown;

  constructor(message: string, status: number, code?: string, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.data = data;
  }

  get isRateLimited(): boolean {
    return this.status === 429;
  }

  get requiresMeetingConfirmation(): boolean {
    if (this.data && typeof this.data === "object") {
      const obj = this.data as Record<string, unknown>;
      if (obj.requires_meeting_confirmation === true) return true;
      if (obj.code === "MEETING_CONFIRMATION_REQUIRED") return true;
      if (typeof obj.message === "string" && obj.message.includes("MEETING_CONFIRMATION_REQUIRED")) return true;
    }
    return this.code === "MEETING_CONFIRMATION_REQUIRED" || this.message.includes("MEETING_CONFIRMATION_REQUIRED");
  }
}

function getErrorMessage(status: number, data: unknown): string {
  if (status === 429) {
    return "You're making requests too quickly. Please wait a moment and try again.";
  }

  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;

    const raw = obj.message;
    const msg = Array.isArray(raw) ? raw.join(", ") : typeof raw === "string" ? raw : null;

    if (msg) {
      if (status === 401) {
        const lowerMsg = msg.toLowerCase();
        if (lowerMsg.includes("deactivated")) {
          return "Your account has been deactivated. Please contact the administrator.";
        }
        if (lowerMsg.includes("disabled")) {
          return "Your account has been disabled. Please contact the administrator.";
        }
        if (lowerMsg.includes("invalid credentials") || lowerMsg === "unauthorized") {
          return "Invalid email or password.";
        }
        return msg;
      }
      if (status === 403) return msg;
      if (status === 404) return msg;
      if (status === 409) return msg;
      return msg;
    }
  }

  if (status === 0 || status === -1) return "Unable to reach the server. Please check your connection.";
  if (status === 401) return "Invalid email or password.";
  if (status === 403) return "You do not have permission to perform this action.";
  if (status === 404) return "The requested resource was not found.";
  if (status === 413) {
    return "The uploaded file is too large for the server. Please upload a file under 4 MB (or compress the PDF/image) and try again.";
  }
  if (status >= 500) return "Something went wrong on our end. Please try again later.";
  return "An unexpected error occurred. Please try again.";
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const { headers: customHeaders, ...rest } = options;

  const method = (rest.method ?? "GET").toUpperCase();
  const isGet = method === "GET";
  const bypassCache = rest.cache === "no-store" || path.startsWith("/api/auth/") || path.includes("refresh=true");
  const canDedupe = isGet && !rest.signal && rest.cache !== "no-store" && !path.startsWith("/api/auth/");

  if (isGet && !bypassCache) {
    const cached = responseCache.get(path);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data as T;
    }
  }

  if (canDedupe) {
    const existing = inFlightGets.get(path);
    if (existing) {
      return existing as Promise<T>;
    }
  }

  const headers = new Headers(customHeaders);
  if (!headers.has("Content-Type") && !(rest.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const exec = async (): Promise<T> => {
    const tracker = recordApiStart(method, path);

    let res: Response;
    try {
      res = await fetch(path, { headers, ...rest });
    } catch {
      tracker.finish(0);
      throw new ApiError("Unable to reach the server. Please check your connection.", 0);
    }

    const contentType = res.headers.get("content-type") ?? "";
    let data: unknown = null;
    if (contentType.includes("application/json")) {
      data = await res.json().catch(() => null);
    } else {
      await res.text().catch(() => null);
    }

    tracker.finish(res.status, res.headers);

    if (!res.ok) {
      const message = getErrorMessage(res.status, data);
      const code =
        data && typeof data === "object" && "statusCode" in data
          ? String((data as Record<string, unknown>).statusCode)
          : undefined;
      throw new ApiError(message, res.status, code, data);
    }

    if (isGet && !bypassCache) {
      const ttl = isReferenceDataPath(path) ? REFERENCE_CACHE_TTL_MS : GET_CACHE_TTL_MS;
      responseCache.set(path, { data, expiresAt: Date.now() + ttl });
    } else if (!isGet) {
      if (path.includes("/term-enrollment/pre-audit")) {
        // Read-only pre-audit endpoint uses POST; keep unrelated client caches intact
      } else if (method === "PATCH" && /\/chat\/conversations\/\d+\/read/.test(path)) {
        clearApiCache("/api/proxy/chat/");
        clearApiCache("/api/proxy/academic-baseline/scholar/dashboard-summary");
        clearApiCache("/api/proxy/users/");
      } else {
        clearApiCache(undefined, { preserveReference: !path.startsWith("/api/proxy/settings/") });
      }
    }

    return data as T;
  };

  if (canDedupe) {
    const promise = exec().finally(() => {
      inFlightGets.delete(path);
    });
    inFlightGets.set(path, promise);
    return promise;
  }

  return exec();
}

export function apiGet<T>(path: string, init?: RequestInit): Promise<T> {
  return request<T>(path, { method: "GET", ...init });
}

export function apiPost<T>(path: string, body?: unknown, init?: RequestInit): Promise<T> {
  return request<T>(path, {
    method: "POST",
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    ...init,
  });
}

export function apiCachedPost<T>(path: string, body?: unknown, init?: RequestInit): Promise<T> {
  const cacheKey = `POST:${path}:${body !== undefined ? JSON.stringify(body) : ""}`;
  const bypassCache = init?.cache === "no-store";

  if (!bypassCache) {
    const cached = responseCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return Promise.resolve(cached.data as T);
    }
    const existing = inFlightGets.get(cacheKey);
    if (existing) {
      return existing as Promise<T>;
    }
  }

  const promise = apiPost<T>(path, body, init)
    .then((data) => {
      if (!bypassCache) {
        responseCache.set(cacheKey, { data, expiresAt: Date.now() + GET_CACHE_TTL_MS });
      }
      return data;
    })
    .finally(() => {
      inFlightGets.delete(cacheKey);
    });

  if (!bypassCache) {
    inFlightGets.set(cacheKey, promise);
  }

  return promise;
}

export function apiPut<T>(path: string, body?: unknown, init?: RequestInit): Promise<T> {
  return request<T>(path, {
    method: "PUT",
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    ...init,
  });
}

export function apiPatch<T>(path: string, body?: unknown, init?: RequestInit): Promise<T> {
  return request<T>(path, {
    method: "PATCH",
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    ...init,
  });
}

export function apiDelete<T>(path: string, init?: RequestInit): Promise<T> {
  return request<T>(path, { method: "DELETE", ...init });
}

export { ApiError };
