"use client";

import { useState } from "react";
import { create, type Delta } from "jsondiffpatch";
import JSON5 from "json5";

type DiffEntry = {
  path: string;
  type: "added" | "removed" | "changed" | "moved";
  left?: string;
  right?: string;
  detail?: string;
};

type Result =
  | { kind: "idle" }
  | { kind: "error"; message: string }
  | { kind: "diff"; entries: DiffEntry[] };

const differ = create({
  objectHash: (obj: unknown) => {
    if (obj && typeof obj === "object") {
      const o = obj as Record<string, unknown>;
      return String(o.id ?? o._id ?? o.name ?? JSON.stringify(obj));
    }
    return JSON.stringify(obj);
  },
  arrays: { detectMove: true, includeValueOnMove: false },
});

function formatValue(v: unknown): string {
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}

function joinPath(base: string, key: string | number): string {
  if (base === "") return typeof key === "number" ? `[${key}]` : key;
  return typeof key === "number" ? `${base}[${key}]` : `${base}.${key}`;
}

function walk(delta: Delta | undefined, path: string, out: DiffEntry[]): void {
  if (delta === undefined) return;

  if (Array.isArray(delta)) {
    const label = path || "(root)";
    if (delta.length === 1) {
      out.push({ path: label, type: "added", right: formatValue(delta[0]) });
    } else if (delta.length === 2) {
      out.push({
        path: label,
        type: "changed",
        left: formatValue(delta[0]),
        right: formatValue(delta[1]),
      });
    } else if (delta.length === 3 && delta[1] === 0 && delta[2] === 0) {
      out.push({ path: label, type: "removed", left: formatValue(delta[0]) });
    } else if (delta.length === 3 && delta[2] === 3) {
      out.push({
        path: label,
        type: "moved",
        detail: `moved to index ${delta[1]}`,
      });
    } else if (delta.length === 3 && delta[2] === 2) {
      out.push({ path: label, type: "changed", detail: "text diff" });
    }
    return;
  }

  if (delta && typeof delta === "object") {
    const d = delta as Record<string, unknown>;
    if (d._t === "a") {
      for (const key of Object.keys(d)) {
        if (key === "_t") continue;
        const isRemoval = key.startsWith("_");
        const idx = Number(isRemoval ? key.slice(1) : key);
        walk(d[key] as Delta, joinPath(path, idx), out);
      }
      return;
    }
    for (const key of Object.keys(d)) {
      walk(d[key] as Delta, joinPath(path, key), out);
    }
  }
}

function formatSide(text: string): { text: string; error: string | null } {
  try {
    return { text: JSON.stringify(JSON.parse(text), null, 2), error: null };
  } catch (e) {
    return { text, error: `Invalid JSON: ${(e as Error).message}` };
  }
}

function fixSide(text: string): { text: string; error: string | null } {
  try {
    return { text: JSON.stringify(JSON5.parse(text), null, 2), error: null };
  } catch (e) {
    return {
      text,
      error: `Could not parse as JS/JSON5: ${(e as Error).message}`,
    };
  }
}

export default function JsonCompare() {
  const [leftText, setLeftText] = useState("");
  const [rightText, setRightText] = useState("");
  const [leftError, setLeftError] = useState<string | null>(null);
  const [rightError, setRightError] = useState<string | null>(null);
  const [result, setResult] = useState<Result>({ kind: "idle" });

  const handleCompare = () => {
    setLeftError(null);
    setRightError(null);
    let left: unknown;
    try {
      left = JSON.parse(leftText);
    } catch (e) {
      setResult({
        kind: "error",
        message: `Left side is not valid JSON: ${(e as Error).message}`,
      });
      return;
    }
    let right: unknown;
    try {
      right = JSON.parse(rightText);
    } catch (e) {
      setResult({
        kind: "error",
        message: `Right side is not valid JSON: ${(e as Error).message}`,
      });
      return;
    }
    const delta = differ.diff(left, right);
    const entries: DiffEntry[] = [];
    walk(delta, "", entries);
    setResult({ kind: "diff", entries });
  };

  const handleClear = () => {
    setLeftText("");
    setRightText("");
    setLeftError(null);
    setRightError(null);
    setResult({ kind: "idle" });
  };

  const applyFormat = (side: "left" | "right") => {
    const current = side === "left" ? leftText : rightText;
    const { text, error } = formatSide(current);
    (side === "left" ? setLeftText : setRightText)(text);
    (side === "left" ? setLeftError : setRightError)(error);
  };

  const applyFix = (side: "left" | "right") => {
    const current = side === "left" ? leftText : rightText;
    const { text, error } = fixSide(current);
    (side === "left" ? setLeftText : setRightText)(text);
    (side === "left" ? setLeftError : setRightError)(error);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <SidePanel
          label="Left"
          text={leftText}
          error={leftError}
          placeholder='{"a": 1, "b": 2}'
          onChange={(v) => {
            setLeftText(v);
            if (leftError) setLeftError(null);
          }}
          onFormat={() => applyFormat("left")}
          onFix={() => applyFix("left")}
        />
        <SidePanel
          label="Right"
          text={rightText}
          error={rightError}
          placeholder='{"a": 1, "b": 3, "c": 4}'
          onChange={(v) => {
            setRightText(v);
            if (rightError) setRightError(null);
          }}
          onFormat={() => applyFormat("right")}
          onFix={() => applyFix("right")}
        />
      </div>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={handleCompare}
          className="inline-flex items-center justify-center rounded-full bg-zinc-950 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-zinc-200"
        >
          Compare
        </button>
        <button
          type="button"
          onClick={handleClear}
          className="inline-flex items-center justify-center rounded-full border border-black/[.08] px-5 py-2.5 text-sm font-medium text-zinc-950 transition-colors hover:bg-black/[.04] dark:border-white/[.145] dark:text-zinc-50 dark:hover:bg-[#1a1a1a]"
        >
          Clear
        </button>
      </div>
      <ResultView result={result} />
    </div>
  );
}

