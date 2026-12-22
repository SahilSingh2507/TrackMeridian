import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';

const MAX_OUTPUT_BYTES = 64 * 1024;
const COMPILE_TIMEOUT_MS = 10000;

let cachedRuntimes = null;

function probeCommand(cmd, args = ['--version']) {
  try {
    const res = spawnSync(cmd, args, { encoding: 'utf8', timeout: 3000 });
    return res.status === 0;
  } catch {
    return false;
  }
}

export function getLanguageRuntimes() {
  if (cachedRuntimes) return cachedRuntimes;
  const pythonBin = probeCommand('/opt/homebrew/bin/python3')
    ? '/opt/homebrew/bin/python3'
    : probeCommand('python3')
      ? 'python3'
      : null;
  const cBin = probeCommand('clang') ? 'clang' : probeCommand('gcc') ? 'gcc' : null;
  const cppBin = probeCommand('clang++') ? 'clang++' : probeCommand('g++') ? 'g++' : null;
  const javaOk = probeCommand('javac') && probeCommand('java');

  cachedRuntimes = {
    python: { available: Boolean(pythonBin), label: 'Python 3', bin: pythonBin },
    javascript: { available: true, label: 'JavaScript (Node.js)', bin: process.execPath },
    c: { available: Boolean(cBin), label: 'C (C11)', bin: cBin },
    cpp: { available: Boolean(cppBin), label: 'C++ (C++17)', bin: cppBin },
    java: { available: javaOk, label: 'Java (JDK)', bin: javaOk ? 'java' : null },
    sql: { available: true, label: 'SQL (SQLite 3)', bin: 'node:sqlite' },
  };
  return cachedRuntimes;
}

function normalizeOutput(str) {
  return String(str || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/\s+$/g, ''))
    .join('\n')
    .trim();
}

function sanitizeStderr(stderr, workDir) {
  return String(stderr || '')
    .replaceAll(workDir, '/sandbox')
    .slice(0, 4000)
    .trim();
}

function runSubprocess({ command, args, cwd, input, timeoutMs }) {
  return new Promise((resolve) => {
    const start = performance.now();
    const child = spawn(command, args, {
      cwd,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        PATH: '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin',
        LANG: 'C.UTF-8',
        HOME: cwd,
        TMPDIR: cwd,
      },
    });

    const stdoutChunks = [];
    const stderrChunks = [];
    let stdoutBytes = 0;
    let stderrBytes = 0;
    let timedOut = false;
    let settled = false;

    const timer = setTimeout(() => {
      timedOut = true;
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore
      }
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      if (stdoutBytes < MAX_OUTPUT_BYTES) {
        const slice = chunk.subarray(0, MAX_OUTPUT_BYTES - stdoutBytes);
        stdoutChunks.push(slice);
        stdoutBytes += slice.length;
      }
    });

    child.stderr.on('data', (chunk) => {
      if (stderrBytes < MAX_OUTPUT_BYTES) {
        const slice = chunk.subarray(0, MAX_OUTPUT_BYTES - stderrBytes);
        stderrChunks.push(slice);
        stderrBytes += slice.length;
      }
    });

    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        exitCode: 1,
        timedOut: false,
        elapsedMs: Math.round(performance.now() - start),
        stdout: '',
        stderr: err?.message || 'Execution failed.',
      });
    });

    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        exitCode: code ?? 1,
        timedOut,
        elapsedMs: Math.round(performance.now() - start),
        stdout: Buffer.concat(stdoutChunks).toString('utf8'),
        stderr: Buffer.concat(stderrChunks).toString('utf8'),
      });
    });

    try {
      if (input) {
        child.stdin.write(input);
      }
      child.stdin.end();
    } catch {
      // ignore closed pipe
    }
  });
}

