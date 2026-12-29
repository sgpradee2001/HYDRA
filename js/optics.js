class OpticsSystem {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    // Incoming parallel sunlight angle (from top-left/west-southwest)
    this.sunAngle = Math.PI * 0.22;
    this.optimalTilt = 42;
    this.reflectors = [];
    this.objects = [];
    this.props = [];
    this.selectedId = "r1";

    this.populate();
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
    // Cosine-falloff efficiency relative to optimal sun elevation angle (42 deg)
    const diff = Math.abs(ref.tilt - this.optimalTilt);
    ref.power = Math.max(0.25, Math.min(1, 1 - diff / 58));
    // Lower tilt sends beam farther horizontally; steeper tilt concentrates closer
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
    // Reset per-frame hits (weighted by each reflector's tilt focus power)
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

    // Stone turntable plinth shadow & base
    ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
    ctx.beginPath();
    ctx.arc(4, 5, 19, 0, Math.PI * 2);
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

  render(ctx, time) {
    this.drawProps(ctx, time);
    this.drawObjects(ctx, time);
    for (const ref of this.reflectors) {
      this.drawReflector(ctx, ref, time);
    }
  }
}
