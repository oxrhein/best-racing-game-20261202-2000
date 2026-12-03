// Everything on screen: the track and cars from a chase camera, the HUD
// (lap, position, speed, boost, time), the minimap, countdown lights and
// every menu — title, track select, results and championship standings.

import { PALETTE, VIEW } from './config.js';
import { TRACKS } from './tracks.js';
import { formatTime, ordinal } from './world.js';
import { pointAt, wrapDistance } from './geometry.js';
import { speedKmh } from './physics.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_TRACK = 'track';
export const SCREEN_RACE = 'race';
export const SCREEN_RESULTS = 'results';
export const SCREEN_GP = 'gp';

/** Fit the 1280x720 view to the canvas, keeping the aspect. */
export function setupCanvas(canvas) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(VIEW.width * dpr);
  canvas.height = Math.floor(VIEW.height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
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

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

/** Draw the race world through a camera that follows the player. */
export function drawRace(ctx, race, camera) {
  const { loop, track } = race;
  const camX = camera.x - VIEW.width / 2;
  const camY = camera.y - VIEW.height / 2;
  ctx.save();
  ctx.translate(-camX, -camY);

  drawGround(ctx, race, camX, camY);
  drawTrack(ctx, loop, track);
  drawStartLine(ctx, loop, track);
  drawSkids(ctx, race);
  drawPickups(ctx, race);
  race.cars.forEach((car) => drawCar(ctx, car));
  ctx.restore();
}

function drawGround(ctx, race, camX, camY) {
  ctx.fillStyle = race.track.theme.ground;
  ctx.fillRect(camX - 40, camY - 40, VIEW.width + 80, VIEW.height + 80);
  // Dusk grass tufts: deterministic dots from the world position.
  ctx.fillStyle = race.track.theme.grass;
  const startX = Math.floor(camX / 90) * 90;
  const startY = Math.floor(camY / 90) * 90;
  for (let x = startX; x < camX + VIEW.width + 90; x += 90) {
    for (let y = startY; y < camY + VIEW.height + 90; y += 90) {
      const h = ((((x * 31 + y * 17) % 97) + 97) % 97) / 97;
      if (h < 0.45) {
        ctx.beginPath();
        ctx.arc(x + 20 + h * 50, y + 15 + h * 55, 3 + h * 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function strokeLoop(ctx, loop, width, color) {
  ctx.beginPath();
  loop.points.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

function drawTrack(ctx, loop, track) {
  // Curb: alternating red/white dashes along both edges.
  const half = track.width / 2;
  const dash = 46;
  const total = loop.length;
  for (let d = 0; d < total; d += dash) {
    const p = pointAt(loop, d);
    const perp = p.angle + Math.PI / 2;
    const red = Math.floor(d / dash) % 2 === 0;
    ctx.strokeStyle = red ? track.theme.curb : PALETTE.curbWhite;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(perp) * (half + 2), p.y + Math.sin(perp) * (half + 2));
    ctx.lineTo(p.x + Math.cos(perp) * (half + 9), p.y + Math.sin(perp) * (half + 9));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x - Math.cos(perp) * (half + 2), p.y - Math.sin(perp) * (half + 2));
    ctx.lineTo(p.x - Math.cos(perp) * (half + 9), p.y - Math.sin(perp) * (half + 9));
    ctx.stroke();
  }
  strokeLoop(ctx, loop, track.width + 16, PALETTE.asphaltEdge);
  strokeLoop(ctx, loop, track.width, PALETTE.asphalt);
  // Centre dashes.
  ctx.setLineDash([26, 34]);
  strokeLoop(ctx, loop, 3, 'rgba(245, 215, 110, 0.55)');
  ctx.setLineDash([]);
}

function drawStartLine(ctx, loop, track) {
  const p = pointAt(loop, 0);
  const perp = p.angle + Math.PI / 2;
  const half = track.width / 2;
  const rows = 2;
  const cols = 8;
  const cell = (half * 2) / cols;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const on = (r + c) % 2 === 0;
      ctx.fillStyle = on ? PALETTE.startWhite : PALETTE.startBlack;
      const along = (r - 1) * 9;
      const across = -half + c * cell;
      const cx = p.x + Math.cos(p.angle) * along + Math.cos(perp) * (across + cell / 2);
      const cy = p.y + Math.sin(p.angle) * along + Math.sin(perp) * (across + cell / 2);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(p.angle);
      ctx.fillRect(-5, -cell / 2, 10, cell);
      ctx.restore();
    }
  }
}

function drawSkids(ctx, race) {
  race.skids.forEach((s) => {
    ctx.save();
    ctx.globalAlpha = s.life * 0.5;
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.fillStyle = '#101014';
    ctx.fillRect(-16, -7, 32, 4);
    ctx.fillRect(-16, 3, 32, 4);
    ctx.restore();
  });
  ctx.globalAlpha = 1;
}

function drawPickups(ctx, race) {
  race.pickups.forEach((p) => {
    if (!p.active) return;
    const pulse = 1 + Math.sin(performance.now() / 180) * 0.12;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = PALETTE.nitro;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b2b16';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N2O', 0, 1);
    ctx.restore();
  });
}

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, -17 + 3, -8 + 4, 36, 18, 7);
  ctx.fill();
  // Body: silhouette differs by driver — spoiler, stripe and nose.
  ctx.fillStyle = car.driver.color;
  roundRect(ctx, -18, -9, 36, 18, 7);
  ctx.fill();
  ctx.fillStyle = car.driver.stripe;
  ctx.fillRect(-6, -9, 8, 18);
  // Windshield + rear window.
  ctx.fillStyle = '#101623';
  roundRect(ctx, 2, -6, 8, 12, 3);
  ctx.fill();
  roundRect(ctx, -14, -6, 5, 12, 2);
  ctx.fill();
  // Spoiler.
  ctx.fillStyle = car.driver.stripe;
  ctx.fillRect(-20, -11, 4, 22);
  // Headlights.
  ctx.fillStyle = '#fff8c9';
  ctx.fillRect(16, -7, 3, 3);
  ctx.fillRect(16, 4, 3, 3);
  // Number on the roof.
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(car.driver.name[0], -1, 0);
  // Drift smoke + wall sparks.
  if (car.drifting) {
    ctx.fillStyle = 'rgba(240,240,240,0.5)';
    ctx.beginPath();
    ctx.arc(-20, 8, 5, 0, Math.PI * 2);
    ctx.arc(-24, -6, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (car.scrape > 0.4) {
    ctx.fillStyle = PALETTE.gold;
    for (let i = 0; i < 4; i += 1) {
      ctx.fillRect(-18 - i * 4, -12 + i * 6, 2, 2);
    }
  }
  ctx.restore();
  // Player marker: a small arrow above Rani's car.
  if (car.driver.player) {
    ctx.save();
    ctx.translate(car.x, car.y - 26);
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(-7, -4);
    ctx.lineTo(7, -4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/** HUD over the race: lap, position, speed, boost, time, minimap, messages. */
export function drawHud(ctx, race, bests) {
  const player = race.player;
  const w = VIEW.width;
  // Top-left: lap + position.
  panel(ctx, 16, 14, 300, 86);
  text(ctx, `LAP ${Math.min(player.lap, 3)}/3`, 32, 48, 26, PALETTE.text);
  text(ctx, `${ordinal(player.position || 1)} / ${race.cars.length}`, 32, 78, 22, PALETTE.gold);
  text(ctx, race.track.name, 182, 48, 14, PALETTE.muted, 'left', 600);
  text(ctx, formatTime(race.time), 182, 78, 14, PALETTE.muted, 'left', 600);
  // Top-centre: countdown lights or messages.
  if (race.phase === 'countdown') {
    const lit = Math.min(3, Math.floor(race.countdown / 0.7) + 1);
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < lit ? '#ff3b30' : '#3a3f4a';
      ctx.beginPath();
      ctx.arc(w / 2 - 52 + i * 52, 52, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0c0e18';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  } else {
    race.messages.forEach((m, i) => {
      text(ctx, m.text, w / 2, 56 + i * 30, 22, PALETTE.text, 'center');
    });
  }
  // Bottom-right: speed + boost. The number sits right, the boost bar left.
  panel(ctx, w - 256, VIEW.height - 104, 240, 88);
  text(ctx, `${speedKmh(player)}`, w - 28, VIEW.height - 44, 40, PALETTE.text, 'right');
  text(ctx, 'km/h', w - 28, VIEW.height - 24, 13, PALETTE.muted, 'right', 600);
  text(ctx, 'BOOST', w - 236, VIEW.height - 78, 12, PALETTE.muted, 'left', 700);
  ctx.fillStyle = '#20242e';
  roundRect(ctx, w - 236, VIEW.height - 66, 96, 12, 6);
  ctx.fill();
  ctx.fillStyle = player.boosting ? PALETTE.gold : PALETTE.boost;
  if (player.boost > 0) {
    roundRect(ctx, w - 236, VIEW.height - 66, (96 * player.boost) / 100, 12, 6);
    ctx.fill();
  }
  text(ctx, 'SHIFT = nitro', w - 236, VIEW.height - 26, 11, PALETTE.muted, 'left', 600);
  // Best lap.
  if (player.bestLap > 0) text(ctx, `Best lap ${formatTime(player.bestLap)}`, w - 36, 44, 15, PALETTE.muted, 'right', 600);
  const best = bests[race.track.id];
  if (best) text(ctx, `Track best ${formatTime(best)}`, w - 36, 66, 15, PALETTE.muted, 'right', 600);
  drawMinimap(ctx, race);
}

function drawMinimap(ctx, race) {
  const mw = 190;
  const mh = 128;
  const mx = VIEW.width - mw - 16;
  const my = 110;
  panel(ctx, mx, my, mw, mh);
  const scaleX = (mw - 24) / 2400;
  const scaleY = (mh - 24) / 1600;
  const scale = Math.min(scaleX, scaleY);
  const ox = mx + 12 + ((mw - 24) - 2400 * scale) / 2;
  const oy = my + 12 + ((mh - 24) - 1600 * scale) / 2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(mx, my, mw, mh);
  ctx.clip();
  ctx.strokeStyle = PALETTE.text;
  ctx.lineWidth = 3;
  ctx.beginPath();
  race.loop.points.forEach((p, i) => {
    const x = ox + p.x * scale;
    const y = oy + p.y * scale;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  race.cars.forEach((car) => {
    ctx.fillStyle = car.driver.player ? PALETTE.gold : car.driver.color;
    ctx.beginPath();
    ctx.arc(ox + car.x * scale, oy + car.y * scale, car.driver.player ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

/** Title screen: the game name, the story, the modes. */
export function drawTitle(ctx, bests, medals) {
  ctx.fillStyle = '#1d1533';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawSunset(ctx);
  text(ctx, 'SENJA GP', 90, 190, 92, PALETTE.gold, 'left', 900);
  text(ctx, 'Rani races the last ferry off Pulau Senja', 92, 232, 26, PALETTE.text, 'left', 600);
  text(ctx, '6 island circuits · 8 drivers · 3 laps · drift boost · nitro · 18 medals', 92, 268, 19, PALETTE.muted, 'left', 600);
  const modes = [
    ['1', 'GRAND PRIX', 'All 6 circuits, points decide the champion'],
    ['2', 'TIME TRIAL', 'One circuit, chase the gold medal time'],
    ['3', 'QUICK RACE', 'One circuit, 3 laps against 7 rivals'],
  ];
  modes.forEach((m, i) => {
    const y = 330 + i * 74;
    panel(ctx, 90, y, 560, 58);
    text(ctx, m[0], 112, y + 38, 24, PALETTE.gold, 'left', 800);
    text(ctx, m[1], 150, y + 30, 21, PALETTE.text, 'left', 800);
    text(ctx, m[2], 150, y + 50, 14, PALETTE.muted, 'left', 600);
  });
  text(ctx, 'Drive: ↑ accelerate · ↓ brake/reverse · ← → steer · SPACE drift · SHIFT nitro', 92, 580, 16, PALETTE.muted, 'left', 600);
  text(ctx, 'Press 1, 2 or 3 — or click a mode. M mutes the sound.', 92, 606, 16, PALETTE.muted, 'left', 600);
  const won = Object.keys(medals).length;
  text(ctx, `Medals won: ${won} / 18   ·   Best laps kept on this browser`, 92, 648, 16, PALETTE.gold, 'left', 600);
  drawMedalRow(ctx, medals);
}

function drawSunset(ctx, withSun = true) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#2a1745');
  grad.addColorStop(0.55, '#7a2e4d');
  grad.addColorStop(0.8, '#e07b39');
  grad.addColorStop(1, '#f5b942');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  if (withSun) {
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath();
    ctx.arc(1020, 300, 64, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(20, 12, 40, 0.55)';
  ctx.fillRect(0, 520, VIEW.width, 200);
}

function drawMedalRow(ctx, medals) {
  const ids = Object.keys(medals);
  ids.slice(0, 6).forEach((id, i) => {
    const m = medals[id];
    ctx.fillStyle = m === 'gold' ? PALETTE.gold : m === 'silver' ? PALETTE.silver : PALETTE.bronze;
    ctx.beginPath();
    ctx.arc(1050 + i * 34, 640, 12, 0, Math.PI * 2);
    ctx.fill();
  });
}

/** Track select: six cards, one per circuit, with par times and best laps. */
export function drawTrackSelect(ctx, mode, bests, medals) {
  ctx.fillStyle = '#1d1533';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawSunset(ctx, false);
  const title = mode === 'trial' ? 'TIME TRIAL — pick a circuit' : mode === 'gp' ? 'GRAND PRIX — 6 circuits, one champion' : 'QUICK RACE — pick a circuit';
  text(ctx, title, 90, 110, 34, PALETTE.text, 'left', 800);
  text(ctx, 'Press 1–6 or click a card. Esc goes back.', 92, 142, 17, PALETTE.muted, 'left', 600);
  return drawTrackCards(ctx, bests, medals);
}

export function drawTrackCards(ctx, bests, medals) {
  const cards = [];
  for (let i = 0; i < 6; i += 1) {
    const track = TRACKS[i];
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 90 + col * 390;
    const y = 180 + row * 230;
    const w = 360;
    const h = 200;
    panel(ctx, x, y, w, h);
    cards.push({ x, y, w, h, index: i });
    text(ctx, `${i + 1}`, x + 22, y + 40, 22, PALETTE.gold, 'left', 800);
    text(ctx, `Difficulty ${'★'.repeat(track.difficulty)}${'☆'.repeat(4 - track.difficulty)}`, x + 52, y + 40, 15, PALETTE.muted, 'left', 600);
    text(ctx, track.name, x + 22, y + 78, 24, PALETTE.text, 'left', 800);
    text(ctx, track.place, x + 22, y + 104, 15, PALETTE.muted, 'left', 600);
    const medal = medals[track.id];
    const medalText = medal ? `${medal.toUpperCase()} MEDAL` : 'No medal yet';
    const medalColor = medal === 'gold' ? PALETTE.gold : medal === 'silver' ? PALETTE.silver : medal === 'bronze' ? PALETTE.bronze : PALETTE.muted;
    text(ctx, `Gold ${formatTime(track.par.gold)} · Silver ${formatTime(track.par.silver)}`, x + 22, y + 140, 15, PALETTE.gold, 'left', 600);
    text(ctx, `Best ${bests[track.id] ? formatTime(bests[track.id]) : '—:--.---'} · ${medalText}`, x + 22, y + 166, 15, medalColor, 'left', 600);
  }
  return cards;
}

/** Results after a race: finishing order, times, points and the medal. */
export function drawResults(ctx, race, bests) {
  ctx.fillStyle = 'rgba(10, 8, 22, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 290, 70, 700, 580);
  const r = race.results;
  text(ctx, `${race.track.name} — RESULTS`, 640, 128, 30, PALETTE.text, 'center', 800);
  text(ctx, `You finished ${ordinal(r.playerPlace)} · ${formatTime(r.playerTime)} · +${r.playerPoints} pts`, 640, 162, 18, PALETTE.gold, 'center', 700);
  if (r.medal) text(ctx, `${r.medal.toUpperCase()} MEDAL — under the ${r.medal} par time!`, 640, 190, 18, PALETTE.gold, 'center', 700);
  r.order.forEach((row, i) => {
    const y = 222 + i * 42;
    ctx.fillStyle = row.player ? 'rgba(245, 215, 110, 0.14)' : 'transparent';
    if (row.player) ctx.fillRect(310, y - 24, 660, 38);
    text(ctx, `${row.place}`, 330, y, 18, PALETTE.muted, 'left', 700);
    ctx.fillStyle = row.color;
    ctx.beginPath();
    ctx.arc(378, y - 6, 8, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, `${row.name} — ${row.car}`, 398, y, 18, row.player ? PALETTE.gold : PALETTE.text, 'left', row.player ? 800 : 600);
    text(ctx, row.time ? formatTime(row.time) : '—', 800, y, 18, PALETTE.text, 'right', 600);
    text(ctx, `+${row.points} pts`, 950, y, 18, PALETTE.muted, 'right', 600);
  });
  text(ctx, 'Enter: continue · R: race again · Esc: menu', 640, 620, 16, PALETTE.muted, 'center', 600);
}

/** Grand Prix standings after a race in the championship. */
export function drawGpStandings(ctx, standings, raceIndex) {
  ctx.fillStyle = 'rgba(10, 8, 22, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 340, 90, 600, 540);
  text(ctx, `GRAND PRIX — after race ${raceIndex + 1} of 6`, 640, 148, 28, PALETTE.text, 'center', 800);
  standings.forEach((s, i) => {
    const y = 196 + i * 44;
    ctx.fillStyle = s.player ? 'rgba(245, 215, 110, 0.14)' : 'transparent';
    if (s.player) ctx.fillRect(360, y - 26, 560, 40);
    text(ctx, `${i + 1}`, 380, y, 19, PALETTE.muted, 'left', 700);
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(424, y - 7, 8, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, s.name, 444, y, 19, s.player ? PALETTE.gold : PALETTE.text, 'left', s.player ? 800 : 600);
    text(ctx, `${s.points} pts`, 900, y, 19, PALETTE.text, 'right', 700);
  });
  text(ctx, raceIndex + 1 >= 6 ? 'CHAMPIONSHIP DECIDED — Enter for the final table' : 'Enter: next circuit · Esc: menu', 640, 596, 16, PALETTE.muted, 'center', 600);
}

/** Pause overlay. */
export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10, 8, 22, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'PAUSED', VIEW.width / 2, 340, 54, PALETTE.text, 'center', 900);
  text(ctx, 'Esc: resume · R: restart race · Q: quit to menu', VIEW.width / 2, 384, 18, PALETTE.muted, 'center', 600);
}

/** "The ferry is leaving" end card when the championship is decided. */
export function drawChampion(ctx, standings) {
  ctx.fillStyle = 'rgba(10, 8, 22, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 340, 90, 600, 540);
  const champ = standings[0];
  text(ctx, 'SENJA GP CHAMPION', 640, 150, 30, PALETTE.gold, 'center', 900);
  text(ctx, `${champ.name} — ${champ.points} points`, 640, 196, 24, PALETTE.text, 'center', 700);
  text(ctx, champ.player ? 'Rani catches the last ferry home. The island cheers.' : 'The ferry leaves without Rani this time. Race again.', 640, 228, 17, PALETTE.muted, 'center', 600);
  standings.forEach((s, i) => {
    const y = 276 + i * 42;
    text(ctx, `${i + 1}`, 380, y, 18, PALETTE.muted, 'left', 700);
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(424, y - 6, 8, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, s.name, 444, y, 18, s.player ? PALETTE.gold : PALETTE.text, 'left', s.player ? 800 : 600);
    text(ctx, `${s.points} pts`, 900, y, 18, PALETTE.text, 'right', 700);
  });
  text(ctx, 'Enter: menu', 640, 596, 16, PALETTE.muted, 'center', 600);
}
