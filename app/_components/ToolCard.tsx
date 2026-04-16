import Link from "next/link";

type Props = {
  name: string;
  description: string;
  href: string;
};

export default function ToolCard({ name, description, href }: Props) {
  return (
    <Link
      href={href}
      className="group flex flex-col gap-2 rounded-xl border border-black/[.08] bg-white p-6 transition-colors hover:border-transparent hover:bg-black/[.04] dark:border-white/[.145] dark:bg-black dark:hover:bg-[#1a1a1a]"
    >
      <h2 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">
        {name}
      </h2>
      <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
        {description}
      </p>
      <span className="mt-2 text-sm font-medium text-zinc-950 opacity-0 transition-opacity group-hover:opacity-100 dark:text-zinc-50">
        Open →
      </span>
    </Link>
  );
}
