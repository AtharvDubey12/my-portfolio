(() => {
  "use strict";

  // 1. Live local time (24h Swiss utilitarian format)
  const timeEl = document.getElementById("local-time");
  const updateClock = () => {
    if (!timeEl) return;
    const now = new Date();
    timeEl.textContent = now.toLocaleTimeString("en-GB", {
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    timeEl.setAttribute("datetime", now.toISOString());
  };
  updateClock();
  setInterval(updateClock, 1000);

  // 2. Footer year
  const yearEl = document.getElementById("year");
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  // 3. Project filter + dynamic counts
  const filterButtons = Array.from(document.querySelectorAll(".filter-btn"));
  const projectCards = Array.from(document.querySelectorAll(".project-card"));

  const updateCounts = () => {
    const counts = { all: projectCards.length };
    projectCards.forEach((card) => {
      const cat = card.dataset.category || "";
      counts[cat] = (counts[cat] || 0) + 1;
    });

    document.querySelectorAll("[data-count]").forEach((el) => {
      const key = el.getAttribute("data-count");
      const value = counts[key] || 0;
      el.textContent = String(value).padStart(2, "0");
    });
  };
  updateCounts();

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.filter;

      filterButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });

      projectCards.forEach((card) => {
        const match = target === "all" || card.dataset.category === target;
        card.hidden = !match;
      });
    });
  });

  // 3b. Clicking a project card opens its corresponding blog post
  projectCards.forEach((card) => {
    const href = card.dataset.href;
    if (!href) return;

    card.addEventListener("click", (event) => {
      if (event.target.closest("a, button")) return;
      const selection = window.getSelection ? window.getSelection().toString() : "";
      if (selection) return;

      if (event.metaKey || event.ctrlKey) {
        window.open(href, "_blank", "noopener");
      } else {
        window.location.href = href;
      }
    });
  });

  // 4. Real-time ASCII / TUI Terminal Visualizations
  const COLS = 54;
  const ROWS = 16;
  const BLOCKS = [" ", "▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"];
  const SHADE_BAR = (ratio, width) => {
    const clamped = Math.max(0, Math.min(1, ratio));
    const exact = clamped * width;
    const full = Math.floor(exact);
    const rem = exact - full;
    let out = "█".repeat(full);
    if (full < width) {
      out += rem > 0.65 ? "▓" : rem > 0.3 ? "▒" : "░";
      out += "░".repeat(Math.max(0, width - full - 1));
    }
    return out;
  };

  class TerminalBuffer {
    constructor(cols = COLS, rows = ROWS) {
      this.cols = cols;
      this.rows = rows;
      this.chars = Array.from({ length: rows }, () => Array(cols).fill(" "));
      this.tones = Array.from({ length: rows }, () => Array(cols).fill("ink"));
    }

    clear() {
      for (let y = 0; y < this.rows; y += 1) {
        this.chars[y].fill(" ");
        this.tones[y].fill("ink");
      }
    }

    put(x, y, ch, tone = "ink") {
      const ix = Math.round(x);
      const iy = Math.round(y);
      if (ix < 0 || ix >= this.cols || iy < 0 || iy >= this.rows) return;
      this.chars[iy][ix] = ch;
      this.tones[iy][ix] = tone;
    }

    text(x, y, str, tone = "ink") {
      const iy = Math.round(y);
      if (iy < 0 || iy >= this.rows) return;
      for (let i = 0; i < str.length; i += 1) {
        const ix = Math.round(x) + i;
        if (ix >= 0 && ix < this.cols) {
          this.chars[iy][ix] = str[i];
          this.tones[iy][ix] = tone;
        }
      }
    }

    hline(y, tone = "dim", x0 = 0, x1 = this.cols - 1) {
      for (let x = x0; x <= x1; x += 1) {
        this.put(x, y, "─", tone);
      }
    }

    vline(x, y0, y1, tone = "dim") {
      for (let y = y0; y <= y1; y += 1) {
        this.put(x, y, "│", tone);
      }
    }

    line(x0, y0, x1, y1, ch, tone = "ink") {
      let ix0 = Math.round(x0);
      let iy0 = Math.round(y0);
      const ix1 = Math.round(x1);
      const iy1 = Math.round(y1);
      const dx = Math.abs(ix1 - ix0);
      const dy = Math.abs(iy1 - iy0);
      const sx = ix0 < ix1 ? 1 : -1;
      const sy = iy0 < iy1 ? 1 : -1;
      let err = dx - dy;

      while (true) {
        this.put(ix0, iy0, ch, tone);
        if (ix0 === ix1 && iy0 === iy1) break;
        const e2 = 2 * err;
        if (e2 > -dy) {
          err -= dy;
          ix0 += sx;
        }
        if (e2 < dx) {
          err += dx;
          iy0 += sy;
        }
      }
    }

    flush(preEl) {
      const frag = document.createDocumentFragment();
      for (let y = 0; y < this.rows; y += 1) {
        const rowEl = document.createElement("span");
        rowEl.className = "terminal-row";
        let runText = "";
        let runTone = this.tones[y][0];

        for (let x = 0; x < this.cols; x += 1) {
          const t = this.tones[y][x];
          const ch = this.chars[y][x];
          if (t === runTone) {
            runText += ch;
          } else {
            const span = document.createElement("span");
            span.className = `t-${runTone}`;
            span.textContent = runText;
            rowEl.appendChild(span);
            runTone = t;
            runText = ch;
          }
        }
        if (runText.length > 0) {
          const span = document.createElement("span");
          span.className = `t-${runTone}`;
          span.textContent = runText;
          rowEl.appendChild(span);
        }
        frag.appendChild(rowEl);
      }
      preEl.replaceChildren(frag);
    }
  }

  // 4A. Algorhythm — Moving Contest Equalizer Histogram + Solve Sparkline
  const createAlgorhythmEngine = () => {
    const numBars = 10;
    const heights = new Array(numBars).fill(3);
    const peaks = new Array(numBars).fill(5);
    const wave = Array.from({ length: 22 }, (_, i) => 0.45 + 0.35 * Math.sin(i * 0.45));
    let tick = 0;

    return (buf) => {
      buf.clear();
      tick += 1;

      const subsPerSec = 290 + Math.round(45 * Math.sin(tick * 0.08) + 18 * Math.cos(tick * 0.21));
      buf.text(0, 0, "ALGORHYTHM // CONTEST TELEMETRY", "ink");
      buf.text(44, 0, `LIVE ${String(subsPerSec).padStart(3, " ")}/s`, "accent");
      buf.hline(1, "dim");

      // Left: 10-column moving equalizer histogram (rows 2..10, height 9)
      const histBottom = 10;
      const histHeight = 9;
      for (let i = 0; i < numBars; i += 1) {
        const target =
          1.2 +
          6.4 *
            (0.45 +
              0.32 * Math.sin(tick * 0.14 + i * 0.7) +
              0.22 * Math.cos(tick * 0.29 - i * 1.15));
        heights[i] += (target - heights[i]) * 0.28;
        if (heights[i] >= peaks[i]) {
          peaks[i] = heights[i];
        } else {
          peaks[i] = Math.max(heights[i], peaks[i] - 0.12);
        }

        const x = 1 + i * 3;
        const fullRows = Math.floor(heights[i]);
        const fracIdx = Math.max(1, Math.min(8, Math.round((heights[i] - fullRows) * 8)));

        for (let r = 0; r < fullRows; r += 1) {
          const y = histBottom - r;
          const tone = r >= 6 ? "accent" : r >= 3 ? "mid" : "dim";
          buf.text(x, y, "██", tone);
        }
        if (fullRows < histHeight) {
          const topY = histBottom - fullRows;
          const ch = BLOCKS[fracIdx];
          buf.text(x, topY, ch + ch, fullRows >= 6 ? "accent" : "mid");
        }

        const peakY = histBottom - Math.min(histHeight - 1, Math.round(peaks[i]));
        if (peakY >= 2) {
          buf.text(x, peakY, "▔▔", "peak");
        }
      }

      buf.vline(30, 2, 11, "dim");

      // Right: Scrolling time-series wave (cols 32..53, rows 2..10)
      if (tick % 2 === 0) {
        wave.shift();
        const nextVal =
          0.5 +
          0.3 * Math.sin(tick * 0.16) +
          0.16 * Math.cos(tick * 0.37);
        wave.push(Math.max(0.08, Math.min(0.95, nextVal)));
      }

      for (let i = 0; i < wave.length; i += 1) {
        const x = 32 + i;
        const val = wave[i] * 8.5;
        const full = Math.floor(val);
        for (let r = 0; r <= full; r += 1) {
          const y = 10 - r;
          if (y < 2) continue;
          const isTop = r === full;
          const ch = isTop ? (val - full > 0.5 ? "▀" : "▄") : "█";
          buf.put(x, y, ch, r >= 6 ? "peak" : r >= 3 ? "accent" : "dim");
        }
      }

      buf.text(0, 11, " A  B  C  D  E  F  G  H  I  J", "dim");
      buf.text(32, 11, "t-20s              now", "dim");
      buf.hline(12, "dim");

      // Moving bottom distribution bars
      const acRatio = 0.84 + 0.06 * Math.sin(tick * 0.05);
      const memRatio = 0.52 + 0.14 * Math.sin(tick * 0.09 + 1.2);
      const qRatio = 0.38 + 0.28 * (0.5 + 0.5 * Math.cos(tick * 0.11));

      buf.text(0, 13, "AC  ", "dim");
      buf.text(4, 13, `[${SHADE_BAR(acRatio, 22)}]`, "accent");
      buf.text(29, 13, `${(acRatio * 100).toFixed(1)}%   18ms avg`, "ink");

      buf.text(0, 14, "MEM ", "dim");
      buf.text(4, 14, `[${SHADE_BAR(memRatio, 22)}]`, "mid");
      buf.text(29, 14, `${(memRatio * 100).toFixed(1)}%   14.2 MB`, "ink");

      buf.text(0, 15, "QUE ", "dim");
      buf.text(4, 15, `[${SHADE_BAR(qRatio, 22)}]`, "ink");
      buf.text(29, 15, `${String(Math.round(qRatio * 64)).padStart(2, "0")}/64   rank #118`, "dim");
    };
  };

  // 4B. RUNE — Real-time 3D Rotating ASCII Donut (donut.c) + Core Gauges
  const createRuneEngine = () => {
    const LUM = ".,-~:;=!*#$@";
    const coreHistory = Array.from({ length: 17 }, (_, i) => 2 + Math.round(3 * (0.5 + 0.5 * Math.sin(i))));
    let A = 0.7;
    let B = 0.4;
    let tick = 0;

    return (buf) => {
      buf.clear();
      tick += 1;
      A += 0.065;
      B += 0.038;

      buf.text(0, 0, "RUNE // SANDBOX KERNEL", "ink");
      buf.text(40, 0, "PID #408  [OK]", "accent");
      buf.hline(1, "dim");

      // Left (cols 0..32, rows 2..14): 3D Torus z-buffer
      const w = 33;
      const h = 13;
      const zbuf = new Float32Array(w * h);
      const cosA = Math.cos(A);
      const sinA = Math.sin(A);
      const cosB = Math.cos(B);
      const sinB = Math.sin(B);

      for (let theta = 0; theta < 6.2832; theta += 0.09) {
        const costheta = Math.cos(theta);
        const sintheta = Math.sin(theta);

        for (let phi = 0; phi < 6.2832; phi += 0.035) {
          const cosphi = Math.cos(phi);
          const sinphi = Math.sin(phi);

          const circlex = 2 + costheta;
          const circley = sintheta;

          const x = circlex * (cosB * cosphi + sinA * sinB * sinphi) - circley * cosA * sinB;
          const y = circlex * (sinB * cosphi - sinA * cosB * sinphi) + circley * cosA * cosB;
          const z = 5 + cosA * circlex * sinphi + circley * sinA;
          const ooz = 1 / z;

          const xp = Math.floor(w / 2 + 20 * ooz * x);
          const yp = Math.floor(h / 2 - 9 * ooz * y);

          const L =
            cosphi * costheta * sinB -
            cosA * costheta * sinphi -
            sinA * sintheta +
            cosB * (cosA * sintheta - costheta * sinA * sinphi);

          if (L > 0 && xp >= 0 && xp < w && yp >= 0 && yp < h) {
            const idx = xp + w * yp;
            if (ooz > zbuf[idx]) {
              zbuf[idx] = ooz;
              const lumIdx = Math.min(11, Math.floor(L * 8));
              const tone =
                lumIdx >= 9 ? "peak" : lumIdx >= 6 ? "accent" : lumIdx >= 3 ? "mid" : "dim";
              buf.put(xp, yp + 2, LUM[lumIdx], tone);
            }
          }
        }
      }

      buf.vline(33, 2, 14, "dim");

      // Right (cols 35..53, rows 2..14): Engine telemetry & moving core histogram
      const cpu = 0.68 + 0.24 * Math.sin(tick * 0.11);
      const mem = 0.34 + 0.08 * Math.cos(tick * 0.07);
      if (tick % 2 === 0) {
        coreHistory.shift();
        coreHistory.push(Math.max(1, Math.min(8, Math.round(cpu * 8))));
      }

      buf.text(35, 2, "EXEC CORE TELEMETRY", "accent");
      buf.text(35, 3, `CPU ${String(Math.round(cpu * 100)).padStart(2, " ")}%`, "ink");
      buf.text(44, 3, `[${SHADE_BAR(cpu, 8)}]`, "accent");
      buf.text(35, 4, "MEM 9.6M", "ink");
      buf.text(44, 4, `[${SHADE_BAR(mem, 8)}]`, "mid");

      buf.text(35, 6, "CORE LOAD TRACE:", "dim");
      for (let i = 0; i < coreHistory.length; i += 1) {
        const lvl = coreHistory[i];
        buf.put(35 + i, 7, BLOCKS[lvl], lvl >= 7 ? "peak" : lvl >= 5 ? "accent" : "mid");
      }

      buf.hline(8, "dim", 35, 53);
      buf.text(35, 9, "CGROUP   v2/strict", "ink");
      buf.text(35, 10, "NET      disabled", "dim");
      buf.text(35, 11, "SECCOMP  enforced", "dim");
      buf.text(35, 12, "EXIT     0 (14ms)", "accent");
      buf.text(35, 13, `CYCLES   ${String(tick * 17).padStart(9, "0")}`, "ink");
      buf.text(35, 14, `QUEUE    [${SHADE_BAR(0.25 + 0.2 * Math.sin(tick * 0.15), 8)}]`, "mid");

      buf.text(0, 15, "SANDBOX LOOP ACTIVE · ISOLATED NAMESPACE · 0 FAULTS", "dim");
    };
  };

  // 4C. Velvet & Velvex — 3D Rotating Dual Wireframe Cube + AST Histogram
  const createVelvexEngine = () => {
    const cubeVerts = [
      [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
      [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
    ];
    const cubeEdges = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7],
    ];
    const octVerts = [
      [0, 0.72, 0], [0, -0.72, 0],
      [0.72, 0, 0], [-0.72, 0, 0],
      [0, 0, 0.72], [0, 0, -0.72],
    ];
    const octEdges = [
      [0, 2], [0, 3], [0, 4], [0, 5],
      [1, 2], [1, 3], [1, 4], [1, 5],
      [2, 4], [4, 3], [3, 5], [5, 2],
    ];
    const texLines = [
      "\\documentclass{art}",
      "\\begin{align*}",
      "\\nabla\\cdot E = \\rho",
      "\\sum_{k=1}^n k^2",
      "\\frac{\\partial f}{dx}",
      "\\end{align*}",
    ];
    const passes = ["LEX", "PARSE", "AST", "EMIT"];
    let angle = 0;
    let tick = 0;

    const project = ([vx, vy, vz], ax, ay) => {
      const cosY = Math.cos(ay);
      const sinY = Math.sin(ay);
      const cosX = Math.cos(ax);
      const sinX = Math.sin(ax);

      const x1 = vx * cosY - vz * sinY;
      const z1 = vx * sinY + vz * cosY;
      const y2 = vy * cosX - z1 * sinX;
      const z2 = vy * sinX + z1 * cosX;

      const dist = 4.8 + z2;
      const scale = 1 / dist;
      return {
        x: 15 + x1 * scale * 23,
        y: 8 - y2 * scale * 10.2,
        z: z2,
      };
    };

    return (buf) => {
      buf.clear();
      tick += 1;
      angle += 0.055;

      const passName = passes[Math.floor(tick / 18) % passes.length];
      buf.text(0, 0, "VELVEX // VLT → AST → LATEX", "ink");
      buf.text(43, 0, `PASS: ${passName.padEnd(5, " ")}`, "accent");
      buf.hline(1, "dim");

      // Outer wireframe cube
      const pOuter = cubeVerts.map((v) => project(v, angle * 0.75, angle));
      const sortedCubeEdges = cubeEdges
        .map(([a, b]) => ({ a: pOuter[a], b: pOuter[b], z: (pOuter[a].z + pOuter[b].z) / 2 }))
        .sort((e1, e2) => e2.z - e1.z);

      sortedCubeEdges.forEach(({ a, b, z }) => {
        const dx = Math.abs(b.x - a.x);
        const dy = Math.abs(b.y - a.y);
        const ch = dx > dy * 2 ? "─" : dy > dx * 1.4 ? "│" : (b.x - a.x) * (b.y - a.y) > 0 ? "\\" : "/";
        const tone = z < 0 ? "mid" : "dim";
        buf.line(a.x, a.y, b.x, b.y, ch, tone);
      });

      pOuter.forEach((pt) => {
        buf.put(pt.x, pt.y, "+", pt.z < 0 ? "peak" : "mid");
      });

      // Counter-rotating inner octahedron
      const pInner = octVerts.map((v) => project(v, -angle * 1.1, -angle * 0.85));
      octEdges.forEach(([a, b]) => {
        const z = (pInner[a].z + pInner[b].z) / 2;
        buf.line(pInner[a].x, pInner[a].y, pInner[b].x, pInner[b].y, "·", z < 0 ? "accent" : "dim");
      });
      pInner.forEach((pt) => {
        buf.put(pt.x, pt.y, "*", pt.z < 0 ? "peak" : "accent");
      });

      buf.vline(31, 2, 14, "dim");

      // Right: AST Depth Horizontal Histogram + Emitted LaTeX stream
      buf.text(33, 2, "AST DEPTH HISTOGRAM", "accent");
      const levels = [
        0.82 + 0.14 * Math.sin(tick * 0.12),
        0.64 + 0.16 * Math.cos(tick * 0.15 + 0.6),
        0.44 + 0.18 * Math.sin(tick * 0.18 + 1.4),
        0.24 + 0.15 * Math.cos(tick * 0.2 + 2.1),
      ];
      levels.forEach((val, idx) => {
        const count = Math.round(val * 60);
        buf.text(33, 3 + idx, `L${idx} [${SHADE_BAR(val, 12)}] ${String(count).padStart(2, " ")}`, idx === 0 ? "peak" : idx < 3 ? "accent" : "mid");
      });

      buf.hline(7, "dim", 33, 53);
      buf.text(33, 8, "EMIT STREAM:", "dim");
      const offset = Math.floor(tick / 14) % texLines.length;
      for (let i = 0; i < 4; i += 1) {
        const line = texLines[(offset + i) % texLines.length];
        buf.text(33, 9 + i, line.slice(0, 21), i === 3 ? "peak" : "ink");
      }

      buf.hline(13, "dim", 33, 53);
      buf.text(33, 14, "ERR: 0    LAT: 9.0ms", "accent");
      buf.text(0, 15, "VELVET SOURCE ──▶ AST (142 NODES) ──▶ LATEX OUTPUT", "dim");
    };
  };

  // 4D. Glide — Multi-Lane Packet Stream + Chunk Matrix + Moving Bitrate Histogram
  const createGlideEngine = () => {
    const chunkRows = 6;
    const chunkCols = 10;
    const chunks = Array.from({ length: chunkRows * chunkCols }, (_, i) => (i * 7) % 100);
    const bitrateBars = Array.from({ length: 28 }, (_, i) => 2 + Math.round(4 * (0.5 + 0.5 * Math.sin(i * 0.4))));
    let tick = 0;

    return (buf) => {
      buf.clear();
      tick += 1;

      buf.text(0, 0, "GLIDE // EDGE TRANSFER MESH", "ink");
      buf.text(42, 0, "TLS 1.3  24H", "accent");
      buf.hline(1, "dim");

      // 3 Parallel packet flow lanes (rows 2..4)
      const lanes = [
        { name: "NODE-A", speed: 1.0, baseRate: 146 },
        { name: "NODE-B", speed: 0.72, baseRate: 118 },
        { name: "NODE-C", speed: 1.25, baseRate: 168 },
      ];

      lanes.forEach((lane, idx) => {
        const y = 2 + idx;
        const rate = Math.round(lane.baseRate + 18 * Math.sin(tick * 0.12 + idx * 1.7));
        buf.text(0, y, lane.name, "ink");
        for (let x = 7; x < 45; x += 1) {
          buf.put(x, y, "─", "dim");
        }
        // Two travelling packets per lane
        for (let p = 0; p < 2; p += 1) {
          const head = 7 + (Math.floor(tick * lane.speed + p * 19 + idx * 6) % 37);
          buf.put(head, y, "▸", "peak");
          if (head - 1 >= 7) buf.put(head - 1, y, "═", "accent");
          if (head - 2 >= 7) buf.put(head - 2, y, "▪", "mid");
        }
        buf.text(46, y, `${String(rate).padStart(3, " ")} MB/s`, "accent");
      });

      buf.hline(5, "dim");

      // Left (cols 0..23): Live Chunk Allocation Matrix
      buf.text(0, 6, "CHUNK MATRIX", "ink");
      let committed = 0;
      for (let r = 0; r < chunkRows; r += 1) {
        for (let c = 0; c < chunkCols; c += 1) {
          const idx = r * chunkCols + c;
          chunks[idx] = (chunks[idx] + 2 + ((idx + tick) % 3)) % 120;
          const v = chunks[idx];
          let ch = "█";
          let tone = "accent";
          if (v < 22) {
            ch = "░";
            tone = "dim";
          } else if (v < 45) {
            ch = "▒";
            tone = "mid";
          } else if (v < 70) {
            ch = "▓";
            tone = "ink";
          } else {
            committed += 1;
          }
          buf.text(c * 2, 7 + r, ch + " ", tone);
        }
      }
      buf.text(16, 6, `[${String(committed).padStart(2, "0")}/${chunkRows * chunkCols}]`, "accent");
      buf.text(0, 13, "SHA256: 9F4C..B21A OK", "dim");

      buf.vline(24, 6, 13, "dim");

      // Right (cols 26..53): Scrolling Vertical Bitrate Histogram
      if (tick % 2 === 0) {
        bitrateBars.shift();
        const nextBar = Math.max(
          1,
          Math.min(6, Math.round(3.4 + 2.3 * Math.sin(tick * 0.19) + 0.8 * Math.cos(tick * 0.43)))
        );
        bitrateBars.push(nextBar);
      }

      const peakRate = Math.max(...bitrateBars) * 31;
      buf.text(26, 6, "BITRATE MB/s", "ink");
      buf.text(46, 6, `PEAK ${String(peakRate).padStart(3, " ")}`, "accent");

      for (let i = 0; i < bitrateBars.length; i += 1) {
        const h = bitrateBars[i];
        const x = 26 + i;
        for (let r = 0; r < h; r += 1) {
          const y = 12 - r;
          const tone = r >= 4 ? "peak" : r >= 2 ? "accent" : "mid";
          buf.put(x, y, "█", tone);
        }
      }
      buf.text(26, 13, "0s           -14s        now", "dim");

      buf.hline(14, "dim");
      buf.text(0, 15, "LINK READY → glide.sh/x/9f4c  │  TTL 23:59:42", "accent");
    };
  };

  const engines = {
    algorhythm: createAlgorhythmEngine,
    rune: createRuneEngine,
    velvex: createVelvexEngine,
    glide: createGlideEngine,
  };

  const prefersReducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const terminalInstances = Array.from(document.querySelectorAll(".terminal[data-terminal]"))
    .map((el) => {
      const key = el.dataset.terminal;
      const screen = el.querySelector(".terminal-screen");
      const toggle = el.querySelector("[data-term-toggle]");
      const factory = key ? engines[key] : null;
      if (!screen || !factory) return null;

      const buf = new TerminalBuffer(COLS, ROWS);
      const step = factory();
      const state = {
        el,
        screen,
        buf,
        step,
        visible: true,
        paused: prefersReducedMotion,
        lastFrame: 0,
      };

      // Warm up 12 frames so initial snapshot looks rich immediately
      for (let i = 0; i < 12; i += 1) {
        step(buf);
      }
      buf.flush(screen);

      if (toggle) {
        if (prefersReducedMotion) {
          toggle.textContent = "RUN";
          toggle.setAttribute("aria-pressed", "true");
          el.classList.add("is-paused");
        }
        toggle.addEventListener("click", () => {
          state.paused = !state.paused;
          toggle.textContent = state.paused ? "RUN" : "PAUSE";
          toggle.setAttribute("aria-pressed", String(state.paused));
          el.classList.toggle("is-paused", state.paused);
        });
      }

      return state;
    })
    .filter(Boolean);

  if ("IntersectionObserver" in window && terminalInstances.length > 0) {
    const visObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const inst = terminalInstances.find((t) => t.el === entry.target);
          if (inst) inst.visible = entry.isIntersecting;
        });
      },
      { threshold: 0.05 }
    );
    terminalInstances.forEach((inst) => visObserver.observe(inst.el));
  }

  if (terminalInstances.length > 0) {
    const FRAME_MS = 55; // ~18fps crisp TUI cadence
    const tickAll = (now) => {
      terminalInstances.forEach((inst, idx) => {
        if (inst.paused || !inst.visible) return;
        const card = inst.el.closest(".project-card");
        if (card && card.hidden) return;
        if (now - inst.lastFrame >= FRAME_MS + idx * 4) {
          inst.lastFrame = now;
          inst.step(inst.buf);
          inst.buf.flush(inst.screen);
        }
      });
      requestAnimationFrame(tickAll);
    };
    requestAnimationFrame(tickAll);
  }

  // 5. Copy email button
  const copyBtn = document.getElementById("copy-email");
  const feedbackEl = document.getElementById("copy-feedback");
  let feedbackTimer = null;

  if (copyBtn && feedbackEl) {
    copyBtn.addEventListener("click", async () => {
      const email = copyBtn.dataset.email || "";
      try {
        await navigator.clipboard.writeText(email);
        feedbackEl.textContent = "COPIED";
      } catch {
        feedbackEl.textContent = email;
      }

      clearTimeout(feedbackTimer);
      feedbackTimer = setTimeout(() => {
        feedbackEl.textContent = "";
      }, 2200);
    });
  }

  // 6. Active navigation highlight on scroll
  const navLinks = Array.from(document.querySelectorAll(".site-nav a")).filter((link) => {
    const href = link.getAttribute("href") || "";
    return href.startsWith("#") && href.length > 1;
  });
  const sections = navLinks
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  if ("IntersectionObserver" in window && sections.length > 0) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = `#${entry.target.id}`;
          navLinks.forEach((link) => {
            link.classList.toggle("is-active", link.getAttribute("href") === id);
          });
        });
      },
      { rootMargin: "-40% 0px -50% 0px" }
    );

    sections.forEach((section) => observer.observe(section));
  }
})();
