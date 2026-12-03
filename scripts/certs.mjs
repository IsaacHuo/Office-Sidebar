#!/usr/bin/env node
// Install the localhost dev certificate via office-addin-dev-certs, pinned to the real user
// profile on Windows. Without this, Git Bash's $HOME makes it write (and trust) a second CA in
// a different directory from the one the dev server reads.
import { spawnSync } from "node:child_process";

const env = { ...process.env };
if (process.platform === "win32" && env.USERPROFILE) env.HOME = env.USERPROFILE;

const args = process.argv.slice(2);
const r = spawnSync("office-addin-dev-certs", args.length ? args : ["install"], {
  stdio: "inherit",
  env,
  shell: process.platform === "win32",
});
process.exit(r.status ?? 1);
