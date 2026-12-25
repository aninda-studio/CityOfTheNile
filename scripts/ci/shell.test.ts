// SPDX-License-Identifier: GPL-3.0-or-later
// Holds the Android shell and the build to what the game promises: nothing leaves the device, no way
// out to the browser, and a release key that only builds of the default branch can use.
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const MAIN = 'android/app/src/main';
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');
const readXml = (path: string) => read(path).replace(/<!--[\s\S]*?-->/g, '');

/** Every kind of folder Android's backup knows; one that is not excluded is copied. */
const DOMAINS = ['root', 'file', 'database', 'sharedpref', 'external'].flatMap((d) =>
  d === 'external' ? [d] : [d, `device_${d}`],
);
const SAVES = 'app_webview/Default/Local Storage/';

function rules(xml: string, tag: 'include' | 'exclude'): Record<string, string>[] {
  return [...xml.matchAll(new RegExp(`<${tag}\\s([^>]*?)/>`, 'g'))].map((m) =>
    Object.fromEntries([...m[1]!.matchAll(/(\w+)="([^"]*)"/g)].map((a) => [a[1]!, a[2]!])),
  );
}

function section(xml: string, name: string): string {
  const found = new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(xml);
  expect(
    found,
    `<${name}> must be there: Android reads a missing section as "copy everything"`,
  ).not.toBeNull();
  return found![1]!;
}

function expectNothingCopied(xml: string): void {
  expect(rules(xml, 'include')).toEqual([]);
  const whole = rules(xml, 'exclude').filter((r) => r.path === '.');
  expect(whole.map((r) => r.domain).sort()).toEqual([...DOMAINS].sort());
}

describe('saved games stay on the device', () => {
  it('copies nothing to the cloud on Android 12 and later', () => {
    expectNothingCopied(section(readXml(`${MAIN}/res/xml/data_extraction_rules.xml`), 'cloud-backup'));
  });

  it('carries only the saves and settings from an old phone to a new one', () => {
    const transfer = section(readXml(`${MAIN}/res/xml/data_extraction_rules.xml`), 'device-transfer');
    expect(rules(transfer, 'include')).toEqual([{ domain: 'root', path: SAVES }]);
  });

  it('copies nothing on Android 8, and only between two devices on Android 9 to 11', () => {
    expectNothingCopied(readXml(`${MAIN}/res/xml/backup_rules.xml`));
    expect(rules(readXml(`${MAIN}/res/xml-v28/backup_rules.xml`), 'include')).toEqual([
      { domain: 'root', path: SAVES, requireFlags: 'deviceToDeviceTransfer' },
    ]);
  });
});

describe('the app sends nothing and opens nothing outside itself', () => {
  const manifest = readXml(`${MAIN}/AndroidManifest.xml`);

  it('uses both backup rules files and opts out of the WebView reports', () => {
    expect(manifest).toContain('android:dataExtractionRules="@xml/data_extraction_rules"');
    expect(manifest).toContain('android:fullBackupContent="@xml/backup_rules"');
    expect(manifest).toMatch(
      /<meta-data\s+android:name="android\.webkit\.WebView\.MetricsOptOut"\s+android:value="true"\s*\/>/,
    );
  });

  it('asks for no permission and does not look for other apps', () => {
    const asked = manifest.match(/<uses-permission[^>]*>/g) ?? [];
    for (const line of asked) expect(line).toContain('tools:node="remove"');
    expect(manifest).not.toContain('<queries');
  });

  it('has no way to hand an address to the browser', () => {
    const shell = read(`${MAIN}/java/io/github/anindastudio/civilizationofthenile/MainActivity.kt`);
    expect(shell).not.toMatch(/startActivity\(|ACTION_VIEW|openExternal/);
    expect(shell).toMatch(/shouldOverrideUrlLoading[\s\S]{0,300}return request\.url\.host != APP_HOST/);
  });
});

describe('the workflow', () => {
  const ci = read('.github/workflows/ci.yml');

  it('pins every action that is not from GitHub itself to a commit id', () => {
    const used = [...ci.matchAll(/uses:\s*(\S+)/g)].map((m) => m[1]!);
    const others = used.filter((u) => !u.startsWith('actions/'));
    expect(others.length).toBeGreaterThan(0);
    for (const action of others) expect(action).toMatch(/@[0-9a-f]{40}$/);
  });

  it('lets only the default branch use the release key', () => {
    expect(ci).toMatch(
      /SIGN_RELEASE: \$\{\{ github\.ref == format\('refs\/heads\/\{0\}', github\.event\.repository\.default_branch\) && /,
    );
    const prepare = /- name: Prepare release signing\n\s+if: (.*)\n/.exec(ci);
    expect(prepare?.[1]).toBe("env.SIGN_RELEASE == 'true'");
    for (const line of ci
      .split('\n')
      .filter((l) => /secrets\.NILE_KEY_|secrets\.NILE_KEYSTORE_PASSWORD/.test(l)))
      expect(line).toContain("env.SIGN_RELEASE == 'true' && ");
  });

  it('does not hide a failed job', () => {
    expect(ci).not.toContain('continue-on-error');
    expect(ci).toContain("if: needs.pages-check.outputs.enabled == 'true'");
  });
});

describe('Android libraries', () => {
  it('are checked against recorded checksums, with no exceptions', () => {
    const xml = readXml('android/gradle/verification-metadata.xml');
    expect(xml).toContain('<verify-metadata>true</verify-metadata>');
    expect(xml).not.toMatch(/<trusted-artifacts>|<ignored-keys>/);
    const versions = read('android/gradle/libs.versions.toml');
    for (const name of ['activity', 'core', 'webkit']) {
      const version = new RegExp(`^androidx-${name} = "(.+)"$`, 'm').exec(versions)?.[1];
      expect(xml).toContain(`<component group="androidx.${name}" name="${name}" version="${version}">`);
    }
  });
});

describe('check-apk.sh', () => {
  let sdk: string;
  const GOOD = "package: name='x'\nminSdkVersion:'26'";
  const TEMPORARY = 'V2 Signer: certificate DN: C=US, O=Android, CN=Android Debug';
  const RELEASE = 'V2 Signer: certificate DN: CN=Somebody Else';

  beforeEach(() => {
    sdk = mkdtempSync(join(tmpdir(), 'nile-sdk-'));
    mkdirSync(join(sdk, 'build-tools/1.0.0'), { recursive: true });
    writeFileSync(join(sdk, 'app.apk'), 'apk');
  });
  afterEach(() => rmSync(sdk, { recursive: true, force: true }));

  /** Runs the script with stand-ins for Android's tools that print the given answers. */
  function check(badging: string, certs: string, env: Record<string, string> = {}) {
    const tool = (path: string, text: string) => {
      writeFileSync(join(sdk, path), `#!/bin/sh\ncat <<'END'\n${text}\nEND\n`);
      chmodSync(join(sdk, path), 0o755);
    };
    tool('build-tools/1.0.0/aapt2', badging);
    tool('build-tools/1.0.0/apksigner', certs);
    tool('unzip', 'assets/www/index.html');
    const output = join(sdk, 'output.txt');
    const run = spawnSync('bash', [join(ROOT, 'scripts/ci/check-apk.sh'), join(sdk, 'app.apk')], {
      encoding: 'utf8',
      env: { PATH: `${sdk}:${process.env.PATH}`, ANDROID_HOME: sdk, GITHUB_OUTPUT: output, ...env },
    });
    return {
      status: run.status,
      text: run.stdout,
      output: existsSync(output) ? readFileSync(output, 'utf8') : '',
    };
  }

  it('says which kind of key signed the package', () => {
    expect(check(GOOD, TEMPORARY)).toMatchObject({ status: 0, output: 'signed_with=temporary\n' });
    rmSync(join(sdk, 'output.txt'));
    expect(check(GOOD, RELEASE, { EXPECT_RELEASE_KEY: 'true' })).toMatchObject({
      status: 0,
      output: 'signed_with=release\n',
    });
  });

  it('refuses a debuggable package, one that asks for a permission and one signed by the wrong key', () => {
    const debuggable = check(`${GOOD}\napplication-debuggable`, RELEASE);
    expect(debuggable.status).toBe(1);
    expect(debuggable.text).toContain('debuggable');
    expect(check(`${GOOD}\nuses-permission: name='a.b'`, RELEASE).status).toBe(1);
    expect(check(GOOD, TEMPORARY, { EXPECT_RELEASE_KEY: 'true' }).status).toBe(1);
  });
});
