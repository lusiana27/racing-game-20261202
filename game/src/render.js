// The look of Neon Night GP: a wet night street circuit drawn on one canvas — dark
// city blocks, glowing neon signs reflected in the asphalt, headlight beams, drift
// smoke and sparks, skid marks — and a HUD that stays off the road: lap, speed,
// position, tower, minimap and clock.
import { VIEW_W, VIEW_H, TOTAL_LAPS, NEON_SIGNS, BUILDINGS, CAR } from './config.js';
import { PHASE_COUNTDOWN, PHASE_FINISHED } from './world.js';

const KMH = 0.55; // world units per second -> km/h on the speedometer

/** The camera: a world centre and a zoom. The game follows the player; the shots
 *  frame the pack instead. */
export function makeCamera(x, y, zoom) {
  return { x, y, zoom };
}

/** Smooth-follow the player car with a little look-ahead in its direction of travel. */
export function followCamera(camera, player, dt) {
  const look = 90;
  const tx = player.x + Math.cos(player.angle) * look;
  const ty = player.y + Math.sin(player.angle) * look;
  const k = 1 - Math.pow(0.0015, dt);
  camera.x += (tx - camera.x) * k;
  camera.y += (ty - camera.y) * k;
}

/** Draw the whole frame: world first, then the HUD in screen space. */
export function renderFrame(ctx, world, camera, opts) {
  const { width, height } = { width: VIEW_W, height: VIEW_H };
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
  drawCity(ctx, world);
  drawTrack(ctx, world);
  drawSkids(ctx, world);
  drawParticles(ctx, world);
  drawCars(ctx, world);
  ctx.restore();
  drawRain(ctx, world.time);
  drawHud(ctx, world, opts);
  drawOverlays(ctx, world, opts);
}

