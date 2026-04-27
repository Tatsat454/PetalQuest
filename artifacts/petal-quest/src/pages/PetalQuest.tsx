import { useEffect, useRef } from "react";

export default function PetalQuest() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // ─── Constants ────────────────────────────────────────────────────────────
    const TILE = 32;
    const COLS = 30;
    const ROWS = 22;
    const W = COLS * TILE;
    const H = ROWS * TILE;

    canvas.width = W;
    canvas.height = H;

    // ─── Tile types ───────────────────────────────────────────────────────────
    const T = {
      GRASS:    0,
      PATH:     1,
      TREE:     2,
      WATER:    3,
      BUILDING: 4,
      FENCE:    5,
      FLOWER:   6,
      BENCH:    7,
    } as const;

    // ─── Map (30 wide × 22 tall) ──────────────────────────────────────────────
    // prettier-ignore
    const MAP_DATA: number[][] = [
      // Row 0
      [2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2],
      // Row 1
      [2,0,0,0,0,0,6,0,0,6,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,0,2],
      // Row 2
      [2,0,4,4,4,0,0,0,3,3,3,0,0,0,4,4,4,0,0,2,0,0,4,4,0,0,4,4,0,2],
      // Row 3
      [2,0,4,4,4,0,0,0,3,3,3,0,0,0,4,4,4,0,0,2,0,0,4,4,0,0,4,4,0,2],
      // Row 4
      [2,0,0,0,0,0,6,0,0,0,0,0,6,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,0,2],
      // Row 5
      [2,0,0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0,0,2,0,0,0,0,6,6,0,0,0,2],
      // Row 6
      [2,0,0,1,3,3,3,3,0,0,0,0,0,0,1,0,1,0,0,2,0,0,7,7,0,0,7,7,0,2],
      // Row 7
      [2,0,0,1,3,3,3,3,0,0,0,0,0,0,1,0,1,0,0,2,0,0,7,7,0,0,7,7,0,2],
      // Row 8
      [2,0,0,1,3,3,3,3,0,0,0,0,0,0,1,0,1,0,0,2,0,0,0,0,6,6,0,0,0,2],
      // Row 9
      [2,0,0,1,0,0,0,0,0,0,0,0,0,0,1,0,1,0,0,1,1,1,1,1,1,1,1,0,0,2],
      // Row 10
      [2,0,0,1,0,0,0,0,0,0,0,0,0,0,1,0,1,0,0,1,0,0,0,0,0,0,1,0,0,2],
      // Row 11
      [2,0,0,1,0,0,0,0,0,0,6,0,0,0,1,0,1,1,1,1,0,4,4,4,4,0,1,0,0,2],
      // Row 12
      [2,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,4,4,4,4,0,1,0,0,2],
      // Row 13
      [2,0,0,1,0,0,0,6,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,1,0,0,2],
      // Row 14
      [2,0,0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0,0,1,0,0,0,0,0,0,1,0,0,2],
      // Row 15
      [2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,1,1,1,1,1,1,1,1,0,0,2],
      // Row 16
      [2,5,5,5,5,5,5,5,5,5,5,5,5,5,5,0,1,0,0,0,0,0,0,0,0,0,0,0,0,2],
      // Row 17
      [2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,2,0,6,0,0,6,0,2,0,0,2],
      // Row 18
      [2,0,6,0,2,0,0,0,2,0,6,0,0,0,0,0,1,0,0,2,0,0,0,0,0,0,2,0,0,2],
      // Row 19
      [2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,2,2,2,2,2,2,2,2,0,0,2],
      // Row 20
      [2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,2],
      // Row 21
      [2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2],
    ];

    // ─── Solid tiles (collision) ───────────────────────────────────────────────
    const SOLID = new Set([T.TREE, T.WATER, T.BUILDING, T.FENCE, T.BENCH]);

    // ─── Colours ──────────────────────────────────────────────────────────────
    const COLOR: Record<number, string> = {
      [T.GRASS]:    "#7ec850",
      [T.PATH]:     "#d4b483",
      [T.TREE]:     "#2d7a2d",
      [T.WATER]:    "#4aa3d4",
      [T.BUILDING]: "#c8a86b",
      [T.FENCE]:    "#8b6f47",
      [T.FLOWER]:   "#f9a8d4",
      [T.BENCH]:    "#a0856a",
    };

    // ─── NPCs ─────────────────────────────────────────────────────────────────
    interface NPC {
      tx: number;
      ty: number;
      color: string;
      name: string;
      dialogue: string;
      talkRadius: number;
    }

    const NPCS: NPC[] = [
      {
        tx: 5, ty: 10,
        color: "#e78c6e",
        name: "Gardener Mae",
        dialogue: "Flowers remember the people who care for them.",
        talkRadius: 1.5,
      },
      {
        tx: 9, ty: 7,
        color: "#7bbf6a",
        name: "Tiny Frog",
        dialogue: "Ribbit! I saw a petal near the pond.",
        talkRadius: 1.5,
      },
      {
        tx: 24, ty: 12,
        color: "#f4c06b",
        name: "Flower Cart Lady",
        dialogue: "Only someone kind can gather a lily back together.",
        talkRadius: 1.5,
      },
    ];

    // ─── Petals ───────────────────────────────────────────────────────────────
    interface Petal {
      tx: number;
      ty: number;
      collected: boolean;
      label: string;
    }

    const PETALS: Petal[] = [
      { tx: 5,  ty: 8,  collected: false, label: "Pond Petal"      },
      { tx: 8,  ty: 2,  collected: false, label: "Flower Cart Petal"},
      { tx: 23, ty: 8,  collected: false, label: "Library Petal"    },
      { tx: 9,  ty: 16, collected: false, label: "Railroad Petal"   },
      { tx: 27, ty: 18, collected: false, label: "Lily Grove Petal" },
    ];

    // ─── Game state ───────────────────────────────────────────────────────────
    type GameScreen = "title" | "intro" | "game" | "victory";

    const state = {
      screen: "title" as GameScreen,
      player: { tx: 3, ty: 11, px: 3 * TILE, py: 11 * TILE, facing: 2 },
      // facing: 0=up,1=right,2=down,3=left
      petalsCollected: 0,
      petals: PETALS,
      dialogue: null as { npc: NPC } | null,
      keys: {} as Record<string, boolean>,
      moveTimer: 0,
      moveDelay: 150,
      animFrame: 0,
      animTimer: 0,
    };

    // ─── Input ────────────────────────────────────────────────────────────────
    const onKeyDown = (e: KeyboardEvent) => {
      state.keys[e.key] = true;

      if (state.screen === "title" && (e.key === "Enter" || e.key === " ")) {
        state.screen = "intro";
      }
      if (state.screen === "intro" && (e.key === "Enter" || e.key === " ")) {
        state.screen = "game";
      }
      if (state.screen === "victory" && (e.key === "Enter" || e.key === " ")) {
        // restart
        state.screen = "title";
        state.petalsCollected = 0;
        state.petals.forEach(p => { p.collected = false; });
        state.player.tx = 3;
        state.player.ty = 11;
        state.player.px = 3 * TILE;
        state.player.py = 11 * TILE;
        state.dialogue = null;
      }

      // E = interact with NPC
      if (state.screen === "game" && e.key.toLowerCase() === "e") {
        if (state.dialogue) {
          state.dialogue = null;
          return;
        }
        for (const npc of NPCS) {
          const dx = npc.tx - state.player.tx;
          const dy = npc.ty - state.player.ty;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist <= npc.talkRadius) {
            state.dialogue = { npc };
            break;
          }
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      state.keys[e.key] = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    // ─── Click handler for buttons ────────────────────────────────────────────
    const onClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const mx = (e.clientX - rect.left) * scaleX;
      const my = (e.clientY - rect.top) * scaleY;

      if (state.screen === "title") {
        // "Begin" button ~ center
        const bx = W / 2 - 70, by = H / 2 + 60, bw = 140, bh = 44;
        if (mx >= bx && mx <= bx + bw && my >= by && my <= by + bh) {
          state.screen = "intro";
        }
      } else if (state.screen === "intro") {
        const bx = W / 2 - 80, by = H / 2 + 80, bw = 160, bh = 44;
        if (mx >= bx && mx <= bx + bw && my >= by && my <= by + bh) {
          state.screen = "game";
        }
      } else if (state.screen === "victory") {
        const bx = W / 2 - 90, by = H / 2 + 130, bw = 180, bh = 44;
        if (mx >= bx && mx <= bx + bw && my >= by && my <= by + bh) {
          state.screen = "title";
          state.petalsCollected = 0;
          state.petals.forEach(p => { p.collected = false; });
          state.player.tx = 3;
          state.player.ty = 11;
          state.player.px = 3 * TILE;
          state.player.py = 11 * TILE;
          state.dialogue = null;
        }
      } else if (state.screen === "game" && state.dialogue) {
        state.dialogue = null;
      }
    };

    canvas.addEventListener("click", onClick);

    // ─── Helpers ──────────────────────────────────────────────────────────────
    function isSolid(tx: number, ty: number): boolean {
      if (ty < 0 || ty >= ROWS || tx < 0 || tx >= COLS) return true;
      return SOLID.has(MAP_DATA[ty][tx]);
    }

    // ─── Drawing helpers ──────────────────────────────────────────────────────
    function roundRect(
      cx: CanvasRenderingContext2D,
      x: number, y: number, w: number, h: number, r: number
    ) {
      cx.beginPath();
      cx.moveTo(x + r, y);
      cx.lineTo(x + w - r, y);
      cx.quadraticCurveTo(x + w, y, x + w, y + r);
      cx.lineTo(x + w, y + h - r);
      cx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      cx.lineTo(x + r, y + h);
      cx.quadraticCurveTo(x, y + h, x, y + h - r);
      cx.lineTo(x, y + r);
      cx.quadraticCurveTo(x, y, x + r, y);
      cx.closePath();
    }

    function button(
      cx: CanvasRenderingContext2D,
      label: string, x: number, y: number, w: number, h: number,
      bg = "#e8a0bf", fg = "#4a1a2a"
    ) {
      cx.save();
      roundRect(cx, x, y, w, h, 10);
      cx.fillStyle = bg;
      cx.fill();
      cx.strokeStyle = "#c07090";
      cx.lineWidth = 2;
      cx.stroke();
      cx.fillStyle = fg;
      cx.font = "bold 18px 'Courier New', monospace";
      cx.textAlign = "center";
      cx.textBaseline = "middle";
      cx.fillText(label, x + w / 2, y + h / 2);
      cx.restore();
    }

    // ─── Draw: Title Screen ───────────────────────────────────────────────────
    function drawTitle() {
      // Soft pastel background
      ctx.fillStyle = "#fce4f0";
      ctx.fillRect(0, 0, W, H);

      // Decorative flowers
      drawSmallFlower(ctx, 60, 60, 22, "#f9a8d4");
      drawSmallFlower(ctx, W - 60, 60, 22, "#b6e4a1");
      drawSmallFlower(ctx, 60, H - 60, 22, "#f9d4a8");
      drawSmallFlower(ctx, W - 60, H - 60, 22, "#a8d4f9");
      drawSmallFlower(ctx, W / 2, H - 80, 18, "#f9c4e4");

      // Lily bouquet icon
      drawLilyBouquet(ctx, W / 2, H / 2 - 120, 0.9);

      ctx.save();
      ctx.textAlign = "center";

      // Title
      ctx.font = "bold 42px 'Courier New', monospace";
      ctx.fillStyle = "#6b1a3a";
      ctx.shadowColor = "#f9a8d4";
      ctx.shadowBlur = 12;
      ctx.fillText("Petal Quest", W / 2, H / 2 - 30);

      ctx.shadowBlur = 0;
      ctx.font = "18px 'Courier New', monospace";
      ctx.fillStyle = "#9b3a6a";
      ctx.fillText("Episode One: The Lily in Lilburn", W / 2, H / 2 + 10);

      ctx.restore();

      button(ctx, "Begin", W / 2 - 70, H / 2 + 60, 140, 44);

      ctx.save();
      ctx.textAlign = "center";
      ctx.font = "12px 'Courier New', monospace";
      ctx.fillStyle = "#c07090";
      ctx.fillText("Press Enter or click Begin", W / 2, H / 2 + 128);
      ctx.restore();
    }

    // ─── Draw: Intro Screen ───────────────────────────────────────────────────
    function drawIntro() {
      ctx.fillStyle = "#1a0a12";
      ctx.fillRect(0, 0, W, H);

      // Stars
      for (let i = 0; i < 60; i++) {
        const sx = ((i * 113) % W);
        const sy = ((i * 79) % (H - 100));
        ctx.fillStyle = `rgba(255,220,240,${0.3 + (i % 5) * 0.1})`;
        ctx.fillRect(sx, sy, 2, 2);
      }

      drawSmallFlower(ctx, W / 2, 80, 28, "#f9a8d4");

      ctx.save();
      ctx.textAlign = "center";

      ctx.font = "bold 24px 'Courier New', monospace";
      ctx.fillStyle = "#f9c4e4";
      ctx.fillText("A gentle wind has scattered", W / 2, H / 2 - 70);
      ctx.fillText("the petals of a special lily", W / 2, H / 2 - 44);
      ctx.fillText("across Lilburn.", W / 2, H / 2 - 18);

      ctx.fillStyle = "#e8a0bf";
      ctx.fillText("Find every petal,", W / 2, H / 2 + 20);
      ctx.fillText("and the flower will bloom again.", W / 2, H / 2 + 46);

      ctx.restore();

      button(ctx, "Start Adventure", W / 2 - 90, H / 2 + 90, 180, 44);

      ctx.save();
      ctx.textAlign = "center";
      ctx.font = "12px 'Courier New', monospace";
      ctx.fillStyle = "#c07090";
      ctx.fillText("Press Enter or click to continue", W / 2, H / 2 + 158);
      ctx.restore();
    }

    // ─── Draw: Victory Screen ─────────────────────────────────────────────────
    function drawVictory(t: number) {
      ctx.fillStyle = "#fff0f8";
      ctx.fillRect(0, 0, W, H);

      // Animated petals floating
      for (let i = 0; i < 12; i++) {
        const px2 = ((i * 97 + t * 0.02) % W);
        const py2 = 50 + Math.sin(t * 0.001 + i) * 30 + (i * 40) % (H - 100);
        ctx.save();
        ctx.globalAlpha = 0.6;
        drawSmallFlower(ctx, px2, py2, 10, "#f9a8d4");
        ctx.restore();
      }

      // Big lily bouquet
      drawLilyBouquet(ctx, W / 2, H / 2 - 90, 1.4);

      ctx.save();
      ctx.textAlign = "center";

      ctx.font = "bold 36px 'Courier New', monospace";
      ctx.fillStyle = "#6b1a3a";
      ctx.shadowColor = "#f9a8d4";
      ctx.shadowBlur = 16;
      ctx.fillText("The Lily Blooms", W / 2, H / 2 + 10);

      ctx.shadowBlur = 0;
      ctx.font = "18px 'Courier New', monospace";
      ctx.fillStyle = "#9b3a6a";
      ctx.fillText("You found every petal.", W / 2, H / 2 + 50);
      ctx.fillStyle = "#b05080";
      ctx.fillText("The lily blooms because of you.", W / 2, H / 2 + 76);

      ctx.restore();

      button(ctx, "Play Again", W / 2 - 90, H / 2 + 130, 180, 44);
    }

    // ─── Draw: Map ────────────────────────────────────────────────────────────
    function drawMap() {
      for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
          const t = MAP_DATA[row][col];
          const x = col * TILE;
          const y = row * TILE;

          // Base tile
          ctx.fillStyle = COLOR[t] ?? "#7ec850";
          ctx.fillRect(x, y, TILE, TILE);

          // Tile decorations
          if (t === T.GRASS) {
            // grass texture dots
            ctx.fillStyle = "#6db840";
            ctx.fillRect(x + 4, y + 10, 2, 3);
            ctx.fillRect(x + 14, y + 20, 2, 3);
            ctx.fillRect(x + 24, y + 6, 2, 3);
          } else if (t === T.TREE) {
            // trunk
            ctx.fillStyle = "#5a3a1a";
            ctx.fillRect(x + 12, y + 20, 8, 12);
            // canopy
            ctx.fillStyle = "#1e6b1e";
            ctx.fillRect(x + 4, y + 4, 24, 20);
            // highlight
            ctx.fillStyle = "#2d8c2d";
            ctx.fillRect(x + 6, y + 6, 8, 6);
          } else if (t === T.WATER) {
            // wave lines
            ctx.fillStyle = "#5ab9e8";
            ctx.fillRect(x + 2, y + 8, 10, 3);
            ctx.fillRect(x + 18, y + 18, 10, 3);
            ctx.fillStyle = "#7dd0f5";
            ctx.fillRect(x + 10, y + 14, 8, 2);
          } else if (t === T.BUILDING) {
            // window
            ctx.fillStyle = "#8b6030";
            ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
            ctx.fillStyle = "#f0d090";
            ctx.fillRect(x + 6, y + 6, 8, 8);
            ctx.fillRect(x + 18, y + 6, 8, 8);
            // roof line
            ctx.fillStyle = "#7a5020";
            ctx.fillRect(x, y, TILE, 4);
          } else if (t === T.FENCE) {
            ctx.fillStyle = "#7a5a30";
            ctx.fillRect(x, y + 12, TILE, 6);
            ctx.fillRect(x + 4, y + 4, 6, TILE - 8);
            ctx.fillRect(x + 22, y + 4, 6, TILE - 8);
          } else if (t === T.FLOWER) {
            // stem
            ctx.fillStyle = "#4a9a20";
            ctx.fillRect(x + 14, y + 16, 4, 12);
            // petals
            ctx.fillStyle = "#f980b0";
            ctx.fillRect(x + 10, y + 8, 6, 6);
            ctx.fillRect(x + 16, y + 8, 6, 6);
            ctx.fillRect(x + 10, y + 14, 6, 6);
            ctx.fillRect(x + 16, y + 14, 6, 6);
            // center
            ctx.fillStyle = "#ffe060";
            ctx.fillRect(x + 13, y + 11, 6, 6);
          } else if (t === T.BENCH) {
            ctx.fillStyle = "#8b6a4a";
            ctx.fillRect(x + 4, y + 14, 24, 6);
            ctx.fillRect(x + 4, y + 8, 24, 4);
            ctx.fillRect(x + 6, y + 20, 4, 8);
            ctx.fillRect(x + 22, y + 20, 4, 8);
          } else if (t === T.PATH) {
            // pebble texture
            ctx.fillStyle = "#c0a070";
            ctx.fillRect(x + 6, y + 8, 4, 4);
            ctx.fillRect(x + 18, y + 18, 4, 4);
          }
        }
      }
    }

    // ─── Draw: Petals ─────────────────────────────────────────────────────────
    function drawPetals(t: number) {
      for (const petal of state.petals) {
        if (petal.collected) continue;
        const px2 = petal.tx * TILE;
        const py2 = petal.ty * TILE;
        const bob = Math.sin(t * 0.003) * 3;

        ctx.save();
        // Glow
        ctx.shadowColor = "#f9a8d4";
        ctx.shadowBlur = 10;

        // Petal shape (simple pixel cross)
        ctx.fillStyle = "#ff80c0";
        ctx.fillRect(px2 + 10, py2 + 6 + bob, 12, 4);  // horizontal
        ctx.fillRect(px2 + 14, py2 + 2 + bob, 4, 12);   // vertical
        ctx.fillStyle = "#ffc0e0";
        ctx.fillRect(px2 + 14, py2 + 6 + bob, 4, 4);    // center highlight

        ctx.restore();

        // Sparkle dots
        const sp = (t * 0.005 + petal.tx) % 1;
        ctx.fillStyle = `rgba(255,180,220,${0.4 + sp * 0.4})`;
        ctx.fillRect(px2 + 6, py2 + 6 + bob, 2, 2);
        ctx.fillRect(px2 + 24, py2 + 12 + bob, 2, 2);
      }
    }

    // ─── Draw: NPCs ───────────────────────────────────────────────────────────
    function drawNPCs(t: number) {
      for (const npc of NPCS) {
        const nx = npc.tx * TILE;
        const ny = npc.ty * TILE;
        const bob = Math.sin(t * 0.002 + npc.tx) * 2;

        // Shadow
        ctx.fillStyle = "rgba(0,0,0,0.2)";
        ctx.fillRect(nx + 6, ny + 26, 20, 6);

        // Body
        ctx.fillStyle = npc.color;
        ctx.fillRect(nx + 8, ny + 12 + bob, 16, 14);

        // Head
        ctx.fillStyle = "#f5c9a0";
        ctx.fillRect(nx + 10, ny + 4 + bob, 12, 10);

        // Eyes
        ctx.fillStyle = "#3a2010";
        ctx.fillRect(nx + 12, ny + 7 + bob, 3, 3);
        ctx.fillRect(nx + 17, ny + 7 + bob, 3, 3);

        // "E" prompt indicator
        ctx.save();
        ctx.font = "bold 10px 'Courier New', monospace";
        ctx.fillStyle = "#ffe060";
        ctx.textAlign = "center";
        ctx.shadowColor = "#8b6000";
        ctx.shadowBlur = 4;
        ctx.fillText("[E]", nx + 16, ny - 4 + bob);
        ctx.restore();
      }
    }

    // ─── Draw: Player ─────────────────────────────────────────────────────────
    function drawPlayer(t: number) {
      const px2 = state.player.px;
      const py2 = state.player.py;
      const facing = state.player.facing;
      const walk = Math.sin(t * 0.01) * 2;

      // Shadow
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.fillRect(px2 + 4, py2 + 26, 24, 6);

      // Dress / body
      ctx.fillStyle = "#d070b0";
      ctx.fillRect(px2 + 8, py2 + 14, 16, 14);

      // Arms
      ctx.fillStyle = "#f5c9a0";
      if (facing === 0 || facing === 2) {
        ctx.fillRect(px2 + 4, py2 + 14 + walk, 4, 8);
        ctx.fillRect(px2 + 24, py2 + 14 - walk, 4, 8);
      } else {
        ctx.fillRect(px2 + 4, py2 + 14, 4, 8);
        ctx.fillRect(px2 + 24, py2 + 14, 4, 8);
      }

      // Head
      ctx.fillStyle = "#f5c9a0";
      ctx.fillRect(px2 + 10, py2 + 4, 12, 11);

      // Hair
      ctx.fillStyle = "#6a3010";
      ctx.fillRect(px2 + 8, py2 + 2, 16, 6);
      ctx.fillRect(px2 + 8, py2 + 2, 4, 12);  // left hair strand

      // Eyes (direction-dependent)
      ctx.fillStyle = "#2a1808";
      if (facing === 2) { // down
        ctx.fillRect(px2 + 13, py2 + 8, 3, 3);
        ctx.fillRect(px2 + 18, py2 + 8, 3, 3);
      } else if (facing === 0) { // up
        ctx.fillRect(px2 + 13, py2 + 6, 3, 3);
        ctx.fillRect(px2 + 18, py2 + 6, 3, 3);
      } else if (facing === 1) { // right
        ctx.fillRect(px2 + 18, py2 + 7, 3, 3);
      } else { // left
        ctx.fillRect(px2 + 11, py2 + 7, 3, 3);
      }

      // Shoes
      ctx.fillStyle = "#5a3020";
      ctx.fillRect(px2 + 8, py2 + 26, 6, 4);
      ctx.fillRect(px2 + 18, py2 + 26, 6, 4);
    }

    // ─── Draw: HUD ────────────────────────────────────────────────────────────
    function drawHUD() {
      // HUD bar
      ctx.fillStyle = "rgba(30, 10, 20, 0.82)";
      ctx.fillRect(0, 0, W, 30);

      // Petal count
      ctx.fillStyle = "#f9c4e4";
      ctx.font = "bold 15px 'Courier New', monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(`Petals: ${state.petalsCollected} / 5`, 10, 15);

      // Controls hint
      ctx.textAlign = "right";
      ctx.fillStyle = "#e0a0c0";
      ctx.font = "11px 'Courier New', monospace";
      ctx.fillText("Move: WASD / Arrows  |  Talk: E", W - 10, 15);
    }

    // ─── Draw: Dialogue box ───────────────────────────────────────────────────
    function drawDialogue(npc: NPC) {
      const bw = W - 80;
      const bh = 90;
      const bx = 40;
      const by = H - bh - 20;

      ctx.fillStyle = "rgba(20, 6, 14, 0.92)";
      roundRect(ctx, bx, by, bw, bh, 12);
      ctx.fill();
      ctx.strokeStyle = "#e8a0bf";
      ctx.lineWidth = 2;
      roundRect(ctx, bx, by, bw, bh, 12);
      ctx.stroke();

      ctx.fillStyle = "#f9a8d4";
      ctx.font = "bold 13px 'Courier New', monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(npc.name, bx + 14, by + 12);

      ctx.fillStyle = "#f0e0ec";
      ctx.font = "13px 'Courier New', monospace";
      ctx.fillText(`"${npc.dialogue}"`, bx + 14, by + 34);

      ctx.fillStyle = "#c090b0";
      ctx.font = "11px 'Courier New', monospace";
      ctx.textAlign = "right";
      ctx.fillText("[E] to close", bx + bw - 10, by + bh - 20);
    }

    // ─── Sprite helpers ───────────────────────────────────────────────────────
    function drawSmallFlower(
      cx: CanvasRenderingContext2D,
      x: number, y: number, size: number, color: string
    ) {
      cx.fillStyle = color;
      cx.fillRect(x - size, y - size / 3, size * 2, size / 1.5);
      cx.fillRect(x - size / 3, y - size, size / 1.5, size * 2);
      cx.fillStyle = "#ffe080";
      cx.fillRect(x - size / 4, y - size / 4, size / 2, size / 2);
    }

    function drawLilyBouquet(
      cx: CanvasRenderingContext2D,
      cx2: number, cy: number, scale: number
    ) {
      const s = scale;

      // Stems
      cx.fillStyle = "#3a8a18";
      cx.fillRect(cx2 - 2 * s, cy + 10 * s, 4 * s, 40 * s);
      cx.fillRect(cx2 + 10 * s, cy + 20 * s, 4 * s, 30 * s);
      cx.fillRect(cx2 - 14 * s, cy + 20 * s, 4 * s, 30 * s);

      // Leaves
      cx.fillStyle = "#4aaa20";
      cx.fillRect(cx2 + 4 * s, cy + 30 * s, 12 * s, 6 * s);
      cx.fillRect(cx2 - 18 * s, cy + 30 * s, 12 * s, 6 * s);

      // Left lily
      cx.fillStyle = "#f070a8";
      cx.fillRect(cx2 - 20 * s, cy - 10 * s, 8 * s, 14 * s);
      cx.fillRect(cx2 - 10 * s, cy - 16 * s, 8 * s, 14 * s);
      cx.fillRect(cx2 - 24 * s, cy - 20 * s, 8 * s, 14 * s);
      cx.fillStyle = "#ffe080";
      cx.fillRect(cx2 - 16 * s, cy - 6 * s, 6 * s, 6 * s);

      // Center lily
      cx.fillStyle = "#f090c0";
      cx.fillRect(cx2 - 4 * s, cy - 20 * s, 8 * s, 16 * s);
      cx.fillRect(cx2 - 12 * s, cy - 12 * s, 8 * s, 16 * s);
      cx.fillRect(cx2 + 4 * s, cy - 12 * s, 8 * s, 16 * s);
      cx.fillStyle = "#ffe080";
      cx.fillRect(cx2 - 4 * s, cy - 6 * s, 8 * s, 8 * s);

      // Right lily
      cx.fillStyle = "#f060a0";
      cx.fillRect(cx2 + 12 * s, cy - 10 * s, 8 * s, 14 * s);
      cx.fillRect(cx2 + 16 * s, cy - 20 * s, 8 * s, 14 * s);
      cx.fillRect(cx2 + 6 * s, cy - 16 * s, 8 * s, 14 * s);
      cx.fillStyle = "#ffe080";
      cx.fillRect(cx2 + 12 * s, cy - 6 * s, 6 * s, 6 * s);
    }

    // ─── Game Update ──────────────────────────────────────────────────────────
    let lastTime = 0;

    function update(timestamp: number) {
      const dt = timestamp - lastTime;
      lastTime = timestamp;

      if (state.screen !== "game") return;
      if (state.dialogue) return;

      state.animTimer += dt;
      state.moveTimer += dt;

      if (state.moveTimer < state.moveDelay) return;

      let dx = 0, dy = 0;
      const up    = state.keys["ArrowUp"]    || state.keys["w"] || state.keys["W"];
      const down  = state.keys["ArrowDown"]  || state.keys["s"] || state.keys["S"];
      const left  = state.keys["ArrowLeft"]  || state.keys["a"] || state.keys["A"];
      const right = state.keys["ArrowRight"] || state.keys["d"] || state.keys["D"];

      if (up)    { dy = -1; state.player.facing = 0; }
      if (down)  { dy =  1; state.player.facing = 2; }
      if (left)  { dx = -1; state.player.facing = 3; }
      if (right) { dx =  1; state.player.facing = 1; }

      if (dx !== 0 || dy !== 0) {
        const nx = state.player.tx + dx;
        const ny = state.player.ty + dy;
        if (!isSolid(nx, ny)) {
          state.player.tx = nx;
          state.player.ty = ny;
          state.player.px = nx * TILE;
          state.player.py = ny * TILE;
        }
        state.moveTimer = 0;
      }

      // Collect petals
      for (const petal of state.petals) {
        if (!petal.collected) {
          const dx2 = petal.tx - state.player.tx;
          const dy2 = petal.ty - state.player.ty;
          if (Math.abs(dx2) <= 0 && Math.abs(dy2) <= 0) {
            petal.collected = true;
            state.petalsCollected++;
            if (state.petalsCollected >= 5) {
              setTimeout(() => { state.screen = "victory"; }, 600);
            }
          }
        }
      }
    }

    // ─── Render ───────────────────────────────────────────────────────────────
    function render(timestamp: number) {
      ctx.clearRect(0, 0, W, H);

      if (state.screen === "title") {
        drawTitle();
      } else if (state.screen === "intro") {
        drawIntro();
      } else if (state.screen === "game") {
        drawMap();
        drawPetals(timestamp);
        drawNPCs(timestamp);
        drawPlayer(timestamp);
        drawHUD();
        if (state.dialogue) {
          drawDialogue(state.dialogue.npc);
        }
      } else if (state.screen === "victory") {
        drawVictory(timestamp);
      }
    }

    // ─── Game loop ────────────────────────────────────────────────────────────
    let rafId: number;
    function loop(timestamp: number) {
      update(timestamp);
      render(timestamp);
      rafId = requestAnimationFrame(loop);
    }

    rafId = requestAnimationFrame(loop);

    // ─── Cleanup ──────────────────────────────────────────────────────────────
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("click", onClick);
    };
  }, []);

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "100vw",
        height: "100vh",
        background: "#1a0a12",
        overflow: "hidden",
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          imageRendering: "pixelated",
          maxWidth: "100%",
          maxHeight: "100%",
          display: "block",
          border: "3px solid #6b1a3a",
          boxShadow: "0 0 40px rgba(200, 80, 160, 0.4)",
        }}
        tabIndex={0}
      />
    </div>
  );
}
