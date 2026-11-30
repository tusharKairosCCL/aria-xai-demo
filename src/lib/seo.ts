export const seo = (title: string, description: string) => ({
  meta: [
    { title: `${title} · ARIA XAI` },
    { name: "description", content: description },
    { property: "og:title", content: `${title} · ARIA XAI` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ],
});
