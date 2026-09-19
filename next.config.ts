import type { NextConfig } from "next";

// v0.19.4 production hardening: PIN the workspace/project root.
//
// Next.js infers the workspace root by walking up from the project looking
// for lockfiles. An unrelated `package-lock.json` in a parent directory
// (e.g. C:\Users\Admin\package-lock.json on a Windows dev box) made Next
// treat the home directory as the workspace root, which (a) prints a
// lockfile warning on every build and (b) nests the standalone output under
// `.next/standalone/<workspace-path>/…` instead of `.next/standalone/…`.
// Pinning both roots to the directory that actually contains this config
// makes builds deterministic everywhere (Windows dev, Ubuntu CI) without
// depending on the state of the user's home directory.
const projectRoot = __dirname;

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: projectRoot,
  turbopack: {
    root: projectRoot,
  },
  // v0.19: build must never be green with TypeScript errors
  // (typescript.ignoreBuildErrors removed per spec).
  reactStrictMode: false,
};

export default nextConfig;
