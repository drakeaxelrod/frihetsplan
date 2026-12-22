import type { NextConfig } from "next";

const config: NextConfig = {
  // The rules engine is consumed as TypeScript source (docs/architecture.md).
  transpilePackages: ["@frihetsplan/rules", "@frihetsplan/sim"],
  // The calculators run entirely in the browser (ADR 0004), so the site is plain static files.
  output: "export",
  trailingSlash: true,
  reactStrictMode: true,
  // The repository has its own AGENTS.md; Next.js must not write one into the app.
  agentRules: false,
};

export default config;
