import { spawn } from 'node:child_process';
import { loadEnvFiles } from '../server/env.mjs';

loadEnvFiles();

const children = [];

function startProcess(name, command, args, extraEnv = {}) {
  const proc = spawn(command, args, {
    stdio: 'inherit',
    env: { ...process.env, ...extraEnv },
  });
  proc.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });
  children.push(proc);
  return proc;
}

// Run Vite with the MERIDIAN API mounted directly in-process so /api/* never
// fails on loopback proxy errors, while keeping `npm run server` standalone.
startProcess('vite', process.execPath, ['node_modules/vite/bin/vite.js'], {
  MERIDIAN_INPROCESS_API: '1',
});

function shutdown() {
  for (const child of children) {
    try {
      child.kill('SIGTERM');
    } catch {
      // ignore
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