type SidePanelProps = {
  label: string;
  text: string;
  error: string | null;
  placeholder: string;
  onChange: (value: string) => void;
  onFormat: () => void;
  onFix: () => void;
};

function SidePanel({
  label,
  text,
  error,
  placeholder,
  onChange,
  onFormat,
  onFix,
}: SidePanelProps) {
  const disabled = text.length === 0;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
          {label}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onFormat}
            disabled={disabled}
            className="inline-flex items-center justify-center rounded-full border border-black/[.08] px-3 py-1 text-xs font-medium text-zinc-950 transition-colors hover:bg-black/[.04] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent dark:border-white/[.145] dark:text-zinc-50 dark:hover:bg-[#1a1a1a]"
          >
            Format
          </button>
          <button
            type="button"
            onClick={onFix}
            disabled={disabled}
            title="Parse as JS/JSON5 and rewrite as JSON"
            className="inline-flex items-center justify-center rounded-full border border-black/[.08] px-3 py-1 text-xs font-medium text-zinc-950 transition-colors hover:bg-black/[.04] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent dark:border-white/[.145] dark:text-zinc-50 dark:hover:bg-[#1a1a1a]"
          >
            Fix JS
          </button>
        </div>
      </div>
      <textarea
        value={text}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        spellCheck={false}
        className="h-72 resize-y rounded-lg border border-black/[.08] bg-white p-3 font-mono text-sm text-zinc-950 outline-none placeholder:text-zinc-400 focus:border-zinc-500 dark:border-white/[.145] dark:bg-black dark:text-zinc-50"
      />
      {error && (
        <p className="text-xs text-red-700 dark:text-red-400">{error}</p>
      )}
    </div>
  );
}

function ResultView({ result }: { result: Result }) {
  if (result.kind === "idle") return null;
  if (result.kind === "error") {
    return (
      <div className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-900 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
        {result.message}
      </div>
    );
  }
  if (result.entries.length === 0) {
    return (
      <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-200">
        No differences.
      </div>
    );
  }
  const counts = result.entries.reduce(
    (acc, e) => {
      acc[e.type] += 1;
      return acc;
    },
    { added: 0, removed: 0, changed: 0, moved: 0 } as Record<
      DiffEntry["type"],
      number
    >,
  );
  const total = result.entries.length;
  const breakdown = (
    ["added", "removed", "changed", "moved"] as const
  ).filter((t) => counts[t] > 0);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium text-zinc-950 dark:text-zinc-50">
          {total} {total === 1 ? "difference" : "differences"}
        </span>
        {breakdown.length > 0 && (
          <span className="text-zinc-500 dark:text-zinc-500">·</span>
        )}
        {breakdown.map((t) => (
          <span
            key={t}
            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${badgeClass(t)}`}
          >
            {counts[t]} {t}
          </span>
        ))}
      </div>
      <div className="overflow-x-auto rounded-lg border border-black/[.08] dark:border-white/[.145]">
      <table className="w-full border-collapse text-sm">
        <thead className="bg-zinc-100 text-left text-xs uppercase tracking-wide text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
          <tr>
            <th className="px-4 py-2">Path</th>
            <th className="px-4 py-2">Type</th>
            <th className="px-4 py-2">Left</th>
            <th className="px-4 py-2">Right</th>
          </tr>
        </thead>
        <tbody>
          {result.entries.map((entry, i) => (
            <tr
              key={i}
              className="border-t border-black/[.06] align-top dark:border-white/[.1]"
            >
              <td className="px-4 py-2 font-mono text-xs text-zinc-950 dark:text-zinc-50">
                {entry.path}
              </td>
              <td
                className={`px-4 py-2 text-xs font-medium ${typeClass(entry.type)}`}
              >
                {entry.type}
              </td>
              <td className="px-4 py-2 font-mono text-xs text-zinc-700 dark:text-zinc-300">
                {entry.left ?? ""}
              </td>
              <td className="px-4 py-2 font-mono text-xs text-zinc-700 dark:text-zinc-300">
                {entry.right ?? entry.detail ?? ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}

function badgeClass(type: DiffEntry["type"]): string {
  switch (type) {
    case "added":
      return "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300";
    case "removed":
      return "border-red-300 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300";
    case "changed":
      return "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300";
    case "moved":
      return "border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300";
  }
}

function typeClass(type: DiffEntry["type"]): string {
  switch (type) {
    case "added":
      return "text-emerald-700 dark:text-emerald-400";
    case "removed":
      return "text-red-700 dark:text-red-400";
    case "changed":
      return "text-amber-700 dark:text-amber-400";
    case "moved":
      return "text-blue-700 dark:text-blue-400";
  }
}
