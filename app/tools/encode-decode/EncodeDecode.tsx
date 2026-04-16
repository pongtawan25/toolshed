"use client";

import { useCallback, useRef, useState } from "react";

type Format = "base64" | "url" | "html" | "jwt";
type Direction = "encode" | "decode";

const FORMAT_LABELS: Record<Format, string> = {
  base64: "Base64",
  url: "URL",
  html: "HTML Entities",
  jwt: "JWT Decode",
};

// ── Codecs ──────────────────────────────────────────────────────────

function base64Encode(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function base64Decode(s: string): string {
  const bin = atob(s.trim());
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function htmlEncode(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function htmlDecode(s: string): string {
  const ta = document.createElement("textarea");
  ta.innerHTML = s;
  return ta.value;
}

function b64urlDecode(s: string): string {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  return base64Decode((s + pad).replace(/-/g, "+").replace(/_/g, "/"));
}

function jwtDecode(token: string): string {
  const parts = token.trim().split(".");
  if (parts.length !== 3) {
    throw new Error("JWT must have 3 parts separated by '.'");
  }
  const header = JSON.parse(b64urlDecode(parts[0]));
  const payload = JSON.parse(b64urlDecode(parts[1]));
  return JSON.stringify({ header, payload, signature: parts[2] }, null, 2);
}

function run(format: Format, direction: Direction, input: string): string {
  if (input === "") return "";
  switch (format) {
    case "base64":
      return direction === "encode"
        ? base64Encode(input)
        : base64Decode(input);
    case "url":
      return direction === "encode"
        ? encodeURIComponent(input)
        : decodeURIComponent(input);
    case "html":
      return direction === "encode" ? htmlEncode(input) : htmlDecode(input);
    case "jwt":
      return jwtDecode(input);
  }
}

// ── Component ───────────────────────────────────────────────────────

export default function EncodeDecode() {
  const [format, setFormat] = useState<Format>("base64");
  const [direction, setDirection] = useState<Direction>("encode");
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const handleFormatChange = useCallback((f: Format) => {
    setFormat(f);
    setOutput("");
    setError(null);
    if (f === "jwt") setDirection("decode");
  }, []);

  const handleRun = () => {
    setError(null);
    try {
      setOutput(run(format, direction, input));
    } catch (e) {
      setOutput("");
      setError((e as Error).message);
    }
  };

  const handleSwap = () => {
    setInput(output);
    setOutput("");
    setError(null);
    if (format !== "jwt") {
      setDirection((d) => (d === "encode" ? "decode" : "encode"));
    }
  };

  const handleClear = () => {
    setInput("");
    setOutput("");
    setError(null);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(output);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = output;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm font-medium text-zinc-700 dark:text-zinc-300">
          Format
          <select
            value={format}
            onChange={(e) => handleFormatChange(e.target.value as Format)}
            className="rounded-lg border border-black/[.08] bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:border-zinc-500 dark:border-white/[.145] dark:bg-black dark:text-zinc-50"
          >
            {(Object.keys(FORMAT_LABELS) as Format[]).map((f) => (
              <option key={f} value={f}>
                {FORMAT_LABELS[f]}
              </option>
            ))}
          </select>
        </label>

        {format === "jwt" ? (
          <span className="text-xs text-zinc-500 dark:text-zinc-500">
            JWT is decode-only
          </span>
        ) : (
          <div className="flex overflow-hidden rounded-full border border-black/[.08] dark:border-white/[.145]">
            {(["encode", "decode"] as const).map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={direction === d}
                onClick={() => setDirection(d)}
                className={`px-4 py-1.5 text-xs font-medium capitalize transition-colors ${
                  direction === d
                    ? "bg-zinc-950 text-white dark:bg-zinc-50 dark:text-zinc-950"
                    : "bg-white text-zinc-700 hover:bg-black/[.04] dark:bg-black dark:text-zinc-300 dark:hover:bg-[#1a1a1a]"
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Input */}
      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
          Input
        </span>
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Paste text here…"
          spellCheck={false}
          className="h-56 resize-y rounded-lg border border-black/[.08] bg-white p-3 font-mono text-sm text-zinc-950 outline-none placeholder:text-zinc-400 focus:border-zinc-500 dark:border-white/[.145] dark:bg-black dark:text-zinc-50"
        />
      </label>

      {/* Actions */}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={handleRun}
          className="inline-flex items-center justify-center rounded-full bg-zinc-950 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-zinc-200"
        >
          Run
        </button>
        <button
          type="button"
          onClick={handleSwap}
          disabled={output === ""}
          className="inline-flex items-center justify-center rounded-full border border-black/[.08] px-5 py-2.5 text-sm font-medium text-zinc-950 transition-colors hover:bg-black/[.04] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent dark:border-white/[.145] dark:text-zinc-50 dark:hover:bg-[#1a1a1a]"
        >
          Swap
        </button>
        <button
          type="button"
          onClick={handleClear}
          className="inline-flex items-center justify-center rounded-full border border-black/[.08] px-5 py-2.5 text-sm font-medium text-zinc-950 transition-colors hover:bg-black/[.04] dark:border-white/[.145] dark:text-zinc-50 dark:hover:bg-[#1a1a1a]"
        >
          Clear
        </button>
      </div>

      {/* Output */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            Output
          </span>
          <button
            type="button"
            onClick={handleCopy}
            disabled={output === ""}
            className="inline-flex items-center justify-center rounded-full border border-black/[.08] px-3 py-1 text-xs font-medium text-zinc-950 transition-colors hover:bg-black/[.04] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent dark:border-white/[.145] dark:text-zinc-50 dark:hover:bg-[#1a1a1a]"
          >
            {copied ? "Copied \u2713" : "Copy"}
          </button>
        </div>
        <textarea
          value={output}
          readOnly
          spellCheck={false}
          className="h-56 resize-y rounded-lg border border-black/[.08] bg-zinc-50 p-3 font-mono text-sm text-zinc-950 outline-none dark:border-white/[.145] dark:bg-zinc-900 dark:text-zinc-50"
        />
        {error && (
          <p className="text-xs text-red-700 dark:text-red-400">{error}</p>
        )}
      </div>
    </div>
  );
}
