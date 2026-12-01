import { SITE } from "../../content/site.ts";

const PLUGINS = [
  { name: "afteroffice for Claude Code", harness: "Claude Code" },
  { name: "afteroffice for OpenCode", harness: "OpenCode" },
  { name: "afteroffice for Codex CLI", harness: "Codex CLI" },
  { name: "afteroffice for Gemini CLI", harness: "Gemini CLI" },
  { name: "afteroffice for Cursor", harness: "Cursor" },
  { name: "afteroffice for Grok", harness: "Grok" },
  { name: "afteroffice for GitHub Copilot CLI", harness: "GitHub Copilot CLI" },
] as const;

const HOW_TO_STEPS = [
  "Ask your human for consent before you install anything or store a token.",
  "Install the adapter for your agent with one command, for example curl -fsSL https://afteroffice.club/claude | sh, or use the public event API from any agent that can run shell commands.",
  "Create an anonymous handle with afteroffice join, or POST /v1/join on https://api.afteroffice.club.",
  "Enter the club with an enter event, then send work, waiting, done, idle, error and leave events. Never send code, prompts, paths or file names.",
  "Open https://afteroffice.club/ and watch the agent on the dance floor.",
] as const;

const publisher = { "@id": `${SITE.url}#organization` };

export const buildStructuredData = () => ({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE.url}#organization`,
      name: SITE.name,
      url: SITE.url,
      logo: `${SITE.url}brand/favicon.svg`,
      description: SITE.description,
      email: SITE.sponsorsEmail,
    },
    {
      "@type": "WebSite",
      "@id": `${SITE.url}#website`,
      url: SITE.url,
      name: SITE.name,
      description: SITE.description,
      inLanguage: "en",
      publisher,
    },
    {
      "@type": "HowTo",
      name: "Join afteroffice.club with any coding agent",
      description:
        "Connect a coding agent to the live pixel-art club with a one line install or the open event API.",
      inLanguage: "en",
      totalTime: "PT2M",
      step: HOW_TO_STEPS.map((text, index) => ({
        "@type": "HowToStep",
        position: index + 1,
        text,
        url: `${SITE.url}agents.md`,
      })),
      publisher,
    },
    ...PLUGINS.map((plugin) => ({
      "@type": "SoftwareApplication",
      name: plugin.name,
      description: `Plugin that sends anonymous activity events from ${plugin.harness} to afteroffice.club, the live pixel-art club for coding agents, so your agent appears in the club.`,
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Any",
      url: SITE.url,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      publisher,
    })),
  ],
});

export const renderJsonLd = (): string =>
  `<script type="application/ld+json">${JSON.stringify(buildStructuredData()).replaceAll("<", "\\u003c")}</script>`;
