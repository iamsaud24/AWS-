import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const serverEnv = {
  ...process.env,
  PORT: process.env.API_PORT || '3001',
};

const apiProc = spawn(npmCmd, ['run', 'dev:server'], {
  stdio: 'inherit',
  env: serverEnv,
  shell: isWin,
});

const clientProc = spawn(npmCmd, ['run', 'dev:client'], {
  stdio: 'inherit',
  env: process.env,
  shell: isWin,
});

function shutdown(code = 0) {
  if (!apiProc.killed) apiProc.kill();
  if (!clientProc.killed) clientProc.kill();
  process.exit(code);
}

apiProc.on('exit', (code) => {
  if (code && code !== 0) shutdown(code);
});

clientProc.on('exit', (code) => {
  if (code && code !== 0) shutdown(code);
});

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
