# Implementation Walkthrough: WebFrontend Static & SPA Router

- **Feature ID / Slug**: `web_frontend`
- **Date**: 2026-12-30
- **Plan**: [web_frontend_feature_plan.md](./web_frontend_feature_plan.md)

---

## 1. Executive Summary

Added a `WebFrontend` `HttpRouter` in `src/web.ts` to serve the built Vue 3 + Vite frontend (`frontend/dist/`) directly from Golem at `/`, wired its build and initial-file mount in `golem.yaml`, updated `frontend/src/api.ts` to use `/v1/social-net` in production builds (while keeping `/api/v1/social-net` in Vite dev mode), and updated `README.md`.

---

## 2. Changes Implemented

| Action     | File Path                                          | Summary                                                                                          |
| :--------- | :------------------------------------------------- | :----------------------------------------------------------------------------------------------- |
| `[NEW]`    | [`src/web.ts`](../../src/web.ts)                   | Defined `WebFrontend` `HttpRouter` at `/` with static SPA routes, security headers, and `/profile/*` fallback |
| `[MODIFY]` | [`src/main.ts`](../../src/main.ts)                 | Added `import "./web.js";` to register `WebFrontend`                                             |
| `[MODIFY]` | [`golem.yaml`](../../golem.yaml)                   | Added `frontend` `npm run build` prepend step, `agents.WebFrontend.files`, and `httpApi` entry   |
| `[MODIFY]` | [`frontend/src/api.ts`](../../frontend/src/api.ts) | Scoped `/api` proxy prefix to `import.meta.env.DEV` so production builds hit `/v1/social-net`    |
| `[MODIFY]` | [`README.md`](../../README.md)                     | Documented `WebFrontend` and accessing the UI at `http://localhost:9006/` after deployment       |

---

## 3. Validation Results

All automated checks were executed after the final edit via:
```bash
npm run format:check && npm run typecheck && npm run lint && npm run build
```

- **Code Formatting (`npm run format:check`)**: Passed (`All matched files use Prettier code style!`).
- **Type Checking (`npm run typecheck`)**: Passed (`tsc --noEmit` exited with code `0`).
- **Linter (`npm run lint`)**: Passed (`0` errors, `12` pre-existing `@typescript-eslint/no-explicit-any` warnings in `src/chat/index.ts`, `src/common/poll.ts`, `src/post/index.ts`, `src/user-chats/index.ts`).
- **Golem Build (`npm run build` / `golem build --yes`)**: Passed (`Finished building [OK]`), including `npm run build` (`vue-tsc -b && vite build`) in `frontend/` and QuickJS WASM pre-initialization.

---

## 4. Verification / Usage Guide

1. Start the local Golem server (if not already running).
2. Deploy the application:
   ```bash
   golem deploy
   ```
3. Open [http://localhost:9006/](http://localhost:9006/) in a browser and verify:
   - Static routes (`/`, `/login`, `/profile`, `/search`, `/chats`) and dynamic `/profile/<id>` routes load the Vue SPA.
   - API calls and Durable Streams SSE connections target `/v1/social-net/...` on `localhost:9006`.
