export interface ApiTimingEntry {
  id: string;
  method: string;
  path: string;
  status: number;
  startedAt: number;
  startOffsetMs: number;
  endedAt: number;
  clientMs: number;
  proxyMs: number | null;
  backendMs: number | null;
  guardMs: number | null;
  handlerMs: number | null;
  queueOrNextMs: number | null;
  cache: string | null;
  spanId: string;
}

export interface PerfSpan {
  id: string;
  kind: "login" | "navigation";
  label: string;
  fromPath: string | null;
  toPath: string | null;
  startedAt: number;
  authDoneMs: number | null;
  routeMountedMs: number | null;
  firstApiStartMs: number | null;
  settledMs: number | null;
  maxConcurrent: number;
  requests: ApiTimingEntry[];
  status: "active" | "settled";
}

declare global {
  interface Window {
    __perfReport?: () => string;
    __perfSpans?: () => PerfSpan[];
  }
}

const AUTH_PATHS = new Set(["/", "/login", "/stafflogin", "/signup", "/forgot-password", "/reset-password"]);
const LOGIN_STORAGE_KEY = "vls_perf_login_start";
const SETTLE_DELAY_MS = 450;
const MAX_SPANS = 25;

let spans: PerfSpan[] = [];
let activeSpanId: string | null = null;
let currentPathname: string | null = null;
let sequenceCounter = 0;

const inFlightBySpan = new Map<string, number>();
const lastEndBySpan = new Map<string, number>();
const settleTimerBySpan = new Map<string, ReturnType<typeof setTimeout>>();
const listeners = new Set<() => void>();

export function isPerfMonitorEnabled(): boolean {
  if (process.env.NODE_ENV === "development") {
    return true;
  }
  if (typeof window !== "undefined") {
    try {
      return window.localStorage.getItem("vls_perf_debug") === "1";
    } catch {
      return false;
    }
  }
  return false;
}

function nextId(prefix: string): string {
  sequenceCounter += 1;
  return `${prefix}-${Date.now()}-${sequenceCounter}`;
}

function notify(): void {
  for (const listener of listeners) {
    listener();
  }
}

function parseMsHeader(headers: Headers | undefined, name: string): number | null {
  if (!headers) return null;
  const raw = headers.get(name);
  if (!raw) return null;
  const val = Number.parseFloat(raw.replace(/ms$/i, "").trim());
  return Number.isFinite(val) ? Math.round(val * 100) / 100 : null;
}

function roundMs(value: number): number {
  return Math.round(value * 100) / 100;
}

function findSpan(spanId: string | null): PerfSpan | undefined {
  if (!spanId) return undefined;
  return spans.find((s) => s.id === spanId);
}

function pushSpan(span: PerfSpan): void {
  spans = [...spans, span];
  if (spans.length > MAX_SPANS) {
    const removed = spans.slice(0, spans.length - MAX_SPANS);
    for (const old of removed) {
      const timer = settleTimerBySpan.get(old.id);
      if (timer) clearTimeout(timer);
      settleTimerBySpan.delete(old.id);
      inFlightBySpan.delete(old.id);
      lastEndBySpan.delete(old.id);
    }
    spans = spans.slice(spans.length - MAX_SPANS);
  }
  activeSpanId = span.id;
  notify();
}

function clearLoginStorage(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(LOGIN_STORAGE_KEY);
  } catch {
    // ignore storage failures
  }
}

function settleSpan(spanId: string): void {
  const span = findSpan(spanId);
  if (!span || span.status === "settled") return;

  const lastEnd = lastEndBySpan.get(spanId);
  const settledMs =
    lastEnd !== undefined
      ? roundMs(Math.max(0, lastEnd - span.startedAt))
      : roundMs(span.routeMountedMs ?? span.authDoneMs ?? 0);

  span.settledMs = settledMs;
  span.status = "settled";

  if (span.kind === "login") {
    clearLoginStorage();
  }

  if (typeof console !== "undefined" && typeof console.groupCollapsed === "function") {
    console.groupCollapsed(
      `[Perf] ${span.label} — ${settledMs.toFixed(0)}ms (${span.requests.length} reqs, maxConcurrent=${span.maxConcurrent})`,
    );
    if (span.requests.length > 0) {
      console.table(
        span.requests.map((r) => ({
          endpoint: `${r.method} ${r.path}`,
          status: r.status,
          offsetMs: r.startOffsetMs,
          clientMs: r.clientMs,
          queueOrNextMs: r.queueOrNextMs,
          proxyMs: r.proxyMs,
          backendMs: r.backendMs,
          guardDbMs: r.guardMs,
          handlerMs: r.handlerMs,
          cache: r.cache ?? "-",
        })),
      );
    }
    console.groupEnd();
  }

  notify();
}

