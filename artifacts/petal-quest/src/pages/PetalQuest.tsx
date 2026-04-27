import { useEffect, useRef } from "react";

// ─────────────────────────────────────────────────────────────────────────────
// PETAL QUEST — Multi-map Pokémon-style engine
// Canvas viewport: 20 × 16 tiles (640 × 512 px)
// ─────────────────────────────────────────────────────────────────────────────

export default function PetalQuest() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // ── Viewport ────────────────────────────────────────────────────────────
    const TILE    = 32;
    const VW      = 20;   // tiles wide visible
    const VH      = 16;   // tiles tall visible
    const W       = VW * TILE;  // 640
    const H       = VH * TILE;  // 512
    canvas.width  = W;
    canvas.height = H;

    // ── Tile IDs ─────────────────────────────────────────────────────────────
    const T = {
      GRASS: 0, PATH: 1, TREE: 2, WATER: 3,
      BUILDING: 4, FENCE: 5, FLOWER: 6, BENCH: 7,
      SIGN: 8, STATUE: 9, TRACKS: 10, BRIDGE: 11,
      GRAVEL: 12,
    } as const;
    type TileId = typeof T[keyof typeof T];

    const SOLID = new Set<TileId>([T.TREE, T.WATER, T.BUILDING, T.FENCE, T.BENCH, T.SIGN, T.STATUE]);

    // ── Tile colours ─────────────────────────────────────────────────────────
    const COLOR: Record<number, string> = {
      [T.GRASS]:    "#7ec850",
      [T.PATH]:     "#d4b483",
      [T.TREE]:     "#2d7a2d",
      [T.WATER]:    "#4aa3d4",
      [T.BUILDING]: "#c8a86b",
      [T.FENCE]:    "#8b6f47",
      [T.FLOWER]:   "#f9a8d4",
      [T.BENCH]:    "#a0856a",
      [T.SIGN]:     "#b08040",
      [T.STATUE]:   "#9090a8",
      [T.TRACKS]:   "#787878",
      [T.BRIDGE]:   "#c0903a",
      [T.GRAVEL]:   "#b0a090",
    };

    // ── Types ─────────────────────────────────────────────────────────────────
    interface Exit {
      tx: number; ty: number;   // tile position that triggers the exit
      toMap: string;
      spawnX: number; spawnY: number;
      locked?: boolean;         // true = only opens when 4 petals collected
    }

    interface NPC {
      tx: number; ty: number;
      color: string;
      headColor: string;
      name: string;
      dialogue: string;
    }

    interface Petal {
      id: string;
      mapId: string;
      tx: number; ty: number;
      collected: boolean;
    }

    interface GameMap {
      id: string;
      name: string;
      cols: number;
      rows: number;
      tiles: number[][];
      exits: Exit[];
      npcs: NPC[];
      spawnX: number;  // default spawn x (when entering without a specific spawn)
      spawnY: number;
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // MAP DEFINITIONS
    // ═══════════════════════════════════════════════════════════════════════════

    // Shorthand
    const G  = T.GRASS, P = T.PATH, Tr = T.TREE, W3 = T.WATER,
          B  = T.BUILDING, F = T.FENCE, Fl = T.FLOWER, Be = T.BENCH,
          Sg = T.SIGN, St = T.STATUE, Tk = T.TRACKS, Br = T.BRIDGE,
          Gv = T.GRAVEL;

    // ── 1. TOWN SQUARE (23 × 18) ─────────────────────────────────────────────
    // North exit → Lilburn Park (row 0, cols 10-12)
    // East exit  → Main Street  (col 22, rows 7-9)
    // West exit  → Library Garden (col 0, rows 7-9)
    // South exit → Railroad Path (row 17, cols 10-12)
    const townSquareTiles: number[][] = [
      //0   1   2   3   4   5   6   7   8   9  10  11  12  13  14  15  16  17  18  19  20  21  22
      [Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr,  P,  P,  P, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr], // 0
      [Tr,  G,  G,  G,  G,  G,  G, Fl,  G,  G,  P,  G,  P,  G,  G, Fl,  G,  G,  G,  G,  G,  G, Tr], // 1
      [Tr,  G,  B,  B,  B,  G,  G,  G,  G,  G,  P,  G,  P,  G,  G,  G,  G,  B,  B,  B,  G,  G, Tr], // 2
      [Tr,  G,  B,  B,  B,  G,  G,  G, Fl,  G,  G,  G,  G,  G, Fl,  G,  G,  B,  B,  B,  G,  G, Tr], // 3
      [Tr,  G,  G,  G,  G,  G, Fl,  G,  G,  G,  G,  G,  G,  G,  G,  G, Fl,  G,  G,  G,  G,  G, Tr], // 4
      [Tr,  G,  G,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  G,  G,  G, Tr], // 5
      [Tr,  G,  G,  P, Be, Be,  G,  G, Sg,  G,  G,  G,  G,  G, Sg,  G,  G, Be, Be,  P,  G,  G, Tr], // 6
      [ P,  P,  P,  P,  G,  G,  G, W3, W3, W3,  G,  G,  G, W3, W3, W3,  G,  G,  G,  P,  P,  P,  P], // 7
      [ P,  G,  G,  P,  G,  G,  G, W3, W3, W3,  G,  G,  G, W3, W3, W3,  G,  G,  G,  P,  G,  G,  P], // 8
      [ P,  P,  P,  P,  G,  G, Fl,  G,  G,  G,  G,  G,  G,  G,  G,  G, Fl,  G,  G,  P,  P,  P,  P], // 9
      [Tr,  G,  G,  P, Be,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Be,  P,  G,  G, Tr], //10
      [Tr,  G,  G,  P,  G,  G, Fl,  G,  G,  G,  G,  G,  G,  G,  G,  G, Fl,  G,  G,  P,  G,  G, Tr], //11
      [Tr,  G,  G,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  G,  G, Tr], //12
      [Tr,  G,  G,  G,  G,  G,  G, Sg,  G,  G,  G,  G,  G,  G,  G, Sg,  G,  G,  G,  G,  G,  G, Tr], //13
      [Tr,  G, Fl,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Fl,  G,  G, Tr], //14
      [Tr,  G,  G,  G, Fl,  G,  G,  G,  G,  G,  P,  G,  P,  G,  G,  G,  G,  G, Fl,  G,  G,  G, Tr], //15
      [Tr,  G,  G,  G,  G,  G,  G,  G,  G,  G,  P,  G,  P,  G,  G,  G,  G,  G,  G,  G,  G,  G, Tr], //16
      [Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr,  P,  P,  P, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr], //17
    ];

    const townSquare: GameMap = {
      id: "townSquare", name: "Town Square",
      cols: 23, rows: 18,
      tiles: townSquareTiles,
      spawnX: 11, spawnY: 13,
      exits: [
        { tx: 10, ty: 0,  toMap: "lilburnPark",    spawnX: 10, spawnY: 16 },
        { tx: 11, ty: 0,  toMap: "lilburnPark",    spawnX: 11, spawnY: 16 },
        { tx: 12, ty: 0,  toMap: "lilburnPark",    spawnX: 12, spawnY: 16 },
        { tx: 22, ty: 7,  toMap: "mainStreet",     spawnX: 1,  spawnY: 7  },
        { tx: 22, ty: 8,  toMap: "mainStreet",     spawnX: 1,  spawnY: 8  },
        { tx: 22, ty: 9,  toMap: "mainStreet",     spawnX: 1,  spawnY: 9  },
        { tx: 0,  ty: 7,  toMap: "libraryGarden",  spawnX: 20, spawnY: 7  },
        { tx: 0,  ty: 8,  toMap: "libraryGarden",  spawnX: 20, spawnY: 8  },
        { tx: 0,  ty: 9,  toMap: "libraryGarden",  spawnX: 20, spawnY: 9  },
        { tx: 10, ty: 17, toMap: "railroadPath",   spawnX: 11, spawnY: 1  },
        { tx: 11, ty: 17, toMap: "railroadPath",   spawnX: 12, spawnY: 1  },
        { tx: 12, ty: 17, toMap: "railroadPath",   spawnX: 13, spawnY: 1  },
      ],
      npcs: [
        {
          tx: 9, ty: 8,
          color: "#e78c6e", headColor: "#f5c9a0",
          name: "Gardener Mae",
          dialogue: "Flowers remember the people who care for them. The petals are scattered all around town!",
        },
      ],
    };

    // ── 2. LILBURN PARK (22 × 18) ────────────────────────────────────────────
    // South exit → Town Square (row 17, cols 9-12)
    // East exit  → Secret Lily Grove (col 21, rows 7-8) — LOCKED until 4 petals
    const lilburnParkTiles: number[][] = [
      //0   1   2   3   4   5   6   7   8   9  10  11  12  13  14  15  16  17  18  19  20  21
      [Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr], // 0
      [Tr,  G,  G,  G,  G,  G, Tr,  G,  G,  G,  G,  G,  G,  G,  G,  G, Tr,  G,  G,  G,  G, Tr], // 1
      [Tr,  G, W3, W3, W3,  G, Tr,  G,  G, Fl, Fl,  G,  G, Fl, Fl,  G, Tr,  G,  G,  G,  G, Tr], // 2
      [Tr,  G, W3, W3, W3,  G,  G,  G, Br, Br,  G,  G,  G,  G, Br, Br,  G,  G,  G,  G,  G, Tr], // 3
      [Tr,  G, W3, W3, W3,  G, Tr,  G,  G,  G,  G,  G,  G,  G,  G,  G, Tr,  G, Be,  G,  G, Tr], // 4
      [Tr,  G, W3, W3, W3,  G, Tr,  G,  G,  G, Fl,  G,  G, Fl,  G,  G,  G,  G, Be,  G,  G, Tr], // 5
      [Tr,  G,  G,  G,  G,  G,  G,  P,  P,  P,  P,  P,  P,  P,  P,  P, Tr,  G,  G,  G,  G, Tr], // 6
      [Tr,  G, Tr,  G,  G,  G,  G,  P,  G,  G,  G,  G,  G,  G,  G,  P, Tr, Sg,  G,  G,  G,  P], // 7  ← locked exit col21
      [Tr,  G, Tr,  G, Fl,  G,  G,  P,  G,  G,  G,  G,  G,  G,  G,  P,  G,  G,  G,  G,  G,  P], // 8  ← locked exit col21
      [Tr,  G,  G,  G,  G,  G,  G,  P,  G,  G,  G,  G,  G,  G,  G,  P, Tr,  G, Fl,  G,  G, Tr], // 9
      [Tr,  G,  G,  G,  G,  G,  G,  P,  P,  P,  P,  P,  P,  P,  P,  P, Tr,  G,  G, Be,  G, Tr], //10
      [Tr,  G, Tr,  G,  G, Fl,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Be,  G, Tr], //11
      [Tr,  G, Tr,  G,  G,  G,  G, Fl,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Tr], //12
      [Tr,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Tr, Tr,  G,  G,  G,  G, Tr], //13
      [Tr,  G,  G, Fl,  G,  G,  G,  G,  G,  G,  G,  G,  G, Fl,  G, Tr, Tr,  G,  G,  G,  G, Tr], //14
      [Tr,  G,  G,  G,  G,  G,  G,  G,  G,  P, Sg,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Tr], //15
      [Tr,  G,  G,  G,  G,  G,  G,  G,  G,  P,  G,  G,  P,  G,  G,  G,  G,  G,  G,  G,  G, Tr], //16
      [Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr,  P,  P,  P,  P, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr], //17
    ];

    const lilburnPark: GameMap = {
      id: "lilburnPark", name: "Lilburn Park",
      cols: 22, rows: 18,
      tiles: lilburnParkTiles,
      spawnX: 10, spawnY: 15,
      exits: [
        { tx: 9,  ty: 17, toMap: "townSquare", spawnX: 10, spawnY: 1 },
        { tx: 10, ty: 17, toMap: "townSquare", spawnX: 11, spawnY: 1 },
        { tx: 11, ty: 17, toMap: "townSquare", spawnX: 11, spawnY: 1 },
        { tx: 12, ty: 17, toMap: "townSquare", spawnX: 12, spawnY: 1 },
        { tx: 21, ty: 7,  toMap: "secretLilyGrove", spawnX: 1, spawnY: 6, locked: true },
        { tx: 21, ty: 8,  toMap: "secretLilyGrove", spawnX: 1, spawnY: 7, locked: true },
      ],
      npcs: [
        {
          tx: 8, ty: 7,
          color: "#7bbf6a", headColor: "#b0d890",
          name: "Tiny Frog",
          dialogue: "Ribbit! I saw a petal near the pond. Look in the water reeds!",
        },
      ],
    };

    // ── 3. MAIN STREET (22 × 18) ─────────────────────────────────────────────
    // West exit → Town Square (col 0, rows 7-9)
    const mainStreetTiles: number[][] = [
      //0   1   2   3   4   5   6   7   8   9  10  11  12  13  14  15  16  17  18  19  20  21
      [Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr], // 0
      [Tr,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Sg,  G,  G,  G,  G,  G,  G,  G,  G,  G, Tr], // 1
      [Tr,  G,  B,  B,  B,  B,  G,  B,  B,  B,  B,  G,  B,  B,  B,  B,  G,  B,  B,  B,  G, Tr], // 2
      [Tr,  G,  B,  B,  B,  B,  G,  B,  B,  B,  B,  G,  B,  B,  B,  B,  G,  B,  B,  B,  G, Tr], // 3
      [Tr,  G,  B,  B,  B,  B,  G,  B,  B,  B,  B,  G,  B,  B,  B,  B,  G,  B,  B,  B,  G, Tr], // 4
      [Tr,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Tr], // 5
      [Tr,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P, Tr], // 6
       [ P,  P,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Fl,  G,  G,  G,  G,  G,  G,  P, Tr], // 7
      [ P,  P,  G,  G, Be,  G,  G,  G,  G,  G,  G,  G,  G, Fl,  G,  G,  G,  G,  G,  G,  P, Tr], // 8
      [ P,  P,  G,  G, Be,  G,  G,  G,  G,  G,  G, Fl,  G,  G,  G,  G,  G,  G,  G,  G,  P, Tr], // 9
      [Tr,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P, Tr], //10
      [Tr,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Tr], //11
      [Tr,  G,  B,  B,  B,  B,  G,  B,  B,  B,  B,  G,  B,  B,  B,  B,  G,  B,  B,  B,  G, Tr], //12
      [Tr,  G,  B,  B,  B,  B,  G,  B,  B,  B,  B,  G,  B,  B,  B,  B,  G,  B,  B,  B,  G, Tr], //13
      [Tr,  G,  B,  B,  B,  B,  G,  B,  B,  B,  B,  G,  B,  B,  B,  B,  G,  B,  B,  B,  G, Tr], //14
      [Tr,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Tr], //15
      [Tr,  G,  G, Fl,  G,  G, Fl,  G,  G, Fl,  G,  G, Fl,  G,  G, Fl,  G,  G, Fl,  G,  G, Tr], //16
      [Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr], //17
    ];

    const mainStreet: GameMap = {
      id: "mainStreet", name: "Main Street",
      cols: 22, rows: 18,
      tiles: mainStreetTiles,
      spawnX: 2, spawnY: 8,
      exits: [
        { tx: 0, ty: 7, toMap: "townSquare", spawnX: 21, spawnY: 7 },
        { tx: 0, ty: 8, toMap: "townSquare", spawnX: 21, spawnY: 8 },
        { tx: 0, ty: 9, toMap: "townSquare", spawnX: 21, spawnY: 9 },
      ],
      npcs: [
        {
          tx: 14, ty: 8,
          color: "#f4c06b", headColor: "#f8daa0",
          name: "Flower Cart Lady",
          dialogue: "Only someone kind can gather a lily back together. Check behind my cart!",
        },
        {
          tx: 11, ty: 9,
          color: "#a08ec0", headColor: "#e0c8f8",
          name: "Café Poet",
          dialogue: "I write poems about petals. One blew past my window just this morning...",
        },
      ],
    };

    // ── 4. LIBRARY GARDEN (22 × 18) ──────────────────────────────────────────
    // East exit → Town Square (col 21, rows 7-9)
    const libraryGardenTiles: number[][] = [
      //0   1   2   3   4   5   6   7   8   9  10  11  12  13  14  15  16  17  18  19  20  21
      [Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr], // 0
      [Tr,  B,  B,  B,  B,  B,  B,  B,  B,  B,  G,  G,  G,  G,  G, Fl,  G, Fl,  G,  G,  G, Tr], // 1
      [Tr,  B,  B,  B,  B,  B,  B,  B,  B,  B,  G, Fl,  G,  G,  G,  G,  G,  G,  G,  G,  G, Tr], // 2
      [Tr,  B,  B,  B,  B,  B,  B,  B,  B,  B,  G,  G,  G, Fl,  G,  G, Fl,  G,  G, Fl,  G, Tr], // 3
      [Tr,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Tr], // 4
      [Tr,  G,  G, Fl, Fl,  G,  G, Fl, Fl,  G,  G,  G,  G,  G,  G, Be, Be,  G,  G,  G,  G, Tr], // 5
      [Tr,  G,  G, Fl, Fl,  G,  G, Fl, Fl,  G,  G,  G, St,  G,  G, Be, Be,  G,  G,  G,  G, Tr], // 6
      [Tr,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, St,  G,  G,  G,  G,  G,  G,  G,  P,  P], // 7
      [Tr,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P,  P], // 8
      [Tr,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  P,  P], // 9
      [Tr,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Tr], //10
      [Tr,  G, Fl,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Tr], //11
      [Tr,  G,  G,  G, Be,  G,  G,  G,  G, Fl,  G,  G,  G, Fl,  G,  G,  G, Be,  G,  G,  G, Tr], //12
      [Tr,  G,  G,  G, Be,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Be,  G,  G,  G, Tr], //13
      [Tr,  G,  G,  G,  G,  G,  G,  G, Fl,  G,  G,  G,  G,  G, Fl,  G,  G,  G,  G,  G,  G, Tr], //14
      [Tr,  G,  G,  G,  G, Fl,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Fl,  G,  G,  G,  G, Tr], //15
      [Tr,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Tr], //16
      [Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr], //17
    ];

    const libraryGarden: GameMap = {
      id: "libraryGarden", name: "Library Garden",
      cols: 22, rows: 18,
      tiles: libraryGardenTiles,
      spawnX: 18, spawnY: 8,
      exits: [
        { tx: 21, ty: 7, toMap: "townSquare", spawnX: 1, spawnY: 7 },
        { tx: 21, ty: 8, toMap: "townSquare", spawnX: 1, spawnY: 8 },
        { tx: 21, ty: 9, toMap: "townSquare", spawnX: 1, spawnY: 9 },
      ],
      npcs: [
        {
          tx: 5, ty: 12,
          color: "#6888d0", headColor: "#c8d8f8",
          name: "Library Kid",
          dialogue: "I read that lilies only bloom when someone truly cares. The statue knows where a petal rests.",
        },
      ],
    };

    // ── 5. RAILROAD PATH (24 × 14) ───────────────────────────────────────────
    // North exit → Town Square (row 0, cols 10-13)
    const railroadPathTiles: number[][] = [
      //0   1   2   3   4   5   6   7   8   9  10  11  12  13  14  15  16  17  18  19  20  21  22  23
      [Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr,  P,  P,  P,  P, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr], // 0
      [Tr,  G,  G,  G,  G,  G,  G,  G,  G,  G,  P,  G,  G,  P,  G,  G,  G,  G,  G,  G,  G,  G,  G, Tr], // 1
      [Tr,  G,  F,  F,  F,  F,  F,  F,  F,  F,  G,  G,  G,  G,  F,  F,  F,  F,  F,  F,  F,  F,  G, Tr], // 2
      [Tr,  G,  G,  G,  G,  G,  G,  G,  G,  G, Gv, Tk, Tk, Gv,  G,  G,  G,  G,  G,  G,  G,  G,  G, Tr], // 3
      [Tr, Fl,  G,  G,  G,  G,  G,  G,  G,  G, Gv, Tk, Tk, Gv,  G,  G,  G,  G,  G,  G,  G,  G, Fl, Tr], // 4
      [Tr,  G,  G,  G,  G,  G,  G,  G,  G,  G, Gv, Tk, Tk, Gv,  G,  G,  G,  G,  G,  G,  G,  G,  G, Tr], // 5
      [Tr,  G,  F,  F,  F,  F,  F,  F,  F,  F,  G,  G,  G,  G,  F,  F,  F,  F,  F,  F,  F,  F,  G, Tr], // 6
      [Tr,  G,  G,  G,  G,  G,  G,  G,  G, Gv, Gv, Tk, Tk, Gv, Gv,  G,  G,  G,  G,  G,  G,  G,  G, Tr], // 7
      [Tr,  G,  G, Fl,  G,  G,  G,  G,  G, Gv, Gv, Tk, Tk, Gv, Gv,  G,  G,  G, Fl,  G,  G,  G,  G, Tr], // 8
      [Tr,  G,  G,  G,  G,  G,  G,  G,  G, Gv, Gv, Tk, Tk, Gv, Gv,  G, Sg,  G,  G,  G,  G,  G,  G, Tr], // 9
      [Tr,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Tr], //10
      [Tr,  G, Fl,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Fl,  G,  G, Tr], //11
      [Tr,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Tr], //12
      [Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr], //13
    ];

    const railroadPath: GameMap = {
      id: "railroadPath", name: "Railroad Path",
      cols: 24, rows: 14,
      tiles: railroadPathTiles,
      spawnX: 11, spawnY: 2,
      exits: [
        { tx: 10, ty: 0, toMap: "townSquare", spawnX: 10, spawnY: 16 },
        { tx: 11, ty: 0, toMap: "townSquare", spawnX: 11, spawnY: 16 },
        { tx: 12, ty: 0, toMap: "townSquare", spawnX: 12, spawnY: 16 },
        { tx: 13, ty: 0, toMap: "townSquare", spawnX: 12, spawnY: 16 },
      ],
      npcs: [
        {
          tx: 16, ty: 9,
          color: "#808080", headColor: "#c8c8b0",
          name: "Railroad Watcher",
          dialogue: "The evening train scattered something pretty along these tracks. Look near the rails!",
        },
      ],
    };

    // ── 6. SECRET LILY GROVE (18 × 14) ───────────────────────────────────────
    // West exit → Lilburn Park (col 0, rows 5-7)
    const secretLilyGroveTiles: number[][] = [
      //0   1   2   3   4   5   6   7   8   9  10  11  12  13  14  15  16  17
      [Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr], // 0
      [Tr, Fl, Fl,  G, Fl, Fl,  G, Fl, Fl,  G, Fl, Fl,  G, Fl, Fl, Fl, Fl, Tr], // 1
      [Tr, Fl,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Fl, Fl, Fl, Tr], // 2
      [Tr,  G,  G, Fl,  G,  G, Fl,  G,  G, Fl,  G,  G, Fl,  G,  G,  G,  G, Tr], // 3
      [Tr,  G, Fl,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Fl,  G,  G, Tr], // 4
      [ P,  P,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Tr], // 5
      [ P,  P,  G, Fl,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Fl,  G, Tr], // 6
      [ P,  P,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Tr], // 7
      [Tr,  G,  G,  G, Fl,  G,  G,  G,  G,  G,  G,  G, Fl,  G,  G,  G,  G, Tr], // 8
      [Tr,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G,  G, Tr], // 9
      [Tr, Fl,  G,  G,  G,  G,  G, Fl,  G,  G, Fl,  G,  G,  G,  G,  G, Fl, Tr], //10
      [Tr,  G,  G, Fl,  G, Fl,  G,  G,  G,  G,  G,  G, Fl,  G, Fl,  G,  G, Tr], //11
      [Tr, Fl, Fl, Fl, Fl,  G,  G, Fl, Fl, Fl, Fl, Fl, Fl,  G, Fl, Fl, Fl, Tr], //12
      [Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr, Tr], //13
    ];

    const secretLilyGrove: GameMap = {
      id: "secretLilyGrove", name: "Secret Lily Grove",
      cols: 18, rows: 14,
      tiles: secretLilyGroveTiles,
      spawnX: 2, spawnY: 6,
      exits: [
        { tx: 0, ty: 5, toMap: "lilburnPark", spawnX: 20, spawnY: 7 },
        { tx: 0, ty: 6, toMap: "lilburnPark", spawnX: 20, spawnY: 8 },
        { tx: 0, ty: 7, toMap: "lilburnPark", spawnX: 20, spawnY: 8 },
      ],
      npcs: [],
    };

    // ── All maps ───────────────────────────────────────────────────────────────
    const MAPS: Record<string, GameMap> = {
      townSquare, lilburnPark, mainStreet, libraryGarden, railroadPath, secretLilyGrove,
    };

    // ═══════════════════════════════════════════════════════════════════════════
    // PETALS  (global, persistent across map changes)
    // ═══════════════════════════════════════════════════════════════════════════
    const ALL_PETALS: Petal[] = [
      { id: "pond",      mapId: "lilburnPark",    tx: 4,  ty: 3,  collected: false },
      { id: "cart",      mapId: "mainStreet",     tx: 13, ty: 7,  collected: false },
      { id: "statue",    mapId: "libraryGarden",  tx: 12, ty: 6,  collected: false },
      { id: "railroad",  mapId: "railroadPath",   tx: 11, ty: 4,  collected: false },
      { id: "grove",     mapId: "secretLilyGrove",tx: 9,  ty: 6,  collected: false },
    ];

    // ═══════════════════════════════════════════════════════════════════════════
    // GAME STATE
    // ═══════════════════════════════════════════════════════════════════════════
    type GameScreen = "title" | "intro" | "game" | "victory";

    const state = {
      screen:          "title" as GameScreen,
      mapId:           "townSquare",
      player:          { tx: 11, ty: 13, facing: 2 },
      petals:          ALL_PETALS,
      petalsCollected: 0,
      dialogue:        null as { npc: NPC } | null,
      keys:            {} as Record<string, boolean>,
      moveTimer:       0,
      moveDelay:       165,

      // Transition
      fade:            0,     // 0=transparent, 1=full black
      fadeDir:         0,     // -1=fading in, 1=fading out, 0=stable
      pendingMap:      null as string | null,
      pendingSpawn:    null as { x: number; y: number } | null,

      // Area name popup
      areaName:        "",
      areaNameTimer:   0,

      // Locked grove hint
      lockedHint:      false,
      lockedHintTimer: 0,
    };

    // ═══════════════════════════════════════════════════════════════════════════
    // HELPERS
    // ═══════════════════════════════════════════════════════════════════════════

    function currentMap(): GameMap { return MAPS[state.mapId]; }

    function isSolid(tx: number, ty: number, map: GameMap): boolean {
      if (tx < 0 || ty < 0 || tx >= map.cols || ty >= map.rows) return true;
      return SOLID.has(map.tiles[ty][tx] as TileId);
    }

    // Camera: keep player centred, clamped to map bounds
    function camera(): { cx: number; cy: number } {
      const map = currentMap();
      let cx = state.player.tx * TILE - (VW / 2) * TILE + TILE / 2;
      let cy = state.player.ty * TILE - (VH / 2) * TILE + TILE / 2;
      cx = Math.max(0, Math.min(cx, map.cols * TILE - W));
      cy = Math.max(0, Math.min(cy, map.rows * TILE - H));
      return { cx, cy };
    }

    function startTransition(toMapId: string, spawnX: number, spawnY: number) {
      state.fadeDir     = 1;          // fade out first
      state.pendingMap  = toMapId;
      state.pendingSpawn = { x: spawnX, y: spawnY };
    }

    function showAreaName(name: string) {
      state.areaName      = name;
      state.areaNameTimer = 180; // ~3 seconds at 60fps
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // INPUT
    // ═══════════════════════════════════════════════════════════════════════════

    const onKeyDown = (e: KeyboardEvent) => {
      state.keys[e.key] = true;

      if (state.screen === "title" && (e.key === "Enter" || e.key === " ")) {
        state.screen = "intro";
      }
      if (state.screen === "intro" && (e.key === "Enter" || e.key === " ")) {
        state.screen = "game"; showAreaName("Town Square");
      }
      if (state.screen === "victory" && (e.key === "Enter" || e.key === " ")) {
        resetGame();
      }

      if (state.screen === "game" && e.key.toLowerCase() === "e") {
        if (state.dialogue) { state.dialogue = null; return; }
        const map = currentMap();
        for (const npc of map.npcs) {
          const dx = npc.tx - state.player.tx;
          const dy = npc.ty - state.player.ty;
          if (Math.abs(dx) + Math.abs(dy) <= 1) {
            state.dialogue = { npc }; return;
          }
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => { state.keys[e.key] = false; };

    const onClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const mx = (e.clientX - rect.left) * scaleX;
      const my = (e.clientY - rect.top)  * scaleY;

      if (state.screen === "title") {
        if (inBtn(mx, my, W/2-70, H/2+60, 140, 44)) state.screen = "intro";
      } else if (state.screen === "intro") {
        if (inBtn(mx, my, W/2-90, H/2+90, 180, 44)) { state.screen = "game"; showAreaName("Town Square"); }
      } else if (state.screen === "victory") {
        if (inBtn(mx, my, W/2-90, H/2+130, 180, 44)) resetGame();
      } else if (state.screen === "game") {
        if (state.dialogue) { state.dialogue = null; }
      }
    };

    function inBtn(mx: number, my: number, bx: number, by: number, bw: number, bh: number) {
      return mx >= bx && mx <= bx + bw && my >= by && my <= by + bh;
    }

    function resetGame() {
      state.screen          = "title";
      state.mapId           = "townSquare";
      state.player          = { tx: 11, ty: 13, facing: 2 };
      state.petalsCollected = 0;
      state.petals.forEach(p => { p.collected = false; });
      state.dialogue        = null;
      state.fade            = 0;
      state.fadeDir         = 0;
      state.pendingMap      = null;
      state.pendingSpawn    = null;
      state.areaNameTimer   = 0;
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup",   onKeyUp);
    canvas.addEventListener("click",   onClick);

    // ═══════════════════════════════════════════════════════════════════════════
    // UPDATE
    // ═══════════════════════════════════════════════════════════════════════════

    let lastTime = 0;

    function update(dt: number, ts: number) {
      if (state.screen !== "game") return;

      // ── Fade transition ─────────────────────────────────────────────────────
      if (state.fadeDir !== 0) {
        state.fade += state.fadeDir * (dt / 220); // ~220ms for full fade
        if (state.fadeDir === 1 && state.fade >= 1) {
          // Fully black — switch map
          state.fade    = 1;
          state.fadeDir = -1;
          if (state.pendingMap && state.pendingSpawn) {
            state.mapId           = state.pendingMap;
            state.player.tx       = state.pendingSpawn.x;
            state.player.ty       = state.pendingSpawn.y;
            state.pendingMap      = null;
            state.pendingSpawn    = null;
            showAreaName(MAPS[state.mapId].name);
          }
        } else if (state.fadeDir === -1 && state.fade <= 0) {
          state.fade    = 0;
          state.fadeDir = 0;
        }
        return; // don't process movement during fade
      }

      if (state.dialogue) return;

      // ── Area name timer ─────────────────────────────────────────────────────
      if (state.areaNameTimer > 0) state.areaNameTimer -= dt / 16;

      // ── Locked hint timer ───────────────────────────────────────────────────
      if (state.lockedHintTimer > 0) state.lockedHintTimer -= dt / 16;

      // ── Movement ────────────────────────────────────────────────────────────
      state.moveTimer += dt;
      if (state.moveTimer < state.moveDelay) return;

      const up    = state.keys["ArrowUp"]    || state.keys["w"] || state.keys["W"];
      const down  = state.keys["ArrowDown"]  || state.keys["s"] || state.keys["S"];
      const left  = state.keys["ArrowLeft"]  || state.keys["a"] || state.keys["A"];
      const right = state.keys["ArrowRight"] || state.keys["d"] || state.keys["D"];

      let dx = 0, dy = 0;
      if (up)    { dy = -1; state.player.facing = 0; }
      if (down)  { dy =  1; state.player.facing = 2; }
      if (left)  { dx = -1; state.player.facing = 3; }
      if (right) { dx =  1; state.player.facing = 1; }

      if (dx !== 0 || dy !== 0) {
        const nx = state.player.tx + dx;
        const ny = state.player.ty + dy;
        const map = currentMap();

        // Check exits first (exits can be on border tiles)
        let exitTaken = false;
        for (const exit of map.exits) {
          if (exit.tx === nx && exit.ty === ny) {
            // Check locked
            if (exit.locked && state.petalsCollected < 4) {
              state.lockedHint      = true;
              state.lockedHintTimer = 120;
              exitTaken = true;
              state.moveTimer = 0;
              break;
            }
            startTransition(exit.toMap, exit.spawnX, exit.spawnY);
            exitTaken = true;
            state.moveTimer = 0;
            break;
          }
        }

        if (!exitTaken && !isSolid(nx, ny, map)) {
          state.player.tx = nx;
          state.player.ty = ny;
        }
        state.moveTimer = 0;

        // Collect petals
        for (const petal of state.petals) {
          if (!petal.collected && petal.mapId === state.mapId &&
              petal.tx === state.player.tx && petal.ty === state.player.ty) {
            petal.collected = true;
            state.petalsCollected++;
            if (state.petalsCollected >= 5) {
              setTimeout(() => { state.screen = "victory"; }, 700);
            }
          }
        }

        // Also collect on new pos (same tile)
        void ts; // used in render
      }
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // RENDER HELPERS
    // ═══════════════════════════════════════════════════════════════════════════

    function roundRect(x: number, y: number, w: number, h: number, r: number) {
      ctx.beginPath();
      ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y);
      ctx.quadraticCurveTo(x+w,y,x+w,y+r);
      ctx.lineTo(x+w,y+h-r); ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
      ctx.lineTo(x+r,y+h); ctx.quadraticCurveTo(x,y+h,x,y+h-r);
      ctx.lineTo(x,y+r); ctx.quadraticCurveTo(x,y,x+r,y);
      ctx.closePath();
    }

    function btn(label: string, x: number, y: number, w: number, h: number) {
      roundRect(x,y,w,h,10); ctx.fillStyle="#e8a0bf"; ctx.fill();
      ctx.strokeStyle="#c07090"; ctx.lineWidth=2; ctx.stroke();
      ctx.fillStyle="#4a1a2a"; ctx.font="bold 18px 'Courier New',monospace";
      ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.fillText(label, x+w/2, y+h/2);
    }

    function drawSmallFlower(x: number, y: number, s: number, col: string) {
      ctx.fillStyle=col;
      ctx.fillRect(x-s, y-s/3, s*2, s/1.5);
      ctx.fillRect(x-s/3, y-s, s/1.5, s*2);
      ctx.fillStyle="#ffe080"; ctx.fillRect(x-s/4, y-s/4, s/2, s/2);
    }

    function drawLilyBouquet(cx2: number, cy: number, sc: number) {
      const s = sc;
      ctx.fillStyle="#3a8a18";
      ctx.fillRect(cx2-2*s,cy+10*s,4*s,40*s);
      ctx.fillRect(cx2+10*s,cy+20*s,4*s,30*s);
      ctx.fillRect(cx2-14*s,cy+20*s,4*s,30*s);
      ctx.fillStyle="#4aaa20";
      ctx.fillRect(cx2+4*s,cy+30*s,12*s,6*s);
      ctx.fillRect(cx2-18*s,cy+30*s,12*s,6*s);
      const lily = (ox: number, oy: number, col: string) => {
        ctx.fillStyle=col;
        ctx.fillRect(cx2+ox*s-4*s,cy+oy*s,8*s,14*s);
        ctx.fillRect(cx2+ox*s-10*s,cy+oy*s-8*s,8*s,14*s);
        ctx.fillRect(cx2+ox*s+2*s,cy+oy*s-8*s,8*s,14*s);
        ctx.fillStyle="#ffe080"; ctx.fillRect(cx2+ox*s-3*s,cy+oy*s,6*s,6*s);
      };
      lily(-12,-10,"#f070a8"); lily(0,-18,"#f090c0"); lily(12,-10,"#f060a0");
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // RENDER: TITLE / INTRO / VICTORY
    // ═══════════════════════════════════════════════════════════════════════════

    function drawTitle() {
      ctx.fillStyle="#fce4f0"; ctx.fillRect(0,0,W,H);
      drawSmallFlower(60,60,22,"#f9a8d4");
      drawSmallFlower(W-60,60,22,"#b6e4a1");
      drawSmallFlower(60,H-60,22,"#f9d4a8");
      drawSmallFlower(W-60,H-60,22,"#a8d4f9");
      drawSmallFlower(W/2,H-70,18,"#f9c4e4");
      drawLilyBouquet(W/2, H/2-110, 0.85);
      ctx.save(); ctx.textAlign="center";
      ctx.font="bold 42px 'Courier New',monospace"; ctx.fillStyle="#6b1a3a";
      ctx.shadowColor="#f9a8d4"; ctx.shadowBlur=14;
      ctx.fillText("Petal Quest", W/2, H/2-22);
      ctx.shadowBlur=0; ctx.font="16px 'Courier New',monospace"; ctx.fillStyle="#9b3a6a";
      ctx.fillText("Episode One: The Lily in Lilburn", W/2, H/2+12);
      ctx.restore();
      btn("Begin", W/2-70, H/2+60, 140, 44);
      ctx.save(); ctx.textAlign="center"; ctx.font="11px 'Courier New',monospace"; ctx.fillStyle="#c07090";
      ctx.fillText("Press Enter or click Begin", W/2, H/2+122); ctx.restore();
    }

    function drawIntro() {
      ctx.fillStyle="#1a0a12"; ctx.fillRect(0,0,W,H);
      for (let i=0;i<60;i++) {
        ctx.fillStyle=`rgba(255,220,240,${0.3+(i%5)*0.1})`;
        ctx.fillRect((i*113)%W,(i*79)%(H-100),2,2);
      }
      drawSmallFlower(W/2,80,28,"#f9a8d4");
      ctx.save(); ctx.textAlign="center";
      ctx.font="bold 22px 'Courier New',monospace"; ctx.fillStyle="#f9c4e4";
      const lines = [
        "A gentle wind has scattered","the petals of a special lily","across Lilburn.",
        "","Find every petal,","and the flower will bloom again.",
      ];
      lines.forEach((l,i) => ctx.fillText(l, W/2, H/2-60+i*24));
      ctx.restore();
      btn("Start Adventure", W/2-90, H/2+90, 180, 44);
    }

    function drawVictory(ts: number) {
      ctx.fillStyle="#fff0f8"; ctx.fillRect(0,0,W,H);
      for (let i=0;i<14;i++) {
        ctx.save(); ctx.globalAlpha=0.55;
        drawSmallFlower(((i*97+ts*0.015)%W), 40+Math.sin(ts*0.001+i)*25+(i*38)%(H-100), 10,"#f9a8d4");
        ctx.restore();
      }
      drawLilyBouquet(W/2, H/2-90, 1.3);
      ctx.save(); ctx.textAlign="center";
      ctx.font="bold 34px 'Courier New',monospace"; ctx.fillStyle="#6b1a3a";
      ctx.shadowColor="#f9a8d4"; ctx.shadowBlur=16;
      ctx.fillText("The Lily Blooms", W/2, H/2+14); ctx.shadowBlur=0;
      ctx.font="17px 'Courier New',monospace"; ctx.fillStyle="#9b3a6a";
      ctx.fillText("You found every petal.", W/2, H/2+50); ctx.fillStyle="#b05080";
      ctx.fillText("The lily blooms because of you.", W/2, H/2+74);
      ctx.restore();
      btn("Play Again", W/2-90, H/2+130, 180, 44);
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // RENDER: GAME WORLD
    // ═══════════════════════════════════════════════════════════════════════════

    function drawTile(t: number, wx: number, wy: number) {
      const x = wx, y = wy;
      ctx.fillStyle = COLOR[t] ?? "#7ec850";
      ctx.fillRect(x, y, TILE, TILE);

      if (t === T.GRASS) {
        ctx.fillStyle="#6db840";
        ctx.fillRect(x+4,y+10,2,3); ctx.fillRect(x+18,y+20,2,3); ctx.fillRect(x+26,y+6,2,3);
      } else if (t === T.TREE) {
        ctx.fillStyle="#5a3a1a"; ctx.fillRect(x+12,y+20,8,12);
        ctx.fillStyle="#1e6b1e"; ctx.fillRect(x+4,y+4,24,20);
        ctx.fillStyle="#2d8c2d"; ctx.fillRect(x+6,y+6,8,6);
      } else if (t === T.WATER) {
        ctx.fillStyle="#5ab9e8"; ctx.fillRect(x+2,y+8,10,3); ctx.fillRect(x+18,y+18,10,3);
        ctx.fillStyle="#7dd0f5"; ctx.fillRect(x+10,y+14,8,2);
      } else if (t === T.BUILDING) {
        ctx.fillStyle="#8b6030"; ctx.fillRect(x+1,y+1,TILE-2,TILE-2);
        ctx.fillStyle="#f0d090"; ctx.fillRect(x+4,y+6,10,10); ctx.fillRect(x+18,y+6,10,10);
        ctx.fillStyle="#7a5020"; ctx.fillRect(x,y,TILE,5);
      } else if (t === T.FENCE) {
        ctx.fillStyle="#7a5a30"; ctx.fillRect(x,y+13,TILE,6);
        ctx.fillRect(x+4,y+4,6,TILE-8); ctx.fillRect(x+22,y+4,6,TILE-8);
      } else if (t === T.FLOWER) {
        ctx.fillStyle="#4a9a20"; ctx.fillRect(x+14,y+16,4,12);
        ctx.fillStyle="#f980b0"; ctx.fillRect(x+10,y+8,6,6); ctx.fillRect(x+16,y+8,6,6);
        ctx.fillRect(x+10,y+14,6,6); ctx.fillRect(x+16,y+14,6,6);
        ctx.fillStyle="#ffe060"; ctx.fillRect(x+13,y+11,6,6);
      } else if (t === T.BENCH) {
        ctx.fillStyle="#8b6a4a"; ctx.fillRect(x+4,y+14,24,6);
        ctx.fillRect(x+4,y+8,24,4); ctx.fillRect(x+6,y+20,4,8); ctx.fillRect(x+22,y+20,4,8);
      } else if (t === T.PATH) {
        ctx.fillStyle="#c0a070"; ctx.fillRect(x+6,y+8,4,4); ctx.fillRect(x+18,y+18,4,4);
      } else if (t === T.SIGN) {
        ctx.fillStyle="#6a4010"; ctx.fillRect(x+14,y+12,4,16);
        ctx.fillStyle="#c09050"; ctx.fillRect(x+8,y+4,16,12);
        ctx.fillStyle="#6a4010"; ctx.fillRect(x+10,y+6,4,3); ctx.fillRect(x+16,y+6,6,3);
      } else if (t === T.STATUE) {
        ctx.fillStyle="#7070a0"; ctx.fillRect(x+10,y+6,12,22);
        ctx.fillStyle="#9090c0"; ctx.fillRect(x+12,y+4,8,8);
        ctx.fillStyle="#5050808"; ctx.fillRect(x+8,y+26,16,6);
      } else if (t === T.TRACKS) {
        ctx.fillStyle="#505050"; ctx.fillRect(x,y+6,TILE,4); ctx.fillRect(x,y+22,TILE,4);
        ctx.fillStyle="#606060"; for(let i=0;i<4;i++) ctx.fillRect(x+i*8,y+4,4,24);
      } else if (t === T.BRIDGE) {
        ctx.fillStyle="#a07030"; ctx.fillRect(x,y+10,TILE,12);
        ctx.fillStyle="#c09040"; ctx.fillRect(x+2,y+10,4,12); ctx.fillRect(x+26,y+10,4,12);
        ctx.fillStyle="#805020"; ctx.fillRect(x,y+10,TILE,3); ctx.fillRect(x,y+19,TILE,3);
      } else if (t === T.GRAVEL) {
        ctx.fillStyle="#a09080"; ctx.fillRect(x+4,y+4,5,5); ctx.fillRect(x+14,y+14,5,5); ctx.fillRect(x+22,y+8,5,5);
      }
    }

    function drawMap(cam: { cx: number; cy: number }) {
      const map = currentMap();
      const startCol = Math.max(0, Math.floor(cam.cx / TILE));
      const endCol   = Math.min(map.cols, startCol + VW + 2);
      const startRow = Math.max(0, Math.floor(cam.cy / TILE));
      const endRow   = Math.min(map.rows, startRow + VH + 2);

      for (let row = startRow; row < endRow; row++) {
        for (let col = startCol; col < endCol; col++) {
          const wx = col * TILE - cam.cx;
          const wy = row * TILE - cam.cy;
          drawTile(map.tiles[row][col], wx, wy);
        }
      }
    }

    function drawPetals(cam: { cx: number; cy: number }, ts: number) {
      for (const petal of state.petals) {
        if (petal.collected || petal.mapId !== state.mapId) continue;
        const wx = petal.tx * TILE - cam.cx;
        const wy = petal.ty * TILE - cam.cy;
        const bob = Math.sin(ts * 0.003) * 3;
        ctx.save();
        ctx.shadowColor="#f9a8d4"; ctx.shadowBlur=12;
        ctx.fillStyle="#ff80c0";
        ctx.fillRect(wx+10, wy+6+bob, 12, 4);
        ctx.fillRect(wx+14, wy+2+bob, 4, 12);
        ctx.fillStyle="#ffc0e0"; ctx.fillRect(wx+14, wy+6+bob, 4, 4);
        ctx.restore();
        const sp = (ts * 0.005 + petal.tx) % 1;
        ctx.fillStyle=`rgba(255,180,220,${0.4+sp*0.4})`;
        ctx.fillRect(wx+6, wy+6+bob, 2, 2); ctx.fillRect(wx+24, wy+12+bob, 2, 2);
      }
    }

    function drawNPCs(cam: { cx: number; cy: number }, ts: number) {
      const map = currentMap();
      for (const npc of map.npcs) {
        const wx = npc.tx * TILE - cam.cx;
        const wy = npc.ty * TILE - cam.cy;
        const bob = Math.sin(ts * 0.002 + npc.tx) * 2;
        ctx.fillStyle="rgba(0,0,0,0.2)"; ctx.fillRect(wx+6, wy+26, 20, 6);
        ctx.fillStyle=npc.color;         ctx.fillRect(wx+8, wy+12+bob, 16, 14);
        ctx.fillStyle=npc.headColor;     ctx.fillRect(wx+10, wy+4+bob, 12, 10);
        ctx.fillStyle="#3a2010"; ctx.fillRect(wx+12, wy+7+bob, 3, 3); ctx.fillRect(wx+17, wy+7+bob, 3, 3);
        // proximity check for E hint
        const dx = Math.abs(npc.tx - state.player.tx);
        const dy2 = Math.abs(npc.ty - state.player.ty);
        if (dx + dy2 <= 1) {
          ctx.save(); ctx.font="bold 10px 'Courier New',monospace"; ctx.fillStyle="#ffe060";
          ctx.textAlign="center"; ctx.shadowColor="#8b6000"; ctx.shadowBlur=4;
          ctx.fillText("[E]", wx+16, wy-4+bob); ctx.restore();
        }
      }
    }

    function drawPlayer(cam: { cx: number; cy: number }, ts: number) {
      const wx = state.player.tx * TILE - cam.cx;
      const wy = state.player.ty * TILE - cam.cy;
      const facing = state.player.facing;
      const walk = Math.sin(ts * 0.01) * 2;
      ctx.fillStyle="rgba(0,0,0,0.25)"; ctx.fillRect(wx+4, wy+26, 24, 6);
      ctx.fillStyle="#d070b0"; ctx.fillRect(wx+8, wy+14, 16, 14);
      ctx.fillStyle="#f5c9a0";
      if (facing===0||facing===2) {
        ctx.fillRect(wx+4,  wy+14+walk, 4, 8);
        ctx.fillRect(wx+24, wy+14-walk, 4, 8);
      } else {
        ctx.fillRect(wx+4, wy+14, 4, 8); ctx.fillRect(wx+24, wy+14, 4, 8);
      }
      ctx.fillStyle="#f5c9a0"; ctx.fillRect(wx+10, wy+4, 12, 11);
      ctx.fillStyle="#6a3010"; ctx.fillRect(wx+8, wy+2, 16, 6); ctx.fillRect(wx+8, wy+2, 4, 12);
      ctx.fillStyle="#2a1808";
      if (facing===2) { ctx.fillRect(wx+13,wy+8,3,3); ctx.fillRect(wx+18,wy+8,3,3); }
      else if (facing===0) { ctx.fillRect(wx+13,wy+6,3,3); ctx.fillRect(wx+18,wy+6,3,3); }
      else if (facing===1) { ctx.fillRect(wx+18,wy+7,3,3); }
      else { ctx.fillRect(wx+11,wy+7,3,3); }
      ctx.fillStyle="#5a3020"; ctx.fillRect(wx+8,wy+26,6,4); ctx.fillRect(wx+18,wy+26,6,4);
    }

    function drawHUD() {
      ctx.fillStyle="rgba(20,6,16,0.85)"; ctx.fillRect(0,0,W,30);
      ctx.fillStyle="#f9c4e4"; ctx.font="bold 14px 'Courier New',monospace";
      ctx.textAlign="left"; ctx.textBaseline="middle";
      ctx.fillText(`Petals: ${state.petalsCollected} / 5`, 10, 15);
      ctx.textAlign="right"; ctx.fillStyle="#e0a0c0"; ctx.font="11px 'Courier New',monospace";
      ctx.fillText("Move: WASD / Arrows  |  Talk: E", W-10, 15);
    }

    function drawAreaName() {
      if (state.areaNameTimer <= 0) return;
      const alpha = Math.min(1, state.areaNameTimer / 20); // fade out last 20 frames
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.fillStyle="rgba(20,6,16,0.80)";
      roundRect(W/2-110, H/2-24, 220, 48, 10); ctx.fill();
      ctx.strokeStyle="#e8a0bf"; ctx.lineWidth=2; ctx.stroke();
      ctx.fillStyle="#f9c4e4"; ctx.font="bold 18px 'Courier New',monospace";
      ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.fillText(state.areaName, W/2, H/2);
      ctx.restore();
    }

    function drawLockedHint() {
      if (state.lockedHintTimer <= 0) return;
      const alpha = Math.min(1, state.lockedHintTimer / 20);
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.fillStyle="rgba(20,6,16,0.88)";
      roundRect(W/2-140, H-100, 280, 50, 10); ctx.fill();
      ctx.strokeStyle="#e8a0bf"; ctx.lineWidth=2; ctx.stroke();
      ctx.fillStyle="#ffc0a0"; ctx.font="bold 13px 'Courier New',monospace";
      ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.fillText(`Collect ${4-state.petalsCollected} more petal(s) to open this path.`, W/2, H-75);
      ctx.restore();
    }

    function drawDialogue(npc: NPC) {
      const bw=W-80, bh=90, bx=40, by=H-bh-18;
      ctx.fillStyle="rgba(20,6,14,0.93)";
      roundRect(bx,by,bw,bh,12); ctx.fill();
      ctx.strokeStyle="#e8a0bf"; ctx.lineWidth=2; roundRect(bx,by,bw,bh,12); ctx.stroke();
      ctx.fillStyle="#f9a8d4"; ctx.font="bold 13px 'Courier New',monospace";
      ctx.textAlign="left"; ctx.textBaseline="top";
      ctx.fillText(npc.name, bx+14, by+12);
      // Word-wrap dialogue
      const words = npc.dialogue.split(" ");
      const maxW = bw - 28;
      let line = "", lines: string[] = [];
      ctx.font="13px 'Courier New',monospace";
      for (const word of words) {
        const test = line ? line+" "+word : word;
        if (ctx.measureText(test).width > maxW && line) { lines.push(line); line=word; }
        else line = test;
      }
      if (line) lines.push(line);
      ctx.fillStyle="#f0e0ec";
      lines.forEach((l,i) => ctx.fillText(l, bx+14, by+32+i*17));
      ctx.fillStyle="#c090b0"; ctx.font="11px 'Courier New',monospace";
      ctx.textAlign="right"; ctx.fillText("[E] close", bx+bw-10, by+bh-18);
    }

    function drawFade() {
      if (state.fade <= 0) return;
      ctx.fillStyle=`rgba(0,0,0,${state.fade})`;
      ctx.fillRect(0,0,W,H);
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // RENDER: LOCKED GROVE VISUAL (dim + barrier on park map)
    // ═══════════════════════════════════════════════════════════════════════════

    function drawLockedGroveBarrier(cam: { cx: number; cy: number }) {
      if (state.mapId !== "lilburnPark" || state.petalsCollected >= 4) return;
      // Draw a visual barrier at col 21, rows 7-8
      for (const row of [7, 8]) {
        const wx = 21 * TILE - cam.cx;
        const wy = row * TILE - cam.cy;
        ctx.fillStyle="rgba(60,20,80,0.65)";
        ctx.fillRect(wx, wy, TILE, TILE);
        ctx.strokeStyle="#c040e0"; ctx.lineWidth=2;
        ctx.strokeRect(wx+2, wy+2, TILE-4, TILE-4);
        // Lock icon
        ctx.fillStyle="#e0a0ff"; ctx.font="bold 16px monospace";
        ctx.textAlign="center"; ctx.textBaseline="middle";
        ctx.fillText("🔒", wx+TILE/2, wy+TILE/2);
      }
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // MAIN LOOP
    // ═══════════════════════════════════════════════════════════════════════════

    let rafId: number;

    function loop(ts: number) {
      const dt = Math.min(ts - lastTime, 80);
      lastTime = ts;

      ctx.clearRect(0, 0, W, H);

      if (state.screen === "title") {
        drawTitle();
      } else if (state.screen === "intro") {
        drawIntro();
      } else if (state.screen === "game") {
        update(dt, ts);
        const cam = camera();
        drawMap(cam);
        drawPetals(cam, ts);
        drawNPCs(cam, ts);
        drawPlayer(cam, ts);
        drawLockedGroveBarrier(cam);
        drawHUD();
        drawAreaName();
        drawLockedHint();
        if (state.dialogue) drawDialogue(state.dialogue.npc);
        drawFade();
      } else if (state.screen === "victory") {
        drawVictory(ts);
      }

      rafId = requestAnimationFrame(loop);
    }

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup",   onKeyUp);
      canvas.removeEventListener("click",   onClick);
    };
  }, []);

  return (
    <div style={{
      display:"flex", alignItems:"center", justifyContent:"center",
      width:"100vw", height:"100vh", background:"#1a0a12", overflow:"hidden",
    }}>
      <canvas
        ref={canvasRef}
        style={{
          imageRendering:"pixelated", maxWidth:"100%", maxHeight:"100%", display:"block",
          border:"3px solid #6b1a3a", boxShadow:"0 0 40px rgba(200,80,160,0.4)",
        }}
        tabIndex={0}
      />
    </div>
  );
}
