# spec.md — Frontend (Web Client)

## 1. Responsibility

Render game state, capture player input, and stay in sync with the backend over
WebSocket. **This repository contains no game logic.** No dice, no resolve, no
loot assignment, no authoritative clock. It displays what the backend sends and
sends what the player does, per `contract.md`.

If a value affects another player or must not be tamperable, the FE does not
compute it — it receives it.

## 2. Hard rules (never break)

1. Never compute or display a roll/outcome the backend didn't send.
2. Never trust the local clock for authority. The only timing the FE does is
   rendering a **display-only countdown** toward a server-issued `deadline`.
3. Discussion text is **OOC**: sent to the backend for relay, never treated as
   canonical, never expected to affect the story.
4. Never assign loot locally; only reflect `loot_resolved`.
5. Treat the rolled beat type as hidden — do not display it (backend won't send it
   by default).

## 3. The contract

All backend interaction is via `contract.md` (copied into this repo). REST for
actions (create/join, submit action, pass, claim loot); WebSocket for real-time
room events (scene, window, resolving, narration, state pushes, discussion,
loot). The FE implements the client side of that contract and nothing beyond it.

## 4. UI layout

```
+---------------------------------------------------------------+
| Players |            Story Board            | Character Stats  |
| (list)  |   (scene + narration, scroll)     |  & Inventory     |
|         |                                   |  (active player) |
+---------+-----------------------------------+------------------+
|            Free Input           |        Discussion Box        |
|      (canonical action)         |     (OOC metagame)           |
+---------------------------------------------------------------+
```

- **Players** — roster + per-player input status (`waiting` / `submitted` /
  `passed`) from `input_status`.
- **Story Board** — appends `scenePlain` (from `clause_presented`) and
  `narrationPlain` (from `clause_narrated`); scrollable log.
- **Character Stats & Inventory** — the active player's `self` sheet from
  `PlayerView`, with a way to peek at `party` teammates (inventory hidden by
  default).
- **Free Input** — canonical action box; enabled only in WINDOW; disabled on
  RESOLVING; shows the countdown from `window.deadline`.
- **Discussion Box** — OOC chat via `discussion_send` / `discussion_message`;
  visually distinct from the story so players don't confuse it with actions.

## 5. Phase-driven UI

Drive the whole UI off the `phase` in `PlayerView` and WS events:

| Phase | Free input | Countdown | Notes |
|-------|-----------|-----------|-------|
| PRESENT | disabled | — | render scene |
| WINDOW | **enabled** | running to `window.deadline` | discussion active |
| RESOLVING | **locked** | — | spinner "resolving…"; block new actions |
| LOOT | claim UI | running to loot `deadline` | show `droppedItems` |
| NARRATE | disabled | — | render narration, then `state_updated` |
| ENDED | disabled | — | show summary |

## 6. State sync
- On join: `GET /state` for a full `PlayerView` snapshot, then subscribe to WS.
- Apply `state_updated` pushes as the source of truth; never mutate local game
  state speculatively in a way another client must agree with.
- Reconnect: re-pull `GET /state` and resubscribe; the backend snapshot wins.

## 7. Single vs multiplayer
Same UI. Single-player = one entry in Players, one sheet. No separate mode.

## 8. Suggested stack
React (or similar) + a WebSocket client. Keep a thin API/WS layer that mirrors
`contract.md` exactly; everything above it is presentational.

## 9. Out of scope
Any game logic; local persistence of canonical state; deriving outcomes; anything
not expressed in `contract.md`.
