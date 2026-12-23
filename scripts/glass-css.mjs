#!/usr/bin/env node
/**
 * Web beta (founder's request of 23/12/2026): builds the Tailwind CSS of the Liquid Glass UI components
 * (src/components/liquid-glass/glass.css → public/vendor/liquid-glass/glass.css), served from our own domain and
 * linked by public/index.html. Run by vendor-web.mjs (postinstall and build-web-app).
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

mkdirSync('public/vendor/liquid-glass', { recursive: true });
execFileSync(process.execPath, ['node_modules/@tailwindcss/cli/dist/index.mjs', '-i', 'src/components/liquid-glass/glass.css', '-o', 'public/vendor/liquid-glass/glass.css', '--minify'], { stdio: 'inherit' });
console.log('Liquid Glass CSS → public/vendor/liquid-glass/glass.css');