function executeSqlCase({ setupSql, seedInputSql, userSql }) {
  const start = performance.now();
  const normalizedSql = String(userSql || '').trim();
  if (!normalizedSql) {
    return {
      ok: false,
      status: 'Compilation Error',
      stdout: '',
      stderr: 'SQL query cannot be empty.',
      elapsedMs: 0,
    };
  }

  // Strip comments before checking statement safety
  const stripped = normalizedSql
    .replace(/--[^\n]*/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .trim();

  if (/\b(ATTACH|DETACH|LOAD_EXTENSION|PRAGMA|VACUUM)\b/i.test(stripped)) {
    return {
      ok: false,
      status: 'Runtime Error',
      stdout: '',
      stderr: 'Restricted SQL command detected. Only query statements against problem tables are allowed.',
      elapsedMs: Math.round(performance.now() - start),
    };
  }

  const db = new DatabaseSync(':memory:');
  try {
    if (setupSql) db.exec(setupSql);
    if (seedInputSql) db.exec(seedInputSql);

    const statements = stripped
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);
    if (statements.length !== 1) {
      return {
        ok: false,
        status: 'Runtime Error',
        stdout: '',
        stderr: 'Please submit a single SQL SELECT query.',
        elapsedMs: Math.round(performance.now() - start),
      };
    }

    const stmtSql = statements[0];
    if (!/^(SELECT|WITH)\b/i.test(stmtSql)) {
      return {
        ok: false,
        status: 'Runtime Error',
        stdout: '',
        stderr: 'Only SELECT / WITH queries are permitted in SQL challenges.',
        elapsedMs: Math.round(performance.now() - start),
      };
    }

    const rows = db.prepare(stmtSql).all();
    const formatted = rows
      .map((row) =>
        Object.values(row)
          .map((val) => (val === null ? 'NULL' : typeof val === 'number' && !Number.isInteger(val) ? String(val) : String(val)))
          .join(' | ')
      )
      .join('\n');

    return {
      ok: true,
      status: 'Executed',
      stdout: formatted,
      stderr: '',
      elapsedMs: Math.max(1, Math.round(performance.now() - start)),
    };
  } catch (err) {
    return {
      ok: false,
      status: 'Runtime Error',
      stdout: '',
      stderr: err?.message || 'SQL execution error.',
      elapsedMs: Math.round(performance.now() - start),
    };
  } finally {
    db.close();
  }
}

