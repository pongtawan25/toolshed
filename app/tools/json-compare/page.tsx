import type { Metadata } from "next";
import JsonCompare from "./JsonCompare";

export const metadata: Metadata = {
  title: "JSON Compare — Toolshed",
  description:
    "Side-by-side line diff between two JSON documents — added, removed, and changed lines with copy-to-side actions.",
};

export default function JsonComparePage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-6 py-12 sm:px-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight text-black dark:text-zinc-50">
          JSON Compare
        </h1>
        <p className="text-base leading-7 text-zinc-600 dark:text-zinc-400">
          Paste JSON into each side and hit Compare to see a line-by-line
          diff. Use the arrow buttons to copy a hunk from one side to the
          other.
        </p>
      </header>
      <JsonCompare />
    </main>
  );
}
