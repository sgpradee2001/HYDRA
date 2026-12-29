class DeltaWorld {
  constructor(width, height, seed = Date.now()) {
    this.width = width;
    this.height = height;
    this.seed = seed;
    this.rng = this.createRng(seed);

    this.braidChannels = [];
    this.islands = [];
    this.aqueducts = [];
    this.canals = [];
    this.cisterns = [];
    this.gates = [];
    this.fields = [];
    this.bridges = [];
    this.particles = [];
    this.reeds = [];

    this.generate();
  }

  createRng(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  rand(min, max) {
    return min + this.rng() * (max - min);
  }

  generate() {
    this.generateBraidedRiver();
    this.generateCisternsAndAqueducts();
    this.generateCanalsAndGates();
    this.generateFields();
    this.generateReeds();
    this.seedParticles();
  }

  generateBraidedRiver() {
    // 5 intertwined braided channels flowing generally from top-left to bottom-right
    const numChannels = 5;
    const steps = 10;

    for (let c = 0; c < numChannels; c++) {
      const points = [];
      const laneOffset = (c - (numChannels - 1) / 2) * this.rand(52, 68);
      const baseWidth = this.rand(24, 48);

      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const spineX = t * (this.width + 120) - 60;
        const spineY = 90 + t * (this.height - 150) + Math.sin(t * Math.PI * 1.4) * 35;

        // Braid pinch/spread envelope so streams merge and split naturally
        const braidFactor = 0.55 + 0.75 * Math.abs(Math.sin(t * Math.PI * 2.2 + c * 0.7));
        const wave = Math.sin(t * Math.PI * 3.1 + c * 1.8 + this.rand(-0.2, 0.2)) * 42;
        const jitterY = this.rand(-16, 16);

        // Delta fans out near bottom-right estuary
        const fanOut = 1 + Math.pow(t, 2) * 0.75;

        points.push({
          x: spineX + wave * 0.35,
          y: spineY + (laneOffset * braidFactor * fanOut) + wave * 0.45 + jitterY,
        });
      }

      this.braidChannels.push({
        points,
        width: baseWidth,
        speed: this.rand(28, 46),
        depth: this.rand(0.45, 0.9),
      });
    }

    // Add vegetated sandbar islands nestled between braids
    for (let i = 0; i < 11; i++) {
      const t = this.rand(0.14, 0.88);
      const x = t * this.width + this.rand(-55, 55);
      const y = 100 + t * (this.height - 170) + this.rand(-115, 115);
      const rx = this.rand(26, 62);
      const ry = this.rand(12, 26);
      const angle = this.rand(0.15, 0.65);

      this.islands.push({
        x,
        y,
        rx,
        ry,
        angle,
        hasTrees: this.rng() > 0.35,
        trees: Array.from({ length: Math.floor(this.rand(2, 6)) }, () => ({
          ox: this.rand(-rx * 0.55, rx * 0.55),
          oy: this.rand(-ry * 0.45, ry * 0.45),
          r: this.rand(4, 8),
        })),
      });
    }
  }

  generateCisternsAndAqueducts() {
    // Source reservoir (highland intake top-left/top-center)
    const c1 = { id: "source", x: 185, y: 88, r: 28, label: "Intake" };
    // Central distribution tower spanning across the braided delta
    const c2 = { id: "hub", x: 525, y: 175, r: 24, label: "Cistern" };
    // Lower estuary aqueduct junction
    const c3 = { id: "south", x: 430, y: 455, r: 24, label: "Basin" };
    // East terrace cistern
    const c4 = { id: "east", x: 805, y: 315, r: 22, label: "Terrace" };

    this.cisterns.push(c1, c2, c3, c4);

    // Primary Roman-style elevated stone aqueducts spanning over the delta channels
    this.aqueducts.push(
      { from: c1, to: c2, width: 22, piers: 7, active: true, flowSpeed: 72 },
      { from: c2, to: c3, width: 18, piers: 6, active: true, flowSpeed: 64 },
      { from: c2, to: c4, width: 18, piers: 6, active: true, flowSpeed: 64 }
    );
  }

  generateCanalsAndGates() {
    const [, cHub, cSouth, cEast] = this.cisterns;

    // Engineered straight masonry canals controlled by toggleable sluice gates
    const canalSpecs = [
      {
        id: "north-west",
        name: "West Canal",
        points: [
          { x: cHub.x, y: cHub.y },
          { x: 350, y: 95 },
          { x: 120, y: 95 },
        ],
        gatePos: { x: 430, y: 132 },
        open: true,
        width: 16,
      },
      {
        id: "north-east",
        name: "North Canal",
        points: [
          { x: cHub.x, y: cHub.y },
          { x: 740, y: 110 },
          { x: 920, y: 110 },
        ],
        gatePos: { x: 632, y: 142 },
        open: true,
        width: 16,
      },
      {
        id: "west-low",
        name: "Lower West",
        points: [
          { x: cSouth.x, y: cSouth.y },
          { x: 205, y: 455 },
          { x: 90, y: 520 },
        ],
        gatePos: { x: 318, y: 455 },
        open: false,
        width: 15,
      },
      {
        id: "south-east",
        name: "Estuary Canal",
        points: [
          { x: cSouth.x, y: cSouth.y },
          { x: 650, y: 520 },
          { x: 880, y: 520 },
        ],
        gatePos: { x: 540, y: 488 },
        open: true,
        width: 15,
      },
      {
        id: "east-spur",
        name: "East Feeder",
        points: [
          { x: cEast.x, y: cEast.y },
          { x: 895, y: 245 },
          { x: 935, y: 400 },
        ],
        gatePos: { x: 850, y: 280 },
        open: false,
        width: 14,
      },
    ];

    for (const spec of canalSpecs) {
      const gate = {
        id: spec.id,
        name: spec.name,
        x: spec.gatePos.x,
        y: spec.gatePos.y,
        r: 15,
        open: spec.open,
      };
      this.gates.push(gate);
      this.canals.push({
        id: spec.id,
        points: spec.points,
        width: spec.width,
        gate,
      });

      // Small footbridge on the second segment
      const p1 = spec.points[1];
      const p2 = spec.points[2];
      this.bridges.push({
        x: (p1.x + p2.x) / 2,
        y: (p1.y + p2.y) / 2,
        angle: Math.atan2(p2.y - p1.y, p2.x - p1.x),
        length: spec.width + 14,
      });
    }
  }

  generateFields() {
    // Terraced agricultural plots fed by each canal
    this.fields = [
      { canalId: "north-west", x: 140, y: 36, w: 92, h: 42, rows: 4 },
      { canalId: "north-west", x: 255, y: 36, w: 80, h: 42, rows: 4 },
      { canalId: "north-east", x: 675, y: 38, w: 105, h: 50, rows: 5 },
      { canalId: "north-east", x: 800, y: 38, w: 100, h: 50, rows: 5 },
      { canalId: "west-low", x: 135, y: 385, w: 96, h: 48, rows: 4 },
      { canalId: "west-low", x: 155, y: 495, w: 112, h: 52, rows: 5 },
      { canalId: "south-east", x: 615, y: 540, w: 110, h: 42, rows: 4 },
      { canalId: "south-east", x: 745, y: 540, w: 120, h: 42, rows: 4 },
      { canalId: "east-spur", x: 830, y: 370, w: 72, h: 56, rows: 5 },
      { canalId: "east-spur", x: 865, y: 175, w: 68, h: 48, rows: 4 },
    ];
  }

  generateReeds() {
    for (let i = 0; i < 42; i++) {
      const ch = this.braidChannels[Math.floor(this.rng() * this.braidChannels.length)];
      const idx = Math.floor(this.rand(1, ch.points.length - 1));
      const p = ch.points[idx];
      const side = this.rng() < 0.5 ? -1 : 1;
      this.reeds.push({
        x: p.x + this.rand(-18, 18),
        y: p.y + side * (ch.width * 0.55 + this.rand(2, 10)),
        phase: this.rand(0, Math.PI * 2),
        blades: Math.floor(this.rand(3, 6)),
      });
    }
  }

  seedParticles() {
    this.particles = [];
    for (let c = 0; c < this.braidChannels.length; c++) {
      for (let i = 0; i < 16; i++) {
        this.particles.push({
          type: "river",
          channelIndex: c,
          t: this.rng(),
          offset: this.rand(-0.36, 0.36),
          speed: this.rand(0.05, 0.09),
          len: this.rand(12, 26),
        });
      }
    }

    for (let a = 0; a < this.aqueducts.length; a++) {
      for (let i = 0; i < 10; i++) {
        this.particles.push({
          type: "aqueduct",
          aqueductIndex: a,
          t: this.rng(),
          speed: this.rand(0.18, 0.25),
        });
      }
    }

    for (let k = 0; k < this.canals.length; k++) {
      for (let i = 0; i < 8; i++) {
        this.particles.push({
          type: "canal",
          canalIndex: k,
          t: this.rng(),
          speed: this.rand(0.14, 0.22),
        });
      }
    }
  }

  toggleGateAt(x, y) {
    for (const gate of this.gates) {
      if (Math.hypot(x - gate.x, y - gate.y) <= gate.r + 12) {
        gate.open = !gate.open;
        return gate;
      }
    }
    return null;
  }

  toggleNearestGate(x, y, maxDist = 72) {
    let best = null;
    let bestDist = maxDist;
    for (const gate of this.gates) {
      const d = Math.hypot(x - gate.x, y - gate.y);
      if (d <= bestDist) {
        best = gate;
        bestDist = d;
      }
    }
    if (best) {
      best.open = !best.open;
    }
    return best;
  }

  getStats() {
    const openGates = this.gates.filter((g) => g.open).length;
    const activeCanalIds = new Set(this.canals.filter((c) => c.gate.open).map((c) => c.id));
    const irrigatedFields = this.fields.filter((f) => activeCanalIds.has(f.canalId)).length;
    return {
      openGates,
      totalGates: this.gates.length,
      irrigatedFields,
      totalFields: this.fields.length,
    };
  }

  samplePolyline(points, t) {
    const clamped = Math.max(0, Math.min(1, t));
    const totalSegs = points.length - 1;
    const scaled = clamped * totalSegs;
    const i = Math.min(totalSegs - 1, Math.floor(scaled));
    const localT = scaled - i;
    const a = points[i];
    const b = points[i + 1];
    return {
      x: a.x + (b.x - a.x) * localT,
      y: a.y + (b.y - a.y) * localT,
      angle: Math.atan2(b.y - a.y, b.x - a.x),
    };
  }

  update(dt) {
    for (const p of this.particles) {
      if (p.type === "canal") {
        const canal = this.canals[p.canalIndex];
        if (!canal.gate.open) continue;
      }
      p.t += p.speed * dt;
      if (p.t > 1) p.t -= 1;
    }
  }

  traceSmoothPath(ctx, points) {
    if (points.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length - 1; i++) {
      const mx = (points[i].x + points[i + 1].x) / 2;
      const my = (points[i].y + points[i + 1].y) / 2;
      ctx.quadraticCurveTo(points[i].x, points[i].y, mx, my);
    }
    const last = points[points.length - 1];
    ctx.lineTo(last.x, last.y);
  }

  drawTerrain(ctx) {
    // Rich delta alluvial plain gradient (highlands -> fertile silt -> estuary)
    const grad = ctx.createLinearGradient(0, 0, this.width, this.height);
    grad.addColorStop(0, "#7c8b68");
    grad.addColorStop(0.45, "#6b8257");
    grad.addColorStop(0.82, "#59734f");
    grad.addColorStop(1, "#4d6b57");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle contour rings for elevation feel
    ctx.save();
    ctx.strokeStyle = "rgba(255, 248, 220, 0.08)";
    ctx.lineWidth = 1.5;
    for (let r = 120; r <= 900; r += 110) {
      ctx.beginPath();
      ctx.arc(-40, -30, r, 0, Math.PI * 0.65);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawFields(ctx) {
    const activeCanalIds = new Set(this.canals.filter((c) => c.gate.open).map((c) => c.id));

    for (const f of this.fields) {
      const wet = activeCanalIds.has(f.canalId);

      // Soil border
      ctx.fillStyle = wet ? "#2e5a33" : "#6c5b3e";
      ctx.beginPath();
      ctx.roundRect(f.x - 3, f.y - 3, f.w + 6, f.h + 6, 5);
      ctx.fill();

      // Field base
      ctx.fillStyle = wet ? "#4b8b3b" : "#a68b5b";
      ctx.beginPath();
      ctx.roundRect(f.x, f.y, f.w, f.h, 3);
      ctx.fill();

      // Crop / irrigation furrows
      ctx.strokeStyle = wet ? "rgba(134, 239, 172, 0.45)" : "rgba(74, 58, 34, 0.35)";
      ctx.lineWidth = 2;
      const step = f.h / (f.rows + 1);
      for (let i = 1; i <= f.rows; i++) {
        const y = f.y + step * i;
        ctx.beginPath();
        ctx.moveTo(f.x + 6, y);
        ctx.lineTo(f.x + f.w - 6, y);
        ctx.stroke();
      }
    }
  }

  drawBraidedRiver(ctx, time) {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Layer 1: Sandy silt banks
    for (const ch of this.braidChannels) {
      this.traceSmoothPath(ctx, ch.points);
      ctx.strokeStyle = "#c2b086";
      ctx.lineWidth = ch.width + 16;
      ctx.stroke();
    }

    // Layer 2: Shallow turquoise edge water
    for (const ch of this.braidChannels) {
      this.traceSmoothPath(ctx, ch.points);
      ctx.strokeStyle = "#2b7a8c";
      ctx.lineWidth = ch.width + 2;
      ctx.stroke();
    }

    // Layer 3: Deep braided channel core
    for (const ch of this.braidChannels) {
      this.traceSmoothPath(ctx, ch.points);
      ctx.strokeStyle = `rgba(18, 86, 114, ${0.75 + ch.depth * 0.2})`;
      ctx.lineWidth = ch.width * 0.72;
      ctx.stroke();
    }

    // Layer 4: Animated flow streaks along braided branches
    ctx.save();
    for (const p of this.particles) {
      if (p.type !== "river") continue;
      const ch = this.braidChannels[p.channelIndex];
      const pos = this.samplePolyline(ch.points, p.t);
      const nx = -Math.sin(pos.angle) * (ch.width * p.offset);
      const ny = Math.cos(pos.angle) * (ch.width * p.offset);

      ctx.strokeStyle = "rgba(186, 230, 253, 0.38)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pos.x + nx, pos.y + ny);
      ctx.lineTo(
        pos.x + nx + Math.cos(pos.angle) * p.len,
        pos.y + ny + Math.sin(pos.angle) * p.len
      );
      ctx.stroke();
    }
    ctx.restore();

    // Vegetated sandbar islands
    for (const isl of this.islands) {
      ctx.save();
      ctx.translate(isl.x, isl.y);
      ctx.rotate(isl.angle);

      // Sand rim
      ctx.fillStyle = "#cfc095";
      ctx.beginPath();
      ctx.ellipse(0, 0, isl.rx + 4, isl.ry + 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Grassy interior
      ctx.fillStyle = "#6e8e55";
      ctx.beginPath();
      ctx.ellipse(0, 0, isl.rx, isl.ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tiny shrubs/trees
      if (isl.hasTrees) {
        for (const tree of isl.trees) {
          ctx.fillStyle = "rgba(25, 45, 25, 0.25)";
          ctx.beginPath();
          ctx.arc(tree.ox + 2, tree.oy + 2, tree.r, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#3f6a3e";
          ctx.beginPath();
          ctx.arc(tree.ox, tree.oy, tree.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Swaying marsh reeds
    ctx.strokeStyle = "#355e3b";
    ctx.lineWidth = 1.5;
    for (const reed of this.reeds) {
      const sway = Math.sin(time * 2.2 + reed.phase) * 2;
      for (let b = 0; b < reed.blades; b++) {
        const bx = reed.x + (b - reed.blades / 2) * 3;
        ctx.beginPath();
        ctx.moveTo(bx, reed.y);
        ctx.lineTo(bx + sway + (b - 1.5) * 0.8, reed.y - 7);
        ctx.stroke();
      }
    }
  }

  drawCanals(ctx) {
    ctx.lineCap = "butt";
    ctx.lineJoin = "miter";

    for (const canal of this.canals) {
      // Masonry embankment
      ctx.beginPath();
      ctx.moveTo(canal.points[0].x, canal.points[0].y);
      for (let i = 1; i < canal.points.length; i++) {
        ctx.lineTo(canal.points[i].x, canal.points[i].y);
      }
      ctx.strokeStyle = "#948c7a";
      ctx.lineWidth = canal.width + 10;
      ctx.stroke();

      // Inner stone curb
      ctx.strokeStyle = "#c8c0ae";
      ctx.lineWidth = canal.width + 4;
      ctx.stroke();

      // Canal water (bright flowing cyan when open, muted silt when closed)
      ctx.strokeStyle = canal.gate.open ? "#2aa3c2" : "#4f6266";
      ctx.lineWidth = canal.width - 2;
      ctx.stroke();
    }

    // Animated canal flow markers
    for (const p of this.particles) {
      if (p.type !== "canal") continue;
      const canal = this.canals[p.canalIndex];
      if (!canal.gate.open) continue;
      const pos = this.samplePolyline(canal.points, p.t);

      ctx.fillStyle = "rgba(224, 242, 254, 0.72)";
      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.rotate(pos.angle);
      ctx.fillRect(-5, -1.5, 10, 3);
      ctx.restore();
    }

    // Small arched footbridges across canals
    for (const br of this.bridges) {
      ctx.save();
      ctx.translate(br.x, br.y);
      ctx.rotate(br.angle);
      ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
      ctx.fillRect(-4, -br.length / 2 + 2, 14, br.length);
      ctx.fillStyle = "#d6cec0";
      ctx.strokeStyle = "#78716c";
      ctx.lineWidth = 1.5;
      ctx.fillRect(-6, -br.length / 2, 12, br.length);
      ctx.strokeRect(-6, -br.length / 2, 12, br.length);
      ctx.restore();
    }
  }

  drawAqueducts(ctx) {
    for (let a = 0; a < this.aqueducts.length; a++) {
      const aq = this.aqueducts[a];
      const dx = aq.to.x - aq.from.x;
      const dy = aq.to.y - aq.from.y;
      const len = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);

      ctx.save();
      ctx.translate(aq.from.x, aq.from.y);
      ctx.rotate(angle);

      // Soft cast shadow showing elevated Roman aqueduct height
      ctx.fillStyle = "rgba(12, 24, 32, 0.28)";
      ctx.fillRect(0, -aq.width / 2 + 12, len, aq.width + 2);

      // Support piers descending into the braided delta
      const step = len / aq.piers;
      for (let i = 1; i < aq.piers; i++) {
        const px = i * step;
        // Water ripple halo around pier
        ctx.strokeStyle = "rgba(224, 242, 254, 0.28)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(px, 8, 9, 13, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Stone pier base
        ctx.fillStyle = "#8a8172";
        ctx.fillRect(px - 6, aq.width / 2 - 2, 12, 12);
      }

      // Outer stone parapet wall
      ctx.fillStyle = "#b8ae9c";
      ctx.fillRect(0, -aq.width / 2, len, aq.width);

      // Sunlit limestone rim
      ctx.fillStyle = "#e3dac8";
      ctx.fillRect(0, -aq.width / 2, len, 3);
      ctx.fillStyle = "#968c7a";
      ctx.fillRect(0, aq.width / 2 - 3, len, 3);

      // Elevated water channel running along the top
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(0, -aq.width / 2 + 5, len, aq.width - 10);

      // Arch buttress ribs along parapet
      ctx.fillStyle = "#cfc5b4";
      for (let i = 0; i <= aq.piers; i++) {
        const px = i * step;
        ctx.fillRect(px - 4, -aq.width / 2 - 2, 8, 4);
        ctx.fillRect(px - 4, aq.width / 2 - 2, 8, 4);
      }

      // Flowing aqueduct water highlights
      for (const p of this.particles) {
        if (p.type !== "aqueduct" || p.aqueductIndex !== a) continue;
        const px = p.t * len;
        ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
        ctx.beginPath();
        ctx.moveTo(px + 8, 0);
        ctx.lineTo(px - 2, -4);
        ctx.lineTo(px + 1, 0);
        ctx.lineTo(px - 2, 4);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }

    // Cistern junction towers
    for (const c of this.cisterns) {
      // Cast shadow
      ctx.fillStyle = "rgba(12, 24, 32, 0.34)";
      ctx.beginPath();
      ctx.arc(c.x + 6, c.y + 8, c.r + 3, 0, Math.PI * 2);
      ctx.fill();

      // Outer stone bastion
      ctx.fillStyle = "#ded6c5";
      ctx.strokeStyle = "#7c7364";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Water reservoir basin
      ctx.fillStyle = "#0ea5e9";
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r - 7, 0, Math.PI * 2);
      ctx.fill();

      // Highlight arc
      ctx.strokeStyle = "rgba(224, 242, 254, 0.65)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r - 11, Math.PI * 1.1, Math.PI * 1.75);
      ctx.stroke();

      // Subtle label
      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      ctx.font = "600 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(c.label.toUpperCase(), c.x, c.y - c.r - 7);
    }
  }

  drawGates(ctx, time) {
    for (const gate of this.gates) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 4);

      // Interactive glow ring
      ctx.strokeStyle = gate.open
        ? `rgba(56, 189, 248, ${0.4 + pulse * 0.35})`
        : `rgba(251, 146, 60, ${0.45 + pulse * 0.35})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(gate.x, gate.y, gate.r + 4, 0, Math.PI * 2);
      ctx.stroke();

      // Gate housing
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = gate.open ? "#38bdf8" : "#f97316";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(gate.x, gate.y, gate.r - 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Gate valve bar (vertical = open flow, horizontal = blocked)
      ctx.strokeStyle = gate.open ? "#bae6fd" : "#fdba74";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      if (gate.open) {
        ctx.moveTo(gate.x, gate.y - 7);
        ctx.lineTo(gate.x, gate.y + 7);
      } else {
        ctx.moveTo(gate.x - 7, gate.y);
        ctx.lineTo(gate.x + 7, gate.y);
      }
      ctx.stroke();
    }
  }

  render(ctx, time) {
    this.drawTerrain(ctx);
    this.drawFields(ctx);
    this.drawBraidedRiver(ctx, time);
    this.drawCanals(ctx);
    this.drawAqueducts(ctx);
    this.drawGates(ctx, time);
  }
}
