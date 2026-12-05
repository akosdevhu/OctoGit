import { OCTO_SPRITE_RATIO } from '../assets';
import { OCTO_BEST, saveOctoBest } from './octoApi';

// <octo-logic>
export const OCTO_TILE = 56;

export const OCTO_FG_TILE = 260;

export const OCTO_HILL_TILE = 200;

export const octoClamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const octoRand = (idx) => (n) => {
  const x = Math.sin((idx + 1) * 12.9898 + n * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

export function octoDims(W, H) {
  const GH = Math.round(Math.max(60, Math.min(104, H * 0.11)));
  const PH = H - GH;
  const u = octoClamp(PH / 640, 0.75, 1.5);
  const size = Math.round(62 * u);
  const lh = Math.round(size * OCTO_SPRITE_RATIO);
  return {
    W,
    H,
    GH,
    PH,
    u,
    size,
    lh,
    ox: Math.round(W * 0.3),
    hitR: size * 0.27,
    pipeW: Math.round(72 * u),
    bodyW: Math.round(62 * u),
    capH: Math.round(28 * u),
    gap: Math.round(152 * u),
    spacing: Math.round(215 * u),
    speed: 146 * u,
    grav: 1550 * u,
    flapV: 440 * u,
    maxFall: 780 * u,
    maxDelta: 175 * u,
  };
}

function octoMakeBubbles(d) {
  const list = [];
  for (let i = 0; i < 16; i++) {
    list.push({
      x: Math.random() * d.W,
      y: Math.random() * d.PH,
      r: (3 + Math.random() * 7) * d.u,
      vy: (22 + Math.random() * 38) * d.u,
      ph: Math.random() * 6.28,
      sp: 1 + Math.random() * 1.5,
      amp: (3 + Math.random() * 7) * d.u,
      o: 0.35 + Math.random() * 0.4,
    });
  }
  return list;
}

function octoMakeFish(d) {
  const palette = ['#0a4f8f', '#0d6aa8', '#164e86', '#0b5f9c'];
  const list = [];
  for (let i = 0; i < 7; i++) {
    const dir = Math.random() < 0.5 ? -1 : 1;
    list.push({
      x: Math.random() * d.W,
      y: d.PH * (0.08 + Math.random() * 0.62),
      w: Math.round((20 + Math.random() * 28) * d.u),
      vx: dir * (14 + Math.random() * 30) * d.u,
      dir,
      o: 0.22 + Math.random() * 0.3,
      c: palette[i % palette.length],
    });
  }
  return list;
}

function octoScroll(s, dx) {
  s.groundX += dx;
  s.hillF += dx * 0.05;
  s.hillA += dx * 0.12;
  s.kelpX += dx * 0.2;
  s.hillB += dx * 0.3;
  s.fgX += dx * 1.45;
}

export function octoNewGame(d, prev) {
  return {
    phase: 'ready',
    t: 0,
    y: d.PH * 0.45,
    vy: 0,
    rot: 0,
    pose: 0,
    flapT: 0,
    pipes: [],
    score: 0,
    groundX: 0,
    hillA: 0,
    hillB: 0,
    hillF: 0,
    kelpX: 0,
    fgX: 0,
    fish: prev && prev.fish && prev.fish.length ? prev.fish : octoMakeFish(d),
    bubbles: prev && prev.bubbles && prev.bubbles.length ? prev.bubbles : octoMakeBubbles(d),
    burst: [],
    deadAt: 0,
    panel: false,
    isNew: false,
  };
}

function octoBurst(s, d, n) {
  for (let i = 0; i < n; i++) {
    if (s.burst.length > 24) s.burst.shift();
    const life = 0.55 + Math.random() * 0.5;
    s.burst.push({
      x: d.ox - d.size * 0.15 + (Math.random() - 0.5) * d.size * 0.5,
      y: s.y + d.size * 0.2 + (Math.random() - 0.5) * d.size * 0.3,
      r: (2 + Math.random() * 3.5) * d.u,
      vx: -(d.speed * 0.4) + (Math.random() - 0.5) * 30 * d.u,
      vy: -(50 + Math.random() * 90) * d.u,
      life,
      max: life,
    });
  }
}

function octoCircleRect(cx, cy, r, rx, ry, rw, rh) {
  const nx = Math.max(rx, Math.min(cx, rx + rw));
  const ny = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - nx;
  const dy = cy - ny;
  return dx * dx + dy * dy < r * r;
}

function octoHitsPipe(s, d, p) {
  if (p.x > d.ox + d.hitR + 2 || p.x + d.pipeW < d.ox - d.hitR - 2) return false;
  const inset = (d.pipeW - d.bodyW) / 2;
  const gapBot = p.top + d.gap;
  const cx = d.ox;
  const cy = s.y;
  const r = d.hitR;
  return (
    octoCircleRect(cx, cy, r, p.x + inset, -3000, d.bodyW, 3000 + p.top - d.capH) ||
    octoCircleRect(cx, cy, r, p.x, p.top - d.capH, d.pipeW, d.capH) ||
    octoCircleRect(cx, cy, r, p.x, gapBot, d.pipeW, d.capH) ||
    octoCircleRect(cx, cy, r, p.x + inset, gapBot + d.capH, d.bodyW, 3000)
  );
}

// A cső szilárd: a polip nem eshet át rajta (halál után sem).
// A polip x-e fix, ezért az oldalirányú kitolást a (ilyenkor álló) csövek eltolásával oldjuk meg.
function octoResolvePipes(s, d) {
  const r = d.hitR;
  const inset = (d.pipeW - d.bodyW) / 2;
  for (let iter = 0; iter < 2; iter++) {
    for (let i = 0; i < s.pipes.length; i++) {
      const p = s.pipes[i];
      if (p.x > d.ox + r + 2 || p.x + d.pipeW < d.ox - r - 2) continue;
      const gapBot = p.top + d.gap;
      const rects = [
        [p.x + inset, -3000, d.bodyW, 3000 + p.top - d.capH],
        [p.x, p.top - d.capH, d.pipeW, d.capH],
        [p.x, gapBot, d.pipeW, d.capH],
        [p.x + inset, gapBot + d.capH, d.bodyW, 3000],
      ];
      for (let k = 0; k < rects.length; k++) {
        const rc = rects[k];
        const cx = d.ox;
        const cy = s.y;
        const nx = Math.max(rc[0], Math.min(cx, rc[0] + rc[2]));
        const ny = Math.max(rc[1], Math.min(cy, rc[1] + rc[3]));
        const ddx = cx - nx;
        const ddy = cy - ny;
        const dist2 = ddx * ddx + ddy * ddy;
        if (dist2 >= r * r) continue;
        let px = 0;
        let py = 0;
        if (dist2 > 0.0001) {
          const dist = Math.sqrt(dist2);
          px = (ddx / dist) * (r - dist);
          py = (ddy / dist) * (r - dist);
        } else {
          py = rc[1] - r - cy; // középpont a csőben: kitoljuk felfelé
        }
        s.y += py;
        if (py < 0 && s.vy > 0) s.vy = 0;
        if (py > 0 && s.vy < 0) s.vy = 0;
        if (px !== 0) {
          for (let j = 0; j < s.pipes.length; j++) s.pipes[j].x -= px;
        }
      }
    }
  }
  if (s.y + r > d.PH) s.y = d.PH - r;
}

function octoSpawnPipe(s, d) {
  const margin = Math.round(56 * d.u) + d.capH;
  const minTop = margin;
  const maxTop = d.PH - d.gap - margin;
  const last = s.pipes[s.pipes.length - 1];
  let top = minTop + Math.random() * (maxTop - minTop);
  if (last) top = octoClamp(top, last.top - d.maxDelta, last.top + d.maxDelta);
  top = octoClamp(top, minTop, maxTop);
  s.nextId = (s.nextId || 0) + 1;
  s.pipes.push({ id: s.nextId, x: last ? last.x + d.spacing : d.W + 20, top, passed: false });
}

function octoDie(s, d, fx, ground) {
  s.phase = 'dead';
  s.deadAt = s.t;
  s.flapT = 0;
  s.vy = ground ? 0 : Math.max(s.vy, 0);
  octoBurst(s, d, 9);
  if (s.score > OCTO_BEST) {
    s.isNew = true;
    saveOctoBest(s.score);
  }
  fx.onDie(ground, s.score);
}

export function octoFlap(s, d) {
  s.vy = -d.flapV;
  s.flapT = 0.22;
  octoBurst(s, d, 3);
}

export function stepOcto(s, d, dt, fx) {
  s.t += dt;
  const { W, PH, u } = d;

  for (let i = 0; i < s.bubbles.length; i++) {
    const b = s.bubbles[i];
    b.y -= b.vy * dt;
    b.ph += b.sp * dt;
    if (b.y < -b.r * 2) {
      b.y = PH + b.r * 2 + Math.random() * 40;
      b.x = Math.random() * W;
    }
  }
  for (let i = 0; i < s.fish.length; i++) {
    const f = s.fish[i];
    f.x += f.vx * dt;
    if (f.x < -f.w * 2) {
      f.x = W + f.w;
      f.y = PH * (0.08 + Math.random() * 0.62);
    } else if (f.x > W + f.w * 2) {
      f.x = -f.w;
      f.y = PH * (0.08 + Math.random() * 0.62);
    }
  }
  for (let i = s.burst.length - 1; i >= 0; i--) {
    const b = s.burst[i];
    b.life -= dt;
    if (b.life <= 0) {
      s.burst.splice(i, 1);
      continue;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  if (s.flapT > 0) s.flapT = Math.max(0, s.flapT - dt);

  if (s.phase === 'ready') {
    s.y = PH * 0.45 + Math.sin(s.t * 3.4) * 7 * u;
    s.rot = 0;
    s.pose = Math.floor(s.t * 3) % 2;
    octoScroll(s, d.speed * 0.6 * dt);
    return;
  }

  const r = d.hitR;
  if (s.phase === 'play') {
    s.vy = Math.min(s.vy + d.grav * dt, d.maxFall);
    s.y += s.vy * dt;
    if (s.y - r < 0) {
      s.y = r;
      if (s.vy < 0) s.vy = 0;
    }
    const dx = d.speed * dt;
    octoScroll(s, dx);
    for (let i = 0; i < s.pipes.length; i++) s.pipes[i].x -= dx;
    while (s.pipes.length && s.pipes[0].x + d.pipeW < -8) s.pipes.shift();
    const last = s.pipes[s.pipes.length - 1];
    if (!last || last.x + d.spacing <= W + 40 * u) octoSpawnPipe(s, d);

    for (let i = 0; i < s.pipes.length; i++) {
      const p = s.pipes[i];
      if (!p.passed && p.x + d.pipeW / 2 < d.ox) {
        p.passed = true;
        s.score += 1;
        fx.onScore(s.score);
      }
    }
    s.rot = octoClamp((s.vy / u) * 0.1, -26, 72);
    s.pose = s.flapT > 0 ? 1 : 0;

    if (s.y + r >= PH) {
      s.y = PH - r;
      octoDie(s, d, fx, true);
      return;
    }
    for (let i = 0; i < s.pipes.length; i++) {
      if (octoHitsPipe(s, d, s.pipes[i])) {
        octoDie(s, d, fx, false);
        return;
      }
    }
    return;
  }

  // dead
  s.vy = Math.min(s.vy + d.grav * dt, d.maxFall);
  if (s.y + r < PH) {
    s.y += s.vy * dt;
    octoResolvePipes(s, d);
    if (s.y + r >= PH) {
      s.y = PH - r;
      s.vy = 0;
    }
  }
  s.rot += (90 - s.rot) * Math.min(1, dt * 6);
  s.pose = 0;
  if (!s.panel && s.t - s.deadAt > 0.7) {
    s.panel = true;
    fx.onPanel(s.isNew);
  }
}
