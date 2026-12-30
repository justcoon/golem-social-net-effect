# Feature Plan: WebFrontend Static & SPA Router

- **Feature ID / Slug**: `web_frontend`
- **Date**: 2026-12-30
- **Status**: Completed

---

## 1. Overview & Goals

Serve the Vue 3 + Vite frontend (`frontend/`) directly from the Golem application via a `WebFrontend` `HttpRouter` agent, modeled after `golem-shopping-effect/src/web.ts`.

### Goals

- Add `src/web.ts` defining a `WebFrontend` `HttpRouter` mounted at `/` to serve static assets from `/frontend/` (`frontend/dist/`).
- Support all Vue Router SPA routes (`/`, `/login`, `/profile`, `/search`, `/chats`, `/vite.svg`, `/assets/*`) via `static` mappings, plus dynamic `/profile/:id` fallback in the `implement` handler.
- Apply security response headers (`Referrer-Policy`, `Content-Security-Policy`).
- Configure `golem.yaml` to:
  - Build `frontend/` (`npm run build` / `vite build`) as a `prepend` build step before Golem bundling.
  - Mount `./frontend/dist/` as read-only initial files at `/frontend/` for `WebFrontend`.
  - Expose `WebFrontend` in `httpApi.deployments.local`.
- Update `frontend/src/api.ts` so API requests and Durable Streams SSE sessions work both in Vite dev mode (via `/api` proxy) and when served directly from Golem (`/v1/social-net`).

### Non-Goals

- Adding `WebAssistant` or `WebManager` routers (not present in this repository).
- Modifying backend domain agents or adding new API endpoints.

---

## 2. Architecture & Technical Design

### `WebFrontend` HttpRouter (`src/web.ts`)

- Uses `HttpRouter.define("WebFrontend", ...)` from `@golemcloud/effect-golem`.
- Mounts at `/` with `fileResponseHeaders` containing `Referrer-Policy: no-referrer` and a strict `Content-Security-Policy` allowing `'self'`, `'unsafe-inline'` for scripts/styles, and `data:`/`https:` for images.
- Static route mappings:
  - `/` -> `/frontend/index.html`
  - `/login` -> `/frontend/index.html`
  - `/profile` -> `/frontend/index.html`
  - `/search` -> `/frontend/index.html`
  - `/chats` -> `/frontend/index.html`
  - `/vite.svg` -> `/frontend/vite.svg`
  - `/assets/*` -> `/frontend/assets/$1`
- Dynamic SPA route fallback in `.implement(...)`:
  - For `GET` requests where `req.path.startsWith("/profile/")`, reads `/frontend/index.html` via `node:fs` and returns it with `text/html; charset=utf-8` and `frontendFileResponseHeaders`; otherwise returns `404`.

### Frontend API Base URL (`frontend/src/api.ts`)

- Currently `API_BASE_URL` is hardcoded to `'/api/v1/social-net'` and `streamUpdates` prepends `'/api'` to `Location` headers for the Vite dev proxy (`vite.config.ts`).
- When served directly by `WebFrontend` on Golem (`localhost:9006`), backend agents are mounted at `/v1/social-net/...` without `/api`.
- Using `const API_PREFIX = import.meta.env.DEV ? '/api' : '';` allows `API_BASE_URL` and `streamUpdates` to work seamlessly in both `vite dev` and Golem-hosted production builds.

---

## 3. Proposed Changes & File Impact

| Action     | File Path                                              | Description                                                              |
| :--------- | :----------------------------------------------------- | :----------------------------------------------------------------------- |
| `[NEW]`    | [`src/web.ts`](../../src/web.ts)                       | Define and implement `WebFrontend` `HttpRouter`                          |
| `[MODIFY]` | [`src/main.ts`](../../src/main.ts)                     | Import `./web.js` so `WebFrontend` is registered with the runtime        |
| `[MODIFY]` | [`golem.yaml`](../../golem.yaml)                       | Add frontend build step, `WebFrontend` initial files, and HTTP API entry |
| `[MODIFY]` | [`frontend/src/api.ts`](../../frontend/src/api.ts)     | Use `/api` prefix only in `import.meta.env.DEV`, `/v1/social-net` in prod |
| `[MODIFY]` | [`README.md`](../../README.md)                       | Document `WebFrontend` HTTP router and accessing the UI at `http://localhost:9006/` |

---

## 4. Verification Plan

### Automated Checks

- **Code Formatting**:
  ```bash
  npm run format:check
  ```
- **Type Checking**:
  ```bash
  npm run typecheck
  ```
- **Linter Verification**:
  ```bash
  npm run lint
  ```
- **Golem Component Build**:
  ```bash
  npm run build
  ```

### Manual / Integration Verification

- Deploy locally with `golem deploy` (when local server is running) and verify `http://localhost:9006/`, `http://localhost:9006/login`, `http://localhost:9006/profile/test`, and `/assets/*` serve the Vue app and connect to `/v1/social-net/...`.

---

## 5. Risks & Open Questions

- **Frontend build dependency**: `golem build` will run `npm run build` inside `frontend/`, which assumes `frontend/node_modules` is installed (verified present).
- **Route conflicts**: Mounting `WebFrontend` at `/` must not shadow `/v1/social-net/...` agent routes; Golem's HTTP router matches specific agent routes before `/` fallback, and `WebFrontend`'s `.implement` returns `404` for unknown paths.
