import { execFileSync } from "node:child_process";

export default function build() {
  for (const name of ["SHOP_BACKEND_DIR", "SHOP_TEST_MONGO_URI"]) if (!process.env[name]) throw new Error(`Set ${name} first (see playwright.config.ts)`);
  if (process.env.SKIP_BUILD) return;
  execFileSync("npx", ["next", "build"], { env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" }, stdio: ["ignore", "ignore", "inherit"] });
}
