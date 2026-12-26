// Owner-review build: same site, with "owner asset pending" labels on every empty media slot and draft notes
// visible. Output: dist-review/. Usage: npm run build:review
import { spawnSync } from "node:child_process";

const r = spawnSync("npx", ["astro", "build"], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, PUBLIC_SHOW_PENDING: "1", GREYSTROM_OUT: "./dist-review" },
});
process.exit(r.status ?? 1);
