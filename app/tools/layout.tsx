import Link from "next/link";

export default function ToolsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col bg-zinc-50 font-sans dark:bg-black">
      <nav className="border-b border-black/[.08] bg-white dark:border-white/[.145] dark:bg-black">
        <div className="mx-auto flex w-full max-w-4xl items-center px-6 py-4 sm:px-10">
          <Link
            href="/"
            className="text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
          >
            ← Toolshed
          </Link>
        </div>
      </nav>
      {children}
    </div>
  );
}
