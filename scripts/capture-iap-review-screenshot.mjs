#!/usr/bin/env node
/**
 * Regenerate App Store IAP review screenshot (1206×2622).
 * Requires: npx playwright (invoked via CLI; no local dependency).
 */
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const htmlPath = path.join(__dirname, 'iap-review-screenshot/index.html');
const outDir = path.join(__dirname, '../cordova/res/ios');
const outFile = path.join(outDir, 'GalacticShooter-IAP-Shop-Review-1206x2622.png');

fs.mkdirSync(outDir, { recursive: true });
const fileUrl = `file://${htmlPath}`;

execFileSync(
  'npx',
  [
    'playwright',
    'screenshot',
    fileUrl,
    outFile,
    '--viewport-size=1206,2622',
    '--wait-for-timeout=800',
  ],
  { stdio: 'inherit', cwd: path.join(__dirname, '..') }
);

console.log(`Wrote ${outFile} (1206×2622)`);