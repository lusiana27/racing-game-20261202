// The renderer: one canvas, a camera that follows the player, the coastal
// circuit, eight cars with distinct silhouettes, and a dense HUD — lap, time,
// position, speedometer, minimap and the position tower — plus the countdown
// lights, the finish banner and the title screen.
import { LAPS } from './config.js';
import { PHASE_COUNTDOWN, PHASE_FINISHED, formatTime, positions } from './race.js';

const VIEW_W = 1280;
const VIEW_H = 800;
const ZOOM = 0.72;

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Scattered palms, umbrellas and rocks placed once per track, off the road. */
function buildDecor(track) {
  const rnd = mulberry(20261202);
  const items = [];
  for (let i = 0; i < 90; i += 1) {
    const x = rnd() * 2600;
    const y = rnd() * 1700;
    let best = Infinity;
    for (let k = 0; k < track.samples.length; k += 8) {
      const dx = track.samples[k].x - x;
      const dy = track.samples[k].y - y;
      const d = dx * dx + dy * dy;
      if (d < best) best = d;
    }
    if (best < 130 * 130) continue;
    items.push({ x, y, kind: rnd() < 0.55 ? 'palm' : rnd() < 0.7 ? 'rock' : 'umbrella', r: 8 + rnd() * 14 });
  }
  return items;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let decor = null;
  let decorTrack = null;

  function drawTrack(track) {
    const s = track.samples;
    // Asphalt: one wide stroke along the centreline.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3a3f4a';
    ctx.lineWidth = track.width;
    ctx.beginPath();
    ctx.moveTo(s[0].x, s[0].y);
    for (let i = 1; i < s.length; i += 1) ctx.lineTo(s[i].x, s[i].y);
    ctx.closePath();
    ctx.stroke();
    // Kerbs: red/white dashes along both edges.
    for (const side of [-1, 1]) {
      for (let i = 0; i < s.length; i += 6) {
        const a = s[i];
        const nx = Math.cos(a.angle + Math.PI / 2) * side;
        const ny = Math.sin(a.angle + Math.PI / 2) * side;
        ctx.fillStyle = (Math.floor(i / 6) % 2 === 0) ? '#e5484d' : '#f5f2e8';
        ctx.beginPath();
        ctx.arc(a.x + nx * (track.width / 2 - 4), a.y + ny * (track.width / 2 - 4), 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Centre dashes.
    ctx.strokeStyle = 'rgba(245,242,232,0.75)';
    ctx.lineWidth = 4;
    ctx.setLineDash([26, 34]);
    ctx.beginPath();
    ctx.moveTo(s[0].x, s[0].y);
    for (let i = 1; i < s.length; i += 1) ctx.lineTo(s[i].x, s[i].y);
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    // Start/finish: checkered band across the road at sample 0.
    const a = s[0];
    const nx = Math.cos(a.angle + Math.PI / 2);
    const ny = Math.sin(a.angle + Math.PI / 2);
    const cell = track.width / 8;
    for (let r = -2; r < 2; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
        const cx = a.x + Math.cos(a.angle) * r * 9 + nx * (-track.width / 2 + c * cell);
        const cy = a.y + Math.sin(a.angle) * r * 9 + ny * (-track.width / 2 + c * cell);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a.angle);
        ctx.fillRect(-5, -cell / 2, 10, cell);
        ctx.restore();
      }
    }
  }

  function drawDecor() {
    for (const d of decor) {
      if (d.kind === 'palm') {
        ctx.strokeStyle = '#7a5230';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + 6, d.y - d.r - 8);
        ctx.stroke();
        ctx.fillStyle = '#2f9e57';
        ctx.beginPath();
        ctx.arc(d.x + 6, d.y - d.r - 10, d.r * 0.7, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'rock') {
        ctx.fillStyle = '#8d94a3';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r * 0.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#ff7a1a';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r * 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillRect(d.x - 1, d.y - d.r * 0.6, 2, d.r * 0.6);
      }
    }
  }

  function drawCar(car) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Shadow, body, nose stripe, cockpit, rear wing — one silhouette per colour.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(-20, -11, 42, 26);
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.roundRect(-20, -12, 42, 24, 6);
    ctx.fill();
    ctx.fillStyle = car.accent;
    ctx.fillRect(2, -12, 10, 24);
    ctx.fillStyle = '#101418';
    ctx.beginPath();
    ctx.roundRect(-4, -8, 12, 16, 4);
    ctx.fill();
    ctx.fillStyle = car.accent;
    ctx.fillRect(-22, -13, 5, 26);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(car.player ? '1' : car.name[0], -12, 0);
    ctx.restore();
    for (const sp of car.sparks) {
      ctx.fillStyle = `rgba(255,200,60,${sp.life * 2})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawMinimap(race) {
    const w = 190;
    const h = 124;
    const x0 = VIEW_W - w - 18;
    const y0 = VIEW_H - h - 18;
    ctx.fillStyle = 'rgba(10,14,20,0.82)';
    ctx.beginPath();
    ctx.roundRect(x0, y0, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    const sx = w / 2600;
    const sy = h / 1700;
    ctx.strokeStyle = '#8d94a3';
    ctx.lineWidth = 5;
    ctx.beginPath();
    race.track.samples.forEach((p, i) => {
      const px = x0 + p.x * sx;
      const py = y0 + p.y * sy;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    for (const car of race.cars) {
      ctx.fillStyle = car.player ? '#ffcf3f' : car.color;
      ctx.beginPath();
      ctx.arc(x0 + car.x * sx, y0 + car.y * sy, car.player ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (car.player) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TRACK MAP', x0 + 8, y0 + 14);
  }

  function drawHud(race) {
    const p = race.player;
    const pos = positions(race).indexOf(p) + 1;
    const speedKmh = Math.round(Math.abs(p.speed) * 0.85);
    // Top-left: lap + time.
    ctx.fillStyle = 'rgba(10,14,20,0.82)';
    ctx.beginPath();
    ctx.roundRect(16, 14, 250, 64, 10);
    ctx.fill();
    ctx.fillStyle = '#ffcf3f';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`LAP ${Math.min(p.lap, LAPS)}/${LAPS}`, 30, 44);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(formatTime(race.timeMs), 30, 68);
    // Top-centre: position, big.
    ctx.fillStyle = 'rgba(10,14,20,0.82)';
    ctx.beginPath();
    ctx.roundRect(VIEW_W / 2 - 90, 14, 180, 64, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('POSITION', VIEW_W / 2, 36);
    ctx.fillStyle = pos <= 3 ? '#ffcf3f' : '#fff';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(`${pos}/${race.cars.length}`, VIEW_W / 2, 68);
    // Top-right: speedometer.
    ctx.fillStyle = 'rgba(10,14,20,0.82)';
    ctx.beginPath();
    ctx.roundRect(VIEW_W - 266, 14, 250, 64, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${speedKmh}`, VIEW_W - 66, 52);
    ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = '#9fb3c8';
    ctx.fillText('km/h', VIEW_W - 30, 52);
    ctx.fillStyle = p.offTrack ? '#ff5a4d' : '#2fbf71';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(p.offTrack ? 'OFF TRACK — SLOW' : p.drifting ? 'DRIFT!' : 'ON TRACK', VIEW_W - 30, 70);
    // Bottom-left: position tower.
    const order = positions(race);
    const th = 26;
    ctx.fillStyle = 'rgba(10,14,20,0.82)';
    ctx.beginPath();
    ctx.roundRect(16, VIEW_H - 18 - order.length * th - 22, 168, order.length * th + 22, 10);
    ctx.fill();
    order.forEach((car, i) => {
      const y = VIEW_H - 18 - order.length * th + i * th + 8;
      ctx.fillStyle = car.color;
      ctx.fillRect(28, y - 5, 14, 10);
      ctx.fillStyle = car.player ? '#ffcf3f' : '#fff';
      ctx.font = `bold 14px sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText(`${i + 1}  ${car.name}`, 50, y + 8);
    });
    drawMinimap(race);
    // Bottom-centre hint.
    ctx.fillStyle = 'rgba(10,14,20,0.7)';
    ctx.beginPath();
    ctx.roundRect(VIEW_W / 2 - 190, VIEW_H - 40, 380, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#dfe7ef';
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('↑ / W accelerate    ↓ / S brake    ← → steer    P pause', VIEW_W / 2, VIEW_H - 22);
  }

  function drawCountdown(race) {
    if (race.phase !== PHASE_COUNTDOWN) return;
    const n = Math.ceil(race.countdown);
    ctx.fillStyle = 'rgba(8,10,16,0.45)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('SUNSET COAST GRAND PRIX', VIEW_W / 2, VIEW_H / 2 - 130);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#c8d4e0';
    ctx.fillText('3 laps  •  8 cars  •  first across the line wins', VIEW_W / 2, VIEW_H / 2 - 100);
    for (let i = 0; i < 3; i += 1) {
      const lit = i < n;
      ctx.fillStyle = lit ? '#ff3b30' : '#3a3f4a';
      ctx.beginPath();
      ctx.arc(VIEW_W / 2 - 70 + i * 70, VIEW_H / 2 - 30, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = '#ffcf3f';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(n > 0 ? String(n) : 'GO!', VIEW_W / 2, VIEW_H / 2 + 60);
  }

  function drawFinish(race) {
    if (race.phase !== PHASE_FINISHED && !race.player.finished) return;
    const pos = positions(race).indexOf(race.player) + 1;
    ctx.fillStyle = 'rgba(8,10,16,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffcf3f';
    ctx.font = 'bold 52px sans-serif';
    ctx.fillText(race.player.finished ? 'FINISH!' : 'RACE OVER', VIEW_W / 2, VIEW_H / 2 - 40);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(`You finished ${pos} of ${race.cars.length}  •  ${formatTime(race.player.finishMs || race.timeMs)}`, VIEW_W / 2, VIEW_H / 2 + 10);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#c8d4e0';
    ctx.fillText('Press R to race again', VIEW_W / 2, VIEW_H / 2 + 48);
  }

  function drawTitle(race) {
    ctx.fillStyle = 'rgba(8,10,16,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffcf3f';
    ctx.font = 'bold 58px sans-serif';
    ctx.fillText('SUNSET COAST', VIEW_W / 2, VIEW_H / 2 - 60);
    ctx.fillText('GRAND PRIX', VIEW_W / 2, VIEW_H / 2 + 4);
    ctx.fillStyle = '#fff';
    ctx.font = '20px sans-serif';
    ctx.fillText('An original 8-car arcade racer — 3 laps around the coast.', VIEW_W / 2, VIEW_H / 2 + 48);
    ctx.fillStyle = '#ffcf3f';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('Press SPACE or click to start', VIEW_W / 2, VIEW_H / 2 + 92);
  }

  return {
    draw(race, screen) {
      canvas.width = VIEW_W;
      canvas.height = VIEW_H;
      if (decorTrack !== race.track) {
        decor = buildDecor(race.track);
        decorTrack = race.track;
      }
      // Sky-to-sea backdrop, then the world in camera space.
      const bg = ctx.createLinearGradient(0, 0, VIEW_W, VIEW_H);
      bg.addColorStop(0, '#1d6f8e');
      bg.addColorStop(0.5, '#3f9e7a');
      bg.addColorStop(1, '#7fb069');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      const p = race.player;
      const camX = Math.max(VIEW_W / 2 / ZOOM, Math.min(2600 - VIEW_W / 2 / ZOOM, p.x));
      const camY = Math.max(VIEW_H / 2 / ZOOM, Math.min(1700 - VIEW_H / 2 / ZOOM, p.y));
      ctx.save();
      ctx.translate(VIEW_W / 2, VIEW_H / 2);
      ctx.scale(ZOOM, ZOOM);
      ctx.translate(-camX, -camY);
      // Sand ring around the island, then grass, then the road.
      ctx.fillStyle = '#e8d29a';
      ctx.fillRect(0, 0, 2600, 1700);
      ctx.fillStyle = '#6fae5f';
      ctx.beginPath();
      ctx.roundRect(120, 120, 2360, 1460, 220);
      ctx.fill();
      drawDecor();
      drawTrack(race.track);
      const order = [...race.cars].sort((a, b) => a.y - b.y);
      for (const car of order) drawCar(car);
      ctx.restore();
      if (screen === 'title') drawTitle(race);
      else {
        drawHud(race);
        drawCountdown(race);
        drawFinish(race);
      }
    },
  };
}
