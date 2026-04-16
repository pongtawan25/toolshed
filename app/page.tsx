import ToolCard from "./_components/ToolCard";
import { tools } from "./_lib/tools";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col items-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex w-full max-w-4xl flex-1 flex-col gap-12 px-6 py-20 sm:px-10">
        <header className="flex flex-col gap-3">
          <h1 className="text-4xl font-semibold tracking-tight text-black dark:text-zinc-50">
            Toolshed
          </h1>
          <p className="max-w-xl text-lg leading-8 text-zinc-600 dark:text-zinc-400">
            A small shed of developer tools. Pick one to get started.
          </p>
        </header>
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {tools.map((tool) => (
            <ToolCard
              key={tool.slug}
              name={tool.name}
              description={tool.description}
              href={tool.href}
            />
          ))}
        </section>
      </main>
    </div>
  );
}
