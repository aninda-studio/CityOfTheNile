// SPDX-License-Identifier: GPL-3.0-or-later
// A numbered release goes out only when the changelog speaks of it and it has not gone out before.
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const NOT_FOUND = { code: 1, says: 'release not found' };
const PUBLISHED = { code: 0, says: '' };

const CHANGELOG = `# Changes

## 1.2.0 (3 March 2027)

- A new valley.

### Put right

- A dike keeps its shape.

## 1.1.0 (1 February 2027)

- Older things.
`;

describe('release-notes.sh', () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'nile-release-'));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  /** Runs the script in a folder of its own, with a stand-in for GitHub's tool that gives one answer. */
  function ask(version: string, changelog: string | null, gh: { code: number; says: string }) {
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ version }));
    if (changelog !== null) writeFileSync(join(dir, 'CHANGELOG.md'), changelog);
    writeFileSync(join(dir, 'gh'), `#!/bin/sh\necho "${gh.says}" >&2\nexit ${gh.code}\n`);
    chmodSync(join(dir, 'gh'), 0o755);
    const output = join(dir, 'output.txt');
    const run = spawnSync('bash', [join(ROOT, 'scripts/ci/release-notes.sh'), 'notes.md'], {
      cwd: dir,
      encoding: 'utf8',
      env: { PATH: `${dir}:${process.env.PATH}`, GITHUB_OUTPUT: output },
    });
    const text = (path: string) => (existsSync(path) ? readFileSync(path, 'utf8') : '');
    return { status: run.status, says: run.stdout, output: text(output), notes: text(join(dir, 'notes.md')) };
  }

  it('publishes a version that the changelog describes and GitHub does not have', () => {
    const answer = ask('1.2.0', CHANGELOG, NOT_FOUND);
    expect(answer).toMatchObject({ status: 0, output: 'publish=true\nversion=1.2.0\n' });
    expect(answer.notes.startsWith('- A new valley.')).toBe(true);
    expect(answer.notes).toContain('- A dike keeps its shape.');
    expect(answer.notes).toContain('**Which file to take**');
    expect(answer.notes).not.toContain('Older things');
  });

  it('publishes nothing twice', () => {
    expect(ask('1.2.0', CHANGELOG, PUBLISHED).output).toBe('publish=false\nversion=1.2.0\n');
  });

  it('publishes nothing that the changelog does not speak of', () => {
    expect(ask('1.2.0', null, NOT_FOUND).output, 'no changelog at all').toContain('publish=false');
    rmSync(join(dir, 'output.txt'));
    expect(ask('1.3.0', CHANGELOG, NOT_FOUND).output).toBe('publish=false\nversion=1.3.0\n');
    rmSync(join(dir, 'output.txt'));
    expect(ask('1.2', CHANGELOG, NOT_FOUND).output, 'half a number').toBe('publish=false\nversion=1.2\n');
  });

  it('fails, and does not guess, when GitHub gives another answer', () => {
    const answer = ask('1.2.0', CHANGELOG, { code: 1, says: 'HTTP 500: server error' });
    expect(answer.status).toBe(1);
    expect(answer.output).toBe('');
  });
});

describe('the release job', () => {
  const ci = readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8');
  const jobOf = (name: string) =>
    new RegExp(`\\n {2}${name}:\\n([\\s\\S]*?)(?:\\n {2}[a-z-]+:\\n|$)`).exec(ci)?.[1] ?? '';
  const job = jobOf('release');

  it('waits for every check on every system, and runs on the default branch alone', () => {
    expect(job).toContain('needs: [web, unit, browser, engines, desktop, android, emulator]');
    expect(job).toContain('github.ref_name == github.event.repository.default_branch');
    expect(job).not.toContain('always()');
  });

  it('is not the only one to wait: no build reaches players before the tests have passed', () => {
    const preview = jobOf('preview');
    expect(preview, 'a run that was stopped publishes nothing').toContain('!cancelled() &&');
    expect(preview).not.toContain('always()');
    expect(preview).toContain('needs: [web, unit, browser, engines, desktop, android, emulator]');
    // This job looks at the results itself, because it may go on without some of the others.
    for (const name of ['unit', 'browser', 'android'])
      expect(preview).toContain(`&& needs.${name}.result == 'success'`);
    const pages = jobOf('pages');
    // On an iPhone the web version is the only one, so Safari's engine has its say.
    expect(pages).toContain('needs: [web, unit, browser, engines, pages-check]');
    const ask = jobOf('pages-check');
    expect(ask).toContain("github.event_name != 'pull_request'");
    expect(ask).toContain('github.ref_name == github.event.repository.default_branch');
    expect(pages).not.toContain('always()');
  });
});
