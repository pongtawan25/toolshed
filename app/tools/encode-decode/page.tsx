import type { Metadata } from "next";
import EncodeDecode from "./EncodeDecode";

export const metadata: Metadata = {
  title: "Encode / Decode — Toolshed",
  description:
    "Convert between text and Base64, URL, HTML entities, or decode a JWT.",
};

export default function EncodeDecodePage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-6 py-12 sm:px-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight text-black dark:text-zinc-50">
          Encode / Decode
        </h1>
        <p className="text-base leading-7 text-zinc-600 dark:text-zinc-400">
          Pick a format, choose a direction, and hit Run to convert.
        </p>
      </header>
      <EncodeDecode />
    </main>
  );
}
