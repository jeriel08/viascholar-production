function parseDurationMs(raw: string | null): number | null {
  if (!raw) return null;
  const parsed = Number.parseFloat(raw.replace(/ms$/i, "").trim());
  return Number.isFinite(parsed) ? parsed : null;
}

export function applyBackendTimingHeaders(targetHeaders: Headers, backendRes: Response, proxyStartMs: number): void {
  const proxyMs = Math.max(0, performance.now() - proxyStartMs);
  targetHeaders.set("x-proxy-time", `${proxyMs.toFixed(2)}ms`);

  const forwardedHeaders = ["x-response-time", "x-handler-time", "x-auth-guard-time", "x-cache"] as const;
  for (const name of forwardedHeaders) {
    const val = backendRes.headers.get(name);
    if (val !== null) {
      targetHeaders.set(name, val);
    }
  }

  const parts: string[] = [`proxy;dur=${proxyMs.toFixed(2)}`];
  const backendMs = parseDurationMs(backendRes.headers.get("x-response-time"));
  const guardMs = parseDurationMs(backendRes.headers.get("x-auth-guard-time"));
  const handlerMs = parseDurationMs(backendRes.headers.get("x-handler-time"));

  if (backendMs !== null) parts.push(`backend;dur=${backendMs.toFixed(2)}`);
  if (guardMs !== null) parts.push(`guard;dur=${guardMs.toFixed(2)}`);
  if (handlerMs !== null) parts.push(`handler;dur=${handlerMs.toFixed(2)}`);

  targetHeaders.set("server-timing", parts.join(", "));
}
