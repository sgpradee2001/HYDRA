class OpticsSystem {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    // Directional sunlight state
    this.sunAzimuth = 135; // Degrees: direction light travels across map (135 = from top-left)
    this.sunElevation = 42; // Degrees above horizon (15 - 80)
    this.sunAuto = false;
    this.optimalTilt = this.sunElevation;
    this.reflectors = [];
    this.objects = [];
    this.props = [];
    this.sunStreaks = [];
    this.selectedId = "r1";

    this.populate();
    this.seedSunStreaks();
  }

  seedSunStreaks() {
    this.sunStreaks = [];
    for (let i = 0; i < 14; i++) {
      this.sunStreaks.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        len: 120 + Math.random() * 180,
        width: 18 + Math.random() * 34,
        speed: 35 + Math.random() * 30,
        alpha: 0.035 + Math.random() * 0.04,
      });
    }
  }

  getSunVector() {
    const rad = (this.sunAzimuth * Math.PI) / 180;
    return { x: Math.cos(rad), y: Math.sin(rad), rad };
  }

  setSun(azimuthDeg, elevationDeg) {
    this.sunAzimuth = ((azimuthDeg % 360) + 360) % 360;
    this.sunElevation = Math.max(15, Math.min(80, Math.round(elevationDeg)));
    this.optimalTilt = this.sunElevation;
    for (const ref of this.reflectors) {
      this.recomputeReflectorOptics(ref);
    }
  }

  getShadowOffset(height = 14) {
    const sun = this.getSunVector();
    // Low sun = long shadow; high sun = short shadow
    const stretch = Math.max(0.35, Math.min(2.1, Math.cos((this.sunElevation * Math.PI) / 180) * 2.1));
    return {
      dx: sun.x * height * stretch * 0.55,
      dy: sun.y * height * stretch * 0.55,
    };
  }

  populate() {
    this.reflectors = [
      {
        id: "r1",
        name: "North Dish",
        x: 280,
        y: 235,
        angle: -0.36, // Azimuth aim toward cistern / beacon
        tilt: 42, // Elevation tilt in degrees (10 - 80)
        aperture: 48,
        depth: 15,
        radius: 28,
        baseBeamLength: 360,
        beamLength: 360,
        power: 1,
      },
      {
        id: "r2",
        name: "Riverbank Dish",
        x: 615,
        y: 350,
        angle: -2.05,
        tilt: 38,
        aperture: 48,
        depth: 15,
        radius: 28,
        baseBeamLength: 360,
        beamLength: 350,
        power: 0.96,
      },
      {
        id: "r3",
        name: "South Dish",
        x: 330,
        y: 530,
        angle: -0.68,
        tilt: 50,
        aperture: 44,
        depth: 14,
        radius: 26,
        baseBeamLength: 340,
        beamLength: 320,
        power: 0.88,
      },
      {
        id: "r4",
        name: "East Terrace Dish",
        x: 720,
        y: 225,
        angle: 0.78,
        tilt: 34,
        aperture: 44,
        depth: 14,
        radius: 26,
        baseBeamLength: 340,
        beamLength: 320,
        power: 0.88,
      },
    ];

    // Interactive optical target objects that react to concentrated parabolic beams
    this.objects = [
      {
        id: "beacon-1",
        kind: "beacon",
        label: "Signal Beacon",
        x: 525,
        y: 175,
        r: 20,
        heat: 0,
        lit: false,
      },
      {
        id: "boiler-1",
        kind: "boiler",
        label: "Cistern Boiler",
        x: 430,
        y: 455,
        r: 21,
        heat: 0,
        lit: false,
      },
      {
        id: "prism-1",
        kind: "prism",
        label: "Crystal Prism",
        x: 805,
        y: 315,
        r: 18,
        heat: 0,
        lit: false,
      },
      {
        id: "obelisk-1",
        kind: "obelisk",
        label: "Sun Obelisk",
        x: 185,
        y: 88,
        r: 18,
        heat: 0,
        lit: false,
      },
    ];

    // Environmental delta props (crates, bollards, timber rafts, stone markers)
    this.props = [
      { kind: "crates", x: 148, y: 122, angle: 0.25 },
      { kind: "crates", x: 562, y: 148, angle: -0.18 },
      { kind: "raft", x: 382, y: 318, angle: 0.42 },
      { kind: "raft", x: 682, y: 445, angle: 0.3 },
      { kind: "bollard", x: 245, y: 438 },
      { kind: "bollard", x: 488, y: 500 },
      { kind: "bollard", x: 760, y: 98 },
      { kind: "stone", x: 112, y: 270, r: 9 },
      { kind: "stone", x: 640, y: 262, r: 10 },
      { kind: "stone", x: 865, y: 472, r: 8 },
    ];
  }

  getSelectedReflector() {
    return this.reflectors.find((r) => r.id === this.selectedId) || this.reflectors[0] || null;
  }

  cycleSelectedReflector() {
    if (this.reflectors.length === 0) return null;
    const idx = this.reflectors.findIndex((r) => r.id === this.selectedId);
    const next = this.reflectors[(idx + 1) % this.reflectors.length];
    this.selectedId = next.id;
    return next;
  }

  setReflectorTilt(ref, tiltDeg) {
    if (!ref) return;
    ref.tilt = Math.max(10, Math.min(80, Math.round(tiltDeg)));
    this.recomputeReflectorOptics(ref);
  }

  adjustReflectorTilt(ref, deltaDeg) {
    if (!ref) return;
    this.setReflectorTilt(ref, ref.tilt + deltaDeg);
  }

  recomputeReflectorOptics(ref) {
    // 1. Elevation match: dish tilt tracks current sun elevation angle
    const tiltDiff = Math.abs(ref.tilt - this.sunElevation);
    const elevFactor = Math.max(0.28, 1 - tiltDiff / 60);

    // 2. Directional sun catch factor: slight bonus when sunbeam hits dish broadside vs dead behind
    const sun = this.getSunVector();
    const dishX = Math.cos(ref.angle);
    const dishY = Math.sin(ref.angle);
    // Dot product with incoming sun direction (inverted sun vector)
    const incidence = -(dishX * sun.x + dishY * sun.y);
    const dirFactor = 0.72 + 0.28 * ((incidence + 1) / 2);

    ref.power = Math.max(0.2, Math.min(1, elevFactor * dirFactor));
    ref.optimalForSun = tiltDiff <= 5;

    // Lower tilt projects farther horizontally; steeper tilt focuses closer
    const reachScale = 0.55 + Math.cos(((ref.tilt - 10) / 70) * (Math.PI * 0.42)) * 0.55;
    ref.beamLength = Math.round(ref.baseBeamLength * reachScale);
  }

  getReflectorAt(x, y) {
    for (const ref of this.reflectors) {
      if (Math.hypot(x - ref.x, y - ref.y) <= ref.radius + 8) {
        return ref;
      }
    }
    return null;
  }

  aimReflectorToward(ref, tx, ty) {
    ref.angle = Math.atan2(ty - ref.y, tx - ref.x);
  }

  rotateReflector(ref, deltaAngle) {
    if (!ref) return;
    ref.angle += deltaAngle;
  }

  rotateNearestReflector(x, y, deltaAngle = Math.PI / 12, maxDist = 90) {
    let best = null;
    let bestDist = maxDist;
    for (const ref of this.reflectors) {
      const d = Math.hypot(x - ref.x, y - ref.y);
      if (d <= bestDist) {
        best = ref;
        bestDist = d;
      }
    }
    if (best) {
      best.angle += deltaAngle;
      this.selectedId = best.id;
    }
    return best;
  }

  pointToSegmentDistance(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  getStats() {
    const lit = this.objects.filter((o) => o.lit).length;
    return {
      lit,
      total: this.objects.length,
    };
  }

  update(dt) {
    // Optional slow solar arc across the delta sky
    if (this.sunAuto) {
      this.sunAzimuth = (this.sunAzimuth + dt * 9) % 360;
      const arc = 0.5 + 0.5 * Math.sin(((this.sunAzimuth - 40) * Math.PI) / 180);
      this.sunElevation = Math.round(20 + arc * 52);
      this.optimalTilt = this.sunElevation;
    }

    // Drift ambient directional sunbeam shafts
    const sun = this.getSunVector();
    for (const s of this.sunStreaks) {
      s.x += sun.x * s.speed * dt;
      s.y += sun.y * s.speed * dt;
      if (s.x > this.width + 160) s.x -= this.width + 320;
      if (s.x < -160) s.x += this.width + 320;
      if (s.y > this.height + 160) s.y -= this.height + 320;
      if (s.y < -160) s.y += this.height + 320;
    }

    // Reset per-frame hits (weighted by each reflector's directional sun focus power)
    const hitPower = new Map();
    for (const obj of this.objects) hitPower.set(obj.id, 0);

    for (const ref of this.reflectors) {
      this.recomputeReflectorOptics(ref);
      const startX = ref.x;
      const startY = ref.y;
      const endX = ref.x + Math.cos(ref.angle) * ref.beamLength;
      const endY = ref.y + Math.sin(ref.angle) * ref.beamLength;

      let closestHit = null;
      let closestDist = ref.beamLength;

      for (const obj of this.objects) {
        const distToRay = this.pointToSegmentDistance(obj.x, obj.y, startX, startY, endX, endY);
        if (distToRay <= obj.r + 12) {
          const d = Math.hypot(obj.x - startX, obj.y - startY);
          if (d < closestDist) {
            closestDist = d;
            closestHit = obj;
          }
        }
      }

      ref.currentBeamLength = closestHit ? closestDist : ref.beamLength;
      ref.hitObjectId = closestHit ? closestHit.id : null;
      if (closestHit) {
        hitPower.set(closestHit.id, (hitPower.get(closestHit.id) || 0) + ref.power);
      }
    }

    // Smoothly charge / cool down target objects scaled by tilt focus power
    for (const obj of this.objects) {
      const incoming = hitPower.get(obj.id) || 0;
      if (incoming > 0) {
        obj.heat = Math.min(1, obj.heat + dt * 1.45 * incoming);
      } else {
        obj.heat = Math.max(0, obj.heat - dt * 0.55);
      }
      obj.lit = obj.heat >= 0.65;
    }
  }

  drawProps(ctx, time) {
    for (const p of this.props) {
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.angle) ctx.rotate(p.angle);

      if (p.kind === "crates") {
        ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
        ctx.fillRect(-10, -6, 12, 12);
        ctx.fillRect(1, -2, 10, 10);

        ctx.fillStyle = "#b45309";
        ctx.strokeStyle = "#451a03";
        ctx.lineWidth = 1.2;
        ctx.fillRect(-12, -8, 12, 12);
        ctx.strokeRect(-12, -8, 12, 12);

        ctx.fillStyle = "#d97706";
        ctx.fillRect(-1, -4, 10, 10);
        ctx.strokeRect(-1, -4, 10, 10);
      } else if (p.kind === "raft") {
        const bob = Math.sin(time * 1.8 + p.x * 0.05) * 1.5;
        ctx.translate(0, bob);
        ctx.fillStyle = "rgba(15, 23, 42, 0.25)";
        ctx.fillRect(-14, -7, 30, 16);

        ctx.fillStyle = "#92400e";
        for (let y = -8; y <= 4; y += 4) {
          ctx.fillRect(-15, y, 30, 3.2);
        }
        ctx.fillStyle = "#d6d3d1";
        ctx.fillRect(-8, -9, 2, 18);
        ctx.fillRect(6, -9, 2, 18);
      } else if (p.kind === "bollard") {
        ctx.fillStyle = "rgba(15, 23, 42, 0.3)";
        ctx.beginPath();
        ctx.arc(2, 2, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#475569";
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === "stone") {
        ctx.fillStyle = "rgba(15, 23, 42, 0.24)";
        ctx.beginPath();
        ctx.ellipse(3, 3, p.r, p.r * 0.72, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#94a3b8";
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r, p.r * 0.72, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#cbd5e1";
        ctx.beginPath();
        ctx.ellipse(-2, -2, p.r * 0.45, p.r * 0.32, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  drawObjects(ctx, time) {
    for (const obj of this.objects) {
      const glow = obj.heat;
      const pulse = 0.5 + 0.5 * Math.sin(time * 7 + obj.x);

      ctx.save();
      ctx.translate(obj.x, obj.y);

      // Heat / activation aura
      if (glow > 0.05) {
        const auraColor =
          obj.kind === "prism"
            ? `rgba(125, 211, 252, ${glow * 0.55})`
            : `rgba(251, 191, 36, ${glow * 0.55})`;
        const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, obj.r + 16 + pulse * 6);
        aura.addColorStop(0, auraColor);
        aura.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, obj.r + 16 + pulse * 6, 0, Math.PI * 2);
        ctx.fill();
      }

      if (obj.kind === "beacon") {
        // Bronze brazier ring
        ctx.fillStyle = "#451a03";
        ctx.strokeStyle = glow > 0.6 ? "#fde047" : "#a16207";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Flame core
        if (glow > 0.1) {
          ctx.fillStyle = obj.lit ? "#fef08a" : "#f97316";
          ctx.beginPath();
          ctx.arc(0, 0, 4 + glow * (4 + pulse * 2), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (obj.kind === "boiler") {
        // Copper solar boiler vessel
        ctx.fillStyle = obj.lit ? "#ea580c" : "#92400e";
        ctx.strokeStyle = "#fde68a";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Steam wisps when heated
        if (glow > 0.35) {
          ctx.strokeStyle = `rgba(241, 245, 249, ${glow * 0.65})`;
          ctx.lineWidth = 2;
          for (let i = 0; i < 3; i++) {
            const oy = -((time * 24 + i * 10) % 22) - 4;
            const ox = Math.sin(time * 3 + i * 2) * 5;
            ctx.beginPath();
            ctx.arc(ox, oy, 3 + i * 0.8, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      } else if (obj.kind === "prism") {
        // Rotating crystal prism diamond
        ctx.rotate(time * 0.5);
        ctx.fillStyle = obj.lit ? "#bae6fd" : "#38bdf8";
        ctx.strokeStyle = "#e0f2fe";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -13);
        ctx.lineTo(11, 0);
        ctx.lineTo(0, 13);
        ctx.lineTo(-11, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Refracted rays when lit
        if (obj.lit) {
          ctx.rotate(-time * 0.5);
          const colors = ["#fde047", "#38bdf8", "#a78bfa", "#4ade80"];
          for (let i = 0; i < colors.length; i++) {
            const a = i * (Math.PI / 2) + time * 0.8;
            ctx.strokeStyle = colors[i];
            ctx.globalAlpha = 0.65;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
            ctx.lineTo(Math.cos(a) * 42, Math.sin(a) * 42);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
      } else if (obj.kind === "obelisk") {
        // Stepped sandstone obelisk pyramidion
        ctx.fillStyle = "#d6cec0";
        ctx.strokeStyle = "#78716c";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.rect(-10, -10, 20, 20);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = obj.lit ? "#fef08a" : "#fbbf24";
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.lineTo(7, 0);
        ctx.lineTo(0, 7);
        ctx.lineTo(-7, 0);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }
  }

  drawReflector(ctx, ref, time) {
    const halfA = ref.aperture / 2;
    // Perspective tilt compression: steeper tilt narrows apparent dish curvature
    const tiltRatio = Math.max(0.38, Math.cos((ref.tilt * Math.PI) / 180));
    const d = ref.depth * (0.65 + 0.55 * tiltRatio);
    const power = ref.power || 1;
    // Exact parabolic focal length: f = y^2 / (4x)
    const focalLength = (halfA * halfA) / (4 * Math.max(6, d));
    const isSelected = this.selectedId === ref.id;
    const beamLen = ref.currentBeamLength || ref.beamLength;

    ctx.save();
    ctx.translate(ref.x, ref.y);

    // Concentrated output beam projecting from focal receiver along reflector axis
    ctx.save();
    ctx.rotate(ref.angle);
    const shimmer = 0.78 + 0.22 * Math.sin(time * 9 + ref.x);
    const beamGrad = ctx.createLinearGradient(focalLength - 6, 0, beamLen, 0);
    beamGrad.addColorStop(0, `rgba(254, 240, 138, ${0.8 * power * shimmer})`);
    beamGrad.addColorStop(0.5, `rgba(251, 191, 36, ${0.42 * power * shimmer})`);
    beamGrad.addColorStop(1, "rgba(251, 191, 36, 0.06)");

    ctx.strokeStyle = beamGrad;
    ctx.lineWidth = (ref.hitObjectId ? 7.5 : 5) * (0.65 + 0.5 * power);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(focalLength - 6, 0);
    ctx.lineTo(beamLen, 0);
    ctx.stroke();

    // Inner white-hot core ray
    ctx.strokeStyle = `rgba(255, 255, 240, ${0.7 * power * shimmer})`;
    ctx.lineWidth = 2.2 * (0.6 + 0.4 * power);
    ctx.beginPath();
    ctx.moveTo(focalLength - 6, 0);
    ctx.lineTo(beamLen, 0);
    ctx.stroke();
    ctx.restore();

    // Selection halo ring
    if (isSelected) {
      ctx.strokeStyle = "rgba(254, 240, 138, 0.55)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Dynamic cast shadow based on directional sun azimuth & elevation
    const sh = this.getShadowOffset(14);
    ctx.fillStyle = "rgba(15, 23, 42, 0.34)";
    ctx.beginPath();
    ctx.arc(sh.dx, sh.dy, 19, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#475569";
    ctx.strokeStyle = isSelected ? "#fef08a" : "#94a3b8";
    ctx.lineWidth = isSelected ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rotate local frame so +X is the reflector optical axis
    ctx.rotate(ref.angle);

    // Incoming parallel rays reflecting off the parabola into the focus
    ctx.strokeStyle = `rgba(253, 224, 71, ${0.22 + 0.32 * power})`;
    ctx.lineWidth = 1.2;
    for (const frac of [-0.75, -0.38, 0.38, 0.75]) {
      const py = halfA * frac;
      const px = -d + (py * py) / (4 * focalLength);
      ctx.beginPath();
      ctx.moveTo(px + 34, py);
      ctx.lineTo(px, py);
      ctx.lineTo(focalLength - d, 0);
      ctx.stroke();
    }

    // Backing structural frame of the parabolic dish
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, -halfA);
    ctx.quadraticCurveTo(-d * 2, 0, 0, halfA);
    ctx.stroke();

    // Bright metallic parabolic mirror curve
    const dishGrad = ctx.createLinearGradient(0, -halfA, 0, halfA);
    dishGrad.addColorStop(0, "#cbd5e1");
    dishGrad.addColorStop(0.45, "#f8fafc");
    dishGrad.addColorStop(1, "#94a3b8");
    ctx.strokeStyle = dishGrad;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -halfA);
    ctx.quadraticCurveTo(-d * 2, 0, 0, halfA);
    ctx.stroke();

    // Focal receiver tripod struts
    const fx = focalLength - d;
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -halfA * 0.7);
    ctx.lineTo(fx, 0);
    ctx.moveTo(0, halfA * 0.7);
    ctx.lineTo(fx, 0);
    ctx.stroke();

    // Glowing focal receiver node
    ctx.fillStyle = "#fef08a";
    ctx.strokeStyle = power > 0.8 ? "#ca8a04" : "#94a3b8";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(fx, 0, 3.8 + power * 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // On-canvas tilt & efficiency badge for selected reflector
    if (isSelected) {
      const pct = Math.round(power * 100);
      const label = `${ref.tilt}° · ${pct}%`;
      ctx.save();
      ctx.font = "600 10px system-ui, sans-serif";
      const tw = ctx.measureText(label).width;
      const bx = ref.x - tw / 2 - 6;
      const by = ref.y + 24;
      ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
      ctx.strokeStyle = power > 0.8 ? "#facc15" : "#64748b";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw + 12, 16, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fef9c3";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, ref.x, by + 8);
      ctx.restore();
    }
  }

  drawSunbeams(ctx) {
    const sun = this.getSunVector();
    // Warmer golden tint at low sun elevation, cleaner bright daylight at high noon
    const elevT = (this.sunElevation - 15) / 65;
    const r = 255;
    const g = Math.round(205 + elevT * 42);
    const b = Math.round(115 + elevT * 85);

    // Subtle overall directional sunlight wash across the delta
    ctx.save();
    const wash = ctx.createLinearGradient(
      this.width * (0.5 - sun.x * 0.6),
      this.height * (0.5 - sun.y * 0.6),
      this.width * (0.5 + sun.x * 0.6),
      this.height * (0.5 + sun.y * 0.6)
    );
    wash.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${0.09 + elevT * 0.04})`);
    wash.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.02)`);
    wash.addColorStop(1, "rgba(15, 23, 42, 0.08)");
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, this.width, this.height);

    // Sweeping parallel directional sunbeam shafts
    ctx.lineCap = "round";
    for (const s of this.sunStreaks) {
      const grad = ctx.createLinearGradient(
        s.x - sun.x * (s.len / 2),
        s.y - sun.y * (s.len / 2),
        s.x + sun.x * (s.len / 2),
        s.y + sun.y * (s.len / 2)
      );
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
      grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${s.alpha * (0.7 + 0.5 * elevT)})`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = s.width;
      ctx.beginPath();
      ctx.moveTo(s.x - sun.x * (s.len / 2), s.y - sun.y * (s.len / 2));
      ctx.lineTo(s.x + sun.x * (s.len / 2), s.y + sun.y * (s.len / 2));
      ctx.stroke();
    }
    ctx.restore();
  }

  drawSunCompass(ctx) {
    const cx = this.width - 48;
    const cy = 48;
    const r = 28;
    const sun = this.getSunVector();

    ctx.save();
    // Backdrop dial
    ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
    ctx.strokeStyle = "rgba(253, 224, 71, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner compass ticks
    ctx.strokeStyle = "rgba(148, 163, 184, 0.4)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 6), cy + Math.sin(a) * (r - 6));
      ctx.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2));
      ctx.stroke();
    }

    // Incoming sunbeam arrow vector
    const sx = cx - sun.x * 16;
    const sy = cy - sun.y * 16;
    const ex = cx + sun.x * 14;
    const ey = cy + sun.y * 14;

    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Sun source orb on the incoming rim
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Arrowhead showing ray direction
    const a = sun.rad;
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - Math.cos(a - 0.55) * 6, ey - Math.sin(a - 0.55) * 6);
    ctx.lineTo(ex - Math.cos(a + 0.55) * 6, ey - Math.sin(a + 0.55) * 6);
    ctx.closePath();
    ctx.fill();

    // Elevation readout below dial
    ctx.fillStyle = "#fef9c3";
    ctx.font = "600 9px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`SUN ${Math.round(this.sunElevation)}°`, cx, cy + r + 11);
    ctx.restore();
  }

  render(ctx, time) {
    this.drawSunbeams(ctx);
    this.drawProps(ctx, time);
    this.drawObjects(ctx, time);
    for (const ref of this.reflectors) {
      this.drawReflector(ctx, ref, time);
    }
    this.drawSunCompass(ctx);
  }
}
