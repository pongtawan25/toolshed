"use client";

import { useState } from "react";
import { diffArrays, diffWordsWithSpace } from "diff";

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

type Result =
  | { kind: "idle" }
  | {
      kind: "diff";
      rows: Row[];
      counts: { equal: number; added: number; removed: number; modified: number };
      wordHighlight: boolean;
      ignoreCase: boolean;
    };

type Chunk = { kind: "equal" | "added" | "removed"; lines: string[] };

function chunkText(text: string): string[] {
  // Normalize CRLF to LF so we don't emit phantom \r as part of lines.
  return text.replace(/\r\n/g, "\n").split("\n");
}

function buildChunks(
  left: string,
  right: string,
  opts: { ignoreCase: boolean; ignoreWhitespace: boolean },
): Chunk[] {
  const leftLines = chunkText(left);
  const rightLines = chunkText(right);
  const normalize = (s: string): string => {
    let t = s;
    if (opts.ignoreCase) t = t.toLowerCase();
    if (opts.ignoreWhitespace) t = t.replace(/\s+/g, " ").trim();
    return t;
  };
  const changes = diffArrays(leftLines, rightLines, {
    comparator: (a, b) => normalize(a) === normalize(b),
  });
  return changes.map((c) => ({
    kind: c.added ? "added" : c.removed ? "removed" : "equal",
    lines: c.value,
  }));
}

function pairChunks(chunks: Chunk[]): Row[] {
  const rows: Row[] = [];
  let leftNo = 1;
  let rightNo = 1;
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    if (chunk.kind === "equal") {
      for (const line of chunk.lines) {
        rows.push({ kind: "equal", leftNo: leftNo++, rightNo: rightNo++, text: line });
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
        i++; // consumed the following 'added' chunk
        continue;
      }
      for (const line of chunk.lines) {
        rows.push({ kind: "removed", leftNo: leftNo++, text: line });
      }
      continue;
    }
    // chunk.kind === "added" (no preceding removed)
    for (const line of chunk.lines) {
      rows.push({ kind: "added", rightNo: rightNo++, text: line });
    }
  }
  return rows;
}

export default function TextCompare() {
  const [leftText, setLeftText] = useState("");
  const [rightText, setRightText] = useState("");
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(false);
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [wordHighlight, setWordHighlight] = useState(true);
  const [result, setResult] = useState<Result>({ kind: "idle" });

  const handleCompare = () => {
    const chunks = buildChunks(leftText, rightText, {
      ignoreCase,
      ignoreWhitespace,
    });
    const rows = pairChunks(chunks);
    const counts = rows.reduce(
      (acc, r) => {
        acc[r.kind] += 1;
        return acc;
      },
      { equal: 0, added: 0, removed: 0, modified: 0 } as Record<
        Row["kind"],
        number
      >,
    );
    setResult({ kind: "diff", rows, counts, wordHighlight, ignoreCase });
  };

  const handleClear = () => {
    setLeftText("");
    setRightText("");
    setResult({ kind: "idle" });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4 rounded-lg border border-black/[.08] bg-white p-3 text-sm dark:border-white/[.145] dark:bg-black">
        <Toggle
          label="Ignore whitespace"
          checked={ignoreWhitespace}
          onChange={setIgnoreWhitespace}
        />
        <Toggle
          label="Ignore case"
          checked={ignoreCase}
          onChange={setIgnoreCase}
        />
        <Toggle
          label="Word-level highlighting"
          checked={wordHighlight}
          onChange={setWordHighlight}
        />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <label className="flex flex-col gap-2">
          <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            Left
          </span>
          <textarea
            value={leftText}
            onChange={(e) => setLeftText(e.target.value)}
            placeholder="Original text…"
            spellCheck={false}
            className="h-72 resize-y rounded-lg border border-black/[.08] bg-white p-3 font-mono text-sm text-zinc-950 outline-none placeholder:text-zinc-400 focus:border-zinc-500 dark:border-white/[.145] dark:bg-black dark:text-zinc-50"
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            Right
          </span>
          <textarea
            value={rightText}
            onChange={(e) => setRightText(e.target.value)}
            placeholder="Modified text…"
            spellCheck={false}
            className="h-72 resize-y rounded-lg border border-black/[.08] bg-white p-3 font-mono text-sm text-zinc-950 outline-none placeholder:text-zinc-400 focus:border-zinc-500 dark:border-white/[.145] dark:bg-black dark:text-zinc-50"
          />
        </label>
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
  const changedRowCount =
    result.counts.added + result.counts.removed + result.counts.modified;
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
        <span className="text-zinc-500 dark:text-zinc-500">·</span>
        {breakdown
          .filter((b) => result.counts[b.key] > 0)
          .map((b) => (
            <span
              key={b.key}
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${badgeClass(b.key)}`}
            >
              {result.counts[b.key]} {b.label}
            </span>
          ))}
      </div>
      <div className="overflow-x-auto rounded-lg border border-black/[.08] dark:border-white/[.145]">
        <table className="w-full border-collapse text-sm">
          <tbody className="font-mono">
            {result.rows.map((row, i) => (
              <DiffRow
                key={i}
                row={row}
                wordHighlight={result.wordHighlight}
                ignoreCase={result.ignoreCase}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DiffRow({
  row,
  wordHighlight,
  ignoreCase,
}: {
  row: Row;
  wordHighlight: boolean;
  ignoreCase: boolean;
}) {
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
  // modified
  if (wordHighlight) {
    const parts = diffWordsWithSpace(row.left, row.right, { ignoreCase });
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
  return (
    <tr className="border-t border-black/[.04] bg-amber-50/60 dark:border-white/[.06] dark:bg-amber-950/25">
      <LineNo n={row.leftNo} tone="modified" />
      <Content text={row.left} tone="modified" />
      <LineNo n={row.rightNo} tone="modified" />
      <Content text={row.right} tone="modified" />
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
    <td
      className={`whitespace-pre-wrap break-words px-3 py-1 text-xs ${toneClass}`}
    >
      {text || "\u00A0"}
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
