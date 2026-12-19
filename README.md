# BrainStroms

BrainStroms is a browser-based board-game arcade built with React. Play a quick
match against the computer, pass the device between players, or set up a room
for multiplayer in another tab. The arcade combines classic games with a
neon-inspired interface, sound effects, music controls, and session stats.

## Games

- **Tic Tac Toe** — Play against an AI with three difficulty levels or another
  person. Includes move history, match results, and sound effects.
- **Monochrome Chess** — Play chess against the computer or another player,
  with highlighted legal moves, capture effects, pawn revivals, and shuffled
  chess music.
- **Neon Ludo** — Play with 2–6 players, including AI opponents. Each player
  count has a distinct geometric board and matching rules.

## Game modes

- **VS Computer** — Choose an AI difficulty for Tic Tac Toe and Chess. Ludo
  supports one human player and up to five AI opponents.
- **Local multiplayer** — Play together on one device.
- **Online multiplayer** — Create or join a room with a six-character code.

> **Multiplayer note:** Room discovery and WebRTC signaling currently use
> browser `localStorage`. This supports multiple tabs on the same browser
> profile and origin, but does not provide room discovery between separate
> devices or browser profiles. A shared signaling service would be needed for
> internet-wide matchmaking.

## Getting started

### Requirements

- Node.js and npm
- A modern browser

### Install and run

From the project directory:

```bash
npm install
npm start
```

The development server opens at [http://localhost:3000](http://localhost:3000).
Changes to the source files will trigger a reload.

## Available scripts

| Command | Description |
| --- | --- |
| `npm start` | Start the local development server. |
| `npm test` | Run the test suite in watch mode. |
| `npm test -- --watchAll=false` | Run tests once and exit. |
| `npm run build` | Create an optimized production build in `build/`. |

To serve a production build, run `npm run build` and deploy the contents of
`build/` to a static web host.

## Technology

- React 19 and Create React App (`react-scripts`)
- Tailwind CSS for styling
- `chess.js` and `react-chessboard` for chess
- Browser storage for session data and room signaling
- WebRTC data channels for peer-to-peer game messages

No application server or environment variables are required to run the current
app locally.

## Project layout

```text
src/
  components/
    games/        Tic Tac Toe, Chess, and Ludo
    multiplayer/  Room lobby and multiplayer flow
    ui/           Shared interface, audio, and score components
  hooks/          Session storage and game-session state
  utils/          Game rules, board generation, audio, and multiplayer helpers
public/
  audio/          Game sound effects
```

## Session data

Scores, match history, and the current game session are stored in the browser's
`sessionStorage`. They are scoped to the current tab session and are not synced
to an account or server.