function scheduleSettle(spanId: string): void {
  const existing = settleTimerBySpan.get(spanId);
  if (existing) {
    clearTimeout(existing);
  }
  const timer = setTimeout(() => {
    settleTimerBySpan.delete(spanId);
    if ((inFlightBySpan.get(spanId) ?? 0) === 0) {
      settleSpan(spanId);
    }
  }, SETTLE_DELAY_MS);
  settleTimerBySpan.set(spanId, timer);
}

function ensureWindowHooks(): void {
  if (typeof window === "undefined" || !isPerfMonitorEnabled()) return;
  window.__perfReport = formatPerfReport;
  window.__perfSpans = getPerfSpans;
}

export function markLoginStart(source: string): void {
  if (!isPerfMonitorEnabled()) return;
  ensureWindowHooks();

  const current = findSpan(activeSpanId);
  if (current && current.status === "active") {
    settleSpan(current.id);
  }

  const now = performance.now();
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(LOGIN_STORAGE_KEY, JSON.stringify({ wallStart: Date.now(), source }));
    } catch {
      // ignore storage errors
    }
  }

  const span: PerfSpan = {
    id: nextId("login"),
    kind: "login",
    label: `Login (${source})`,
    fromPath: currentPathname,
    toPath: null,
    startedAt: now,
    authDoneMs: null,
    routeMountedMs: null,
    firstApiStartMs: null,
    settledMs: null,
    maxConcurrent: 0,
    requests: [],
    status: "active",
  };

  pushSpan(span);
  scheduleSettle(span.id);
}

export function markLoginAuthDone(role?: string): void {
  if (!isPerfMonitorEnabled()) return;
  ensureWindowHooks();

  const span = findSpan(activeSpanId);
  if (span?.kind !== "login") return;

  span.authDoneMs = roundMs(Math.max(0, performance.now() - span.startedAt));
  if (role && !span.toPath) {
    span.label = `Login (${role})`;
  }
  notify();
}

export function markRouteChange(pathname: string): void {
  if (!isPerfMonitorEnabled()) return;
  ensureWindowHooks();

  if (currentPathname === pathname) return;
  const previousPath = currentPathname;
  currentPathname = pathname;

  const active = findSpan(activeSpanId);
  if (active && active.kind === "login" && active.status === "active" && !AUTH_PATHS.has(pathname)) {
    active.toPath = pathname;
    active.label = `Login -> ${pathname}`;
    active.routeMountedMs = roundMs(Math.max(0, performance.now() - active.startedAt));
    scheduleSettle(active.id);
    notify();
    return;
  }

  if (!active && typeof window !== "undefined" && !AUTH_PATHS.has(pathname)) {
    try {
      const raw = window.sessionStorage.getItem(LOGIN_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { wallStart?: number; source?: string };
        if (typeof parsed.wallStart === "number") {
          const elapsed = Date.now() - parsed.wallStart;
          if (elapsed >= 0 && elapsed < 30000) {
            const now = performance.now();
            const span: PerfSpan = {
              id: nextId("login"),
              kind: "login",
              label: `Login (${parsed.source ?? "reload"}) -> ${pathname}`,
              fromPath: previousPath,
              toPath: pathname,
              startedAt: now - elapsed,
              authDoneMs: null,
              routeMountedMs: roundMs(elapsed),
              firstApiStartMs: null,
              settledMs: null,
              maxConcurrent: 0,
              requests: [],
              status: "active",
            };
            pushSpan(span);
            scheduleSettle(span.id);
            return;
          }
        }
        clearLoginStorage();
      }
    } catch {
      clearLoginStorage();
    }
  }

  if (active && active.status === "active") {
    settleSpan(active.id);
  }

  const navLabel = previousPath ? `${previousPath} -> ${pathname}` : `Load ${pathname}`;
  const span: PerfSpan = {
    id: nextId("nav"),
    kind: "navigation",
    label: navLabel,
    fromPath: previousPath,
    toPath: pathname,
    startedAt: performance.now(),
    authDoneMs: null,
    routeMountedMs: 0,
    firstApiStartMs: null,
    settledMs: null,
    maxConcurrent: 0,
    requests: [],
    status: "active",
  };

  pushSpan(span);
  scheduleSettle(span.id);
}

