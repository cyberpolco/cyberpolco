<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Version number

It is worked out from commit labels: `feat!:` raises the first number, `feat:` the middle one, `fix:` the last one, `chore:` none. A git hook reads each change and adds the label, so write commit messages without one, and never edit the version by hand or skip the hooks with `--no-verify`. If hooks aren't active, run `npm run prepare`.
