# tasks.md — Frontend Build Order

The FE can be built against a **mock backend** that implements `contract.md`, so
it does not block on the real engine. No game logic lives here.

## Phase 0 — Scaffolding
- [x] App skeleton (React or similar) + WebSocket client.
- [x] Thin API/WS layer mirroring `contract.md` exactly (REST calls + WS event
      handlers). Everything above it is presentational.
- [x] A **mock server / fixtures** emitting the WS events and REST responses from
      `contract.md`, so the UI can be built and tested independently.

## Phase 1 — Panels (static, from fixtures)
- [x] Layout: Players, Story Board, Character Stats & Inventory, Free Input,
      Discussion Box.
- [x] Render `PlayerView`: `self` sheet + `party` peek (inventory hidden default).
- [x] Story Board log: append `scenePlain` / `narrationPlain`.

## Phase 2 — Phase-driven behavior
- [x] Drive UI off `phase` (PRESENT/WINDOW/RESOLVING/LOOT/NARRATE/ENDED).
- [x] Free input: enabled only in WINDOW; locked on `resolving`.
- [x] **Display-only countdown** from server `window.deadline` (no local authority).
- [x] `input_status`: per-player waiting/submitted/passed in the Players panel.

## Phase 3 — Actions & loot
- [x] Submit action (POST) / pass; handle 409 (window closed).
- [x] Loot: render `loot_window`, POST claim, reflect `loot_resolved` (never assign
      locally).

## Phase 4 — Discussion (OOC)
- [x] Discussion box via `discussion_send` / `discussion_message`, visually
      distinct from the story. Never shown as canonical, never mixed into actions.

## Phase 5 — Sync & resilience
- [x] Initial `GET /state` snapshot, then WS subscribe.
- [x] Apply `state_updated` as source of truth.
- [x] Reconnect: re-pull `GET /state` + resubscribe; backend snapshot wins.

## Phase 6 — Integrate with real backend
- [x] Point the API/WS layer at the real server (`localhost:8080`); REST create/
      join/state/action/pass/loot-claim and WS events all verified working
      end-to-end against the running backend.
      Required three adaptations beyond the plain contract, all isolated in
      `realClient.ts` / `vite.config.ts` and called out as temporary:
      - Vite dev proxy (`/runs` → `localhost:8080`, `ws: true`) — backend has no
        CORS headers and returns a relative `wsUrl`, so same-origin proxying
        was needed for both fetch and WebSocket to reach it.
      - `GET /state` needs the joined `characterId` as a query param — no
        token-based auth exists yet, so the backend can't otherwise tell who
        "self" is (confirmed by probing: without it, `self` came back empty
        and the character appeared in `party` instead).
      - `party` (and possibly other array fields) can come back `null` instead
        of `[]` — normalized defensively in `useGame.ts` so panels don't crash.
      - WS frames arrive as `{event, data}` with upper-cased per-player states,
        not the flat `type`-tagged shape in `contract.md` — unwrapped and
        normalized in `realClient.ts`.
      Also observed: `loot_window` deadlines can already be in the past by the
      time the frame arrives — worth a look on the backend side, not a FE fix.

## Guardrails
- No dice/resolve/loot/clock authority in the client.
- Countdown is display-only toward a server deadline.
- Discussion is OOC and non-canonical.
- Only consume the `contract.md` surface; nothing beyond it.
