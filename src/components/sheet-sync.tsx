"use client";

// Admin: how the dashboard's reading of the session sheet is going
// (src/lib/sheet-pull.ts): when it last read the sheet, and which rows
// couldn't be loaded and why.

import { useCallback, useEffect, useState } from "react";
import type { PullStatus } from "@/lib/sheet-pull";
import { Panel, SecondaryButton } from "./ui";

const MINUTE = 60_000;

function ago(iso: string | null, now: number) {
  if (!iso) return "never";
  const ms = now - Date.parse(iso);
  if (ms < MINUTE) return "just now";
  if (ms < 60 * MINUTE) return `${Math.round(ms / MINUTE)} minute${Math.round(ms / MINUTE) === 1 ? "" : "s"} ago`;
  const d = new Date(iso);
  return `${d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })} on ${d.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function SheetSyncPanel() {
  const [status, setStatus] = useState<PullStatus | null>(null);
  const [unreachable, setUnreachable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/sheet-pull", { cache: "no-store" });
      if (!response.ok) throw new Error(String(response.status));
      setStatus(await response.json());
      setUnreachable(false);
    } catch {
      setUnreachable(true);
    }
    setNow(Date.now());
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 30_000);
    return () => clearInterval(timer);
  }, [refresh]);

  async function readNow() {
    setBusy(true);
    try {
      await fetch("/api/sheet-pull", { method: "POST" });
    } catch {
      // The status below says what happened.
    }
    await refresh();
    setBusy(false);
  }

  const result = status?.result ?? null;
  const stale = !status?.pulledAt || now - Date.parse(status.pulledAt) > 5 * MINUTE;
  const problems = result?.problems ?? [];
  const tone = result?.error || unreachable ? "bg-[#E02424]" : stale || problems.length ? "bg-[#F7A93B]" : "bg-[#2E9B3B]";
  const summary = result?.changed
    ? [
        result.sessions.updated && plural(result.sessions.updated, "session") + " updated",
        result.sessions.created && plural(result.sessions.created, "session") + " added",
        result.sessions.deleted && plural(result.sessions.deleted, "session") + " removed",
        result.attendance.set + result.attendance.cleared && plural(result.attendance.set + result.attendance.cleared, "attendance mark"),
        result.tabs?.assessments && plural(result.tabs.assessments, "assessment row"),
        result.tabs?.houseResults && plural(result.tabs.houseResults, "house result"),
      ]
        .filter(Boolean)
        .join(", ")
    : null;

  return (
    <Panel
      title="Session Sheet"
      sub="The sheet is the plan."
      right={
        <SecondaryButton icon="refresh" onClick={readNow} disabled={busy}>
          {busy ? "Reading…" : "Read the sheet now"}
        </SecondaryButton>
      }
    >
      <p className="flex items-center gap-2.5 text-[15px] font-bold text-content" aria-live="polite">
        <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${tone}`} />
        {unreachable ? "The dashboard couldn't check the sheet's status." : status ? `Read from the sheet ${ago(status.pulledAt, now)}` : "Checking…"}
      </p>
      {status?.changedAt && (
        <p className="mt-1 text-[13.5px] text-muted">
          Last change from the sheet {ago(status.changedAt, now)}
          {summary && Date.parse(status.changedAt) === Date.parse(result?.at ?? "") ? `: ${summary}.` : "."}
        </p>
      )}

      {result?.error && <p className="mt-3 rounded-xl bg-[#FDE8E8] px-3.5 py-2.5 text-[14px] font-semibold text-[#9B1C1C]">{result.error}</p>}

      {problems.length > 0 && (
        <div className="mt-3 rounded-xl bg-[#FFF4D6] px-3.5 py-3">
          <p className="text-[14px] font-bold text-[#6B4500]">
            {plural(problems.length, "row")} in the sheet {problems.length === 1 ? "needs" : "need"} fixing before {problems.length === 1 ? "it loads" : "they load"}:
          </p>
          <ul className="mt-1.5 space-y-1 text-[13.5px] text-[#6B4500]">
            {problems.slice(0, 8).map((p, i) => (
              <li key={i}>
                <span className="font-semibold">
                  {p.tab}
                  {p.row ? `, row ${p.row}` : ""}:
                </span>{" "}
                {p.message}
              </li>
            ))}
            {problems.length > 8 && <li>and {problems.length - 8} more.</li>}
          </ul>
        </div>
      )}

      {(result?.warnings ?? []).map((w) => (
        <p key={w.message} className="mt-3 rounded-xl bg-elevated px-3.5 py-2.5 text-[13.5px] text-content">
          {w.message}
        </p>
      ))}

      <p className="mt-4 text-[14px] leading-relaxed text-content">
        Add sessions, record what happened, mark coach attendance, and enter assessment times and inter-house results in the KLUTCH
        session sheet; the dashboard reads it every minute.
        A change made here stays until that row changes in the sheet, and reaches the sheet itself once the sheet&rsquo;s sync script is
        installed.
      </p>
    </Panel>
  );
}
