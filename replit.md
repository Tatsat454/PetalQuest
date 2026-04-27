# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Artifacts

### Petal Quest (`artifacts/petal-quest`)
- **Type**: react-vite (static frontend only, no backend)
- **Preview path**: `/`
- **Description**: A complete browser-based pixel RPG game called "Petal Quest: Episode One — The Lily in Lilburn"
- **Entry**: `src/pages/PetalQuest.tsx` — entire game rendered on HTML5 Canvas
- **Features**:
  - Title screen, story intro screen, victory screen
  - Top-down pixel RPG with tile-based map (30×22 tiles, 32px each)
  - WASD / Arrow keys movement with collision detection
  - 5 collectible petals scattered around the map
  - NPC dialogue system (press E near NPCs)
  - 3 NPCs: Gardener Mae, Tiny Frog, Flower Cart Lady
  - Petal counter HUD, animated sprites, pixel-art style
  - Pure canvas rendering — no external game libraries

### API Server (`artifacts/api-server`)
- **Type**: Express 5 API server
- **Preview path**: `/api`

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