/** Dark city ground, building footprints with lit windows, and neon billboards. */
function drawCity(ctx, world) {
  ctx.fillStyle = '#070a12';
  ctx.fillRect(-400, -400, 4600, 3400);
  // Faint street grid far from the circuit, for depth.
  ctx.strokeStyle = 'rgba(40,60,110,0.35)';
  ctx.lineWidth = 6;
  for (let gx = -200; gx <= 3800; gx += 400) {
    ctx.beginPath(); ctx.moveTo(gx, -200); ctx.lineTo(gx, 2800); ctx.stroke();
  }
  for (let gy = -200; gy <= 2800; gy += 400) {
    ctx.beginPath(); ctx.moveTo(-200, gy); ctx.lineTo(3800, gy); ctx.stroke();
  }
  for (const [bx, by, bw, bh] of BUILDINGS) {
    ctx.fillStyle = '#0d1322';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = '#131c33';
    ctx.fillRect(bx + 6, by + 6, bw - 12, bh - 12);
    // Lit windows: a fixed pseudo-random pattern from the building's corner.
    for (let wy = by + 18; wy < by + bh - 14; wy += 26) {
      for (let wx = bx + 16; wx < bx + bw - 14; wx += 30) {
        const lit = ((wx * 7 + wy * 13) % 11) < 4;
        if (!lit) continue;
        const warm = ((wx + wy) % 3) === 0;
        ctx.fillStyle = warm ? 'rgba(255,214,120,0.75)' : 'rgba(120,220,255,0.65)';
        ctx.fillRect(wx, wy, 12, 15);
      }
    }
  }
  // Neon billboards with a halo, plus their wet reflection smeared on the ground.
  for (const [sx, sy, sw, sh, color, label] of NEON_SIGNS) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 26;
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.9;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0a0a12';
    ctx.fillRect(sx + 4, sy + 4, sw - 8, sh - 8);
    ctx.fillStyle = color;
    ctx.font = `bold ${Math.round(sh * 0.52)}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.fillText(label, sx + sw / 2, sy + sh / 2 + 1);
    ctx.restore();
    // Wet reflection: a soft vertical smear of the sign's colour below it.
    const grad = ctx.createLinearGradient(0, sy + sh, 0, sy + sh + 130);
    grad.addColorStop(0, hexAlpha(color, 0.28));
    grad.addColorStop(1, hexAlpha(color, 0));
    ctx.fillStyle = grad;
    ctx.fillRect(sx + 6, sy + sh, sw - 12, 130);
  }
}

/** The circuit: asphalt with neon edges, a dashed centre line, kerbs and the
 *  checkered start/finish line. */
function drawTrack(ctx, world) {
  const { samples, roadHalf } = world.track;
  const path = (offset) => {
    ctx.beginPath();
    for (let i = 0; i < samples.length; i += 1) {
      const s = samples[i];
      const x = s.x - s.ty * offset;
      const y = s.y + s.tx * offset;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  };
  // Asphalt bed.
  path(0);
  ctx.strokeStyle = '#1b2130';
  ctx.lineWidth = roadHalf * 2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  // Wet sheen: a lighter centre band that catches the neon.
  path(0);
  ctx.strokeStyle = 'rgba(90,120,190,0.10)';
  ctx.lineWidth = roadHalf * 1.5;
  ctx.stroke();
  // Neon edges: cyan on the inside, magenta on the outside.
  path(-roadHalf + 3);
  ctx.strokeStyle = '#19e3ff';
  ctx.lineWidth = 4;
  ctx.shadowColor = '#19e3ff';
  ctx.shadowBlur = 12;
  ctx.stroke();
  path(roadHalf - 3);
  ctx.strokeStyle = '#ff2e88';
  ctx.shadowColor = '#ff2e88';
  ctx.stroke();
  ctx.shadowBlur = 0;
  // Dashed centre line.
  ctx.setLineDash([26, 34]);
  path(0);
  ctx.strokeStyle = 'rgba(240,240,255,0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);
  drawKerbs(ctx, world);
  drawStartLine(ctx, world);
}

/** Red/white kerb blocks on the sharpest corners. */
function drawKerbs(ctx, world) {
  const { samples, roadHalf } = world.track;
  for (let i = 0; i < samples.length; i += 9) {
    const a = samples[i];
    const b = samples[(i + 5) % samples.length];
    const cross = a.tx * b.ty - a.ty * b.tx;
    if (Math.abs(cross) < 0.055) continue; // only where the road really bends
    const side = cross > 0 ? 1 : -1;
    const x = a.x - a.ty * side * (roadHalf - 2);
    const y = a.y + a.tx * side * (roadHalf - 2);
    ctx.fillStyle = (Math.floor(i / 9) % 2 === 0) ? '#e33' : '#f4f4f4';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(a.ty, a.tx));
    ctx.fillRect(-9, -5, 18, 10);
    ctx.restore();
  }
}

/** The checkered start/finish line across the road at the first sample. */
function drawStartLine(ctx, world) {
  const s = world.track.samples[0];
  const angle = Math.atan2(s.ty, s.tx);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(angle);
  const half = world.track.roadHalf;
  const cell = 9;
  for (let row = -half; row < half; row += cell) {
    for (let col = -7; col < 7; col += cell) {
      const even = (Math.floor(row / cell) + Math.floor(col / cell)) % 2 === 0;
      ctx.fillStyle = even ? '#f8f8f8' : '#111111';
      ctx.fillRect(col, row, cell, cell);
    }
  }
  ctx.restore();
}

/** Tyre marks left by drifting cars, fading with time. */
function drawSkids(ctx, world) {
  for (const skid of world.skids) {
    ctx.save();
    ctx.translate(skid.x, skid.y);
    ctx.rotate(skid.angle);
    ctx.globalAlpha = Math.min(0.55, skid.life * 0.08);
    ctx.fillStyle = '#05070c';
    ctx.fillRect(-7, -2.5, 14, 5);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

/** Drift smoke (soft grey puffs) and sparks (bright streaks). */
function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const t = p.life / p.maxLife;
    if (p.kind === 'smoke') {
      ctx.globalAlpha = 0.28 * t;
      ctx.fillStyle = '#aab4c8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - t * 0.6), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalAlpha = Math.min(1, t * 1.4);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

/** Every car: headlight beam, neon body, windshield, spoiler, taillights, name tag. */
function drawCars(ctx, world) {
  const order = [...world.cars].sort((a, b) => (a === world.player ? 1 : 0) - (b === world.player ? 1 : 0));
  for (const car of order) {
    const isPlayer = car === world.player;
    ctx.save();
    ctx.translate(car.x, car.y);
    // Headlight beam: a soft cone of light ahead of the car.
    const beam = ctx.createLinearGradient(CAR.length / 2, 0, CAR.length / 2 + 190, 0);
    beam.addColorStop(0, 'rgba(255,244,200,0.30)');
    beam.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(CAR.length / 2, -5);
    ctx.lineTo(CAR.length / 2 + 190, -52);
    ctx.lineTo(CAR.length / 2 + 190, 52);
    ctx.lineTo(CAR.length / 2, 5);
    ctx.closePath();
    ctx.fill();
    ctx.rotate(car.angle);
    // Neon underglow on the wet road.
    ctx.shadowColor = car.driver.glow;
    ctx.shadowBlur = isPlayer ? 26 : 16;
    // Body.
    ctx.fillStyle = car.driver.color;
    roundRect(ctx, -CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 6);
    ctx.fill();
    ctx.shadowBlur = 0;
    // Nose and spoiler.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(CAR.length / 2 - 7, -CAR.width / 2 + 2, 5, CAR.width - 4);
    ctx.fillStyle = '#0b0e16';
    ctx.fillRect(-CAR.length / 2 - 3, -CAR.width / 2 - 1, 5, CAR.width + 2);
    // Windshield and rear window.
    ctx.fillStyle = 'rgba(10,16,30,0.9)';
    roundRect(ctx, 2, -CAR.width / 2 + 3, 10, CAR.width - 6, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(10,16,30,0.75)';
    roundRect(ctx, -CAR.length / 2 + 5, -CAR.width / 2 + 3, 6, CAR.width - 6, 3);
    ctx.fill();
    // Headlights and taillights.
    ctx.fillStyle = '#fff6c8';
    ctx.fillRect(CAR.length / 2 - 1, -CAR.width / 2 + 2, 2, 4);
    ctx.fillRect(CAR.length / 2 - 1, CAR.width / 2 - 6, 2, 4);
    ctx.fillStyle = car.braking ? '#ff2211' : '#ff5544';
    ctx.fillRect(-CAR.length / 2 - 1, -CAR.width / 2 + 2, 2, 4);
    ctx.fillRect(-CAR.length / 2 - 1, CAR.width / 2 - 6, 2, 4);
    ctx.restore();
    // Name tag above the car, readable at a glance.
    ctx.save();
    ctx.font = 'bold 12px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = isPlayer ? '#ffffff' : 'rgba(230,235,255,0.85)';
    ctx.fillText(isPlayer ? 'YOU' : car.driver.name, car.x, car.y - CAR.width / 2 - 6);
    if (isPlayer) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(car.x, car.y, 30, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** Light rain: short diagonal streaks drifting across the screen, from sim time. */
function drawRain(ctx, time) {
  ctx.save();
  ctx.strokeStyle = 'rgba(170,200,255,0.10)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 42; i += 1) {
    const seed = i * 137.5;
    const x = ((seed * 1.7 + time * 340) % 1400) - 60;
    const y = ((seed * 2.3 + time * 620) % 900) - 50;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 16);
    ctx.stroke();
  }
  ctx.restore();
}

/** The HUD: title and lap top-left, clock top-centre, position top-right, the
 *  position tower down the right, speed bottom-right, minimap bottom-left. */
function drawHud(ctx, world, opts) {
  const standings = world.standings();
  const player = world.player;
  const pos = standings.indexOf(player) + 1;
  const lap = Math.min(player.lap, TOTAL_LAPS);
  const speedKmh = Math.round(Math.abs(player.speed) * KMH);

  // Top-left: event title, lap counter, last lap.
  hudPanel(ctx, 18, 16, 250, 108);
  ctx.fillStyle = '#19e3ff';
  ctx.font = 'bold 21px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('NEON NIGHT GP', 34, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText(`LAP ${lap}/${TOTAL_LAPS}`, 34, 82);
  ctx.fillStyle = '#9fb2d8';
  ctx.font = '16px Arial, sans-serif';
  ctx.fillText(player.lastLapTime > 0 ? `LAST ${formatLap(player.lastLapTime)}` : 'LAST --:--.---', 34, 108);

  // Top-centre: race clock.
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(world.clockText(), VIEW_W / 2, 52);
  ctx.font = '13px Arial, sans-serif';
  ctx.fillStyle = '#9fb2d8';
  ctx.fillText('RACE TIME', VIEW_W / 2, 72);

  // Top-right: position, big.
  hudPanel(ctx, VIEW_W - 168, 16, 150, 108);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd319';
  ctx.font = 'bold 46px Arial, sans-serif';
  ctx.fillText(`${pos}`, VIEW_W - 118, 70);
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText(`/ ${world.cars.length}`, VIEW_W - 62, 70);
  ctx.fillStyle = '#9fb2d8';
  ctx.font = '13px Arial, sans-serif';
  ctx.fillText('POSITION', VIEW_W - 93, 108);

  // Right: the position tower, all ten cars with gaps to the leader.
  const towerX = VIEW_W - 218;
  const towerY = 140;
  const rowH = 30;
  hudPanel(ctx, towerX, towerY, 200, rowH * world.cars.length + 30);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fb2d8';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText('STANDINGS', towerX + 12, towerY + 20);
  const leader = standings[0];
  standings.forEach((car, i) => {
    const y = towerY + 30 + i * rowH + 19;
    const gap = i === 0 ? 'LEADER' : `+${((leader.totalProgress - car.totalProgress) / 100).toFixed(1)}`;
    ctx.fillStyle = car.driver.color;
    ctx.fillRect(towerX + 12, y - 11, 12, 12);
    ctx.fillStyle = car === player ? '#ffffff' : '#cdd8ee';
    ctx.font = car === player ? 'bold 15px Arial, sans-serif' : '15px Arial, sans-serif';
    ctx.fillText(`${i + 1}. ${car.driver.name}`, towerX + 30, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9fb2d8';
    ctx.fillText(gap, towerX + 188, y);
    ctx.textAlign = 'left';
  });

  // Bottom-right: speedometer.
  hudPanel(ctx, VIEW_W - 258, VIEW_H - 118, 240, 100);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 52px Arial, sans-serif';
  ctx.fillText(`${speedKmh}`, VIEW_W - 84, VIEW_H - 52);
  ctx.fillStyle = '#9fb2d8';
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.fillText('km/h', VIEW_W - 30, VIEW_H - 52);
  const frac = Math.min(1, Math.abs(player.speed) / 430);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(VIEW_W - 240, VIEW_H - 36, 204, 10);
  ctx.fillStyle = frac > 0.85 ? '#ff2e88' : '#19e3ff';
  ctx.fillRect(VIEW_W - 240, VIEW_H - 36, 204 * frac, 10);
  if (player.drifting) {
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DRIFT!', VIEW_W - 138, VIEW_H - 126);
  }

  drawMinimap(ctx, world);
}

/** A dark glass panel behind a HUD block. */
function hudPanel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,10,20,0.72)';
  ctx.strokeStyle = 'rgba(120,160,255,0.25)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Minimap: the circuit outline with a dot per car, player ringed in white. */
function drawMinimap(ctx, world) {
  const { samples } = world.track;
  const x0 = 18;
  const y0 = VIEW_H - 178;
  const w = 220;
  const h = 160;
  hudPanel(ctx, x0, y0, w, h);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of samples) {
    minX = Math.min(minX, s.x);
    minY = Math.min(minY, s.y);
    maxX = Math.max(maxX, s.x);
    maxY = Math.max(maxY, s.y);
  }
  const scale = Math.min((w - 24) / (maxX - minX), (h - 24) / (maxY - minY));
  const ox = x0 + 12 + ((w - 24) - (maxX - minX) * scale) / 2;
  const oy = y0 + 12 + ((h - 24) - (maxY - minY) * scale) / 2;
  const px = (x) => ox + (x - minX) * scale;
  const py = (y) => oy + (y - minY) * scale;
  ctx.beginPath();
  samples.forEach((s, i) => {
    if (i === 0) ctx.moveTo(px(s.x), py(s.y));
    else ctx.lineTo(px(s.x), py(s.y));
  });
  ctx.closePath();
  ctx.strokeStyle = 'rgba(25,227,255,0.9)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  for (const car of world.cars) {
    const isPlayer = car === world.player;
    ctx.fillStyle = car.driver.color;
    ctx.beginPath();
    ctx.arc(px(car.x), py(car.y), isPlayer ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px(car.x), py(car.y), 8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

/** Countdown lights, the finish banner and the start prompt, in screen space. */
function drawOverlays(ctx, world, opts) {
  if (world.phase === PHASE_COUNTDOWN && !opts.hideCountdown) {
    const n = Math.ceil(world.countdown);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(6,10,20,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = n > 0 ? '#ffd319' : '#7cff4d';
    ctx.font = 'bold 150px Arial, sans-serif';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 40;
    ctx.fillText(n > 0 ? String(n) : 'GO!', VIEW_W / 2, VIEW_H / 2 + 50);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillText('NEON NIGHT GP — 3 LAPS', VIEW_W / 2, VIEW_H / 2 + 110);
    ctx.font = '18px Arial, sans-serif';
    ctx.fillStyle = '#9fb2d8';
    ctx.fillText('Arrow keys / WASD to drive — brake early, drift the hairpin', VIEW_W / 2, VIEW_H / 2 + 142);
    ctx.restore();
    return;
  }
  if (world.phase === PHASE_FINISHED || opts.showFinish) {
    const standings = world.standings();
    const pos = standings.indexOf(world.player) + 1;
    ctx.save();
    ctx.fillStyle = 'rgba(6,10,20,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7cff4d';
    ctx.font = 'bold 84px Arial, sans-serif';
    ctx.shadowColor = '#7cff4d';
    ctx.shadowBlur = 30;
    ctx.fillText('FINISH', VIEW_W / 2, VIEW_H / 2 - 20);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px Arial, sans-serif';
    ctx.fillText(`YOU FINISHED P${pos} — ${world.clockText()}`, VIEW_W / 2, VIEW_H / 2 + 40);
    ctx.font = '20px Arial, sans-serif';
    ctx.fillStyle = '#9fb2d8';
    ctx.fillText(`Winner: ${standings[0].driver.name}  •  Neon Night GP, 3 laps, 10 cars`, VIEW_W / 2, VIEW_H / 2 + 78);
    ctx.restore();
  }
}

function formatLap(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const ms = Math.floor((t % 1) * 1000);
  return `${m}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

function hexAlpha(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
