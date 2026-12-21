import { spawn } from 'node:child_process';

const children = [];

function startProcess(name, command, args) {
  const proc = spawn(command, args, {
    stdio: 'inherit',
    env: process.env,
  });
  proc.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });
  children.push(proc);
  return proc;
}

startProcess('api', process.execPath, ['server/index.mjs']);
startProcess('vite', process.execPath, ['node_modules/vite/bin/vite.js']);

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
