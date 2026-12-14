/**
 * Fails a release PR that would publish an unstable package against unreleased workspace code.
 *
 * Usage: `node build/scripts/check-unstable-release.mjs [--base <ref>]`
 *
 * Unstable packages are the release-please packages outside the `linked-versions` group, versioned on their own
 * prerelease line (such as `@videojs/react-native`). They can release while the 10.x group doesn't. `pnpm publish`
 * turns their `workspace:` dependencies into each dependency's last released version, so a dependency with unreleased
 * changes would ship code the published package can't reach. Releasable commits put the group in the same release PR;
 * this catches the rest, such as a `chore:` or `test:` commit that also edits source.
 *
 * Run it from a checkout of the release PR branch. `--base` is the ref holding the manifest of the last release
 * (default `origin/main`); a package is releasing when its manifest version differs from that one.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const root = resolve(import.meta.dirname, '../..');
const CONFIG_PATH = '.github/release-please/release-please-config.json';
const MANIFEST_PATH = '.github/release-please/.release-please-manifest.json';

/** Changes under these paths don't reach the published package's runtime. */
const IGNORED_PATHSPECS = ['**/tests/**', '**/*.test.*', '**/CHANGELOG.md'];

const { values } = parseArgs({ options: { base: { type: 'string', default: 'origin/main' } } });

const config = readJson(CONFIG_PATH);
const headManifest = readJson(MANIFEST_PATH);
const baseManifest = JSON.parse(git('show', `${values.base}:${MANIFEST_PATH}`));

const linked = new Set(config.plugins.find((plugin) => plugin.type === 'linked-versions')?.components ?? []);
const pathsByComponent = new Map(Object.entries(config.packages).map(([path, { component }]) => [component, path]));
const isReleasing = (path) => headManifest[path] !== baseManifest[path];

const problems = [];

for (const [path, { component }] of Object.entries(config.packages)) {
  if (linked.has(component) || !isReleasing(path)) continue;

  const pkg = readJson(join(path, 'package.json'));
  const workspaceDependencies = Object.entries({ ...pkg.dependencies, ...pkg.peerDependencies })
    .filter(([, spec]) => spec.startsWith('workspace:'))
    .map(([name]) => name);

  for (const dependency of workspaceDependencies) {
    const dependencyPath = pathsByComponent.get(dependency);
    // Not released on its own (private), or releasing in this PR alongside the package.
    if (!dependencyPath || isReleasing(dependencyPath)) continue;

    const tag = `${dependency}@${baseManifest[dependencyPath]}`;
    const changed = git(
      'diff',
      '--name-only',
      tag,
      'HEAD',
      '--',
      dependencyPath,
      ...IGNORED_PATHSPECS.map((pattern) => `:(glob,exclude)${dependencyPath}/${pattern}`)
    )
      .split('\n')
      .filter(Boolean);

    if (changed.length > 0) problems.push({ component, dependency, tag, changed });
  }
}

if (problems.length === 0) {
  console.log('Every unstable package in this release depends only on released workspace code.');
  process.exit(0);
}

const report = [
  '## Unreleased workspace dependencies',
  '',
  ...problems.flatMap(({ component, dependency, tag, changed }) => [
    `\`${component}\` is releasing, but \`${dependency}\` has unreleased changes since \`${tag}\` and isn't in this release:`,
    '',
    ...changed.map((file) => `- \`${file}\``),
    '',
  ]),
  `Land a releasable commit (\`fix:\`, \`feat:\`, \`perf:\`, or \`refactor:\`) that touches the dependency, so the 10.x group releases in this PR too.`,
].join('\n');

console.error(report);

if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`);

process.exit(1);

function readJson(path) {
  return JSON.parse(readFileSync(join(root, path), 'utf8'));
}

function git(...args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8' });
}
