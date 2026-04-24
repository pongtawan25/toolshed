"use client";

import { useState } from "react";
import { diffArrays, diffWordsWithSpace } from "diff";
import JSON5 from "json5";

type Row =
  | { kind: "equal"; leftNo: number; rightNo: number; text: string }
  | {
      kind: "modified";
      leftNo: number;
      rightNo: number;
      left: string;
      right: string;
    }
  | { kind: "removed"; leftNo: number; text: string }
  | { kind: "added"; rightNo: number; text: string };

type Diff = {
  rows: Row[];
  counts: { equal: number; added: number; removed: number; modified: number };
};

type Result =
  | { kind: "idle" }
  | { kind: "error"; message: string }
  | { kind: "diff"; diff: Diff };

function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeysDeep);
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(obj).sort()) {
      out[key] = sortKeysDeep(obj[key]);
    }
    return out;
  }
  return value;
}

function canonicalize(value: unknown, sortKeys: boolean): string {
  return JSON.stringify(sortKeys ? sortKeysDeep(value) : value, null, 2);
}

function pairChunks(
  chunks: { kind: "equal" | "added" | "removed"; lines: string[] }[],
): Row[] {
  const rows: Row[] = [];
  let leftNo = 1;
  let rightNo = 1;
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    if (chunk.kind === "equal") {
      for (const line of chunk.lines) {
        rows.push({
          kind: "equal",
          leftNo: leftNo++,
          rightNo: rightNo++,
          text: line,
        });
      }
      continue;
    }
    if (chunk.kind === "removed") {
      const next = chunks[i + 1];
      if (next && next.kind === "added") {
        const pairs = Math.min(chunk.lines.length, next.lines.length);
        for (let j = 0; j < pairs; j++) {
          rows.push({
            kind: "modified",
            leftNo: leftNo++,
            rightNo: rightNo++,
            left: chunk.lines[j],
            right: next.lines[j],
          });
        }
        for (let j = pairs; j < chunk.lines.length; j++) {
          rows.push({ kind: "removed", leftNo: leftNo++, text: chunk.lines[j] });
        }
        for (let j = pairs; j < next.lines.length; j++) {
          rows.push({ kind: "added", rightNo: rightNo++, text: next.lines[j] });
        }
        i++;
        continue;
      }
      for (const line of chunk.lines) {
        rows.push({ kind: "removed", leftNo: leftNo++, text: line });
      }
      continue;
    }
    for (const line of chunk.lines) {
      rows.push({ kind: "added", rightNo: rightNo++, text: line });
    }
  }
  return rows;
}

