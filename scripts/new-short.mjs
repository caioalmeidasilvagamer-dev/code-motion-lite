#!/usr/bin/env node
/**
 * CodeMotion Engine — Cross-Platform Project Scaffolder (Windows / macOS / Linux)
 * Copies a bundled style example into a clean working project folder.
 *
 * Usage:
 *   node scripts/new-short.mjs <style> <project-name> [--out <parent-dir>]
 * Example:
 *   node scripts/new-short.mjs motion-ui my-first-reel
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const stylesDir = path.join(ROOT, 'styles');

const args = process.argv.slice(2);
const outIdx = args.indexOf('--out');
let outBase = path.join(os.homedir(), 'codemotion-projects');
if (outIdx !== -1 && args[outIdx + 1]) {
  outBase = path.resolve(args[outIdx + 1]);
  args.splice(outIdx, 2);
}

const availableStyles = fs.existsSync(stylesDir)
  ? fs.readdirSync(stylesDir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && fs.existsSync(path.join(stylesDir, d.name, 'example')))
      .map((d) => d.name)
  : [];

const [style, projectName] = args;
if (!style || !projectName || !availableStyles.includes(style)) {
  console.log('Usage: node scripts/new-short.mjs <style> <project-name> [--out <parent-dir>]');
  console.log(`Available styles: ${availableStyles.join(', ') || '(none)'}`);
  process.exit(1);
}

const safeName = projectName.replace(/[^a-zA-Z0-9_-]/g, '-');
const srcDir = path.join(stylesDir, style, 'example');
const dstDir = path.join(outBase, safeName);

if (fs.existsSync(dstDir)) {
  console.error(`Error: Target folder already exists: ${dstDir}`);
  process.exit(1);
}

fs.mkdirSync(outBase, { recursive: true });
fs.cpSync(srcDir, dstDir, { recursive: true });

console.log(`Created new "${style}" project at:\n  ${dstDir}\n`);
console.log('Next steps:');
console.log(`  1. cd "${dstDir}"`);
console.log('  2. Edit script.json and src/shots.js (or ask your AI coding agent using SKILL.md)');
console.log('  3. Run: node tools/capture.mjs check');
console.log('  4. Render: node tools/capture.mjs video renders/out.mp4');