export async function evaluateCodeSubmission({
  language,
  code,
  testCases,
  harnessConfig = {},
  timeLimitMs = 2000,
  memoryLimitMb = 128,
}) {
  const lang = String(language || '').toLowerCase();
  const source = String(code || '');
  if (!source.trim()) {
    return {
      status: 'Compilation Error',
      passedCases: 0,
      totalCases: testCases.length,
      executionTimeMs: 0,
      stdoutPreview: '',
      stderrPreview: 'Source code cannot be empty.',
      results: [],
    };
  }
  if (source.length > 100 * 1024) {
    return {
      status: 'Compilation Error',
      passedCases: 0,
      totalCases: testCases.length,
      executionTimeMs: 0,
      stdoutPreview: '',
      stderrPreview: 'Source code exceeds 100 KB limit.',
      results: [],
    };
  }

  const runtimes = getLanguageRuntimes();
  const runtime = runtimes[lang];
  if (!runtime || !runtime.available) {
    return {
      status: 'Unsupported Runtime',
      passedCases: 0,
      totalCases: testCases.length,
      executionTimeMs: 0,
      stdoutPreview: '',
      stderrPreview: `${lang.toUpperCase()} compiler/runtime is not installed on this host. Available languages: ${Object.entries(runtimes)
        .filter(([, v]) => v.available)
        .map(([k]) => k.toUpperCase())
        .join(', ')}.`,
      results: [],
    };
  }

  if (lang === 'sql') {
    const results = [];
    let passedCases = 0;
    let totalTime = 0;
    let overallStatus = 'Accepted';
    let firstError = '';

    for (let i = 0; i < testCases.length; i++) {
      const tc = testCases[i];
      const execRes = executeSqlCase({
        setupSql: harnessConfig.setupSql || '',
        seedInputSql: tc.input,
        userSql: source,
      });
      totalTime += execRes.elapsedMs;
      if (!execRes.ok) {
        overallStatus = execRes.status;
        if (!firstError) firstError = execRes.stderr;
        results.push({
          caseNumber: i + 1,
          isHidden: Boolean(tc.isHidden),
          passed: false,
          status: execRes.status,
          executionTimeMs: execRes.elapsedMs,
          actualOutput: tc.isHidden ? '' : execRes.stdout,
          expectedOutput: tc.isHidden ? '' : tc.expectedOutput,
          stderr: tc.isHidden ? 'Error on hidden test case' : execRes.stderr,
        });
        continue;
      }

      const expectedNorm = normalizeOutput(tc.expectedOutput);
      const actualNorm = normalizeOutput(execRes.stdout);
      const passed = tc.isCustom ? true : actualNorm === expectedNorm;
      if (passed) {
        passedCases++;
      } else if (overallStatus === 'Accepted') {
        overallStatus = 'Wrong Answer';
      }

      results.push({
        caseNumber: i + 1,
        isHidden: Boolean(tc.isHidden),
        passed,
        status: passed ? 'Passed' : 'Wrong Answer',
        executionTimeMs: execRes.elapsedMs,
        actualOutput: tc.isHidden ? '' : execRes.stdout,
        expectedOutput: tc.isHidden ? '' : tc.expectedOutput,
        stderr: '',
      });
    }

    return {
      status: overallStatus,
      passedCases,
      totalCases: testCases.length,
      executionTimeMs: totalTime,
      stdoutPreview: results[0]?.actualOutput || '',
      stderrPreview: firstError,
      results,
    };
  }

  const workDir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'meridian-judge-')));
  try {
    let execCommand = '';
    let execArgs = [];

    if (lang === 'python') {
      const file = path.join(workDir, 'solution.py');
      fs.writeFileSync(file, source, 'utf8');
      execCommand = runtime.bin;
      execArgs = ['-I', file];
    } else if (lang === 'javascript') {
      const file = path.join(workDir, 'solution.js');
      fs.writeFileSync(file, source, 'utf8');
      execCommand = runtime.bin;
      execArgs = [
        '--permission',
        `--allow-fs-read=${workDir}`,
        `--max-old-space-size=${Math.min(256, Math.max(64, memoryLimitMb))}`,
        file,
      ];
    } else if (lang === 'c' || lang === 'cpp') {
      const srcFile = path.join(workDir, lang === 'c' ? 'solution.c' : 'solution.cpp');
      const binFile = path.join(workDir, 'solution');
      fs.writeFileSync(srcFile, source, 'utf8');
      const compileArgs =
        lang === 'c'
          ? ['-O2', '-std=c11', srcFile, '-lm', '-o', binFile]
          : ['-O2', '-std=c++17', srcFile, '-o', binFile];
      const comp = await runSubprocess({
        command: runtime.bin,
        args: compileArgs,
        cwd: workDir,
        input: '',
        timeoutMs: COMPILE_TIMEOUT_MS,
      });
      if (comp.timedOut || comp.exitCode !== 0) {
        return {
          status: 'Compilation Error',
          passedCases: 0,
          totalCases: testCases.length,
          executionTimeMs: comp.elapsedMs,
          stdoutPreview: '',
          stderrPreview: sanitizeStderr(comp.stderr || 'Compilation failed.', workDir),
          results: [],
        };
      }
      execCommand = '/bin/sh';
      execArgs = ['-c', 'ulimit -t 3 -f 1024 >/dev/null 2>&1 || true; exec "$1"', '_', binFile];
    } else if (lang === 'java') {
      const srcFile = path.join(workDir, 'Main.java');
      fs.writeFileSync(srcFile, source, 'utf8');
      const comp = await runSubprocess({
        command: 'javac',
        args: [srcFile],
        cwd: workDir,
        input: '',
        timeoutMs: COMPILE_TIMEOUT_MS,
      });
      if (comp.timedOut || comp.exitCode !== 0) {
        return {
          status: 'Compilation Error',
          passedCases: 0,
          totalCases: testCases.length,
          executionTimeMs: comp.elapsedMs,
          stdoutPreview: '',
          stderrPreview: sanitizeStderr(comp.stderr || 'Java compilation failed.', workDir),
          results: [],
        };
      }
      execCommand = 'java';
      execArgs = [`-Xmx${Math.min(256, Math.max(64, memoryLimitMb))}m`, '-cp', workDir, 'Main'];
    }

    const results = [];
    let passedCases = 0;
    let totalTimeMs = 0;
    let overallStatus = 'Accepted';
    let firstStderr = '';

    for (let i = 0; i < testCases.length; i++) {
      const tc = testCases[i];
      const run = await runSubprocess({
        command: execCommand,
        args: execArgs,
        cwd: workDir,
        input: tc.input,
        timeoutMs: Math.min(5000, Math.max(500, timeLimitMs)),
      });
      totalTimeMs += run.elapsedMs;
      const cleanStderr = sanitizeStderr(run.stderr, workDir);

      if (run.timedOut) {
        if (overallStatus === 'Accepted') overallStatus = 'Time Limit Exceeded';
        results.push({
          caseNumber: i + 1,
          isHidden: Boolean(tc.isHidden),
          passed: false,
          status: 'Time Limit Exceeded',
          executionTimeMs: run.elapsedMs,
          actualOutput: '',
          expectedOutput: tc.isHidden ? '' : tc.expectedOutput,
          stderr: 'Time limit exceeded.',
        });
        continue;
      }

      if (run.exitCode !== 0) {
        if (overallStatus === 'Accepted') overallStatus = 'Runtime Error';
        if (!firstStderr) firstStderr = cleanStderr;
        results.push({
          caseNumber: i + 1,
          isHidden: Boolean(tc.isHidden),
          passed: false,
          status: 'Runtime Error',
          executionTimeMs: run.elapsedMs,
          actualOutput: tc.isHidden ? '' : run.stdout.slice(0, 2000),
          expectedOutput: tc.isHidden ? '' : tc.expectedOutput,
          stderr: tc.isHidden ? 'Runtime error on hidden test case.' : cleanStderr,
        });
        continue;
      }

      const passed = tc.isCustom
        ? true
        : normalizeOutput(run.stdout) === normalizeOutput(tc.expectedOutput);

      if (passed) {
        passedCases++;
      } else if (overallStatus === 'Accepted') {
        overallStatus = 'Wrong Answer';
      }

      results.push({
        caseNumber: i + 1,
        isHidden: Boolean(tc.isHidden),
        passed,
        status: tc.isCustom ? 'Executed' : passed ? 'Passed' : 'Wrong Answer',
        executionTimeMs: run.elapsedMs,
        actualOutput: tc.isHidden ? '' : run.stdout.slice(0, 4000),
        expectedOutput: tc.isHidden ? '' : tc.expectedOutput,
        stderr: tc.isHidden ? '' : cleanStderr,
      });
    }

    return {
      status: testCases[0]?.isCustom && overallStatus === 'Accepted' ? 'Executed' : overallStatus,
      passedCases,
      totalCases: testCases.length,
      executionTimeMs: totalTimeMs,
      stdoutPreview: results[0]?.actualOutput || '',
      stderrPreview: firstStderr,
      results,
    };
  } finally {
    try {
      fs.rmSync(workDir, { recursive: true, force: true });
    } catch {
      // ignore temp cleanup failure
    }
  }
}
