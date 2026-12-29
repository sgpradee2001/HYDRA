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
    this.beamSegments = [];
    this.hitFlares = [];
    this.activeChains = [];
    this.selectedId = "r1";
    this.highlightedTargetId = null;
    this.snapAssist = true;
    this.snapAngleDeg = 3.5;
    this.maxBounces = 5;

    this.populate();
    this.seedSunStreaks();
  }

  seedSunStreaks() {
    this.sunStreaks = [];
    for (let i = 0; i < 16; i++) {
      this.sunStreaks.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        len: 140 + Math.random() * 220,
        width: 22 + Math.random() * 44,
        speed: 32 + Math.random() * 34,
        alpha: 0.04 + Math.random() * 0.05,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // Floating sunlit dust motes / golden bokeh drifting across the delta
    this.motes = [];
    for (let i = 0; i < 36; i++) {
      this.motes.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        r: 1.0 + Math.random() * 2.1,
        speed: 8 + Math.random() * 16,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: 1.5 + Math.random() * 2.8,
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
        enabled: true,
        autoTrack: false,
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
        enabled: true,
        autoTrack: false,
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
        enabled: true,
        autoTrack: false,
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
        enabled: true,
        autoTrack: false,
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
        incidentEnergy: 0,
        detectedBy: [],
        lockState: "idle",
      },
      // Dedicated Solar Receiver Towers
      {
        id: "recv-west",
        kind: "receiver",
        label: "West Receiver",
        x: 205,
        y: 355,
        r: 20,
        heat: 0,
        lit: false,
        incidentEnergy: 0,
        detectedBy: [],
        lockState: "idle",
      },
      {
        id: "recv-mid",
        kind: "receiver",
        label: "Delta Receiver",
        x: 485,
        y: 225,
        r: 22,
        heat: 0,
        lit: false,
        incidentEnergy: 0,
        detectedBy: [],
        lockState: "idle",
      },
      {
        id: "recv-east",
        kind: "receiver",
        label: "East Receiver",
        x: 845,
        y: 465,
        r: 20,
        heat: 0,
        lit: false,
        incidentEnergy: 0,
        detectedBy: [],
        lockState: "idle",
      },
    ];

    // Ensure every object carries detection telemetry fields
    for (const obj of this.objects) {
      obj.incidentEnergy = 0;
      obj.detectedBy = [];
      obj.lockState = "idle";
    }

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

  toggleReflectorEnabled(ref) {
    if (!ref) return false;
    ref.enabled = !ref.enabled;
    return ref.enabled;
  }

  setAllReflectorsEnabled(enabled) {
    for (const ref of this.reflectors) {
      ref.enabled = Boolean(enabled);
    }
  }

  toggleReflectorAutoTrack(ref) {
    if (!ref) return false;
    ref.autoTrack = !ref.autoTrack;
    return ref.autoTrack;
  }

  getNearestObjectTo(x, y) {
    let best = null;
    let bestDist = Infinity;
    for (const obj of this.objects) {
      const d = Math.hypot(obj.x - x, obj.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = obj;
      }
    }
    return best;
  }

  getReflectorAt(x, y) {
    for (const ref of this.reflectors) {
      if (Math.hypot(x - ref.x, y - ref.y) <= ref.radius + 8) {
        return ref;
      }
    }
    return null;
  }

  aimReflectorToward(ref, tx, ty, useSnap = true) {
    let angle = Math.atan2(ty - ref.y, tx - ref.x);
    let snappedTarget = null;

    if (useSnap && this.snapAssist) {
      const snapRad = (this.snapAngleDeg * Math.PI) / 180;
      let bestDiff = snapRad;

      for (const obj of this.objects) {
        const targetAngle = Math.atan2(obj.y - ref.y, obj.x - ref.x);
        const diff = Math.abs(Math.atan2(Math.sin(targetAngle - angle), Math.cos(targetAngle - angle)));
        if (diff <= bestDiff) {
          bestDiff = diff;
          angle = targetAngle;
          snappedTarget = obj;
        }
      }
    }

    ref.angle = angle;
    ref.snappedTargetId = snappedTarget ? snappedTarget.id : null;
    return snappedTarget;
  }

  // Automatically connect a sequence of reflectors and end at a receiver/target
  connectRelayChain(chainIds) {
    // Clear previous explicit relay links first
    for (const r of this.reflectors) {
      r.isRelayNode = false;
    }

    const connected = [];
    for (let i = 0; i < chainIds.length - 1; i++) {
      const fromRef = this.reflectors.find((r) => r.id === chainIds[i]);
      if (!fromRef) continue;
      fromRef.enabled = true;
      fromRef.autoTrack = false;
      fromRef.isRelayNode = i > 0;
      this.setReflectorTilt(fromRef, this.sunElevation);

      const nextId = chainIds[i + 1];
      const nextNode =
        this.reflectors.find((r) => r.id === nextId) ||
        this.objects.find((o) => o.id === nextId);
      if (!nextNode) continue;

      fromRef.angle = Math.atan2(nextNode.y - fromRef.y, nextNode.x - fromRef.x);
      // Extend beam reach when chained so relays easily bridge across the delta
      fromRef.baseBeamLength = Math.max(fromRef.baseBeamLength, 440);
      this.recomputeReflectorOptics(fromRef);
      connected.push(fromRef.name.replace(" Dish", ""));
      if (i === chainIds.length - 2) {
        connected.push(nextNode.label || nextNode.name.replace(" Dish", ""));
      }
    }
    return connected;
  }

  getActiveChainSummary() {
    if (this.activeChains.length === 0) return "No multi-hop relay active";
    // Return the longest live connected beam path
    let longest = this.activeChains[0];
    for (const ch of this.activeChains) {
      if (ch.nodes.length > longest.nodes.length) longest = ch;
    }
    const hops = Math.max(0, longest.nodes.length - 1);
    return `${longest.nodes.join(" → ")} (${hops} ${hops === 1 ? "hop" : "hops"})`;
  }

  alignReflectorToTarget(ref, targetId) {
    if (!ref) return null;
    const obj = this.objects.find((o) => o.id === targetId);
    if (!obj) return null;
    ref.angle = Math.atan2(obj.y - ref.y, obj.x - ref.x);
    ref.snappedTargetId = obj.id;
    return obj;
  }

  getAlignmentInfo(ref) {
    if (!ref) return null;
    let bestObj = null;
    let bestAbsDiff = Infinity;
    let bestDist = 0;

    for (const obj of this.objects) {
      const targetAngle = Math.atan2(obj.y - ref.y, obj.x - ref.x);
      const diffRad = Math.atan2(Math.sin(targetAngle - ref.angle), Math.cos(targetAngle - ref.angle));
      const absDeg = Math.abs((diffRad * 180) / Math.PI);
      if (absDeg < bestAbsDiff) {
        bestAbsDiff = absDeg;
        bestObj = obj;
        bestDist = Math.hypot(obj.x - ref.x, obj.y - ref.y);
      }
    }

    return bestObj
      ? {
          target: bestObj,
          errorDeg: bestAbsDiff,
          distance: Math.round(bestDist),
          aligned: bestAbsDiff <= 0.6,
          inRange: bestDist <= ref.beamLength + bestObj.r,
        }
      : null;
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
    const receivers = this.objects.filter((o) => o.kind === "receiver");
    const lockedReceivers = receivers.filter((o) => o.lit).length;
    const detecting = this.objects.filter((o) => o.incidentEnergy > 0).length;
    return {
      lit,
      total: this.objects.length,
      lockedReceivers,
      totalReceivers: receivers.length,
      detecting,
    };
  }

  getTargetSummary() {
    return this.objects.map((o) => ({
      id: o.id,
      kind: o.kind,
      label: o.label,
      lockState: o.lockState,
      charge: Math.round(o.heat * 100),
      watts: Math.round(o.incidentEnergy * 1000),
      detectedBy: o.detectedBy,
    }));
  }

  // Law of reflection: r = d - 2(d·n)n
  reflectVector(dx, dy, nx, ny) {
    const dot = dx * nx + dy * ny;
    return {
      x: dx - 2 * dot * nx,
      y: dy - 2 * dot * ny,
    };
  }

  // Exact ray-circle intersection (returns closest t > minT)
  intersectRayCircle(ox, oy, dx, dy, cx, cy, r, minT = 8) {
    const fx = ox - cx;
    const fy = oy - cy;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - r * r;
    const disc = b * b - 4 * c;
    if (disc < 0) return null;
    const sqrtD = Math.sqrt(disc);
    const t1 = (-b - sqrtD) / 2;
    const t2 = (-b + sqrtD) / 2;
    const t = t1 > minT ? t1 : t2 > minT ? t2 : null;
    if (t === null) return null;
    const hx = ox + dx * t;
    const hy = oy + dy * t;
    const len = Math.hypot(hx - cx, hy - cy) || 1;
    return { t, x: hx, y: hy, nx: (hx - cx) / len, ny: (hy - cy) / len };
  }

  // Ray intersection with parabolic dish mirror line segment & parabolic normal
  intersectRayReflector(ox, oy, dx, dy, ref, minT = 10) {
    const halfA = ref.aperture / 2;
    const tiltRatio = Math.max(0.38, Math.cos((ref.tilt * Math.PI) / 180));
    const d = ref.depth * (0.65 + 0.55 * tiltRatio);
    const focalLength = (halfA * halfA) / (4 * Math.max(6, d));

    const cosA = Math.cos(ref.angle);
    const sinA = Math.sin(ref.angle);

    // Transform ray into reflector local space (+X is dish optical axis)
    const relOx = ox - ref.x;
    const relOy = oy - ref.y;
    const lox = relOx * cosA + relOy * sinA;
    const loy = -relOx * sinA + relOy * cosA;
    const ldx = dx * cosA + dy * sinA;
    const ldy = -dx * sinA + dy * cosA;

    // Solve ray-parabola intersection: x = -d + y^2 / (4f)
    // lox + t*ldx = -d + (loy + t*ldy)^2 / (4f)
    const inv4f = 1 / (4 * focalLength);
    const qa = ldy * ldy * inv4f;
    const qb = 2 * loy * ldy * inv4f - ldx;
    const qc = loy * loy * inv4f - lox - d;

    const candidates = [];
    if (Math.abs(qa) < 1e-6) {
      if (Math.abs(qb) > 1e-6) {
        candidates.push(-qc / qb);
      }
    } else {
      const disc = qb * qb - 4 * qa * qc;
      if (disc >= 0) {
        const sd = Math.sqrt(disc);
        candidates.push((-qb - sd) / (2 * qa), (-qb + sd) / (2 * qa));
      }
    }

    let bestT = null;
    let bestLy = 0;
    for (const t of candidates) {
      if (t <= minT) continue;
      const ly = loy + t * ldy;
      if (Math.abs(ly) <= halfA) {
        if (bestT === null || t < bestT) {
          bestT = t;
          bestLy = ly;
        }
      }
    }

    if (bestT === null) return null;

    // Exact outward/mirror normal of parabola x = y^2/(4f) - d:
    // Tangent is (y/(2f), 1) -> inward normal toward focus (+X) is (1, -y/(2f))
    let lnx = 1;
    let lny = -bestLy / (2 * focalLength);
    const nLen = Math.hypot(lnx, lny) || 1;
    lnx /= nLen;
    lny /= nLen;

    // Flip normal to face incoming ray if hitting back side
    if (lnx * ldx + lny * ldy > 0) {
      lnx = -lnx;
      lny = -lny;
    }

    // Transform normal & hit point back to world coordinates
    const nx = lnx * cosA - lny * sinA;
    const ny = lnx * sinA + lny * cosA;
    const hx = ox + dx * bestT;
    const hy = oy + dy * bestT;

    return { t: bestT, x: hx, y: hy, nx, ny };
  }

  // Recursive multi-bounce ray tracer supporting dish reflection & prism dispersion
  traceBeam(ox, oy, dx, dy, maxDist, energy, bounce, sourceId, color, hitPower, pathNodes) {
    if (bounce > this.maxBounces || energy < 0.1 || maxDist <= 4) return;

    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;

    let best = null;

    // Check intersections with other active parabolic reflectors
    for (const ref of this.reflectors) {
      if (!ref.enabled) continue;
      if (bounce === 0 && ref.id === sourceId) continue;
      const hit = this.intersectRayReflector(ox, oy, ux, uy, ref, bounce === 0 ? 18 : 10);
      if (hit && hit.t <= maxDist && (!best || hit.t < best.t)) {
        best = { type: "reflector", target: ref, ...hit };
      }
    }

    // Check intersections with reactive delta objects
    for (const obj of this.objects) {
      const hit = this.intersectRayCircle(ox, oy, ux, uy, obj.x, obj.y, obj.r + 3, 12);
      if (hit && hit.t <= maxDist && (!best || hit.t < best.t)) {
        best = { type: "object", target: obj, ...hit };
      }
    }

    const endX = best ? best.x : ox + ux * maxDist;
    const endY = best ? best.y : oy + uy * maxDist;

    this.beamSegments.push({
      x1: ox,
      y1: oy,
      x2: endX,
      y2: endY,
      energy,
      bounce,
      color,
    });

    if (!best) return;

    const nextLabel =
      best.type === "reflector"
        ? best.target.name.replace(" Dish", "")
        : best.target.label;
    const updatedPath = pathNodes ? [...pathNodes, nextLabel] : [nextLabel];
    if (updatedPath.length >= 2) {
      this.activeChains.push({ nodes: updatedPath, energy });
    }

    this.hitFlares.push({
      x: best.x,
      y: best.y,
      energy,
      color: best.type === "object" && best.target.kind === "prism" ? "#bae6fd" : color,
      bounce,
      isRelay: best.type === "reflector",
    });

    if (best.type === "reflector") {
      // Connected relay towers re-focus & transmit along their aimed axis;
      // free-aim reflectors bounce using the exact parabola normal law of reflection.
      const rVec = best.target.isRelayNode
        ? { x: Math.cos(best.target.angle), y: Math.sin(best.target.angle) }
        : this.reflectVector(ux, uy, best.nx, best.ny);
      this.traceBeam(
        best.x,
        best.y,
        rVec.x,
        rVec.y,
        maxDist * 0.94,
        energy * 0.88,
        bounce + 1,
        best.target.id,
        color,
        hitPower,
        updatedPath
      );
    } else if (best.type === "object") {
      const obj = best.target;
      hitPower.set(obj.id, (hitPower.get(obj.id) || 0) + energy);
      if (obj.detectedBy && !obj.detectedBy.includes(sourceId)) {
        obj.detectedBy.push(sourceId);
      }

      // Crystal Prism splits incoming light into 3 refracted/dispersed beams
      if (obj.kind === "prism" && bounce < this.maxBounces) {
        const baseAngle = Math.atan2(uy, ux);
        const dispersion = [
          { offset: -0.34, color: "#7dd3fc" },
          { offset: 0.0, color: "#fde047" },
          { offset: 0.34, color: "#c4b5fd" },
        ];
        for (const dRay of dispersion) {
          const a = baseAngle + dRay.offset;
          this.traceBeam(
            obj.x + Math.cos(a) * (obj.r + 4),
            obj.y + Math.sin(a) * (obj.r + 4),
            Math.cos(a),
            Math.sin(a),
            260,
            energy * 0.65,
            bounce + 1,
            obj.id,
            dRay.color,
            hitPower,
            updatedPath
          );
        }
      }
    }
  }

  update(dt) {
    // Optional slow solar arc across the delta sky
    if (this.sunAuto) {
      this.sunAzimuth = (this.sunAzimuth + dt * 9) % 360;
      const arc = 0.5 + 0.5 * Math.sin(((this.sunAzimuth - 40) * Math.PI) / 180);
      this.sunElevation = Math.round(20 + arc * 52);
      this.optimalTilt = this.sunElevation;
    }

    // Drift ambient directional sunbeam shafts & glowing dust motes
    const sun = this.getSunVector();
    for (const s of this.sunStreaks) {
      s.x += sun.x * s.speed * dt;
      s.y += sun.y * s.speed * dt;
      if (s.x > this.width + 180) s.x -= this.width + 360;
      if (s.x < -180) s.x += this.width + 360;
      if (s.y > this.height + 180) s.y -= this.height + 360;
      if (s.y < -180) s.y += this.height + 360;
    }

    if (this.motes) {
      for (const m of this.motes) {
        m.x += sun.x * m.speed * dt;
        m.y += sun.y * m.speed * dt;
        if (m.x > this.width + 20) m.x -= this.width + 40;
        if (m.x < -20) m.x += this.width + 40;
        if (m.y > this.height + 20) m.y -= this.height + 40;
        if (m.y < -20) m.y += this.height + 40;
      }
    }

    // Reset per-frame traced beams, flares, chains, and target heat accumulation
    this.beamSegments = [];
    this.hitFlares = [];
    this.activeChains = [];
    const hitPower = new Map();
    for (const obj of this.objects) {
      hitPower.set(obj.id, 0);
      obj.detectedBy = [];
    }

    for (const ref of this.reflectors) {
      if (ref.enabled && ref.autoTrack) {
        // Automatically match sun elevation & smoothly track highlighted (or nearest) target
        this.setReflectorTilt(ref, this.sunElevation);
        const target =
          (this.highlightedTargetId &&
            this.objects.find((o) => o.id === this.highlightedTargetId)) ||
          this.getNearestObjectTo(ref.x, ref.y);
        if (target) {
          const desired = Math.atan2(target.y - ref.y, target.x - ref.x);
          const diff = Math.atan2(Math.sin(desired - ref.angle), Math.cos(desired - ref.angle));
          ref.angle += diff * Math.min(1, dt * 4.2);
        }
      }

      this.recomputeReflectorOptics(ref);
      if (!ref.enabled) continue;

      const startX = ref.x;
      const startY = ref.y;
      const dx = Math.cos(ref.angle);
      const dy = Math.sin(ref.angle);
      this.traceBeam(
        startX,
        startY,
        dx,
        dy,
        ref.beamLength,
        ref.power,
        0,
        ref.id,
        "#fde047",
        hitPower,
        [ref.name.replace(" Dish", "")]
      );
    }

    // Smoothly charge / cool down target objects & update detection state
    for (const obj of this.objects) {
      const incoming = hitPower.get(obj.id) || 0;
      obj.incidentEnergy = incoming;
      if (incoming > 0) {
        obj.heat = Math.min(1, obj.heat + dt * 1.45 * incoming);
      } else {
        obj.heat = Math.max(0, obj.heat - dt * 0.55);
      }
      obj.lit = obj.heat >= 0.65;
      if (obj.lit) {
        obj.lockState = "locked";
      } else if (incoming > 0 || obj.heat > 0.08) {
        obj.lockState = "acquiring";
      } else {
        obj.lockState = "idle";
      }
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
      } else if (obj.kind === "receiver") {
        // Dedicated Solar Receiver Tower with concentric collector rings
        const ringColor =
          obj.lockState === "locked"
            ? "#34d399"
            : obj.lockState === "acquiring"
              ? "#fbbf24"
              : "#64748b";

        // Outer concrete pedestal
        ctx.fillStyle = "#1e293b";
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, obj.r - 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Dark photovoltaic absorber core
        ctx.fillStyle = obj.lit ? "#065f46" : "#0f172a";
        ctx.beginPath();
        ctx.arc(0, 0, obj.r - 7, 0, Math.PI * 2);
        ctx.fill();

        // Copper sensor crosshair
        ctx.strokeStyle = obj.lit ? "#6ee7b7" : "#d97706";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-7, 0);
        ctx.lineTo(7, 0);
        ctx.moveTo(0, -7);
        ctx.lineTo(0, 7);
        ctx.stroke();

        // Inner aperture node
        ctx.fillStyle = obj.lit ? "#fef08a" : "#334155";
        ctx.beginPath();
        ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Live charge progress arc & target-detection lock reticle for all reactive targets
      if (obj.heat > 0.02 || obj.incidentEnergy > 0) {
        const arcR = obj.r + 6;
        ctx.strokeStyle = obj.lit ? "#34d399" : "#fde047";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, arcR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * obj.heat);
        ctx.stroke();
      }

      // Rotating dashed target-detection lock brackets when actively detecting a beam
      if (obj.incidentEnergy > 0 || obj.id === this.highlightedTargetId) {
        ctx.save();
        ctx.rotate(time * 1.4);
        const br = obj.r + 11;
        ctx.strokeStyle = obj.lit ? "rgba(52, 211, 153, 0.9)" : "rgba(253, 224, 71, 0.85)";
        ctx.lineWidth = 1.8;
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          ctx.beginPath();
          ctx.arc(0, 0, br, a - 0.28, a + 0.28);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Compact live wattage / lock label for Solar Receivers
      if (obj.kind === "receiver" && (obj.incidentEnergy > 0 || obj.lit)) {
        const watts = Math.round(obj.incidentEnergy * 1000);
        const text = obj.lit ? `LOCK · ${watts}W` : `${Math.round(obj.heat * 100)}%`;
        ctx.font = "700 9px system-ui, sans-serif";
        ctx.textAlign = "center";
        const tw = ctx.measureText(text).width;
        ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
        ctx.beginPath();
        ctx.roundRect(-tw / 2 - 5, obj.r + 9, tw + 10, 14, 3);
        ctx.fill();
        ctx.fillStyle = obj.lit ? "#6ee7b7" : "#fef08a";
        ctx.textBaseline = "middle";
        ctx.fillText(text, 0, obj.r + 16);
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

    // Concentrated output beams are now rendered via multi-bounce traceBeam()
    // Draw subtle dynamic cast shadow based on directional sun azimuth & elevation
    const sh = this.getShadowOffset(14);
    ctx.fillStyle = "rgba(15, 23, 42, 0.34)";
    ctx.beginPath();
    ctx.arc(sh.dx, sh.dy, 19, 0, Math.PI * 2);
    ctx.fill();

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

    ctx.fillStyle = ref.enabled ? "#475569" : "#27303c";
    ctx.strokeStyle = !ref.enabled
      ? "#ef4444"
      : isSelected
        ? "#fef08a"
        : ref.autoTrack
          ? "#38bdf8"
          : "#94a3b8";
    ctx.lineWidth = isSelected ? 2.5 : 1.7;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rotate local frame so +X is the reflector optical axis
    ctx.rotate(ref.angle);

    // Real law-of-reflection rays (only when shutter switch is ON)
    if (ref.enabled) {
      const sun = this.getSunVector();
      const cosA = Math.cos(ref.angle);
      const sinA = Math.sin(ref.angle);
      const lsx = sun.x * cosA + sun.y * sinA;
      const lsy = -sun.x * sinA + sun.y * cosA;
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.26 + 0.3 * power})`;
      ctx.lineWidth = 1.25;
      for (const frac of [-0.75, -0.38, 0.38, 0.75]) {
        const py = halfA * frac;
        const px = -d + (py * py) / (4 * focalLength);
        let nx = 1;
        let ny = -py / (2 * focalLength);
        const nLen = Math.hypot(nx, ny) || 1;
        nx /= nLen;
        ny /= nLen;

        const dot = lsx * nx + lsy * ny;
        ctx.beginPath();
        ctx.moveTo(px - lsx * 26, py - lsy * 26);
        ctx.lineTo(px, py);
        if (dot < 0) {
          const refRay = this.reflectVector(lsx, lsy, nx, ny);
          ctx.lineTo(px + refRay.x * 28, py + refRay.y * 28);
        } else {
          ctx.lineTo(focalLength - d, 0);
        }
        ctx.stroke();
      }
    }

    // Backing structural frame of the parabolic dish
    ctx.strokeStyle = ref.enabled ? "#64748b" : "#334155";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, -halfA);
    ctx.quadraticCurveTo(-d * 2, 0, 0, halfA);
    ctx.stroke();

    // Bright metallic parabolic mirror curve (dark closed shutter when OFF)
    if (ref.enabled) {
      const dishGrad = ctx.createLinearGradient(0, -halfA, 0, halfA);
      dishGrad.addColorStop(0, "#cbd5e1");
      dishGrad.addColorStop(0.45, "#f8fafc");
      dishGrad.addColorStop(1, "#94a3b8");
      ctx.strokeStyle = dishGrad;
    } else {
      ctx.strokeStyle = "#475569";
    }
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -halfA);
    ctx.quadraticCurveTo(-d * 2, 0, 0, halfA);
    ctx.stroke();

    // Closed louver slats indicator when switched OFF
    if (!ref.enabled) {
      ctx.strokeStyle = "rgba(239, 68, 68, 0.65)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-4, -halfA * 0.6);
      ctx.lineTo(4, halfA * 0.6);
      ctx.moveTo(4, -halfA * 0.6);
      ctx.lineTo(-4, halfA * 0.6);
      ctx.stroke();
    }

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
    ctx.fillStyle = ref.enabled ? "#fef08a" : "#475569";
    ctx.strokeStyle = ref.enabled && power > 0.8 ? "#ca8a04" : "#64748b";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(fx, 0, ref.enabled ? 3.8 + power * 1.4 : 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // On-canvas tilt, focus & precision alignment badge for selected reflector
    if (isSelected) {
      const align = this.getAlignmentInfo(ref);
      const azDeg = (((ref.angle * 180) / Math.PI) % 360 + 360) % 360;
      const pct = Math.round(power * 100);
      const errText = align && align.errorDeg <= 12 ? ` · Δ${align.errorDeg.toFixed(1)}°` : "";
      const label = `${Math.round(azDeg)}° az · ${ref.tilt}° tilt · ${pct}%${errText}`;
      ctx.save();
      ctx.font = "600 10px system-ui, sans-serif";
      const tw = ctx.measureText(label).width;
      const bx = ref.x - tw / 2 - 7;
      const by = ref.y + 24;
      ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
      ctx.strokeStyle = align && align.aligned ? "#34d399" : power > 0.8 ? "#facc15" : "#64748b";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw + 14, 17, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = align && align.aligned ? "#a7f3d0" : "#fef9c3";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, ref.x, by + 8.5);
      ctx.restore();

      // Subtle precision dashed sightline for the selected reflector
      ctx.save();
      ctx.strokeStyle = align && align.aligned
        ? "rgba(52, 211, 153, 0.55)"
        : "rgba(254, 240, 138, 0.25)";
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(ref.x, ref.y);
      ctx.lineTo(
        ref.x + Math.cos(ref.angle) * Math.min(ref.beamLength + 40, 420),
        ref.y + Math.sin(ref.angle) * Math.min(ref.beamLength + 40, 420)
      );
      ctx.stroke();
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

    // Volumetric sweeping parallel directional sunbeam shafts (additive bloom)
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    for (const s of this.sunStreaks) {
      const grad = ctx.createLinearGradient(
        s.x - sun.x * (s.len / 2),
        s.y - sun.y * (s.len / 2),
        s.x + sun.x * (s.len / 2),
        s.y + sun.y * (s.len / 2)
      );
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
      grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${s.alpha * (0.75 + 0.55 * elevT)})`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = s.width;
      ctx.beginPath();
      ctx.moveTo(s.x - sun.x * (s.len / 2), s.y - sun.y * (s.len / 2));
      ctx.lineTo(s.x + sun.x * (s.len / 2), s.y + sun.y * (s.len / 2));
      ctx.stroke();
    }

    // Twinkling golden sunlit dust motes
    if (this.motes) {
      const now = performance.now() / 1000;
      for (const m of this.motes) {
        const twinkle = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(now * m.twinkleSpeed + m.phase), 2);
        const alpha = (0.16 + elevT * 0.16) * twinkle;
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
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

  drawTracedBeams(ctx, time) {
    ctx.save();
    // Additive blending creates natural luminous bloom where beams cross & bounce
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";

    for (const seg of this.beamSegments) {
      const shimmer = 0.84 + 0.16 * Math.sin(time * 11 + seg.x1 * 0.04 + seg.bounce);
      const energy = Math.min(1, seg.energy);
      const scatterW = Math.max(10, (14 + energy * 12) * (seg.bounce === 0 ? 1 : 0.9));
      const outerW = Math.max(4, (6 + energy * 5.5) * (seg.bounce === 0 ? 1 : 0.88));
      const innerW = Math.max(1.4, 1.8 + energy * 2.1);

      const beamGrad = ctx.createLinearGradient(seg.x1, seg.y1, seg.x2, seg.y2);
      beamGrad.addColorStop(0, seg.color);
      beamGrad.addColorStop(0.7, seg.color);
      beamGrad.addColorStop(1, "rgba(255, 250, 210, 0.35)");

      // Pass 1: Wide atmospheric scatter bloom
      ctx.strokeStyle = seg.color;
      ctx.globalAlpha = Math.min(0.24, (0.09 + energy * 0.14) * shimmer);
      ctx.lineWidth = scatterW;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();

      // Pass 2: Radiant beam envelope
      ctx.strokeStyle = beamGrad;
      ctx.globalAlpha = Math.min(0.75, (0.28 + energy * 0.42) * shimmer);
      ctx.lineWidth = outerW;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();

      // Pass 3: White-hot specular core
      ctx.strokeStyle = "#fffff4";
      ctx.globalAlpha = Math.min(0.96, (0.42 + energy * 0.52) * shimmer);
      ctx.lineWidth = innerW;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();

      // Pass 4: Animated streaming light pulses traveling along the ray
      const segLen = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
      const count = Math.max(1, Math.floor(segLen / 82));
      for (let i = 0; i < count; i++) {
        const t = (time * 0.95 + i / count + seg.bounce * 0.19) % 1;
        const px = seg.x1 + (seg.x2 - seg.x1) * t;
        const py = seg.y1 + (seg.y2 - seg.y1) * t;

        const orbR = 4.5 + energy * 3.5;
        const orbGrad = ctx.createRadialGradient(px, py, 0.5, px, py, orbR);
        orbGrad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
        orbGrad.addColorStop(0.5, seg.color);
        orbGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.globalAlpha = 0.85 * energy;
        ctx.fillStyle = orbGrad;
        ctx.beginPath();
        ctx.arc(px, py, orbR, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Specular caustic impact flares, concentric shimmer rings & 4-point starburst glints
    for (const f of this.hitFlares) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 9 + f.x * 0.1);
      const r = 10 + f.energy * 12 + pulse * 4;
      const grad = ctx.createRadialGradient(f.x, f.y, 1, f.x, f.y, r);
      grad.addColorStop(0, "rgba(255, 255, 250, 0.98)");
      grad.addColorStop(0.35, f.color);
      grad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.globalAlpha = Math.min(0.95, 0.52 + f.energy * 0.45);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
      ctx.fill();

      // Rotating 4-point lens flare starburst
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(time * 0.9 + f.bounce);
      ctx.strokeStyle = "rgba(255, 255, 240, 0.72)";
      ctx.lineWidth = 1.4;
      const starR = 8 + f.energy * 9 + pulse * 3;
      ctx.beginPath();
      ctx.moveTo(-starR, 0);
      ctx.lineTo(starR, 0);
      ctx.moveTo(0, -starR);
      ctx.lineTo(0, starR);
      ctx.stroke();
      ctx.restore();

      // Expanding caustic shimmer ring
      const ringT = (time * 1.3 + f.bounce * 0.35) % 1;
      const ringR = 5 + ringT * (18 + f.energy * 12);
      ctx.strokeStyle = f.color;
      ctx.globalAlpha = (1 - ringT) * 0.55 * f.energy;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(f.x, f.y, ringR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Switch back to normal compositing for crisp numbered relay hop badges
    ctx.globalCompositeOperation = "source-over";
    for (const f of this.hitFlares) {
      if (!f.isRelay) continue;
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(f.x + 13, f.y - 13, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fef08a";
      ctx.font = "700 8px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`#${f.bounce + 1}`, f.x + 13, f.y - 13);
    }

    ctx.restore();
  }

  render(ctx, time) {
    this.drawSunbeams(ctx);
    this.drawProps(ctx, time);
    this.drawObjects(ctx, time);
    this.drawTracedBeams(ctx, time);
    for (const ref of this.reflectors) {
      this.drawReflector(ctx, ref, time);
    }
    this.drawSunCompass(ctx);
  }
}
