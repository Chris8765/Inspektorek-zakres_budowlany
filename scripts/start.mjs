import { spawn } from 'node:child_process';
const child = spawn(process.execPath, ['dist/server/index.mjs'], {
  stdio: 'inherit',
  env: { ...process.env, HOST: '0.0.0.0', NITRO_HOST: '0.0.0.0', PORT: process.env.PORT || '3000', NITRO_PORT: process.env.PORT || '3000' },
});
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => child.kill(signal));
child.on('exit', (code) => process.exit(code ?? 1));
