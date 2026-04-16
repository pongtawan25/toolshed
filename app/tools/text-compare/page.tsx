import type { Metadata } from "next";
import TextCompare from "./TextCompare";

export const metadata: Metadata = {
  title: "Text Compare — Toolshed",
  description:
    "Side-by-side line diff with word-level highlighting. Toggle case and whitespace sensitivity.",
};

export default function TextComparePage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-6 py-12 sm:px-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight text-black dark:text-zinc-50">
          Text Compare
        </h1>
        <p className="text-base leading-7 text-zinc-600 dark:text-zinc-400">
          Paste text into each side and hit Compare to see an aligned line diff.
        </p>
      </header>
      <TextCompare />
    </main>
  );
}
