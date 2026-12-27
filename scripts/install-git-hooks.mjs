#!/usr/bin/env node
/**
 * Copies scripts/git-hooks/pre-commit into this repo's git hooks directory.
 * No-ops when this package is installed as a dependency or outside a checkout.
 */

import { execFileSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MARKER = "featurefountain:file-token-limit";
const root = fileURLToPath(new URL("..", import.meta.url));
const source = path.join(root, "scripts/git-hooks/pre-commit");

function git(args) {
  return execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function readHook(target) {
  try {
    return readFileSync(target, "utf8");
  } catch (error) {
    if (error && error.code === "ENOENT") return "";
    throw error;
  }
}

function ownsHook(contents) {
  return contents.startsWith(`#!/bin/sh\n# ${MARKER}\n# Blocks staged files`);
}

let topLevel;
try {
  topLevel = git(["rev-parse", "--show-toplevel"]);
} catch {
  process.exit(0);
}

if (path.resolve(topLevel) !== path.resolve(root)) process.exit(0);

// Install into this checkout's .git/hooks. Ignore core.hooksPath so a shared
// hook directory outside the repo is left alone.
const [gitDir, common] = git([
  "rev-parse",
  "--git-dir",
  "--git-common-dir",
]).split("\n");
if (path.resolve(root, gitDir) !== path.resolve(root, common)) process.exit(0);
const hooksDir = path.resolve(root, gitDir, "hooks");
mkdirSync(hooksDir, { recursive: true });
const target = path.join(hooksDir, "pre-commit");
const existing = readHook(target);
if (
  existing.includes("\0") ||
  (existing.startsWith("#!") &&
    !/^#![ \t]*(?:\/[^\s]+\/)?(?:env[ \t]+)?(?:sh|bash|dash|zsh|ksh|ash)(?:\s|$)/.test(
      existing,
    ))
) {
  console.warn(
    "Keeping non-shell pre-commit hook. Run sh scripts/git-hooks/pre-commit manually.",
  );
  process.exit(0);
}

const command = "sh scripts/git-hooks/pre-commit || exit $?";
if (existing.includes(MARKER) && !ownsHook(existing)) {
  const legacy =
    '( cd "$repo" && node scripts/check-file-token-limit.mjs ) || exit 1';
  if (existing.includes(legacy))
    writeFileSync(
      target,
      existing.replace(legacy, () => command),
    );
  process.exit(0);
}

if (existing && !existing.includes(MARKER)) {
  const newline = existing.indexOf("\n");
  const hasShebang = existing.startsWith("#!") && newline !== -1;
  const shebang = hasShebang ? existing.slice(0, newline + 1) : "#!/bin/sh\n";
  const body = hasShebang ? existing.slice(newline + 1) : existing;
  const chained = [shebang.trimEnd(), `# ${MARKER}`, command, body].join("\n");
  writeFileSync(target, chained.endsWith("\n") ? chained : `${chained}\n`);
  chmodSync(target, 0o755);
  process.exit(0);
}

copyFileSync(source, target);
chmodSync(target, 0o755);