export function recordApiStart(method: string, path: string): { finish: (status: number, headers?: Headers) => void } {
  if (!isPerfMonitorEnabled()) {
    return { finish: () => {} };
  }
  ensureWindowHooks();

  let targetSpan = findSpan(activeSpanId);
  if (!targetSpan || targetSpan.status === "settled") {
    const labelPath = currentPathname ?? "(page)";
    const adhoc: PerfSpan = {
      id: nextId("nav"),
      kind: "navigation",
      label: `Activity @ ${labelPath}`,
      fromPath: currentPathname,
      toPath: currentPathname,
      startedAt: performance.now(),
      authDoneMs: null,
      routeMountedMs: 0,
      firstApiStartMs: null,
      settledMs: null,
      maxConcurrent: 0,
      requests: [],
      status: "active",
    };
    pushSpan(adhoc);
    targetSpan = adhoc;
  }

  const spanId = targetSpan.id;
  const startedAt = performance.now();
  const startOffsetMs = roundMs(Math.max(0, startedAt - targetSpan.startedAt));
  if (targetSpan.firstApiStartMs === null) {
    targetSpan.firstApiStartMs = startOffsetMs;
  }

  const nextInFlight = (inFlightBySpan.get(spanId) ?? 0) + 1;
  inFlightBySpan.set(spanId, nextInFlight);
  if (nextInFlight > targetSpan.maxConcurrent) {
    targetSpan.maxConcurrent = nextInFlight;
  }

  const pendingTimer = settleTimerBySpan.get(spanId);
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    settleTimerBySpan.delete(spanId);
  }

  let finished = false;

  return {
    finish(status: number, headers?: Headers): void {
      if (finished) return;
      finished = true;

      const endedAt = performance.now();
      const clientMs = roundMs(Math.max(0, endedAt - startedAt));
      const proxyMs = parseMsHeader(headers, "x-proxy-time");
      const backendMs = parseMsHeader(headers, "x-response-time");
      const guardMs = parseMsHeader(headers, "x-auth-guard-time");
      const handlerMs = parseMsHeader(headers, "x-handler-time");
      const cache = headers?.get("x-cache") ?? null;
      const queueOrNextMs = proxyMs !== null ? roundMs(Math.max(0, clientMs - proxyMs)) : null;

      const span = findSpan(spanId);
      if (span) {
        span.requests.push({
          id: nextId("req"),
          method,
          path,
          status,
          startedAt,
          startOffsetMs,
          endedAt,
          clientMs,
          proxyMs,
          backendMs,
          guardMs,
          handlerMs,
          queueOrNextMs,
          cache,
          spanId,
        });
      }

      const prevEnd = lastEndBySpan.get(spanId) ?? 0;
      if (endedAt > prevEnd) {
        lastEndBySpan.set(spanId, endedAt);
      }

      const remaining = Math.max(0, (inFlightBySpan.get(spanId) ?? 1) - 1);
      inFlightBySpan.set(spanId, remaining);

      if (remaining === 0) {
        scheduleSettle(spanId);
      }

      notify();
    },
  };
}

export function getPerfSpans(): PerfSpan[] {
  return spans.map((s) => ({
    ...s,
    requests: [...s.requests],
  }));
}

export function clearPerfSpans(): void {
  for (const timer of settleTimerBySpan.values()) {
    clearTimeout(timer);
  }
  settleTimerBySpan.clear();
  inFlightBySpan.clear();
  lastEndBySpan.clear();
  clearLoginStorage();
  spans = [];
  activeSpanId = null;
  notify();
}

export function subscribePerf(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function fmt(val: number | null): string {
  return val === null ? "-" : `${val.toFixed(1)}ms`;
}

export function formatPerfReport(): string {
  if (spans.length === 0) {
    return "No performance spans recorded yet.";
  }

  const lines: string[] = ["### ViaScholar Frontend Performance Report", ""];

  for (const span of spans) {
    const totalLabel = span.settledMs !== null ? `${span.settledMs.toFixed(1)}ms` : "in-progress";
    lines.push(
      `#### ${span.label} (${span.kind.toUpperCase()} | ${span.status} | Total: ${totalLabel} | Reqs: ${span.requests.length} | Max Concurrent: ${span.maxConcurrent})`,
    );
    const metaParts: string[] = [];
    if (span.authDoneMs !== null) metaParts.push(`Auth POST done: ${span.authDoneMs.toFixed(1)}ms`);
    if (span.routeMountedMs !== null) metaParts.push(`Route mounted: ${span.routeMountedMs.toFixed(1)}ms`);
    if (span.firstApiStartMs !== null) metaParts.push(`First API at: ${span.firstApiStartMs.toFixed(1)}ms`);
    if (metaParts.length > 0) {
      lines.push(`- ${metaParts.join(" | ")}`);
    }

    if (span.requests.length > 0) {
      lines.push("");
      lines.push(
        "| Endpoint | Status | Offset | Client Total | Queue/Next | Proxy | Backend Total | Guard (DB) | Handler | Cache |",
      );
      lines.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
      for (const r of span.requests) {
        lines.push(
          `| \`${r.method} ${r.path}\` | ${r.status} | +${r.startOffsetMs.toFixed(0)}ms | ${fmt(r.clientMs)} | ${fmt(r.queueOrNextMs)} | ${fmt(r.proxyMs)} | ${fmt(r.backendMs)} | ${fmt(r.guardMs)} | ${fmt(r.handlerMs)} | ${r.cache ?? "-"} |`,
        );
      }
    }
    lines.push("");
  }

  return lines.join("\n");
}
