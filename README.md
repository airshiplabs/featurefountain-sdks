# Feature Fountain

Feature Fountain helps small software teams collect and prioritize feature requests from their users. This browser SDK adds an accessible feature request button to any web app, so users can share ideas without leaving your product. Learn more at https://featurefountain.ai.

## Install

Paste this into your coding agent:

```text
Install Feature Fountain by following https://github.com/airshiplabs/featurefountain-sdks/blob/main/INSTALL.md
```

<!-- PLACEHOLDER: Add a screenshot or GIF here when a repo asset exists. -->

## Requirement

You need a GitHub Project you can edit. Your users do not need GitHub accounts.

## Theming

Set these optional attributes on `<feature-fountain>`. Defaults match Feature Fountain branding. The widget sends them to the hosted form after the form reports ready. It does not check your plan. The server decides which theme values to apply.

| Attribute      | Default             | What it changes                                     |
| -------------- | ------------------- | --------------------------------------------------- |
| `label`        | `Request Feature`   | Trigger button text                                 |
| `heading`      | `Request a feature` | Dialog title                                        |
| `close-label`  | `Close`             | The dialog's Close button                           |
| `submit-label` | `Submit request`    | Submit button inside the hosted form                |
| `accent`       | `#1c5060`           | Trigger color and form accent. Use a `#rrggbb` hex  |
| `color-scheme` | `light`             | `light` or `dark` for the dialog shell and the form |

```html
<feature-fountain
  project-id="00000000-0000-4000-8000-000000000000"
  api-base="https://featurefountain.ai"
  color-scheme="dark"
  accent="#112233"
  label="Suggest a feature"
></feature-fountain>
```

Theme values are not put in the embed URL.

## Embed protocol

The dialog shell (overlay, the only Close button, Escape, focus trap, and backdrop click) lives in this SDK. Close works even when the iframe never loads. After `ready`, a form may send `capabilities`. When that message includes `"focus"`, the shell focuses the iframe and asks the form to focus its first field, including on reopen. Until that message arrives, the shell leaves focus where the dialog placed it. The iframe URL is the session URL plus `embed=1`. The project id in that path is encoded with `encodeURIComponent`.

`api-base` must be HTTPS. HTTP is allowed only when both the page and service use loopback hosts (`localhost`, `127.x.x.x`, or `[::1]`).

Messages use `postMessage` and are accepted only from the iframe window on the `api-base` origin. A sibling frame on that same origin is ignored. Each message is a plain object. Messages with extra keys are rejected. Unknown protocol numbers are ignored. The SDK writes one `console.debug` line the first time it sees a higher version.

The handshake `protocol` number is the highest version the page speaks. The form should answer with that version or lower.

Parent to form, after the form sends `ready`:

```json
{
  "source": "featurefountain",
  "protocol": 1,
  "type": "handshake",
  "embed": true
}
```

```json
{
  "source": "featurefountain",
  "protocol": 1,
  "type": "theme",
  "accent": "#1c5060",
  "colorScheme": "light",
  "labels": {
    "trigger": "Request Feature",
    "title": "Request a feature",
    "close": "Close",
    "submit": "Submit request"
  }
}
```

```json
{
  "source": "featurefountain",
  "protocol": 1,
  "type": "focus"
}
```

The SDK sends `focus` only after a `capabilities` message whose array contains `"focus"`. The form should then focus its Title field. Cross-origin `autofocus` cannot take focus from the host dialog. `ready` stays exactly three keys so older SDKs still accept it.

Form to parent:

```json
{ "source": "featurefountain", "protocol": 1, "type": "ready" }
```

```json
{
  "source": "featurefountain",
  "protocol": 1,
  "type": "capabilities",
  "capabilities": ["focus"]
}
```

`capabilities` must be an array of strings. Unknown capability names are ignored. Extra keys, a non-array, or a non-string entry reject the message.

```json
{ "source": "featurefountain", "protocol": 1, "type": "resize", "height": 480 }
```

`height` is an integer from 1 to 4096. The SDK raises the applied iframe height to at least 100px, matching the CSS minimum. A `resize` that arrives before `ready` is held until the handshake has been sent. The iframe does not scroll itself.

```json
{ "source": "featurefountain", "protocol": 1, "type": "close-request" }
```

```json
{ "source": "featurefountain", "protocol": 1, "type": "submitted" }
```

```json
{ "source": "featurefountain", "protocol": 1, "type": "refresh-request" }
```

`submitted` leaves the dialog open and sets the status text to "Request submitted." After the handshake, `refresh-request` makes the SDK fetch a new embed session and reply with `session`. The reply uses `postMessage` and the endpoint origin as `targetOrigin`.

```json
{
  "source": "featurefountain",
  "protocol": 1,
  "type": "session",
  "token": "public-token",
  "expiresAt": "2026-09-04T12:10:00.000Z"
}
```

Import the types and parser from `@featurefountain/browser/protocol` (`protocolVersion`, `minFrameHeight`, `maxFrameHeight`, `labelMax`, `parseHostMessage`). The JSON vectors live in `tests/fixtures/embed-protocol.json`. CI checks that file against the SHA-256 in `tests/fixtures/embed-protocol.json.sha256`.

0.2.0 replaces 0.1.0 embeds. There is no compatibility with `{ "type": "featurefountain:ready" }`, `{ "type": "featurefountain:close" }`, `{ "type": "featurefountain:refresh" }`, or `{ "type": "featurefountain:session" }`. The hosted form hides its own close button after it receives `handshake`.

## Links

- [featurefountain.ai](https://featurefountain.ai)
- [Documentation](https://featurefountain.ai/docs)

Free during early access.

## Contact

support@airshiplabs.com

## Development

This repository ships `@featurefountain/browser`. Use Node 24 and pnpm 11.24.0.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm typecheck
pnpm lint
pnpm test
pnpm exec playwright install chromium
pnpm test:e2e
```

The build outputs `dist/index.js`, `dist/index.d.ts`, and `dist/widget.js`. For a local host page, see `examples/index.html`.

`pnpm install` installs a pre-commit hook that blocks staged files over 5,000 tokens (20,000 bytes, counted as bytes / 4). Split source, tests, and docs before committing. Lockfiles, generated files, and binaries are ignored; the list is in `scripts/check-file-token-limit.mjs`.

## License

MIT