function buildDiff(leftValue: unknown, rightValue: unknown, sortKeys: boolean): Diff {
  const leftLines = canonicalize(leftValue, sortKeys).split("\n");
  const rightLines = canonicalize(rightValue, sortKeys).split("\n");
  const changes = diffArrays(leftLines, rightLines);
  const chunks = changes.map((c) => ({
    kind: c.added ? "added" : c.removed ? "removed" : ("equal" as const),
    lines: c.value,
  })) as { kind: "equal" | "added" | "removed"; lines: string[] }[];
  const rows = pairChunks(chunks);
  const counts = rows.reduce(
    (acc, r) => {
      acc[r.kind] += 1;
      return acc;
    },
    { equal: 0, added: 0, removed: 0, modified: 0 } as Record<Row["kind"], number>,
  );
  return { rows, counts };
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
  const [sortKeys, setSortKeys] = useState(false);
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
    setResult({ kind: "diff", diff: buildDiff(left, right, sortKeys) });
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

  const copyToRight = () => {
    setRightText(leftText);
    setRightError(null);
  };

  const copyToLeft = () => {
    setLeftText(rightText);
    setLeftError(null);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4 rounded-lg border border-black/[.08] bg-white p-3 text-sm dark:border-white/[.145] dark:bg-black">
        <Toggle
          label="Sort keys (compare regardless of key order)"
          checked={sortKeys}
          onChange={setSortKeys}
        />
      </div>

      {/* Editor panels with copy arrows between them */}
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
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
        </div>

        <div className="flex shrink-0 flex-col items-center gap-2 pt-8">
          <button
            type="button"
            onClick={copyToRight}
            disabled={leftText.length === 0}
            title="Copy left to right"
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-black/[.08] bg-white text-sm text-zinc-700 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent dark:border-white/[.145] dark:bg-black dark:text-zinc-300 dark:hover:bg-zinc-900"
          >
            ▶
          </button>
          <button
            type="button"
            onClick={copyToLeft}
            disabled={rightText.length === 0}
            title="Copy right to left"
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-black/[.08] bg-white text-sm text-zinc-700 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent dark:border-white/[.145] dark:bg-black dark:text-zinc-300 dark:hover:bg-zinc-900"
          >
            ◀
          </button>
        </div>

        <div className="min-w-0 flex-1">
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
        className="h-72 w-full resize-y rounded-lg border border-black/[.08] bg-white p-3 font-mono text-sm text-zinc-950 outline-none placeholder:text-zinc-400 focus:border-zinc-500 dark:border-white/[.145] dark:bg-black dark:text-zinc-50"
      />
      {error && (
        <p className="text-xs text-red-700 dark:text-red-400">{error}</p>
      )}
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-zinc-400 text-zinc-950 focus:ring-zinc-500 dark:border-zinc-600"
      />
      {label}
    </label>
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
  const { rows, counts } = result.diff;
  const changedRowCount = counts.added + counts.removed + counts.modified;
  if (changedRowCount === 0) {
    return (
      <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-200">
        No differences.
      </div>
    );
  }
  const breakdown: { key: "added" | "removed" | "modified"; label: string }[] = [
    { key: "added", label: "added" },
    { key: "removed", label: "removed" },
    { key: "modified", label: "modified" },
  ];
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium text-zinc-950 dark:text-zinc-50">
          {changedRowCount}{" "}
          {changedRowCount === 1 ? "changed line" : "changed lines"}
        </span>
        <span className="text-zinc-500">·</span>
        {breakdown
          .filter((b) => counts[b.key] > 0)
          .map((b) => (
            <span
              key={b.key}
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${badgeClass(b.key)}`}
            >
              {counts[b.key]} {b.label}
            </span>
          ))}
      </div>
      <div className="overflow-x-auto rounded-lg border border-black/[.08] dark:border-white/[.145]">
        <table className="w-full border-collapse text-sm">
          <tbody className="font-mono">
            {rows.map((row, i) => (
              <DiffRow key={i} row={row} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DiffRow({ row }: { row: Row }) {
  if (row.kind === "equal") {
    return (
      <tr className="border-t border-black/[.04] dark:border-white/[.06]">
        <LineNo n={row.leftNo} />
        <Content text={row.text} />
        <LineNo n={row.rightNo} />
        <Content text={row.text} />
      </tr>
    );
  }
  if (row.kind === "removed") {
    return (
      <tr className="border-t border-black/[.04] bg-red-50/60 dark:border-white/[.06] dark:bg-red-950/25">
        <LineNo n={row.leftNo} tone="removed" />
        <Content text={row.text} tone="removed" />
        <LineNo />
        <Content text="" />
      </tr>
    );
  }
  if (row.kind === "added") {
    return (
      <tr className="border-t border-black/[.04] bg-emerald-50/60 dark:border-white/[.06] dark:bg-emerald-950/25">
        <LineNo />
        <Content text="" />
        <LineNo n={row.rightNo} tone="added" />
        <Content text={row.text} tone="added" />
      </tr>
    );
  }
  // modified — word-level highlight
  const parts = diffWordsWithSpace(row.left, row.right);
  return (
    <tr className="border-t border-black/[.04] bg-amber-50/60 dark:border-white/[.06] dark:bg-amber-950/25">
      <LineNo n={row.leftNo} tone="modified" />
      <td className="whitespace-pre-wrap break-words px-3 py-1 text-xs text-zinc-900 dark:text-zinc-100">
        {parts
          .filter((p) => !p.added)
          .map((p, idx) =>
            p.removed ? (
              <span
                key={idx}
                className="rounded bg-red-200/80 text-red-900 dark:bg-red-900/60 dark:text-red-100"
              >
                {p.value}
              </span>
            ) : (
              <span key={idx}>{p.value}</span>
            ),
          )}
      </td>
      <LineNo n={row.rightNo} tone="modified" />
      <td className="whitespace-pre-wrap break-words px-3 py-1 text-xs text-zinc-900 dark:text-zinc-100">
        {parts
          .filter((p) => !p.removed)
          .map((p, idx) =>
            p.added ? (
              <span
                key={idx}
                className="rounded bg-emerald-200/80 text-emerald-900 dark:bg-emerald-900/60 dark:text-emerald-100"
              >
                {p.value}
              </span>
            ) : (
              <span key={idx}>{p.value}</span>
            ),
          )}
      </td>
    </tr>
  );
}

function LineNo({
  n,
  tone,
}: {
  n?: number;
  tone?: "added" | "removed" | "modified";
}) {
  const toneClass =
    tone === "added"
      ? "text-emerald-700 dark:text-emerald-400"
      : tone === "removed"
        ? "text-red-700 dark:text-red-400"
        : tone === "modified"
          ? "text-amber-700 dark:text-amber-400"
          : "text-zinc-400 dark:text-zinc-600";
  return (
    <td
      className={`w-10 select-none border-r border-black/[.06] px-2 py-1 text-right align-top text-xs tabular-nums dark:border-white/[.08] ${toneClass}`}
    >
      {n ?? ""}
    </td>
  );
}

function Content({
  text,
  tone,
}: {
  text: string;
  tone?: "added" | "removed" | "modified";
}) {
  const toneClass =
    tone === "removed"
      ? "text-red-900 dark:text-red-100"
      : tone === "added"
        ? "text-emerald-900 dark:text-emerald-100"
        : tone === "modified"
          ? "text-amber-900 dark:text-amber-100"
          : "text-zinc-900 dark:text-zinc-100";
  return (
    <td className={`whitespace-pre-wrap break-words px-3 py-1 text-xs ${toneClass}`}>
      {text || " "}
    </td>
  );
}

function badgeClass(type: "added" | "removed" | "modified"): string {
  switch (type) {
    case "added":
      return "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300";
    case "removed":
      return "border-red-300 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300";
    case "modified":
      return "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300";
  }
}
