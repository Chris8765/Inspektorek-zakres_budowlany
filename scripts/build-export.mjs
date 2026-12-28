import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
const target = process.argv[2];
if (!['node', 'cloudflare'].includes(target)) throw new Error('Wybierz node albo cloudflare.');
// Bez plików pozostałych po innym celu wdrożenia.
rmSync('dist', { recursive: true, force: true });
const env = { ...process.env, DEPLOY_TARGET: target };
// Nie przenosimy ustawień systemu budującego Lovable do samodzielnego wydania.
for (const key of Object.keys(env)) {
  if ((key.startsWith('LOVABLE_') && !key.startsWith('LOVABLE_AUTH_')) || key === 'NITRO_PRESET') delete env[key];
}
const result = spawnSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--config', 'vite.export.config.ts'], { env, stdio: 'inherit' });
process.exit(result.status ?? 1);
