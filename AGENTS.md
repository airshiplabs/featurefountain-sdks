# Feature Fountain browser SDK

Use Node.js 24 and pnpm 11.24.0. From the repository root, run

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm check
```

The check runs formatting, type-aware lint, TypeScript, protocol fixtures, the build, unit tests and Playwright.
Keep direct dependencies pinned and commit `pnpm-lock.yaml` with manifest changes.

- Keep the public exports in `package.json` compatible. See [INSTALL.md](INSTALL.md) for integration examples.
- Keep the hosted form and `src/protocol.ts` in sync. Validate the sender window and origin before accepting messages. Update shared vectors and their checksum together when the contract changes.
- Build the browser bundle from source. Leave generated files out of Git.
- Keep authored files within 20,000 bytes. Use only synthetic data in tests. Report security issues privately via [SECURITY.md](SECURITY.md).
