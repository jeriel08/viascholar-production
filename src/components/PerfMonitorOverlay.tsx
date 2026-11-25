"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  clearPerfSpans,
  formatPerfReport,
  getPerfSpans,
  isPerfMonitorEnabled,
  markRouteChange,
  type PerfSpan,
  subscribePerf,
} from "@/lib/perf-monitor";

function formatDuration(ms: number | null): string {
  if (ms === null) return "-";
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)}s`;
  return `${ms.toFixed(0)}ms`;
}

function durationColor(ms: number | null): string {
  if (ms === null) return "text-slate-400";
  if (ms >= 1500) return "text-rose-400 font-semibold";
  if (ms >= 500) return "text-amber-300 font-semibold";
  return "text-emerald-300";
}

export function PerfMonitorOverlay() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [spans, setSpans] = useState<PerfSpan[]>([]);
  const [selectedSpanId, setSelectedSpanId] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    if (!isPerfMonitorEnabled()) return;
    setSpans(getPerfSpans());
    return subscribePerf(() => {
      setSpans(getPerfSpans());
    });
  }, []);

  useEffect(() => {
    if (!mounted || !isPerfMonitorEnabled()) return;
    markRouteChange(pathname);
  }, [mounted, pathname]);

  if (!mounted || !isPerfMonitorEnabled()) {
    return null;
  }

  const orderedSpans = [...spans].reverse();
  const latestLogin = orderedSpans.find((s) => s.kind === "login") ?? null;
  const latestNav = orderedSpans.find((s) => s.kind === "navigation") ?? null;
  const latestSpan = orderedSpans[0] ?? null;
  const activeSpan = orderedSpans.find((s) => s.id === selectedSpanId) ?? latestSpan;
  const hasActive = orderedSpans.some((s) => s.status === "active");

  const handleCopy = async () => {
    const report = formatPerfReport();
    try {
      await navigator.clipboard.writeText(report);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      console.log(report);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-[9999] font-sans text-xs">
      {expanded ? (
        <div className="w-[min(94vw,680px)] max-h-[72vh] flex flex-col rounded-xl border border-slate-700 bg-slate-950/95 text-slate-100 shadow-2xl backdrop-blur">
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-3 py-2">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-white">⏱ Perf Timer</span>
              {hasActive && (
                <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                  measuring…
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopy}
                className="rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-500 transition-colors"
              >
                {copied ? "Copied!" : "Copy Report"}
              </button>
              <button
                type="button"
                onClick={() => {
                  clearPerfSpans();
                  setSelectedSpanId(null);
                }}
                className="rounded-md bg-slate-800 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-700 transition-colors"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="rounded-md bg-slate-800 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-700 transition-colors"
              >
                Close
              </button>
            </div>
          </div>

          <div className="overflow-auto p-3 space-y-3">
            {orderedSpans.length === 0 ? (
              <p className="text-slate-400 text-center py-4">Navigate or log in to capture timings.</p>
            ) : (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {orderedSpans.slice(0, 8).map((s) => {
                    const isSelected = activeSpan?.id === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelectedSpanId(s.id)}
                        className={`rounded-lg border px-2.5 py-1.5 text-left transition-colors ${
                          isSelected
                            ? "border-sky-400 bg-sky-950/60"
                            : "border-slate-800 bg-slate-900/80 hover:border-slate-700"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="max-w-[190px] truncate font-medium text-slate-200">{s.label}</span>
                          <span className={durationColor(s.settledMs)}>
                            {s.status === "active" ? "…" : formatDuration(s.settledMs)}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {s.requests.length} reqs · max {s.maxConcurrent} parallel
                        </div>
                      </button>
                    );
                  })}
                </div>

                {activeSpan && (
                  <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-900/60 p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-white">{activeSpan.label}</span>
                      <div className="flex flex-wrap gap-3 text-slate-300">
                        <span>
                          Total:{" "}
                          <strong className={durationColor(activeSpan.settledMs)}>
                            {activeSpan.status === "active" ? "measuring…" : formatDuration(activeSpan.settledMs)}
                          </strong>
                        </span>
                        {activeSpan.authDoneMs !== null && (
                          <span>
                            Auth POST: <strong>{formatDuration(activeSpan.authDoneMs)}</strong>
                          </span>
                        )}
                        {activeSpan.routeMountedMs !== null && activeSpan.kind === "login" && (
                          <span>
                            Route mount: <strong>{formatDuration(activeSpan.routeMountedMs)}</strong>
                          </span>
                        )}
                        <span>
                          Max concurrent: <strong>{activeSpan.maxConcurrent}</strong>
                        </span>
                      </div>
                    </div>

                    {activeSpan.requests.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left text-[11px]">
                          <thead>
                            <tr className="border-b border-slate-800 text-slate-400">
                              <th className="py-1 pr-2 font-medium">Endpoint</th>
                              <th className="py-1 px-1.5 font-medium">Offset</th>
                              <th className="py-1 px-1.5 font-medium">Total</th>
                              <th className="py-1 px-1.5 font-medium">Queue/Next</th>
                              <th className="py-1 px-1.5 font-medium">Guard(DB)</th>
                              <th className="py-1 px-1.5 font-medium">Handler</th>
                              <th className="py-1 pl-1.5 font-medium">Cache</th>
                            </tr>
                          </thead>
                          <tbody>
                            {activeSpan.requests.map((req) => (
                              <tr key={req.id} className="border-b border-slate-800/60 last:border-0">
                                <td className="py-1 pr-2 font-mono text-[10px] text-slate-200 max-w-[220px] truncate">
                                  <span className="text-slate-400">{req.method}</span> {req.path}
                                </td>
                                <td className="py-1 px-1.5 text-slate-400">+{req.startOffsetMs.toFixed(0)}ms</td>
                                <td className={`py-1 px-1.5 ${durationColor(req.clientMs)}`}>
                                  {formatDuration(req.clientMs)}
                                </td>
                                <td className="py-1 px-1.5 text-slate-300">{formatDuration(req.queueOrNextMs)}</td>
                                <td className="py-1 px-1.5 text-sky-300">{formatDuration(req.guardMs)}</td>
                                <td className="py-1 px-1.5 text-violet-300">{formatDuration(req.handlerMs)}</td>
                                <td className="py-1 pl-1.5 text-[10px] text-slate-400">{req.cache ?? "-"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400">No API requests recorded in this span.</p>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="flex items-center gap-2 rounded-full border border-slate-700 bg-slate-950/90 px-3 py-1.5 text-slate-100 shadow-lg backdrop-blur hover:bg-slate-900 transition-colors"
          title="Open Performance Timer"
        >
          <span>⏱</span>
          {latestLogin && (
            <span className="flex items-center gap-1">
              <span className="text-slate-400">Login:</span>
              <span className={durationColor(latestLogin.settledMs)}>
                {latestLogin.status === "active" ? "…" : formatDuration(latestLogin.settledMs)}
              </span>
            </span>
          )}
          {latestNav && (
            <span className="flex items-center gap-1 border-l border-slate-700 pl-2">
              <span className="text-slate-400">Nav:</span>
              <span className={durationColor(latestNav.settledMs)}>
                {latestNav.status === "active" ? "…" : formatDuration(latestNav.settledMs)}
              </span>
              <span className="text-slate-400">({latestNav.requests.length})</span>
            </span>
          )}
          {!latestLogin && !latestNav && <span className="text-slate-300">Perf Timer</span>}
        </button>
      )}
    </div>
  );
}
