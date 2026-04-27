import { useEffect, useRef } from "react";

// ─────────────────────────────────────────────────────────────────────────────
// PETAL QUEST — Multi-map Pokémon-style engine with gym puzzles
// ─────────────────────────────────────────────────────────────────────────────

export default function PetalQuest() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const TILE = 32, VW = 20, VH = 16, W = VW * TILE, H = VH * TILE;
    canvas.width = W; canvas.height = H;

    // ── Tile IDs ──────────────────────────────────────────────────────────────
    const T = {
      GRASS:0, PATH:1, TREE:2, WATER:3, BUILDING:4, FENCE:5, FLOWER:6, BENCH:7,
      SIGN:8, STATUE:9, TRACKS:10, BRIDGE:11, GRAVEL:12,
      LILYPAD:13,       // walkable — triggers slide when stepped on
      ROCK:14,          // solid pond blocker
      SWITCH:15,        // solid, E to activate
      SWITCH_ON:16,     // solid, activated state
      GATE:17,          // solid barrier
      GATE_OPEN:18,     // walkable — gate opened
      FLOWERPAD:19,     // walkable — step-on puzzle trigger
      FLOWERPAD_LIT:20, // walkable — activated
      PEDESTAL:21,      // solid grove decoration
      PEDESTAL_LIT:22,  // solid — glowing
    } as const;
    type TileId = typeof T[keyof typeof T];

    const SOLID = new Set<number>([
      T.TREE, T.WATER, T.BUILDING, T.FENCE, T.BENCH, T.SIGN, T.STATUE,
      T.ROCK, T.SWITCH, T.SWITCH_ON, T.GATE, T.PEDESTAL, T.PEDESTAL_LIT,
    ]);

    // ── Tile colours ──────────────────────────────────────────────────────────
    const COLOR: Record<number, string> = {
      [T.GRASS]:"#7ec850",[T.PATH]:"#d4b483",[T.TREE]:"#2d7a2d",[T.WATER]:"#4aa3d4",
      [T.BUILDING]:"#c8a86b",[T.FENCE]:"#8b6f47",[T.FLOWER]:"#f9a8d4",[T.BENCH]:"#a0856a",
      [T.SIGN]:"#b08040",[T.STATUE]:"#9090a8",[T.TRACKS]:"#787878",[T.BRIDGE]:"#c0903a",
      [T.GRAVEL]:"#b0a090",[T.LILYPAD]:"#4aa3d4",[T.ROCK]:"#4aa3d4",
      [T.SWITCH]:"#b0b0b0",[T.SWITCH_ON]:"#f0d060",[T.GATE]:"#7a5a30",[T.GATE_OPEN]:"#b08040",
      [T.FLOWERPAD]:"#8ec858",[T.FLOWERPAD_LIT]:"#c0f070",
      [T.PEDESTAL]:"#9090a8",[T.PEDESTAL_LIT]:"#ffe0a0",
    };

    // ── Dynamic tile overrides (puzzles mutate these) ─────────────────────────
    const dynTiles: Record<string, Map<string, number>> = {
      lilburnPark: new Map(), mainStreet: new Map(), libraryGarden: new Map(),
      railroadPath: new Map(), secretLilyGrove: new Map(), townSquare: new Map(),
    };
    const dk = (tx: number, ty: number) => `${tx},${ty}`;
    function getTile(mapId: string, tx: number, ty: number): number {
      const d = dynTiles[mapId]; if (d) { const k = dk(tx,ty); if (d.has(k)) return d.get(k)!; }
      const map = MAPS[mapId];
      if (!map || ty < 0 || ty >= map.rows || tx < 0 || tx >= map.cols) return T.TREE;
      return map.tiles[ty][tx];
    }
    function setTile(mapId: string, tx: number, ty: number, id: number) {
      dynTiles[mapId].set(dk(tx,ty), id);
    }

    // ── Types ─────────────────────────────────────────────────────────────────
    interface Exit { tx:number; ty:number; toMap:string; spawnX:number; spawnY:number; locked?:boolean; }
    interface NPC  { tx:number; ty:number; color:string; headColor:string; name:string; dialogue:string; }
    interface Petal { id:string; mapId:string; tx:number; ty:number; collected:boolean; }
    interface GameMap { id:string; name:string; cols:number; rows:number; tiles:number[][]; exits:Exit[]; npcs:NPC[]; spawnX:number; spawnY:number; }

    // ── Puzzle State ──────────────────────────────────────────────────────────
    // Main Street — 3 cart switches in order: cart0→cart2→cart1
    // Correct order indices: [0, 2, 1]
    const PS = {
      mainStreet: { solved:false, seq:[] as number[], correct:[0,2,1] },
      libraryGarden: { solved:false, seq:[] as number[], correct:[1,2,3,0], lit:[false,false,false,false] },
      // E→S→W→N = indices 1,2,3,0
      railroadPath: { solved:false, swA:false, swB:false, swC:false },
    };

    // Switch / flowerpad positions (for E-key interaction)
    const SW_POS = {
      mainStreet: [
        { tx:6,  ty:8,  color:"#f080b0", label:"Pink"   },  // 0
        { tx:14, ty:8,  color:"#70a0f8", label:"Blue"   },  // 1
        { tx:11, ty:9,  color:"#f0d060", label:"Yellow" },  // 2
      ],
      railroadPath: [
        { tx:5,  ty:4, id:"A" },  // LEFT
        { tx:18, ty:4, id:"B" },  // RIGHT
        { tx:11, ty:4, id:"C" },  // CENTER (the trap)
      ],
    };
    const FP_POS = [ // libraryGarden flower pad positions, dir: 0=N,1=E,2=S,3=W
      { tx:12, ty:4,  dir:0, name:"North" },
      { tx:14, ty:6,  dir:1, name:"East"  },
      { tx:12, ty:10, dir:2, name:"South" },
      { tx:9,  ty:6,  dir:3, name:"West"  },
    ];
    // Railroad gate positions (left and right of crossing)
    const RR_GATE  = { tx:10, ty:9 };
    const RR_GATE2 = { tx:13, ty:9 };

    // ═══════════════════════════════════════════════════════════════════════════
    // MAP DEFINITIONS
    // ═══════════════════════════════════════════════════════════════════════════
    const G=T.GRASS, P=T.PATH, Tr=T.TREE, W3=T.WATER,
          B=T.BUILDING, F=T.FENCE, Fl=T.FLOWER, Be=T.BENCH,
          Sg=T.SIGN, St=T.STATUE, Tk=T.TRACKS, Br=T.BRIDGE, Gv=T.GRAVEL,
          LP=T.LILYPAD, Rk=T.ROCK, Sw=T.SWITCH, Gt=T.GATE, Fp=T.FLOWERPAD, Pd=T.PEDESTAL;

    // ── 1. TOWN SQUARE (23 × 18) ─────────────────────────────────────────────
    const townSquareTiles: number[][] = [
      [Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr, P, P, P,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr],//0
      [Tr, G, G, G, G, G, G,Fl, G, G, P, G, P, G, G,Fl, G, G, G, G, G, G,Tr],//1
      [Tr, G, B, B, B, G, G, G, G, G, P, G, P, G, G, G, G, B, B, B, G, G,Tr],//2
      [Tr, G, B, B, B, G, G, G,Fl, G, G, G, G, G,Fl, G, G, B, B, B, G, G,Tr],//3
      [Tr, G, G, G, G, G,Fl, G, G, G, G, G, G, G, G, G,Fl, G, G, G, G, G,Tr],//4
      [Tr, G, G, P, P, P, P, P, P, P, P, P, P, P, P, P, P, P, P, G, G, G,Tr],//5
      [Tr, G, G, P,Be,Be, G, G,Sg, G, G, G, G, G,Sg, G, G,Be,Be, P, G, G,Tr],//6
      [ P, P, P, P, G, G, G,W3,W3,W3, G, G, G,W3,W3,W3, G, G, G, P, P, P, P],//7
      [ P, G, G, P, G, G, G,W3,W3,W3, G, G, G,W3,W3,W3, G, G, G, P, G, G, P],//8
      [ P, P, P, P, G, G,Fl, G, G, G, G, G, G, G, G, G,Fl, G, G, P, P, P, P],//9
      [Tr, G, G, P,Be, G, G, G, G, G, G, G, G, G, G, G, G, G,Be, P, G, G,Tr],//10
      [Tr, G, G, P, G, G,Fl, G, G, G, G, G, G, G, G, G,Fl, G, G, P, G, G,Tr],//11
      [Tr, G, G, P, P, P, P, P, P, P, P, P, P, P, P, P, P, P, P, P, G, G,Tr],//12
      [Tr, G, G, G, G, G, G,Sg, G, G, G, G, G, G, G,Sg, G, G, G, G, G, G,Tr],//13
      [Tr, G,Fl, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G,Fl, G, G,Tr],//14
      [Tr, G, G, G,Fl, G, G, G, G, G, P, G, P, G, G, G, G, G,Fl, G, G, G,Tr],//15
      [Tr, G, G, G, G, G, G, G, G, G, P, G, P, G, G, G, G, G, G, G, G, G,Tr],//16
      [Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr, P, P, P,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr],//17
    ];
    const townSquare: GameMap = {
      id:"townSquare", name:"Town Square", cols:23, rows:18,
      tiles:townSquareTiles, spawnX:11, spawnY:13,
      exits:[
        {tx:10,ty:0,toMap:"lilburnPark",spawnX:10,spawnY:16},
        {tx:11,ty:0,toMap:"lilburnPark",spawnX:11,spawnY:16},
        {tx:12,ty:0,toMap:"lilburnPark",spawnX:12,spawnY:16},
        {tx:22,ty:7,toMap:"mainStreet",spawnX:1,spawnY:7},
        {tx:22,ty:8,toMap:"mainStreet",spawnX:1,spawnY:8},
        {tx:22,ty:9,toMap:"mainStreet",spawnX:1,spawnY:9},
        {tx:0,ty:7,toMap:"libraryGarden",spawnX:20,spawnY:7},
        {tx:0,ty:8,toMap:"libraryGarden",spawnX:20,spawnY:8},
        {tx:0,ty:9,toMap:"libraryGarden",spawnX:20,spawnY:9},
        {tx:10,ty:17,toMap:"railroadPath",spawnX:11,spawnY:1},
        {tx:11,ty:17,toMap:"railroadPath",spawnX:12,spawnY:1},
        {tx:12,ty:17,toMap:"railroadPath",spawnX:13,spawnY:1},
      ],
      npcs:[{ tx:9,ty:8, color:"#e78c6e", headColor:"#f5c9a0", name:"Gardener Mae",
        dialogue:"Flowers remember the people who care for them. Puzzle your way to each petal — they won't come easily!" }],
    };

    // ── 2. LILBURN PARK (22 × 18) — LILY PAD SLIDE PUZZLE ───────────────────
    // Pond: row2 cols 2-6. LP tiles at (3,2),(4,2),(5,2); col5 also LP at (5,3)
    // Rock blocker at (6,2). Land island (petal) at (5,4).
    // Entry: row1 col 3 or 4 (col 5 blocked by tree). 
    // Solution: south→stop at (3or4,2), east→stop at (5,2), south→land at (5,4)
    const lilburnParkTiles: number[][] = [
      [Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr],//0
      [Tr, G, G, G, G,Tr,Tr, G, G, G, G, G, G, G, G, G,Tr, G, G, G, G,Tr],//1 col5,6=Tr blocks direct south
      [Tr, G,W3,LP,LP,LP,Rk,W3, G,Fl,Fl, G, G,Fl,Fl, G,Tr, G, G, G, G,Tr],//2 pond row
      [Tr, G,W3,W3,W3,LP,W3,W3, G, G, G, G, G, G, G, G, G, G, G, G, G,Tr],//3
      [Tr, G,W3,W3,W3, G,W3,W3, G, G, G, G, G, G, G, G,Tr, G,Be, G, G,Tr],//4 col5=G = petal island!
      [Tr, G,W3,W3,W3,W3,W3, G, G, G,Fl, G, G,Fl, G, G, G, G,Be, G, G,Tr],//5
      [Tr, G, G, G, G, G, G, P, P, P, P, P, P, P, P, P,Tr, G, G, G, G,Tr],//6
      [Tr, G,Tr, G, G, G, G, P, G, G, G, G, G, G, G, P,Tr,Sg, G, G, G, P],//7 ← grove exit
      [Tr, G,Tr, G,Fl, G, G, P, G, G, G, G, G, G, G, P, G, G, G, G, G, P],//8 ← grove exit
      [Tr, G, G, G, G, G, G, P, G, G, G, G, G, G, G, P,Tr, G,Fl, G, G,Tr],//9
      [Tr, G, G, G, G, G, G, P, P, P, P, P, P, P, P, P,Tr, G, G,Be, G,Tr],//10
      [Tr, G,Tr, G, G,Fl, G, G, G, G, G, G, G, G, G, G, G, G, G,Be, G,Tr],//11
      [Tr, G,Tr, G, G, G, G,Fl, G, G, G, G, G, G, G, G, G, G, G, G, G,Tr],//12
      [Tr, G, G, G, G, G, G, G, G, G, G, G, G, G, G,Tr,Tr, G, G, G, G,Tr],//13
      [Tr, G, G,Fl, G, G, G, G, G, G, G, G, G,Fl, G,Tr,Tr, G, G, G, G,Tr],//14
      [Tr, G, G, G, G, G, G, G, G, P,Sg, G, G, G, G, G, G, G, G, G, G,Tr],//15
      [Tr, G, G, G, G, G, G, G, G, P, G, G, P, G, G, G, G, G, G, G, G,Tr],//16
      [Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr, P, P, P, P,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr],//17
    ];
    const lilburnPark: GameMap = {
      id:"lilburnPark", name:"Lilburn Park", cols:22, rows:18,
      tiles:lilburnParkTiles, spawnX:10, spawnY:15,
      exits:[
        {tx:9,ty:17,toMap:"townSquare",spawnX:10,spawnY:1},
        {tx:10,ty:17,toMap:"townSquare",spawnX:11,spawnY:1},
        {tx:11,ty:17,toMap:"townSquare",spawnX:11,spawnY:1},
        {tx:12,ty:17,toMap:"townSquare",spawnX:12,spawnY:1},
        {tx:21,ty:7,toMap:"secretLilyGrove",spawnX:1,spawnY:6,locked:true},
        {tx:21,ty:8,toMap:"secretLilyGrove",spawnX:1,spawnY:7,locked:true},
      ],
      npcs:[{ tx:8,ty:7, color:"#7bbf6a", headColor:"#b0d890", name:"Tiny Frog",
        dialogue:"Ribbit! Lily pads are slippery! Step south onto one, then slide EAST — the rock will stop you right where you need to be!" }],
    };

    // ── 3. MAIN STREET (22 × 18) — FLOWER CART SWITCH PUZZLE ────────────────
    // 3 cart switches at (6,8)=pink, (14,8)=blue, (11,9)=yellow
    // Correct order: Pink(0) → Yellow(2) → Blue(1)
    // Cart Lady: "First pink, then yellow, then blue!"
    // Petal at (13,7) — flag-gated (only visible/collectible when solved)
    const mainStreetTiles: number[][] = [
      [Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr],//0
      [Tr, G, G, G, G, G, G, G, G, G, G,Sg, G, G, G, G, G, G, G, G, G,Tr],//1
      [Tr, G, B, B, B, B, G, B, B, B, B, G, B, B, B, B, G, B, B, B, G,Tr],//2
      [Tr, G, B, B, B, B, G, B, B, B, B, G, B, B, B, B, G, B, B, B, G,Tr],//3
      [Tr, G, B, B, B, B, G, B, B, B, B, G, B, B, B, B, G, B, B, B, G,Tr],//4
      [Tr, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G,Tr],//5
      [Tr, P, P, P, P, P, P, P, P, P, P, P, P, P, P, P, P, P, P, P, P,Tr],//6
      [ P, P, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, P,Tr],//7 petal at col13 (flag-gated)
      [ P, P, G, G,Be, G,Sw, G, G, G, G, G, G, G,Sw, G, G, G, G, G, P,Tr],//8 Sw=switch pink(col6) blue(col14)
      [ P, P, G, G,Be, G, G, G, G, G, G,Sw, G, G, G, G, G, G, G, G, P,Tr],//9 Sw=yellow(col11)
      [Tr, P, P, P, P, P, P, P, P, P, P, P, P, P, P, P, P, P, P, P, P,Tr],//10
      [Tr, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G,Tr],//11
      [Tr, G, B, B, B, B, G, B, B, B, B, G, B, B, B, B, G, B, B, B, G,Tr],//12
      [Tr, G, B, B, B, B, G, B, B, B, B, G, B, B, B, B, G, B, B, B, G,Tr],//13
      [Tr, G, B, B, B, B, G, B, B, B, B, G, B, B, B, B, G, B, B, B, G,Tr],//14
      [Tr, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G,Tr],//15
      [Tr, G, G,Fl, G, G,Fl, G, G,Fl, G, G,Fl, G, G,Fl, G, G,Fl, G, G,Tr],//16
      [Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr],//17
    ];
    const mainStreet: GameMap = {
      id:"mainStreet", name:"Main Street", cols:22, rows:18,
      tiles:mainStreetTiles, spawnX:2, spawnY:8,
      exits:[
        {tx:0,ty:7,toMap:"townSquare",spawnX:21,spawnY:7},
        {tx:0,ty:8,toMap:"townSquare",spawnX:21,spawnY:8},
        {tx:0,ty:9,toMap:"townSquare",spawnX:21,spawnY:9},
      ],
      npcs:[
        { tx:17,ty:7, color:"#f4c06b", headColor:"#f8daa0", name:"Flower Cart Lady",
          dialogue:"Only someone kind can gather a lily back together. Press the pink cart first, then yellow, then blue — in that exact order!" },
        { tx:2,ty:7, color:"#a08ec0", headColor:"#e0c8f8", name:"Café Poet",
          dialogue:"I write poems about petals. One blew past my window just this morning... Try the carts in the right order! Pink, Yellow, Blue." },
      ],
    };

    // ── 4. LIBRARY GARDEN (22 × 18) — STATUE PATTERN PUZZLE ─────────────────
    // 4 flower pads around statue at (12,6)-(12,7): N(12,4) E(14,6) S(12,10) W(9,6)
    // Correct order: E(1)→S(2)→W(3)→N(0)  hint: "Sunrise east, walk south, set in the west, end at north"
    // Petal at (12,11) — flag-gated
    const libraryGardenTiles: number[][] = [
      [Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr],//0
      [Tr, B, B, B, B, B, B, B, B, B, G, G, G, G, G,Fl, G,Fl, G, G, G,Tr],//1
      [Tr, B, B, B, B, B, B, B, B, B, G,Fl, G, G, G, G, G, G, G, G, G,Tr],//2
      [Tr, B, B, B, B, B, B, B, B, B, G, G, G,Fl, G, G,Fl, G, G,Fl, G,Tr],//3
      [Tr, G, G, G, G, G, G, G, G, G, G, G,Fp, G, G, G, G, G, G, G, G,Tr],//4 N flowerpad at col12
      [Tr, G, G,Fl,Fl, G, G,Fl,Fl, G, G, G, G, G, G,Be,Be, G, G, G, G,Tr],//5
      [Tr, G, G,Fl,Fl, G, G,Fl,Fl, G,Fp, G,St, G,Fp,Be,Be, G, G, G, G,Tr],//6 W(10) St(12) E(14)
      [Tr, G, G, G, G, G, G, G, G, G, G, G,St, G, G, G, G, G, G, G, P, P],//7
      [Tr, P, P, P, P, P, P, P, P, P, P, P, P, P, P, P, P, P, P, P, P, P],//8 path row (exit)
      [Tr, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, P, P],//9
      [Tr, G, G, G, G, G, G, G, G, G, G, G,Fp, G, G, G, G, G, G, G, G,Tr],//10 S flowerpad at col12
      [Tr, G,Fl, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G,Tr],//11 petal at col12 (flag-gated)
      [Tr, G, G, G,Be, G, G, G, G,Fl, G, G, G,Fl, G, G, G,Be, G, G, G,Tr],//12
      [Tr, G, G, G,Be, G, G, G, G, G, G, G, G, G, G, G, G,Be, G, G, G,Tr],//13
      [Tr, G, G, G, G, G, G, G,Fl, G, G, G, G, G,Fl, G, G, G, G, G, G,Tr],//14
      [Tr, G, G, G, G,Fl, G, G, G, G, G, G, G, G, G, G,Fl, G, G, G, G,Tr],//15
      [Tr, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G,Tr],//16
      [Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr],//17
    ];
    const libraryGarden: GameMap = {
      id:"libraryGarden", name:"Library Garden", cols:22, rows:18,
      tiles:libraryGardenTiles, spawnX:18, spawnY:8,
      exits:[
        {tx:21,ty:7,toMap:"townSquare",spawnX:1,spawnY:7},
        {tx:21,ty:8,toMap:"townSquare",spawnX:1,spawnY:8},
        {tx:21,ty:9,toMap:"townSquare",spawnX:1,spawnY:9},
      ],
      npcs:[{ tx:5,ty:12, color:"#6888d0", headColor:"#c8d8f8", name:"Library Kid",
        dialogue:"I read that lilies bloom for those who follow the sun. East first, then south, then west, then north. The statue knows!" }],
    };

    // ── 5. RAILROAD PATH (24 × 14) — TRACK SWITCH PUZZLE ────────────────────
    // 3 switches: LEFT(5,4) CENTER(11,4) RIGHT(18,4)
    // 2 gates at (10,9) and (13,9) block passage south across tracks
    // Correct: LEFT=ON, CENTER=OFF, RIGHT=ON → both gates open
    // NPC hint: "Flip first and last — leave the center switch dark!"
    // Petal at (11,11) — physically gated
    const railroadPathTiles: number[][] = [
      [Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr, P, P, P, P,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr],//0
      [Tr, G, G, G, G, G, G, G, G, G, P, G, G, P, G, G, G, G, G, G, G, G, G,Tr],//1
      [Tr, G, F, F, F, F, F, F, F, F, G, G, G, G, F, F, F, F, F, F, F, F, G,Tr],//2
      [Tr, G, G, G, G, G, G, G, G, G,Gv,Tk,Tk,Gv, G, G, G, G, G, G, G, G, G,Tr],//3
      [Tr,Fl, G, G, G,Sw, G, G, G, G,Gv,Sw,Tk,Gv, G, G, G, G,Sw, G, G, G,Fl,Tr],//4 SwL(5) SwC(11) SwR(18)
      [Tr, G, G, G, G, G, G, G, G, G,Gv,Tk,Tk,Gv, G, G, G, G, G, G, G, G, G,Tr],//5
      [Tr, G, F, F, F, F, F, F, F, F, G, G, G, G, F, F, F, F, F, F, F, F, G,Tr],//6
      [Tr, G, G, G, G, G, G, G, G,Gv,Gv,Tk,Tk,Gv,Gv, G, G, G, G, G, G, G, G,Tr],//7
      [Tr, G, G,Fl, G, G, G, G, G,Gv,Gv,Tk,Tk,Gv,Gv, G, G, G,Fl, G, G, G, G,Tr],//8
      [Tr, G, G, G, G, G, G, G, G,Gv,Gt,Tk,Tk,Gt,Gv, G,Sg, G, G, G, G, G, G,Tr],//9 Gate L(10) Gate R(13)
      [Tr, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G,Tr],//10
      [Tr, G,Fl, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G,Fl, G, G,Tr],//11 petal at col11
      [Tr, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G,Tr],//12
      [Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr],//13
    ];
    const railroadPath: GameMap = {
      id:"railroadPath", name:"Railroad Path", cols:24, rows:14,
      tiles:railroadPathTiles, spawnX:11, spawnY:2,
      exits:[
        {tx:10,ty:0,toMap:"townSquare",spawnX:10,spawnY:16},
        {tx:11,ty:0,toMap:"townSquare",spawnX:11,spawnY:16},
        {tx:12,ty:0,toMap:"townSquare",spawnX:12,spawnY:16},
        {tx:13,ty:0,toMap:"townSquare",spawnX:12,spawnY:16},
      ],
      npcs:[{ tx:16,ty:10, color:"#808080", headColor:"#c8c8b0", name:"Railroad Watcher",
        dialogue:"Three switches control the crossing gates. Flip LEFT and RIGHT — but leave the CENTER switch alone or you'll jam the whole line!" }],
    };

    // ── 6. SECRET LILY GROVE (18 × 14) — PEDESTAL FINALE ────────────────────
    // 4 pedestals light up based on petalsCollected; final petal at (9,6)
    const secretLilyGroveTiles: number[][] = [
      [Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr],//0
      [Tr,Fl,Fl, G,Fl,Fl, G,Fl,Fl, G,Fl,Fl, G,Fl,Fl,Fl,Fl,Tr],//1
      [Tr,Fl, G, G, G, G, G, G, G, G, G, G, G, G,Fl,Fl,Fl,Tr],//2
      [Tr, G, G,Fl, G, G,Fl, G, G,Fl, G, G,Fl, G, G, G, G,Tr],//3
      [Tr, G,Fl, G, G,Pd, G, G, G, G,Pd, G, G, G,Fl, G, G,Tr],//4 pedestals at (5,4) (10,4)
      [ P, P, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G,Tr],//5 west exit row5
      [ P, P, G,Fl, G, G, G, G, G, G, G, G, G, G, G,Fl, G,Tr],//6 petal at (9,6)
      [ P, P, G, G, G, G, G, G, G, G, G, G, G, G, G, G, G,Tr],//7 west exit row7
      [Tr, G, G, G,Fl, G, G, G, G, G, G, G,Fl, G, G, G, G,Tr],//8
      [Tr, G,Fl, G, G,Pd, G, G, G, G,Pd, G, G, G, G, G,Fl,Tr],//9 pedestals at (5,9) (10,9)
      [Tr,Fl, G, G, G, G, G,Fl, G, G,Fl, G, G, G, G, G,Fl,Tr],//10
      [Tr, G, G,Fl, G,Fl, G, G, G, G, G, G,Fl, G,Fl, G, G,Tr],//11
      [Tr,Fl,Fl,Fl,Fl, G, G,Fl,Fl,Fl,Fl,Fl,Fl, G,Fl,Fl,Fl,Tr],//12
      [Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr,Tr],//13
    ];
    const secretLilyGrove: GameMap = {
      id:"secretLilyGrove", name:"Secret Lily Grove", cols:18, rows:14,
      tiles:secretLilyGroveTiles, spawnX:2, spawnY:6,
      exits:[
        {tx:0,ty:5,toMap:"lilburnPark",spawnX:20,spawnY:7},
        {tx:0,ty:6,toMap:"lilburnPark",spawnX:20,spawnY:8},
        {tx:0,ty:7,toMap:"lilburnPark",spawnX:20,spawnY:8},
      ],
      npcs:[],
    };

    // Pedestal positions in grove (for rendering glow)
    const GROVE_PEDESTALS = [{tx:5,ty:4},{tx:10,ty:4},{tx:5,ty:9},{tx:10,ty:9}];

    const MAPS: Record<string, GameMap> = { townSquare, lilburnPark, mainStreet, libraryGarden, railroadPath, secretLilyGrove };

    // ═══════════════════════════════════════════════════════════════════════════
    // PETALS (global, persistent)
    // ═══════════════════════════════════════════════════════════════════════════
    const ALL_PETALS: Petal[] = [
      { id:"pond",    mapId:"lilburnPark",    tx:5,  ty:4,  collected:false }, // land island after slide
      { id:"cart",    mapId:"mainStreet",     tx:13, ty:7,  collected:false }, // flag-gated (puzzle solved)
      { id:"statue",  mapId:"libraryGarden",  tx:12, ty:11, collected:false }, // flag-gated
      { id:"track",   mapId:"railroadPath",   tx:11, ty:11, collected:false }, // physically gated
      { id:"grove",   mapId:"secretLilyGrove",tx:9,  ty:6,  collected:false }, // walk to collect
    ];

    // ═══════════════════════════════════════════════════════════════════════════
    // GAME STATE
    // ═══════════════════════════════════════════════════════════════════════════
    type Screen = "title"|"intro"|"game"|"victory";
    const state = {
      screen: "title" as Screen,
      mapId: "townSquare",
      player: { tx:11, ty:13, facing:2 },
      petals: ALL_PETALS,
      petalsCollected: 0,
      dialogue: null as {npc:NPC}|null,
      keys: {} as Record<string,boolean>,
      moveTimer: 0, moveDelay: 160,
      fade: 0, fadeDir: 0,
      pendingMap: null as string|null,
      pendingSpawn: null as {x:number;y:number}|null,
      areaName: "", areaNameTimer: 0,
      lockedHintTimer: 0,
      notification: "", notifTimer: 0,
      // Smooth visual positions (lerped each frame toward tile pos)
      pvx: 11*TILE, pvy: 13*TILE,
      camX: 48, camY: 64, // pre-computed for townSquare spawn (11,13)
      // Mobile D-pad state
      dpad: { up:false, down:false, left:false, right:false },
      eTouch: false,
    };
    // Detect touch device
    const isMobile = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    // D-pad & E-button canvas positions
    const DPX=86, DPY=H-86, DPBTN=36; // d-pad center, button size
    const EBTX=W-66, EBTY=H-66;       // E button center

    // ─── Helpers ──────────────────────────────────────────────────────────────
    function currentMap() { return MAPS[state.mapId]; }
    function isSolid(tx:number, ty:number, mapId:string): boolean {
      if (tx<0||ty<0||tx>=MAPS[mapId].cols||ty>=MAPS[mapId].rows) return true;
      return SOLID.has(getTile(mapId,tx,ty));
    }
    function camera() { return { cx:state.camX, cy:state.camY }; }
    function snapCamera() {
      const map=currentMap();
      let cx=state.pvx-(W/2)+TILE/2, cy=state.pvy-(H/2)+TILE/2;
      state.camX=Math.max(0,Math.min(cx,map.cols*TILE-W));
      state.camY=Math.max(0,Math.min(cy,map.rows*TILE-H));
    }
    function startTransition(toMap:string, sx:number, sy:number) {
      state.fadeDir=1; state.pendingMap=toMap; state.pendingSpawn={x:sx,y:sy};
    }
    function showAreaName(n:string) { state.areaName=n; state.areaNameTimer=180; }
    function showNotif(msg:string)  { state.notification=msg; state.notifTimer=160; }

    // ─── Lily-pad slide mechanic ──────────────────────────────────────────────
    function slideFrom(startX:number, startY:number, dx:number, dy:number) {
      let cx=startX, cy=startY;
      while (true) {
        const nx=cx+dx, ny=cy+dy;
        if (isSolid(nx,ny,state.mapId)) break;
        cx=nx; cy=ny;
        if (getTile(state.mapId,cx,cy) !== T.LILYPAD) break; // landed on non-pad
      }
      state.player.tx=cx; state.player.ty=cy;
    }

    // ─── Puzzle logic ──────────────────────────────────────────────────────────
    function resetMainStreet() {
      PS.mainStreet.seq=[];
      SW_POS.mainStreet.forEach(sw=>setTile("mainStreet",sw.tx,sw.ty,T.SWITCH));
      showNotif("The carts rumble and reset...");
    }

    function activateMainSwitch(idx:number) {
      if (PS.mainStreet.solved) return;
      // Toggle-off (re-press ON switch resets)
      if (PS.mainStreet.seq.includes(idx)) { resetMainStreet(); return; }
      PS.mainStreet.seq.push(idx);
      setTile("mainStreet",SW_POS.mainStreet[idx].tx,SW_POS.mainStreet[idx].ty,T.SWITCH_ON);
      const pos=PS.mainStreet.seq.length-1;
      if (idx !== PS.mainStreet.correct[pos]) {
        setTimeout(()=>resetMainStreet(), 700);
        showNotif("That order doesn't seem right...");
        return;
      }
      if (PS.mainStreet.seq.length===3) {
        PS.mainStreet.solved=true;
        showNotif("A hidden path opens behind the flower cart!");
      }
    }

    function resetLibraryPads() {
      PS.libraryGarden.seq=[];
      PS.libraryGarden.lit=[false,false,false,false];
      FP_POS.forEach(fp=>setTile("libraryGarden",fp.tx,fp.ty,T.FLOWERPAD));
      showNotif("The flowers dim...");
    }

    function activateFlowerPad(padIdx:number) {
      if (PS.libraryGarden.solved) return;
      if (PS.libraryGarden.lit[padIdx]) return; // already lit this step
      PS.libraryGarden.seq.push(padIdx);
      PS.libraryGarden.lit[padIdx]=true;
      setTile("libraryGarden",FP_POS[padIdx].tx,FP_POS[padIdx].ty,T.FLOWERPAD_LIT);
      const pos=PS.libraryGarden.seq.length-1;
      if (padIdx !== PS.libraryGarden.correct[pos]) {
        setTimeout(()=>resetLibraryPads(), 700);
        showNotif("The flowers dim...");
        return;
      }
      if (PS.libraryGarden.seq.length===4) {
        PS.libraryGarden.solved=true;
        showNotif("The statue glows warmly... a petal appears at its base!");
      }
    }

    function toggleRailroadSwitch(id:"A"|"B"|"C") {
      if (PS.railroadPath.solved) return;
      if (id==="A")      PS.railroadPath.swA=!PS.railroadPath.swA;
      else if (id==="B") PS.railroadPath.swB=!PS.railroadPath.swB;
      else               PS.railroadPath.swC=!PS.railroadPath.swC;
      setTile("railroadPath",SW_POS.railroadPath[0].tx,SW_POS.railroadPath[0].ty,
        PS.railroadPath.swA ? T.SWITCH_ON : T.SWITCH);
      setTile("railroadPath",SW_POS.railroadPath[1].tx,SW_POS.railroadPath[1].ty,
        PS.railroadPath.swB ? T.SWITCH_ON : T.SWITCH);
      setTile("railroadPath",SW_POS.railroadPath[2].tx,SW_POS.railroadPath[2].ty,
        PS.railroadPath.swC ? T.SWITCH_ON : T.SWITCH);
      // Correct: LEFT=ON, RIGHT=ON, CENTER=OFF
      if (PS.railroadPath.swA && PS.railroadPath.swB && !PS.railroadPath.swC) {
        setTile("railroadPath",RR_GATE.tx, RR_GATE.ty, T.GATE_OPEN);
        setTile("railroadPath",RR_GATE2.tx,RR_GATE2.ty,T.GATE_OPEN);
        PS.railroadPath.solved=true;
        showNotif("Both crossing gates swing open!");
      } else {
        setTile("railroadPath",RR_GATE.tx, RR_GATE.ty, T.GATE);
        setTile("railroadPath",RR_GATE2.tx,RR_GATE2.ty,T.GATE);
        if (PS.railroadPath.swC) showNotif("The center switch jams the line...");
        PS.railroadPath.solved=false;
      }
    }

    function checkSwitchInteract() {
      const mapId=state.mapId;
      if (mapId==="mainStreet") {
        for (let i=0;i<SW_POS.mainStreet.length;i++) {
          const sw=SW_POS.mainStreet[i];
          if (Math.abs(sw.tx-state.player.tx)+Math.abs(sw.ty-state.player.ty)<=1) {
            activateMainSwitch(i); return true;
          }
        }
      }
      if (mapId==="railroadPath") {
        const swA=SW_POS.railroadPath[0], swB=SW_POS.railroadPath[1], swC=SW_POS.railroadPath[2];
        if (Math.abs(swA.tx-state.player.tx)+Math.abs(swA.ty-state.player.ty)<=1) {
          toggleRailroadSwitch("A"); return true;
        }
        if (Math.abs(swB.tx-state.player.tx)+Math.abs(swB.ty-state.player.ty)<=1) {
          toggleRailroadSwitch("B"); return true;
        }
        if (Math.abs(swC.tx-state.player.tx)+Math.abs(swC.ty-state.player.ty)<=1) {
          toggleRailroadSwitch("C"); return true;
        }
      }
      return false;
    }

    function checkFlowerPadStep() {
      if (state.mapId!=="libraryGarden") return;
      const tile=getTile("libraryGarden",state.player.tx,state.player.ty);
      if (tile===T.FLOWERPAD||tile===T.FLOWERPAD_LIT) {
        const fp=FP_POS.find(p=>p.tx===state.player.tx&&p.ty===state.player.ty);
        if (fp && !PS.libraryGarden.lit[fp.dir]) activateFlowerPad(fp.dir);
      }
    }

    function petalVisible(petal:Petal):boolean {
      if (petal.mapId==="mainStreet"    && !PS.mainStreet.solved)    return false;
      if (petal.mapId==="libraryGarden" && !PS.libraryGarden.solved) return false;
      return true;
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // INPUT
    // ═══════════════════════════════════════════════════════════════════════════
    const onKeyDown=(e:KeyboardEvent)=>{
      state.keys[e.key]=true;
      if (state.screen==="title"   && (e.key==="Enter"||e.key===" ")) { state.screen="intro"; return; }
      if (state.screen==="intro"   && (e.key==="Enter"||e.key===" ")) { state.screen="game"; showAreaName("Town Square"); return; }
      if (state.screen==="victory" && (e.key==="Enter"||e.key===" ")) { resetGame(); return; }
      if (state.screen==="game" && e.key.toLowerCase()==="e") {
        if (state.dialogue) { state.dialogue=null; return; }
        // Check NPCs
        const map=currentMap();
        for (const npc of map.npcs) {
          if (Math.abs(npc.tx-state.player.tx)+Math.abs(npc.ty-state.player.ty)<=1) {
            state.dialogue={npc}; return;
          }
        }
        // Check switches
        checkSwitchInteract();
      }
    };
    const onKeyUp=(e:KeyboardEvent)=>{ state.keys[e.key]=false; };
    const onClick=(e:MouseEvent)=>{
      const r=canvas.getBoundingClientRect();
      const mx=(e.clientX-r.left)*(W/r.width), my=(e.clientY-r.top)*(H/r.height);
      const ib=(bx:number,by:number,bw:number,bh:number)=>mx>=bx&&mx<=bx+bw&&my>=by&&my<=by+bh;
      if (state.screen==="title"   && ib(W/2-70,H/2+60,140,44))  { state.screen="intro"; }
      else if (state.screen==="intro"   && ib(W/2-90,H/2+90,180,44)) { state.screen="game"; showAreaName("Town Square"); }
      else if (state.screen==="victory" && ib(W/2-90,H/2+130,180,44)){ resetGame(); }
      else if (state.screen==="game" && state.dialogue) state.dialogue=null;
    };

    function resetGame() {
      state.screen="title"; state.mapId="townSquare";
      state.player={tx:11,ty:13,facing:2};
      state.pvx=11*TILE; state.pvy=13*TILE;
      state.petalsCollected=0; state.petals.forEach(p=>{p.collected=false;});
      state.dialogue=null; state.fade=0; state.fadeDir=0;
      state.pendingMap=null; state.pendingSpawn=null; state.areaNameTimer=0;
      state.dpad={up:false,down:false,left:false,right:false}; state.eTouch=false;
      // Reset puzzles
      PS.mainStreet={solved:false,seq:[],correct:[0,2,1]};
      PS.libraryGarden={solved:false,seq:[],correct:[1,2,3,0],lit:[false,false,false,false]};
      PS.railroadPath={solved:false,swA:false,swB:false,swC:false};
      // Reset dynamic tiles
      Object.keys(dynTiles).forEach(k=>dynTiles[k].clear());
      snapCamera();
    }

    window.addEventListener("keydown",onKeyDown);
    window.addEventListener("keyup",onKeyUp);
    canvas.addEventListener("click",onClick);
    if (isMobile) {
      canvas.addEventListener("touchstart",onTouchStart,{passive:false});
      canvas.addEventListener("touchmove", onTouchMove, {passive:false});
      canvas.addEventListener("touchend",  onTouchEnd,  {passive:false});
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // UPDATE
    // ═══════════════════════════════════════════════════════════════════════════
    let lastTime=0;
    function update(dt:number) {
      if (state.screen!=="game") return;

      // ── Smooth lerp (runs every frame, even during fade) ──────────────────
      const lf=1-Math.pow(0.04, dt/1000); // frame-rate-independent lerp factor
      state.pvx+=(state.player.tx*TILE-state.pvx)*lf;
      state.pvy+=(state.player.ty*TILE-state.pvy)*lf;
      const map0=currentMap();
      let tcx=state.pvx-W/2+TILE/2, tcy=state.pvy-H/2+TILE/2;
      tcx=Math.max(0,Math.min(tcx,map0.cols*TILE-W));
      tcy=Math.max(0,Math.min(tcy,map0.rows*TILE-H));
      const cf=1-Math.pow(0.07, dt/1000);
      state.camX+=(tcx-state.camX)*cf;
      state.camY+=(tcy-state.camY)*cf;

      // Fade
      if (state.fadeDir!==0) {
        state.fade+=state.fadeDir*(dt/220);
        if (state.fadeDir===1&&state.fade>=1) {
          state.fade=1; state.fadeDir=-1;
          if (state.pendingMap&&state.pendingSpawn) {
            state.mapId=state.pendingMap;
            state.player.tx=state.pendingSpawn.x; state.player.ty=state.pendingSpawn.y;
            // Snap visual positions so no camera swoop across maps
            state.pvx=state.player.tx*TILE; state.pvy=state.player.ty*TILE;
            state.pendingMap=null; state.pendingSpawn=null;
            showAreaName(MAPS[state.mapId].name);
            snapCamera();
          }
        } else if (state.fadeDir===-1&&state.fade<=0) { state.fade=0; state.fadeDir=0; }
        return;
      }
      if (state.dialogue) return;

      // Timers
      if (state.areaNameTimer>0)   state.areaNameTimer-=dt/16;
      if (state.lockedHintTimer>0) state.lockedHintTimer-=dt/16;
      if (state.notifTimer>0)      state.notifTimer-=dt/16;

      // E-button touch (fire once per press)
      if (state.eTouch) {
        state.eTouch=false;
        if (state.dialogue) { state.dialogue=null; }
        else {
          const map=currentMap();
          for (const npc of map.npcs) {
            if (Math.abs(npc.tx-state.player.tx)+Math.abs(npc.ty-state.player.ty)<=1) {
              state.dialogue={npc}; break;
            }
          }
          checkSwitchInteract();
        }
      }

      // Movement
      state.moveTimer+=dt;
      if (state.moveTimer<state.moveDelay) return;

      const up   =state.keys["ArrowUp"]   ||state.keys["w"]||state.keys["W"]||state.dpad.up;
      const down =state.keys["ArrowDown"] ||state.keys["s"]||state.keys["S"]||state.dpad.down;
      const left =state.keys["ArrowLeft"] ||state.keys["a"]||state.keys["A"]||state.dpad.left;
      const right=state.keys["ArrowRight"]||state.keys["d"]||state.keys["D"]||state.dpad.right;
      let dx=0, dy=0;
      if (up)    { dy=-1; state.player.facing=0; }
      if (down)  { dy= 1; state.player.facing=2; }
      if (left)  { dx=-1; state.player.facing=3; }
      if (right) { dx= 1; state.player.facing=1; }

      if (dx!==0||dy!==0) {
        const nx=state.player.tx+dx, ny=state.player.ty+dy;
        const mapId=state.mapId;
        let exitTaken=false;

        for (const exit of currentMap().exits) {
          if (exit.tx===nx&&exit.ty===ny) {
            if (exit.locked&&state.petalsCollected<4) {
              state.lockedHintTimer=120;
              exitTaken=true;
            } else {
              startTransition(exit.toMap,exit.spawnX,exit.spawnY);
              exitTaken=true;
            }
            state.moveTimer=0; break;
          }
        }

        if (!exitTaken) {
          if (!isSolid(nx,ny,mapId)) {
            const destTile=getTile(mapId,nx,ny);
            if (destTile===T.LILYPAD) {
              slideFrom(nx,ny,dx,dy);
            } else {
              state.player.tx=nx; state.player.ty=ny;
            }
          }
          state.moveTimer=0;
        }

        // Flower pad step-on check
        checkFlowerPadStep();

        // Petal collection
        for (const petal of state.petals) {
          if (!petal.collected&&petal.mapId===state.mapId&&
              petal.tx===state.player.tx&&petal.ty===state.player.ty&&petalVisible(petal)) {
            petal.collected=true; state.petalsCollected++;
            if (petal.mapId==="secretLilyGrove") showNotif("The petals shimmer softly... the lily blooms!");
            else showNotif("A petal collected!");
            if (state.petalsCollected>=5) setTimeout(()=>{state.screen="victory";},800);
          }
        }
      }
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // RENDER
    // ═══════════════════════════════════════════════════════════════════════════
    function rr(x:number,y:number,w:number,h:number,r:number){
      ctx.beginPath(); ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y);
      ctx.quadraticCurveTo(x+w,y,x+w,y+r); ctx.lineTo(x+w,y+h-r);
      ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h); ctx.lineTo(x+r,y+h);
      ctx.quadraticCurveTo(x,y+h,x,y+h-r); ctx.lineTo(x,y+r);
      ctx.quadraticCurveTo(x,y,x+r,y); ctx.closePath();
    }
    function btnDraw(label:string,x:number,y:number,w:number,h:number){
      rr(x,y,w,h,10); ctx.fillStyle="#e8a0bf"; ctx.fill();
      ctx.strokeStyle="#c07090"; ctx.lineWidth=2; ctx.stroke();
      ctx.fillStyle="#4a1a2a"; ctx.font="bold 18px 'Courier New',monospace";
      ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(label,x+w/2,y+h/2);
    }
    function flower(x:number,y:number,s:number,col:string){
      ctx.fillStyle=col;
      ctx.fillRect(x-s,y-s/3,s*2,s/1.5); ctx.fillRect(x-s/3,y-s,s/1.5,s*2);
      ctx.fillStyle="#ffe080"; ctx.fillRect(x-s/4,y-s/4,s/2,s/2);
    }
    function lily(cx2:number,cy:number,sc:number){
      const s=sc;
      ctx.fillStyle="#3a8a18"; ctx.fillRect(cx2-2*s,cy+10*s,4*s,40*s);
      ctx.fillRect(cx2+10*s,cy+20*s,4*s,30*s); ctx.fillRect(cx2-14*s,cy+20*s,4*s,30*s);
      ctx.fillStyle="#4aaa20"; ctx.fillRect(cx2+4*s,cy+30*s,12*s,6*s); ctx.fillRect(cx2-18*s,cy+30*s,12*s,6*s);
      const bloom=(ox:number,oy:number,c:string)=>{
        ctx.fillStyle=c; ctx.fillRect(cx2+ox*s-4*s,cy+oy*s,8*s,14*s);
        ctx.fillRect(cx2+ox*s-10*s,cy+oy*s-8*s,8*s,14*s); ctx.fillRect(cx2+ox*s+2*s,cy+oy*s-8*s,8*s,14*s);
        ctx.fillStyle="#ffe080"; ctx.fillRect(cx2+ox*s-3*s,cy+oy*s,6*s,6*s);
      };
      bloom(-12,-10,"#f070a8"); bloom(0,-18,"#f090c0"); bloom(12,-10,"#f060a0");
    }

    function drawTile(t:number, wx:number, wy:number, ts:number=0) {
      ctx.fillStyle=COLOR[t]??"#7ec850"; ctx.fillRect(wx,wy,TILE,TILE);
      if (t===T.GRASS) {
        ctx.fillStyle="#6db840"; ctx.fillRect(wx+4,wy+10,2,3); ctx.fillRect(wx+18,wy+20,2,3); ctx.fillRect(wx+26,wy+6,2,3);
      } else if (t===T.TREE) {
        ctx.fillStyle="#5a3a1a"; ctx.fillRect(wx+12,wy+20,8,12);
        ctx.fillStyle="#1e6b1e"; ctx.fillRect(wx+4,wy+4,24,20); ctx.fillStyle="#2d8c2d"; ctx.fillRect(wx+6,wy+6,8,6);
      } else if (t===T.WATER) {
        ctx.fillStyle="#5ab9e8"; ctx.fillRect(wx+2,wy+8,10,3); ctx.fillRect(wx+18,wy+18,10,3);
        ctx.fillStyle="#7dd0f5"; ctx.fillRect(wx+10,wy+14,8,2);
      } else if (t===T.BUILDING) {
        ctx.fillStyle="#8b6030"; ctx.fillRect(wx+1,wy+1,TILE-2,TILE-2);
        ctx.fillStyle="#f0d090"; ctx.fillRect(wx+4,wy+6,10,10); ctx.fillRect(wx+18,wy+6,10,10);
        ctx.fillStyle="#7a5020"; ctx.fillRect(wx,wy,TILE,5);
      } else if (t===T.FENCE) {
        ctx.fillStyle="#7a5a30"; ctx.fillRect(wx,wy+13,TILE,6); ctx.fillRect(wx+4,wy+4,6,TILE-8); ctx.fillRect(wx+22,wy+4,6,TILE-8);
      } else if (t===T.FLOWER) {
        ctx.fillStyle="#4a9a20"; ctx.fillRect(wx+14,wy+16,4,12);
        ctx.fillStyle="#f980b0"; ctx.fillRect(wx+10,wy+8,6,6); ctx.fillRect(wx+16,wy+8,6,6);
        ctx.fillRect(wx+10,wy+14,6,6); ctx.fillRect(wx+16,wy+14,6,6);
        ctx.fillStyle="#ffe060"; ctx.fillRect(wx+13,wy+11,6,6);
      } else if (t===T.BENCH) {
        ctx.fillStyle="#8b6a4a"; ctx.fillRect(wx+4,wy+14,24,6); ctx.fillRect(wx+4,wy+8,24,4);
        ctx.fillRect(wx+6,wy+20,4,8); ctx.fillRect(wx+22,wy+20,4,8);
      } else if (t===T.PATH) {
        ctx.fillStyle="#c0a070"; ctx.fillRect(wx+6,wy+8,4,4); ctx.fillRect(wx+18,wy+18,4,4);
      } else if (t===T.SIGN) {
        ctx.fillStyle="#6a4010"; ctx.fillRect(wx+14,wy+12,4,16); ctx.fillStyle="#c09050"; ctx.fillRect(wx+8,wy+4,16,12);
        ctx.fillStyle="#6a4010"; ctx.fillRect(wx+10,wy+6,4,3); ctx.fillRect(wx+16,wy+6,6,3);
      } else if (t===T.STATUE) {
        ctx.fillStyle="#7070a0"; ctx.fillRect(wx+10,wy+6,12,22); ctx.fillStyle="#9090c0"; ctx.fillRect(wx+12,wy+4,8,8);
        ctx.fillStyle="#505080"; ctx.fillRect(wx+8,wy+26,16,6);
      } else if (t===T.TRACKS) {
        ctx.fillStyle="#505050"; ctx.fillRect(wx,wy+6,TILE,4); ctx.fillRect(wx,wy+22,TILE,4);
        ctx.fillStyle="#606060"; for(let i=0;i<4;i++) ctx.fillRect(wx+i*8,wy+4,4,24);
      } else if (t===T.BRIDGE) {
        ctx.fillStyle="#a07030"; ctx.fillRect(wx,wy+10,TILE,12);
        ctx.fillStyle="#c09040"; ctx.fillRect(wx+2,wy+10,4,12); ctx.fillRect(wx+26,wy+10,4,12);
        ctx.fillStyle="#805020"; ctx.fillRect(wx,wy+10,TILE,3); ctx.fillRect(wx,wy+19,TILE,3);
      } else if (t===T.GRAVEL) {
        ctx.fillStyle="#a09080"; ctx.fillRect(wx+4,wy+4,5,5); ctx.fillRect(wx+14,wy+14,5,5); ctx.fillRect(wx+22,wy+8,5,5);
      } else if (t===T.LILYPAD) {
        // Water background already drawn, now add lily pad
        ctx.fillStyle="#2a8a50"; ctx.beginPath(); ctx.ellipse(wx+16,wy+16,11,9,0,0,Math.PI*2); ctx.fill();
        ctx.fillStyle="#3aaa60"; ctx.beginPath(); ctx.ellipse(wx+16,wy+16,8,6,0,0,Math.PI*2); ctx.fill();
        // Notch
        ctx.fillStyle="#4aa3d4"; ctx.fillRect(wx+12,wy+7,8,4);
        // Bob animation
        const wave=Math.sin(ts*0.002+wx*0.1)*2;
        ctx.fillStyle="rgba(120,220,160,0.3)"; ctx.fillRect(wx+6,wy+10+wave,20,3);
      } else if (t===T.ROCK) {
        ctx.fillStyle="#707090"; ctx.fillRect(wx+6,wy+8,20,16);
        ctx.fillStyle="#9090b0"; ctx.fillRect(wx+8,wy+10,8,6);
        ctx.fillStyle="#505070"; ctx.fillRect(wx+6,wy+22,20,2);
      } else if (t===T.SWITCH||t===T.SWITCH_ON) {
        const isOn=t===T.SWITCH_ON;
        // Cart body
        ctx.fillStyle=isOn?"#f0d060":"#b0b0b0";
        ctx.fillRect(wx+4,wy+12,24,14);
        ctx.fillStyle=isOn?"#c0a000":"#808080";
        ctx.fillRect(wx+4,wy+12,24,4);
        // Wheels
        ctx.fillStyle="#3a3a3a"; ctx.fillRect(wx+6,wy+24,6,6); ctx.fillRect(wx+20,wy+24,6,6);
        // Flower on cart
        if (isOn) { ctx.fillStyle="#ff60a0"; ctx.fillRect(wx+12,wy+6,8,8); ctx.fillStyle="#ffe060"; ctx.fillRect(wx+14,wy+8,4,4); }
        else { ctx.fillStyle="#c0c0c0"; ctx.fillRect(wx+12,wy+8,8,6); }
      } else if (t===T.GATE||t===T.GATE_OPEN) {
        const isOpen=t===T.GATE_OPEN;
        ctx.fillStyle=isOpen?"#a06020":"#7a5a30";
        ctx.fillRect(wx,wy+4,TILE,8); ctx.fillRect(wx,wy+20,TILE,8);
        ctx.fillStyle=isOpen?"#c08040":"#5a3a10";
        for(let i=0;i<4;i++) { ctx.fillRect(wx+2+i*8,wy+4,4,24); }
        if (isOpen) {
          ctx.fillStyle="rgba(200,255,180,0.4)"; ctx.fillRect(wx,wy,TILE,TILE);
        }
      } else if (t===T.FLOWERPAD||t===T.FLOWERPAD_LIT) {
        const isLit=t===T.FLOWERPAD_LIT;
        // Platform
        ctx.fillStyle=isLit?"#c0f070":"#8ec858"; ctx.fillRect(wx+2,wy+16,28,12);
        ctx.fillStyle=isLit?"#a0d850":"#70a840"; ctx.fillRect(wx+4,wy+18,24,8);
        // Flower
        ctx.fillStyle=isLit?"#ffb0e0":"#e0a0d0";
        ctx.fillRect(wx+11,wy+6,10,4); ctx.fillRect(wx+14,wy+2,4,12);
        ctx.fillStyle=isLit?"#ffe060":"#c0c080"; ctx.fillRect(wx+13,wy+7,6,5);
        if (isLit) { ctx.shadowColor="#c0f070"; ctx.shadowBlur=10; ctx.fillStyle="rgba(200,255,100,0.3)"; ctx.fillRect(wx,wy,TILE,TILE); ctx.shadowBlur=0; }
      } else if (t===T.PEDESTAL||t===T.PEDESTAL_LIT) {
        const isLit=t===T.PEDESTAL_LIT;
        ctx.fillStyle=isLit?"#e0c060":"#9090a8";
        ctx.fillRect(wx+6,wy+14,20,14); ctx.fillRect(wx+4,wy+12,24,4); ctx.fillRect(wx+4,wy+26,24,4);
        ctx.fillStyle=isLit?"#f0e090":"#b0b0c8"; ctx.fillRect(wx+10,wy+16,12,10);
        if (isLit) {
          ctx.save(); ctx.shadowColor="#ffe060"; ctx.shadowBlur=16;
          ctx.fillStyle="rgba(255,220,80,0.5)"; ctx.fillRect(wx+8,wy+8,16,6); ctx.shadowBlur=0; ctx.restore();
        }
      }
    }

    function drawMap(cam:{cx:number;cy:number}, ts:number) {
      const map=currentMap();
      const sc=Math.floor(cam.cx/TILE), ec=Math.min(map.cols,sc+VW+2);
      const sr=Math.floor(cam.cy/TILE), er=Math.min(map.rows,sr+VH+2);
      for (let row=sr;row<er;row++) {
        for (let col=sc;col<ec;col++) {
          const tile=getTile(state.mapId,col,row);
          // For LILYPAD draw water first
          if (tile===T.LILYPAD) { ctx.fillStyle=COLOR[T.WATER]; ctx.fillRect(col*TILE-cam.cx,row*TILE-cam.cy,TILE,TILE); }
          drawTile(tile, col*TILE-cam.cx, row*TILE-cam.cy, ts);
        }
      }
      // Overlay grove pedestals as lit/unlit based on petals
      if (state.mapId==="secretLilyGrove") {
        GROVE_PEDESTALS.forEach((pd,i)=>{
          const wx=pd.tx*TILE-cam.cx, wy=pd.ty*TILE-cam.cy;
          const lit=state.petalsCollected>i;
          drawTile(lit?T.PEDESTAL_LIT:T.PEDESTAL, wx, wy, ts);
        });
      }
      // Locked grove barrier
      if (state.mapId==="lilburnPark"&&state.petalsCollected<4) {
        for (const ey of [7,8]) {
          const wx=21*TILE-cam.cx, wy=ey*TILE-cam.cy;
          ctx.fillStyle="rgba(60,20,80,0.65)"; ctx.fillRect(wx,wy,TILE,TILE);
          ctx.strokeStyle="#c040e0"; ctx.lineWidth=2; ctx.strokeRect(wx+2,wy+2,TILE-4,TILE-4);
          ctx.fillStyle="#e0a0ff"; ctx.font="bold 18px monospace";
          ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText("🔒",wx+TILE/2,wy+TILE/2);
        }
      }
    }

    function drawPetals(cam:{cx:number;cy:number},ts:number) {
      for (const petal of state.petals) {
        if (petal.collected||petal.mapId!==state.mapId||!petalVisible(petal)) continue;
        const wx=petal.tx*TILE-cam.cx, wy=petal.ty*TILE-cam.cy;
        const bob=Math.sin(ts*0.003)*3;
        ctx.save(); ctx.shadowColor="#f9a8d4"; ctx.shadowBlur=12;
        ctx.fillStyle="#ff80c0"; ctx.fillRect(wx+10,wy+6+bob,12,4); ctx.fillRect(wx+14,wy+2+bob,4,12);
        ctx.fillStyle="#ffc0e0"; ctx.fillRect(wx+14,wy+6+bob,4,4);
        ctx.restore();
        const sp=(ts*0.005+petal.tx)%1;
        ctx.fillStyle=`rgba(255,180,220,${0.4+sp*0.4})`;
        ctx.fillRect(wx+6,wy+6+bob,2,2); ctx.fillRect(wx+24,wy+12+bob,2,2);
      }
    }

    function drawNPCs(cam:{cx:number;cy:number},ts:number) {
      for (const npc of currentMap().npcs) {
        const wx=npc.tx*TILE-cam.cx, wy=npc.ty*TILE-cam.cy;
        const bob=Math.sin(ts*0.002+npc.tx)*2;
        ctx.fillStyle="rgba(0,0,0,0.2)"; ctx.fillRect(wx+6,wy+26,20,6);
        ctx.fillStyle=npc.color; ctx.fillRect(wx+8,wy+12+bob,16,14);
        ctx.fillStyle=npc.headColor; ctx.fillRect(wx+10,wy+4+bob,12,10);
        ctx.fillStyle="#3a2010"; ctx.fillRect(wx+12,wy+7+bob,3,3); ctx.fillRect(wx+17,wy+7+bob,3,3);
        if (Math.abs(npc.tx-state.player.tx)+Math.abs(npc.ty-state.player.ty)<=1) {
          ctx.save(); ctx.font="bold 10px 'Courier New',monospace"; ctx.fillStyle="#ffe060";
          ctx.textAlign="center"; ctx.shadowColor="#8b6000"; ctx.shadowBlur=4;
          ctx.fillText("[E]",wx+16,wy-4+bob); ctx.restore();
        }
      }
    }

    function drawPlayer(cam:{cx:number;cy:number},ts:number) {
      const wx=Math.round(state.pvx-cam.cx), wy=Math.round(state.pvy-cam.cy);
      const f=state.player.facing, walk=Math.sin(ts*0.01)*2;
      ctx.fillStyle="rgba(0,0,0,0.25)"; ctx.fillRect(wx+4,wy+26,24,6);
      ctx.fillStyle="#d070b0"; ctx.fillRect(wx+8,wy+14,16,14);
      ctx.fillStyle="#f5c9a0";
      if (f===0||f===2) { ctx.fillRect(wx+4,wy+14+walk,4,8); ctx.fillRect(wx+24,wy+14-walk,4,8); }
      else              { ctx.fillRect(wx+4,wy+14,4,8); ctx.fillRect(wx+24,wy+14,4,8); }
      ctx.fillStyle="#f5c9a0"; ctx.fillRect(wx+10,wy+4,12,11);
      ctx.fillStyle="#6a3010"; ctx.fillRect(wx+8,wy+2,16,6); ctx.fillRect(wx+8,wy+2,4,12);
      ctx.fillStyle="#2a1808";
      if (f===2) { ctx.fillRect(wx+13,wy+8,3,3); ctx.fillRect(wx+18,wy+8,3,3); }
      else if (f===0) { ctx.fillRect(wx+13,wy+6,3,3); ctx.fillRect(wx+18,wy+6,3,3); }
      else if (f===1) ctx.fillRect(wx+18,wy+7,3,3);
      else ctx.fillRect(wx+11,wy+7,3,3);
      ctx.fillStyle="#5a3020"; ctx.fillRect(wx+8,wy+26,6,4); ctx.fillRect(wx+18,wy+26,6,4);
    }

    function drawHUD() {
      ctx.fillStyle="rgba(20,6,16,0.85)"; ctx.fillRect(0,0,W,30);
      ctx.fillStyle="#f9c4e4"; ctx.font="bold 14px 'Courier New',monospace";
      ctx.textAlign="left"; ctx.textBaseline="middle";
      ctx.fillText(`Petals: ${state.petalsCollected} / 5`,10,15);
      if (!isMobile) {
        ctx.textAlign="right"; ctx.fillStyle="#e0a0c0"; ctx.font="11px 'Courier New',monospace";
        ctx.fillText("Move: WASD/Arrows  |  Talk/Interact: E",W-10,15);
      }
    }

    // ─── Mobile D-pad ─────────────────────────────────────────────────────────
    function drawDpad() {
      const S=DPBTN, G=5, cx=DPX, cy=DPY;
      ctx.save(); ctx.globalAlpha=0.72;
      // Helper: draw one directional button
      const btn=(bx:number,by:number,pressed:boolean,arrow:string)=>{
        rr(bx,by,S,S,8);
        ctx.fillStyle=pressed?"rgba(249,168,212,0.9)":"rgba(30,10,20,0.8)"; ctx.fill();
        ctx.strokeStyle=pressed?"#f9a8d4":"rgba(200,100,150,0.7)"; ctx.lineWidth=2; ctx.stroke();
        ctx.fillStyle=pressed?"#4a1a2a":"#e0a0c0";
        ctx.font=`bold ${S*0.5}px sans-serif`; ctx.textAlign="center"; ctx.textBaseline="middle";
        ctx.fillText(arrow,bx+S/2,by+S/2);
      };
      btn(cx-S/2,   cy-S-G,   state.dpad.up,    "▲");
      btn(cx-S/2,   cy+G,     state.dpad.down,  "▼");
      btn(cx-S-G,   cy-S/2,   state.dpad.left,  "◀");
      btn(cx+G,     cy-S/2,   state.dpad.right, "▶");
      // Center nub
      rr(cx-S*0.3,cy-S*0.3,S*0.6,S*0.6,6);
      ctx.fillStyle="rgba(30,10,20,0.7)"; ctx.fill();
      // E button (right side)
      ctx.beginPath(); ctx.arc(EBTX,EBTY,28,0,Math.PI*2);
      ctx.fillStyle="rgba(30,10,20,0.8)"; ctx.fill();
      ctx.strokeStyle="rgba(200,100,150,0.7)"; ctx.lineWidth=2; ctx.stroke();
      ctx.fillStyle="#e0a0c0"; ctx.font="bold 18px 'Courier New',monospace";
      ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText("E",EBTX,EBTY);
      ctx.restore();
    }

    // ─── Touch event helpers ──────────────────────────────────────────────────
    function scaledTouch(t:Touch) {
      const r=canvas.getBoundingClientRect();
      return { mx:(t.clientX-r.left)*(W/r.width), my:(t.clientY-r.top)*(H/r.height) };
    }
    function dpadDirAt(mx:number,my:number): string|null {
      const dx=mx-DPX, dy=my-DPY, zone=DPBTN*0.8;
      if (Math.abs(dx)<zone&&dy<-8) return 'up';
      if (Math.abs(dx)<zone&&dy> 8) return 'down';
      if (Math.abs(dy)<zone&&dx<-8) return 'left';
      if (Math.abs(dy)<zone&&dx> 8) return 'right';
      return null;
    }
    function isETouch(mx:number,my:number){ return Math.hypot(mx-EBTX,my-EBTY)<34; }

    // Map touch.identifier → what it's controlling
    const touchMap = new Map<number,'dpad'|'ebtn'>();
    // Rebuild dpad from all active dpad touches
    function rebuildDpad() {
      state.dpad={up:false,down:false,left:false,right:false};
      for (const [id,role] of touchMap) { void id;
        if (role==='dpad') { /* handled per-touch below */ }
      }
    }
    // Per-touch dpad directions
    const touchDirs = new Map<number,string>();

    function applyTouches(changedTouches:TouchList, phase:'start'|'move'|'end') {
      for (const t of changedTouches) {
        if (phase==='end') {
          const role=touchMap.get(t.identifier);
          touchMap.delete(t.identifier);
          touchDirs.delete(t.identifier);
          if (role==='ebtn') { /* nothing extra */ }
        } else {
          const {mx,my}=scaledTouch(t);
          if (!touchMap.has(t.identifier)) {
            // Assign role on first contact
            if (isETouch(mx,my)) { touchMap.set(t.identifier,'ebtn'); if(phase==='start') state.eTouch=true; }
            else { touchMap.set(t.identifier,'dpad'); }
          }
          if (touchMap.get(t.identifier)==='dpad') {
            const dir=dpadDirAt(mx,my);
            touchDirs.set(t.identifier, dir??'');
          }
        }
      }
      // Rebuild dpad state from all active dpad touches
      state.dpad={up:false,down:false,left:false,right:false};
      for (const [id,role] of touchMap) {
        if (role==='dpad') {
          const d=touchDirs.get(id);
          if (d==='up')    state.dpad.up=true;
          if (d==='down')  state.dpad.down=true;
          if (d==='left')  state.dpad.left=true;
          if (d==='right') state.dpad.right=true;
        }
      }
    }
    const onTouchStart=(e:TouchEvent)=>{ e.preventDefault(); applyTouches(e.changedTouches,'start'); };
    const onTouchMove =(e:TouchEvent)=>{ e.preventDefault(); applyTouches(e.changedTouches,'move');  };
    const onTouchEnd  =(e:TouchEvent)=>{ e.preventDefault(); applyTouches(e.changedTouches,'end');   };

    function drawPopup(text:string, timer:number, y:number, col:string="#f9c4e4") {
      if (timer<=0) return;
      const alpha=Math.min(1,timer/20);
      ctx.save(); ctx.globalAlpha=alpha;
      const w2=ctx.measureText(text).width+32;
      rr(W/2-w2/2,y,w2,40,10); ctx.fillStyle="rgba(20,6,14,0.9)"; ctx.fill();
      ctx.strokeStyle="#e8a0bf"; ctx.lineWidth=2; ctx.stroke();
      ctx.fillStyle=col; ctx.font="bold 15px 'Courier New',monospace";
      ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(text,W/2,y+20);
      ctx.restore();
    }

    function drawDialogue(npc:NPC) {
      const bw=W-80,bh=100,bx=40,by=H-bh-18;
      ctx.fillStyle="rgba(20,6,14,0.93)"; rr(bx,by,bw,bh,12); ctx.fill();
      ctx.strokeStyle="#e8a0bf"; ctx.lineWidth=2; rr(bx,by,bw,bh,12); ctx.stroke();
      ctx.fillStyle="#f9a8d4"; ctx.font="bold 13px 'Courier New',monospace";
      ctx.textAlign="left"; ctx.textBaseline="top"; ctx.fillText(npc.name,bx+14,by+12);
      const words=npc.dialogue.split(" "); const maxW=bw-28; let line="", lines:string[]=[];
      ctx.font="12px 'Courier New',monospace";
      for (const w of words) {
        const test=line?line+" "+w:w;
        if (ctx.measureText(test).width>maxW&&line) { lines.push(line); line=w; } else line=test;
      }
      if (line) lines.push(line);
      ctx.fillStyle="#f0e0ec";
      lines.forEach((l,i)=>ctx.fillText(l,bx+14,by+30+i*18));
      ctx.fillStyle="#c090b0"; ctx.font="11px 'Courier New',monospace";
      ctx.textAlign="right"; ctx.fillText("[E] close",bx+bw-10,by+bh-16);
    }

    // ─── Title / Intro / Victory ───────────────────────────────────────────────
    function drawTitle() {
      ctx.fillStyle="#fce4f0"; ctx.fillRect(0,0,W,H);
      flower(60,60,22,"#f9a8d4"); flower(W-60,60,22,"#b6e4a1");
      flower(60,H-60,22,"#f9d4a8"); flower(W-60,H-60,22,"#a8d4f9"); flower(W/2,H-70,18,"#f9c4e4");
      lily(W/2,H/2-110,0.85);
      ctx.save(); ctx.textAlign="center";
      ctx.font="bold 42px 'Courier New',monospace"; ctx.fillStyle="#6b1a3a";
      ctx.shadowColor="#f9a8d4"; ctx.shadowBlur=14; ctx.fillText("Petal Quest",W/2,H/2-22);
      ctx.shadowBlur=0; ctx.font="16px 'Courier New',monospace"; ctx.fillStyle="#9b3a6a";
      ctx.fillText("Episode One: The Lily in Lilburn",W/2,H/2+12); ctx.restore();
      btnDraw("Begin",W/2-70,H/2+60,140,44);
      ctx.save(); ctx.textAlign="center"; ctx.font="11px 'Courier New',monospace"; ctx.fillStyle="#c07090";
      ctx.fillText("Press Enter or click Begin",W/2,H/2+122); ctx.restore();
    }

    function drawIntro() {
      ctx.fillStyle="#1a0a12"; ctx.fillRect(0,0,W,H);
      for(let i=0;i<60;i++) { ctx.fillStyle=`rgba(255,220,240,${0.3+(i%5)*0.1})`; ctx.fillRect((i*113)%W,(i*79)%(H-100),2,2); }
      flower(W/2,80,28,"#f9a8d4");
      ctx.save(); ctx.textAlign="center"; ctx.font="bold 20px 'Courier New',monospace"; ctx.fillStyle="#f9c4e4";
      ["A gentle wind has scattered","the petals of a special lily","across Lilburn.","",
       "Each petal hides behind a gentle puzzle.","Find all five and the lily blooms again."]
        .forEach((l,i)=>ctx.fillText(l,W/2,H/2-60+i*26));
      ctx.restore(); btnDraw("Start Adventure",W/2-90,H/2+100,180,44);
    }

    function drawVictory(ts:number) {
      ctx.fillStyle="#fff0f8"; ctx.fillRect(0,0,W,H);
      for(let i=0;i<14;i++) {
        ctx.save(); ctx.globalAlpha=0.55;
        flower(((i*97+ts*0.015)%W),40+Math.sin(ts*0.001+i)*25+(i*38)%(H-100),10,"#f9a8d4");
        ctx.restore();
      }
      lily(W/2,H/2-90,1.3);
      ctx.save(); ctx.textAlign="center";
      ctx.font="bold 34px 'Courier New',monospace"; ctx.fillStyle="#6b1a3a";
      ctx.shadowColor="#f9a8d4"; ctx.shadowBlur=16; ctx.fillText("The Lily Blooms",W/2,H/2+14); ctx.shadowBlur=0;
      ctx.font="17px 'Courier New',monospace"; ctx.fillStyle="#9b3a6a";
      ctx.fillText("You found every petal.",W/2,H/2+50); ctx.fillStyle="#b05080";
      ctx.fillText("The lily blooms because of you.",W/2,H/2+74); ctx.restore();
      btnDraw("Play Again",W/2-90,H/2+130,180,44);
    }

    // ── Puzzle hint overlays ─────────────────────────────────────────────────
    function drawPuzzleHints(cam:{cx:number;cy:number}) {
      // Main Street switch labels
      if (state.mapId==="mainStreet") {
        const colors=["#f080b0","#70a0f8","#f0d060"];
        const labels=["P","B","Y"];
        SW_POS.mainStreet.forEach((sw,i)=>{
          const wx=sw.tx*TILE-cam.cx, wy=sw.ty*TILE-cam.cy;
          const activated=PS.mainStreet.seq.includes(i);
          ctx.fillStyle=activated?"#ffe060":colors[i];
          ctx.font="bold 9px 'Courier New',monospace"; ctx.textAlign="center";
          ctx.fillText(labels[i],wx+TILE/2,wy+4);
          if (activated) {
            const n=PS.mainStreet.seq.indexOf(i)+1;
            ctx.fillStyle="#ffe060"; ctx.font="bold 11px monospace";
            ctx.fillText(`${n}`,wx+TILE/2,wy-4);
          }
        });
      }
      // Library Garden — show compass on pads
      if (state.mapId==="libraryGarden") {
        const dnames=["N","E","S","W"];
        FP_POS.forEach((fp)=>{
          const wx=fp.tx*TILE-cam.cx, wy=fp.ty*TILE-cam.cy;
          const lit=PS.libraryGarden.lit[fp.dir];
          ctx.fillStyle=lit?"#a0d840":"#609030";
          ctx.font="bold 10px 'Courier New',monospace"; ctx.textAlign="center"; ctx.textBaseline="middle";
          ctx.fillText(dnames[fp.dir],wx+TILE/2,wy+8);
        });
      }
      // Railroad — show L/C/R labels on switches with ON/OFF state
      if (state.mapId==="railroadPath") {
        const rr=[
          {sw:SW_POS.railroadPath[0], on:PS.railroadPath.swA, label:"L"},
          {sw:SW_POS.railroadPath[1], on:PS.railroadPath.swB, label:"R"},
          {sw:SW_POS.railroadPath[2], on:PS.railroadPath.swC, label:"C"},
        ];
        ctx.font="bold 10px 'Courier New',monospace"; ctx.textAlign="center";
        for (const {sw,on,label} of rr) {
          const wx=sw.tx*TILE-cam.cx, wy=sw.ty*TILE-cam.cy;
          ctx.fillStyle=on?"#ffe060":"#c0c0c0";
          ctx.fillText(label,wx+TILE/2,wy-4);
        }
      }
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // MAIN LOOP
    // ═══════════════════════════════════════════════════════════════════════════
    let rafId:number;
    function loop(ts:number) {
      const dt=Math.min(ts-lastTime,80); lastTime=ts;
      ctx.clearRect(0,0,W,H);

      if (state.screen==="title")   { drawTitle(); }
      else if (state.screen==="intro")   { drawIntro(); }
      else if (state.screen==="game") {
        update(dt);
        const cam=camera();
        drawMap(cam,ts);
        drawPetals(cam,ts);
        drawNPCs(cam,ts);
        drawPlayer(cam,ts);
        drawPuzzleHints(cam);
        drawHUD();
        if (isMobile) drawDpad();
        drawPopup(state.areaName,state.areaNameTimer,H/2-24);
        drawPopup(state.notification,state.notifTimer,H-110,"#d0f0a0");
        if (state.lockedHintTimer>0) drawPopup(`Collect ${4-state.petalsCollected} more petal(s) to unlock.`,state.lockedHintTimer,H-160,"#ffc0a0");
        if (state.dialogue) drawDialogue(state.dialogue.npc);
        // Fade overlay
        if (state.fade>0) { ctx.fillStyle=`rgba(0,0,0,${state.fade})`; ctx.fillRect(0,0,W,H); }
      } else if (state.screen==="victory") { drawVictory(ts); }

      rafId=requestAnimationFrame(loop);
    }
    rafId=requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown",onKeyDown);
      window.removeEventListener("keyup",onKeyUp);
      canvas.removeEventListener("click",onClick);
      if (isMobile) {
        canvas.removeEventListener("touchstart",onTouchStart);
        canvas.removeEventListener("touchmove", onTouchMove);
        canvas.removeEventListener("touchend",  onTouchEnd);
      }
    };
  }, []);

  return (
    <div style={{display:"flex",alignItems:"center",justifyContent:"center",width:"100vw",height:"100vh",background:"#1a0a12",overflow:"hidden"}}>
      <canvas ref={canvasRef} tabIndex={0}
        style={{imageRendering:"pixelated",maxWidth:"100%",maxHeight:"100%",display:"block",
          border:"3px solid #6b1a3a",boxShadow:"0 0 40px rgba(200,80,160,0.4)"}}
      />
    </div>
  );
}
