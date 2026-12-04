# React Native docs scaffold

- **Owner:** the author of videojs/video.js#9848
- **Status:** active; alpha scaffold, held open until the React Native project settles
- **Branch / PR:** `claude/epic-mayer-x0edl0`, videojs/video.js#9848
- **Next step:** keep the React Native docs true as `packages/react-native` changes on `main` (procedure below)

Delete this file before merge. Mechanics live in `site/AGENTS.md` ("React Native (alpha scaffold)") and the "Add a
React Native page" recipe in `site/src/content/docs/writing-style/write-guides.mdx`; this file holds only how we have
been working.

## How we write these docs

- **Source is the only authority.** Every claim about React Native comes from reading `packages/react-native` and
  `apps/react-native` as they are now. Never write from the web docs, from memory, or from an earlier version of a page.
- **Say how you know.** Nothing here runs on a device. Behaviour read from native code but not observed is worded as
  such ("will likely", "inferred from"). Untested is "untested", not "unsupported".
- **Do not overpromise.** Document what the code does today, including the awkward parts (a prop that replaces an
  internal handler, a message that can be empty). No roadmap promises; 1:1 parity with web is not the expectation.
- **Alpha and unpublished stay visible.** The package is `private` and not on npm. The install page says so first and
  points at the example app until it is published.
- **Samples run as pasted.** Type-check every changed sample against the package. Use the site's Mux demo stream, not
  a placeholder. Include imports and an enclosing component.
- **Less magic.** `frameworks` is explicit on every sidebar entry, sections included. Nothing is inherited or implied.
- **Leave React and HTML alone.** Their Markdown output stays byte-identical unless a change is meant; diff the built
  output to prove it. Any web-facing change is called out by name in the PR description.
- **Write for the reader.** Plain, concrete prose that matches the neighbouring pages. No repeated web-negative
  boilerplate ("has no data attributes…"); say how the React Native thing works instead.
- **Package oddities go to the owner, not into workarounds.** Anything that looks off in `packages/react-native` is
  listed in the PR description's "Things that look off" section for Emily Dixon. Edits inside the package are docs only
  (JSDoc, README): no behaviour, no exported types.
- **Leaving alpha is one checklist.** When something new becomes alpha-only, add it to the list in `site/AGENTS.md`.

## Folding in `main`

1. Merge `origin/main` (never rebase). In `packages/react-native` conflicts, take main's code and keep our JSDoc only
   where it is still true.
2. Read what changed under `packages/react-native` and `apps/react-native`: exports, props, features, peer
   dependencies, platform minimums, the skin's layout.
3. Update every page that the change makes wrong or incomplete, and add pages for new public exports (reference via the
   API docs builder; guides by hand). Re-check the install page's requirements and the package README.
4. Re-check the PR description's "Things that look off" list: remove what main fixed, add what is new.
5. Verify: `pnpm build:packages`, `pnpm build:site` (no "was not found"), `pnpm -F site astro check`,
   `pnpm -F site test`, `pnpm lint`, `pnpm check:workspace`, and the site's `check:api-stability`, `check:anchors`,
   `check:link-analytics`.
6. Update the PR description: merged-through commit, page counts, web-facing changes, test counts.
