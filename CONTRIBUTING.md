# Contributor Guide

First off, thank you for taking the time to contribute to **Video.js 10** ❤️
Your input helps shape the next generation of open web media players.

Video.js is a free and open source library. Contributions and project decisions are overseen by the
[Video.js Technical Steering Committee (TSC)][vjs-gov].

[vjs-gov]: https://github.com/videojs/admin/blob/main/GOVERNANCE.md

> [!IMPORTANT]
> **We don't accept pull requests from outside the core team.** Pull requests from anyone who isn't a
> maintainer or collaborator are closed. Your bug reports, ideas, and feedback still decide what we
> build. [Read why we made this change][vjs-closing-prs].

> [!NOTE]
> Contributing to Video.js 8? It now lives in [videojs/videojs-v8](https://github.com/videojs/videojs-v8). Please open v8 issues and pull requests there.

## 💬 Getting in touch

- **Bugs:** [open an issue][vjs-issue-choose]. A minimal reproduction (a CodeSandbox, StackBlitz, or small repo) gets a bug fixed fastest.
- **Ideas, proposals, and questions:** start a thread in [GitHub Discussions][vjs-gh-discussions].
- **Chat:** join us on [Discord][vjs-discord].
- **Security vulnerabilities:** [report them privately][vjs-security], not in a public issue.

### Sharing code without a pull request

Sometimes code is the clearest way to describe a problem. If you've fixed something for yourself,
link it from the issue:

- a branch or commit on your fork,
- a patch file, such as one made with [`pnpm patch`](https://pnpm.io/cli/patch), or
- a sandbox that shows the fix working.

We won't merge it, but it shows us exactly what you needed, and we'll often use it as a starting point.

### Using a coding agent

Agents are welcome to report problems too. Have yours open an issue rather than a pull request,
include a reproduction, and say in the issue that an agent wrote it.

### Collaborators

If we're working with you on something specific, we'll add you as a collaborator so you can open
pull requests directly. Ask us in an issue, discussion, or on Discord.

## 🎒 Working on the code

This section is for maintainers and collaborators, and for anyone who wants to run the project
locally, debug a problem, or keep a fork.

Video.js 10 is set up a monorepo using [`pnpm` workspaces](https://pnpm.io/workspaces). As such, most scripts run will be done from the project/workspace root. Unless otherwise specified, assume commands and similar should be run from the root directory.

> [!TIP]
> This repo includes tooling for AI-assisted development. See [Using AI](#using-ai).

### Getting Your Machine Ready

You’ll need the following installed:

- [Node.js](https://nodejs.org/en/download) (≥ 22.22.0)
- [Git](https://git-scm.com/downloads)
- [PNPM](https://pnpm.io/installation) (≥ 12.3.4)
- [mise](https://mise.jdx.dev), or [NVM](https://github.com/nvm-sh/nvm)
- [Claude Code](https://docs.anthropic.com/en/docs/claude-code) (optional, for AI-assisted development)

> [!TIP]
> PNPM will automatically use the correct Node version when running scripts.
> If you prefer NVM: after installing it, simply run `nvm use` in the repo root. NVM keeps global
> packages per Node version, so after switching to a new version reinstall pnpm at the version
> `package.json`'s `packageManager` names: `npm i -g pnpm@<version>`.
> If you prefer mise: see [Using mise](#-using-mise-optional) — it manages pnpm for you too.

### ⬇️ Fork & Clone

1. [Fork on GitHub][vjs-gh].
2. Clone your fork locally and set up upstream tracking:

```sh
git clone https://github.com/{your-github-username}/video.js.git
cd video.js

git remote add upstream git@github.com:videojs/video.js.git
git fetch upstream
git branch --set-upstream-to=upstream/main main
```

To update your local main branch later:

```sh
git fetch upstream
git checkout main
git pull upstream main
```

### ⚙️ Setup

```sh
pnpm install
```

This also exposes the checked-in `.agents/skills/` catalog through generated `.claude/skills/` and `.opencode/skills/` directory aliases. `AGENTS.md` is the canonical project guide; Claude's `CLAUDE.md` imports it.

> [!NOTE]
> **Windows users:** Directory aliases use junctions and work without Developer Mode. If alias creation fails, `pnpm install` logs a warning and continues; the checked-in domain folders remain available.

Then build all workspace packages:

```sh
pnpm build:packages
```

> ℹ️ **VS Code Users:** the project may suggest extensions to enhance the developer
> experience.
> If imports like `react` are not resolving, set your TS version to the workspace one:
> `CMD/CTRL + Shift + P` → `TypeScript: Select TypeScript Version` → _Use Workspace Version_.

### 🧰 Using mise (optional)

[mise](https://mise.jdx.dev) is an alternative to Volta/NVM that manages **both** Node and pnpm from the checked-in [`mise.toml`](./mise.toml).

```sh
mise trust        # once per clone; mise only reads configs you've trusted
mise install      # provisions Node (from .nvmrc) and pnpm
mise run setup    # pnpm install + pnpm build:packages
```

`mise.toml` also puts the workspace's `node_modules/.bin` on `PATH`, so `biome`, `turbo`, and `tsgo` can be run directly rather than through `pnpm exec`.

Everything else stays as documented below: use the `pnpm` scripts, not mise tasks. Personal additions, such as extra tools, environment variables, belong in a gitignored `mise.local.toml` or `.env.local` and not in the shared config.

One exception: `apps/react-native` has its own `mise.toml` for the native toolchains (JDK, Ruby, CocoaPods), and there mise is not optional. See [its README](./apps/react-native/README.md#prerequisites).

### 🏗 Building & Development

To run the workspace in development mode:

```sh
pnpm dev
```

This will run the entire workspace in developer mode, meaning all applications (examples and website) will also be started on their respective ports.

`pnpm dev` and `pnpm dev:packages` prepare package outputs, then watch development JavaScript and CSS only to reduce memory use. Restart either task or run `pnpm build:packages` to refresh type declarations and production outputs. Use Ctrl+C to stop the servers and watchers; interactive watcher shortcuts are disabled.

```sh
pnpm dev:site       # just the documentation site
pnpm dev:packages   # just the library packages (no apps)
pnpm dev:sandbox    # just the sandbox playground
```

See [Manual Testing with the Sandbox](#-manual-testing-with-the-sandbox) for how to use the sandbox to exercise player changes in the browser.

Sometimes you may want to do (non-dev) builds, say, to validate the full build process or evaluate production artifacts.

```sh
pnpm build:packages
```

To build the sandbox (and its package dependencies):

```sh
pnpm build:sandbox
```

To build all workspace packages and applications:

```sh
pnpm build
```

### 🧹 Style & Linting

We use [Vite+](https://viteplus.dev/) with Oxlint and Oxfmt for linting and formatting. Between IDE integration, pre-commit hooks, and manual CLI fixes, many issues should get caught automatically.

To ensure your code follows our lint rules with:

```sh
pnpm lint                    # check the whole workspace
pnpm lint:fix                # check and auto-fix the whole workspace
pnpm lint:fix:file <file>    # check and auto-fix a single file
```

Vite+ pre-commit hooks automatically check and fix staged files.

### 🔎 Typechecking

We use TypeScript project references for fast, incremental typechecking across the workspace:

```sh
pnpm typecheck
```

> [!TIP]
> Typecheck runs against built `.d.ts` files. If you add or change exported types in a package, run `pnpm -F <pkg> build` first so the new declarations are emitted before typechecking.

### 🧪 Testing

We use [Vitest](https://vitest.dev) for unit testing.

```sh
pnpm test                    # all package tests
pnpm -F core test            # just core package
pnpm -F core test:watch      # watch core package
```

#### E2E Tests

We use [Playwright](https://playwright.dev) for end-to-end testing. The E2E tests live in `apps/e2e/` and run against a Vite-based test app that hosts the player in multiple configurations (HTML, React, editable skin layouts, CDN bundles).

Playwright browsers and system dependencies are installed automatically during `pnpm install`. On Linux without sudo, browsers will install but system deps will be skipped with a note. If e2e tests fail due to missing system dependencies, install them manually:

```sh
sudo pnpm test:e2e:install
```

**Running tests:**

```sh
pnpm test:e2e                    # player (Chromium, WebKit, Firefox), skin parity and sandbox (Chromium)
pnpm test:e2e:vite               # player only (Chromium, WebKit, Firefox)
```

**Visual snapshot tests** verify that skin CSS and layout aren't broken. If a snapshot test fails, it means the rendered skin looks different from the baseline. This could mean:

1. **You intentionally changed the skin** — update the baselines:
   ```sh
   pnpm test:e2e:update
   ```
   Review the updated PNGs in `apps/e2e/suites/player/tests/visual/` to confirm they look correct, then commit them.

2. **You didn't intend to change the skin** — the failure caught a real regression. Inspect the diff in the Playwright HTML report:
   ```sh
   pnpm --dir apps/e2e report playwright-report/player
   ```
   For the other suites, replace `player` with `skin-parity` or `sandbox`.

   The report shows expected vs. actual vs. diff images side-by-side.

> [!TIP]
> Snapshot baselines are checked into git. When you update them, review the PNG diffs in your PR to make sure the visual changes are intentional.

### 🏖 Manual Testing with the Sandbox

The sandbox (`apps/sandbox/`) is a Vite playground for manually exercising player changes in a browser. The root URL renders an interactive shell — a navbar with dropdowns for platform, preset, skin, styling, and source — that previews the selected combination in an iframe. One-off templates outside the main matrix are reachable by navigating directly to `/<template-name>/`. See `apps/sandbox/templates/` for the full list.

```sh
pnpm dev:sandbox                 # sandbox + workspace package watch
pnpm dev                         # also runs the docs site
```

Sandbox code lives in two parallel directories:

- **`apps/sandbox/templates/`** — source of truth, checked into git.
- **`apps/sandbox/src/`** — your scratch copy, fully gitignored.

On `pnpm dev:sandbox`, `setup.ts` copies any file from `templates/` that doesn't already exist in `src/`. Existing files in `src/` are never overwritten, so your local changes persist across restarts.

> [!IMPORTANT]
> Because `src/` is gitignored, edits you make there will not appear in `git status`. When you want to promote a sandbox change into the repo, run `pnpm -F @videojs/sandbox sync` — it shows a diff of every changed file and prompts before copying `src/` → `templates/`. To throw away local edits and restore from templates, run `pnpm -F @videojs/sandbox reset`.

See [`apps/sandbox/README.md`](./apps/sandbox/README.md) for the full model, including the `app/` shell, the `@app/*` alias for shared code, and how to add a new sandbox entry point.

### 🚚 Preview Releases

Pull requests and commits on `main` publish an installable preview of the public packages to [pkg.pr.new][pkg-pr-new] — nothing is published to npm. A bot comment on the PR lists the install commands, and the same URLs work by commit SHA:

```sh
pnpm add https://pkg.pr.new/@videojs/html@<pr-number-or-sha>
```

Use this to try a change in a real project before it is released. Previews are versioned `0.0.0-preview-<sha>` so they can never satisfy a semver range for a real release, and they ship without the bundled markdown docs that real releases include.

Because a preview is an installable artifact carrying the Video.js name, it is only published for code someone with repository access pushed or vouched for. Pull requests from a branch in this repo publish automatically; **pull requests from a fork publish only once a maintainer approves them**. The approval has to be written against the pull request's latest commit, so any new commit needs a fresh approval before it is published.

### 🚀 Releases

This section is for maintainers. Releases run from [`.github/workflows/cd.yml`](./.github/workflows/cd.yml) in the `production` environment:

1. [release-please][release-please] keeps a release PR open on `main`, built from conventional commits. Merging it tags the release.
2. The same run builds the packages, CDN bundles, and site, then publishes every public package under `packages/` to npm. Stable versions go to `latest`; prereleases go to `next`.
3. It attaches the CDN archive to the `@videojs/cdn` GitHub release and updates the `site/v10` branch.

#### Unstable packages

Unstable packages are long-running projects that aren't ready for the linked 10.x versions, such as `@videojs/react-native`. Each one is versioned on its own prerelease line (for example `0.1.0-alpha.1`): it releases when its own commits call for it, and with every 10.x release it depends on. The `release-unstable` job in `cd.yml` publishes each released unstable package to the `latest` dist-tag, so a plain install gets its newest prerelease, after the 10.x publish when both release together.

To add one, register it in the release-please config's `packages` with `versioning: prerelease` and a `prerelease-type`, leave it out of the `linked-versions` group, and list it in `UNSTABLE_PACKAGES` in `build/scripts/check-workspace.mjs`. Set `release-as` for its first version and remove it once that release ships.

`pnpm publish` turns an unstable package's `workspace:` dependencies into their last released versions. The release PR's **unstable package dependencies** status fails if one of those dependencies has unreleased changes that aren't in the release; its workflow summary lists the files. Land a `fix:`, `feat:`, `perf:`, or `refactor:` commit that touches the dependency so the 10.x group releases in the same PR.

#### npm trusted publishing

The publish step authenticates with [npm trusted publishing][npm-trusted-publishing] (OIDC); there is no npm token. Every public package needs a GitHub Actions trusted publisher for repository `videojs/video.js`, workflow `cd.yml`, environment `production`, with publish permission. If the Publish step logs `ERR_PNPM_AUTH_TOKEN_EXCHANGE ... (status code 404)` and then fails with `404 Not Found`, that package's trusted publisher is missing, expired, or doesn't match.

Each public package's **Publishing access** should be "Require two-factor authentication and disallow tokens", which npm [recommends][npm-trusted-publishing-access] alongside trusted publishing: OIDC publishes keep working, and long-lived tokens can't publish. Set it once a new package has its trusted publisher, either under the package's **Settings** on npmjs.com or with `npm access set mfa=publish <package>`. npm asks for 2FA on each change.

To add or repair trusted publishers, log in with an npm account that has 2FA and write access to the packages, then run:

```sh
npm login
pnpm release:trust --dry-run   # show each package's current trusted publisher
pnpm release:trust             # add missing ones and replace mismatched ones
```

npm asks for 2FA to read trusted publishers as well as change them, so `--dry-run` prompts too. When npm's website offers "skip two-factor authentication for the next 5 minutes", tick it to get through the batch. Pass package names to limit the run, and add `--force` to replace configurations that look correct but are still rejected. The script only replaces trusted publishers for `cd.yml`; publishers for other workflows, such as the Video.js 8 release, are left alone.

> [!IMPORTANT]
> npm can't attach a trusted publisher to a package that doesn't exist yet. When you add a new public package, run `pnpm release:trust` before merging the release PR that first includes it. The script publishes a deprecated `0.0.0-placeholder` version to claim the name, and the release then publishes the real version over `latest`.
>
> The release PR's **npm trusted publishing** status fails while any public package isn't on npm, and its workflow summary lists the command to run. Once you've run it, re-run the failed `trusted-publishing` job in the Release PR workflow. The check can't read trusted publisher settings (that needs npm 2FA), so it doesn't catch expired or mismatched ones; `pnpm release:trust --dry-run` does.

#### Recovering a failed publish

If publishing fails after release-please has tagged the release, fix the cause, then run the Deployment workflow from `main` with the released version:

```sh
gh workflow run cd.yml --ref main -f recover_version=<version>
```

`pnpm publish` skips versions already on npm, so a partial publish resumes where it stopped. Recovery only accepts the current release, and it refuses to run once `packages/` or `site/` have changed on `main` since the tag. In that case, ship the fix in the next release instead.

### ✅ Workspace Consistency

Before opening a PR, run the workspace consistency check to catch common mistakes (CI coverage, scope mismatches, broken define imports, etc.):

```sh
pnpm check:workspace
```

### 📦 Dependencies

To add a dependency to a specific package, you can use [`pnpm` filtering][pnpm-filtering] from the workspace root:

```sh
pnpm -F <scope> add <package>
# Example:
pnpm -F react add @floating-ui/react-dom
```

To upgrade a dependency across all packages:

```sh
pnpm up <package>@<version> -r
```

> [!CAUTION]
> We try to be very intentional with any dependencies we add to this project. This is true of both developer/tooling dependencies and especially package-level (source) dependencies. If you find yourself needing to add a dependency, we strongly encourage you to check in with the core maintainers before proceeding to avoid wasted time and effort for everyone involved (yourself included!).

[pnpm-filtering]: https://pnpm.io/filtering
[pkg-pr-new]: https://github.com/stackblitz-labs/pkg.pr.new
[release-please]: https://github.com/googleapis/release-please
[npm-trusted-publishing]: https://docs.npmjs.com/trusted-publishers
[npm-trusted-publishing-access]: https://docs.npmjs.com/trusted-publishers#recommended-restrict-token-access-when-using-trusted-publishers

## Using AI

Video.js 10 includes portable tooling for AI-assisted development. Read [`AGENTS.md`](./AGENTS.md) for repo-wide conventions and source routing; Claude Code imports it through [`CLAUDE.md`](./CLAUDE.md).

### Slash Commands

| Command          | Purpose                                           |
| ---------------- | ------------------------------------------------- |
| `/commit-pr`     | Commit changes and create/update a PR             |
| `/review-branch` | Review changes in the current branch              |
| `/investigate-issue <n>` | Analyze an issue and generate a plan       |
| `/create-issue`  | Create a GitHub issue following repo conventions  |
| `/maintain-agent-docs` | Update agent guidance and skills             |
| `/create-skill`  | Scaffold a new skill                              |

### Skills

Focused workflows live as direct children of `.agents/skills/`; host-specific discovery paths are generated aliases. A few of the most-used skills:

| Skill                    | Use When                                                |
| ------------------------ | ------------------------------------------------------- |
| `design-api`             | Designing public APIs and TypeScript contracts          |
| `review-api`             | Auditing API and architecture changes                   |
| `create-html-component`  | Building custom-element UI components                   |
| `create-react-component` | Building React UI components                            |
| `implement-ui-transition`| Implementing UI transition and rendered-presence logic  |
| `review-html-component`  | Reviewing custom-element component architecture         |
| `review-react-component` | Reviewing React component architecture                  |
| `write-html-component-design`  | Writing custom-element component design records    |
| `write-react-component-design` | Writing React component design records             |
| `review-html-component-design` | Reviewing proposed custom-element designs           |
| `review-react-component-design`| Reviewing proposed React component designs           |
| `implement-accessible-ui`| Implementing accessible interaction                     |
| `review-accessibility`   | Auditing accessibility                                  |
| `write-docs`             | Writing guides, READMEs, and JSDoc                      |
| `review-docs`            | Reviewing documentation                                 |
| `write-api-reference`    | Building generated component or utility references      |
| `create-spf-behavior`    | Creating one SPF behavior                               |
| `change-spf-behavior`    | Updating, refactoring, splitting, or merging a behavior |
| `document-spf-feature`   | Maintaining an SPF feature registry entry               |
| `document-spf-use-case`  | Maintaining an SPF use-case composition                 |
| `implement-spf-feature`  | Implementing an SPF feature                             |
| `implement-spf-use-case` | Implementing an SPF use-case composition                |

### Maintaining AI Docs

When your changes introduce new patterns:

- **Repo-wide recurring facts** → Update the nearest `AGENTS.md`
- **Repeatable domain workflows** → Update the relevant skill under `.agents/skills/`
- **Mechanically enforceable rules** → Update code, tests, lint, hooks, or `check:workspace`

## Design Docs and RFCs

We use two types of design documents:

**Design Docs** (`internal/design/`) — Compact records of architecture or feature rationale that cannot be inferred from code and tests. Create one only when a maintainer explicitly requests it. See [`internal/design/README.md`](./internal/design/README.md).

**RFCs** (`rfc/`) — Proposals needing buy-in from others. Write one when the decision affects multiple areas, changes shared API surface, or is hard to reverse. See [`rfc/README.md`](./rfc/README.md).

**Rule of thumb:** If you need someone else's approval, explicitly request an RFC. If you intentionally want durable rationale for a decision you own, explicitly request a Design Doc or decision record.

**Skip both for:** Bug fixes, small contained features, implementation details.

## Creating a Pull Request

> [!NOTE]
> Only maintainers and collaborators can open pull requests. Everyone else, see
> [Getting in touch](#-getting-in-touch).

By submitting a pull request, you agree that your contribution is provided under the
[Apache 2.0 License](./LICENSE) and may be included in future releases. No contributor license agreement (CLA) has ever been required for contributions to Video.js. See the [Developer's Certificate of Origin 1.1](#developers-certificate-of-origin-11).

### Step 1: Verify

Whether you're adding something new, making something better, or fixing a bug, you'll first want to search the [GitHub issues](https://github.com/videojs/video.js/issues) to make sure you're aware of any previous discussion or work. If no issue exists for your change, [submit a new issue][vjs-issue-choose].

### Step 2: Update remote

Before starting work, you want to update your local repository to have all the latest changes from `upstream/main`.

```sh
git fetch upstream
git checkout main
git pull upstream main
```

> [!NOTE]
> If `git pull upstream main` fails, this means either you've committed changes to your local clone of `main` or there was a (rare) change in `upstream/main`'s commit history. In either case, if you simply want to base your local clone off of the latest in `upstream/main`, you can simply run: `git checkout -B main upstream/main` (assuming you've already `fetch`ed). For more on `git checkout -B`, check out the [git docs][git-docs].

[git-docs]: https://git-scm.com/docs/git-checkout#Documentation/git-checkout.txt-gitcheckout-b-Bnew-branchstart-point

### Step 3: Branch

You want to do your work in a separate branch. In general, you want to make sure the branch is based off of the latest in `upstream/main`.

```sh
git checkout -b my-branch
```

One helpful naming convention approximates [conventional commits][conventional-commit-style], e.g.:

- `fix/some-issue`
- `feat/my-media-store-feature`
- `docs/site-docs-for-x`
- `chore/repo-cleanup-task`

### Step 4: Commit

We follow **[conventional commits semantics][conventional-commit-style]** to enable automated releases.

Examples:

- `feat(core): add volume smoothing hook`
- `fix(react): correct prop mapping for picture-in-picture`
- `chore(root): update linting`

> [!TIP]
> Run `git log` (or `git log --oneline`) to check recent examples before committing.

### Step 5: Test

Any code change should come with corresponding test changes. Especially bug fixes.
Tests attached to bug fixes should fail before the change and succeed with it.

Before you open a PR that changes code, run these checks in order:

```sh
pnpm lint && pnpm check:workspace && pnpm build:packages && pnpm typecheck && pnpm test
```

`pnpm test` covers `packages/` only. If you change the site, also run `pnpm exec vp run site#test:ci`. If you change only Markdown files, `pnpm check:workspace` is enough.

Browser tests are separate. See [Testing](#-testing) for more information.

### Step 6: Review Documentation

If your changes introduced new patterns or conventions, check if documentation needs updates:

- **Site docs** — User-facing documentation in `site/`
- **AI docs** — See [Maintaining AI Docs](#maintaining-ai-docs)

### Step 7: Push

When ready, push your branch up to your fork (or upstream if you are a core team member):

```sh
git push --set-upstream origin fix/my-issue
```

Then, open a PR via the green **“Compare & Pull Request”** button. In the description, make sure
you thoroughly describe your changes and [link related issues or discussions][link-pr-issue].

- Keep PRs focused and small when possible.
- Give reviewers time to provide feedback.

[link-pr-issue]: https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue#linking-a-pull-request-to-an-issue-using-a-keyword

### Developer's Certificate of Origin 1.1

By making a contribution to this project, I certify that:

- (a) The contribution was created in whole or in part by me and I
  have the right to submit it under the open source license
  indicated in the file; or

- (b) The contribution is based upon previous work that, to the best
  of my knowledge, is covered under an appropriate open source
  license and I have the right under that license to submit that
  work with modifications, whether created in whole or in part
  by me, under the same open source license (unless I am
  permitted to submit under a different license), as indicated
  in the file; or

- (c) The contribution was provided directly to me by some other
  person who certified (a), (b) or (c) and I have not modified
  it.

- (d) I understand and agree that this project and the contribution
  are public and that a record of the contribution (including all
  personal information I submit with it, including my sign-off) is
  maintained indefinitely and may be redistributed consistent with
  this project or the open source license(s) involved.

## Community

To discuss larger ideas or prototypes, or to help out with ongoing discussions, open a thread in:

- [Discord][vjs-discord]
- [GitHub Discussions][vjs-gh-discussions]

Helping other people in Discussions and Discord, and confirming or adding detail to other people's issues, are some of the most useful contributions you can make.

[vjs-gh]: https://github.com/videojs/video.js
[vjs-issue-choose]: https://github.com/videojs/video.js/issues/new/choose
[vjs-gh-discussions]: https://github.com/videojs/video.js/discussions
[vjs-discord]: https://discord.gg/JBqHh485uF
[vjs-security]: https://github.com/videojs/video.js/security/advisories/new
[vjs-closing-prs]: https://videojs.org/blog/closing-external-pull-requests
[conventional-commit-style]: https://www.conventionalcommits.org/en/v1.0.0/#summary
