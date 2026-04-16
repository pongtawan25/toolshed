export type Tool = {
  slug: string;
  name: string;
  description: string;
  href: string;
};

export const tools: Tool[] = [
  {
    slug: "json-compare",
    name: "JSON Compare",
    description:
      "Structural diff between two JSON documents — see added, removed, and changed paths.",
    href: "/tools/json-compare",
  },
  {
    slug: "text-compare",
    name: "Text Compare",
    description:
      "Side-by-side line diff with word-level highlighting. Toggle case and whitespace sensitivity.",
    href: "/tools/text-compare",
  },
  {
    slug: "encode-decode",
    name: "Encode / Decode",
    description:
      "Convert between text and Base64, URL, HTML entities, or decode a JWT.",
    href: "/tools/encode-decode",
  },
];
