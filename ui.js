// ui.js — 구매 메뉴, HUD, 미니맵, 킬피드
import { WEAPONS } from './weapons.js';

// ── 킬피드 ──
const kfQueue = [];
export function addKillfeed(killer, victim, weapon, friendly = false) {
  const feed = document.getElementById('killfeed');
  const el = document.createElement('div');
  el.className = 'kf-entry' + (friendly ? ' friendly' : '');
  el.innerHTML = `${killer} <span style="color:#888;font-size:10px">[${weapon}]</span> ${victim}`;
  feed.prepend(el);
  kfQueue.push(el);
  if (kfQueue.length > 5) { const old = kfQueue.shift(); old.remove(); }
  setTimeout(() => {
    el.style.transition = 'opacity .5s';
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 500);
  }, 4000);
}

// ── HUD 업데이트 ──
export function updateHUD(player, round, scoreA, scoreB, timeLeft, bots) {
  document.getElementById('hp-val').textContent = player.hp;
  document.getElementById('armor-val').textContent = player.armor;
  document.getElementById('hp-bar').style.width = `${player.hp}%`;
  document.getElementById('armor-bar').style.width = `${(player.armor/50)*100}%`;

  const W = player.weaponData;
  if (W && W.type !== 'armor') {
    document.getElementById('ammo-val').textContent = player.reloading ? 'RELOAD' : player.ammo;
    document.getElementById('ammo-reserve').textContent = W.type==='melee' ? '∞' : `/ ${player.reserveAmmo}`;
    document.getElementById('weapon-name').textContent = W.name;
  }

  document.getElementById('kd-k').textContent = player.kills;
  document.getElementById('kd-d').textContent = player.deaths;
  document.getElementById('round-val').textContent = `${round} / 24`;
  document.getElementById('score-a').textContent = scoreA;
  document.getElementById('score-b').textContent = scoreB;
  document.getElementById('money-val').textContent = `$${player.money}`;
  document.getElementById('round-timer').textContent = formatTime(timeLeft);

  // 체력 색상
  const hpColor = player.hp > 50 ? '#00c8ff' : player.hp > 25 ? '#ffaa00' : '#ff4757';
  document.getElementById('hp-val').style.color = hpColor;
  document.getElementById('hp-bar').style.background =
    player.hp > 50 ? 'linear-gradient(90deg,#00c8ff,#00ffaa)'
    : player.hp > 25 ? 'linear-gradient(90deg,#ffaa00,#ffcc00)'
    : 'linear-gradient(90deg,#ff4757,#ff6b81)';

  // 팀 체력바
  updateTeamBars(bots);
}

function formatTime(s) {
  const m = Math.floor(s/60), sec = Math.floor(s%60);
  return `${m}:${sec.toString().padStart(2,'0')}`;
}

function updateTeamBars(bots) {
  const container = document.getElementById('team-bars');
  container.innerHTML = '';
  const attackBots = bots.filter(b => b.team==='attack');
  const defendBots = bots.filter(b => b.team==='defend');
  attackBots.forEach(b => {
    const el = document.createElement('div');
    el.className = 'team-bar ' + (b.alive ? 'alive-a' : '');
    container.appendChild(el);
  });
  const divider = document.createElement('div');
  divider.style.cssText = 'width:8px';
  container.appendChild(divider);
  defendBots.forEach(b => {
    const el = document.createElement('div');
    el.className = 'team-bar ' + (b.alive ? 'alive-b' : '');
    container.appendChild(el);
  });
}

// ── 히트 마커 ──
export function showHitMarker(isKill = false) {
  const hm = document.getElementById('hit-marker');
  hm.style.opacity = isKill ? '1' : '0.8';
  hm.style.transform = isKill ? 'translate(-50%,-50%) scale(1.4)' : 'translate(-50%,-50%) scale(1)';
  hm.style.filter = isKill ? 'hue-rotate(0deg)' : 'hue-rotate(180deg)';
  clearTimeout(hm._t);
  hm._t = setTimeout(() => {
    hm.style.opacity = '0';
    hm.style.transform = 'translate(-50%,-50%) scale(1)';
  }, isKill ? 250 : 120);
}

// ── 킬 보너스 표시 ──
export function showKillBonus(amount, text = '') {
  const el = document.getElementById('kill-bonus');
  el.innerHTML = `+$${amount} <span style="font-size:10px;opacity:.6">${text}</span>`;
  el.style.opacity = '1';
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.style.opacity = '0'; }, 1500);
}

// ── 라운드 배너 ──
export function showRoundBanner(title, sub, color = '#00c8ff') {
  const banner = document.getElementById('round-banner');
  const titleEl = document.getElementById('round-banner-title');
  const subEl = document.getElementById('round-banner-sub');
  titleEl.textContent = title;
  titleEl.style.color = color;
  subEl.textContent = sub;
  banner.classList.add('show');
  setTimeout(() => { banner.classList.remove('show'); }, 2500);
}

// ── 미니맵 ──
let mmCanvas, mmCtx;
export function initMinimap() {
  mmCanvas = document.createElement('canvas');
  mmCanvas.width = 140; mmCanvas.height = 140;
  mmCtx = mmCanvas.getContext('2d');
  document.getElementById('minimap').appendChild(mmCanvas);
}

export function updateMinimap(playerPos, bots) {
  if (!mmCtx) return;
  const ctx = mmCtx;
  const W = 140, H = 140;
  const MAP_RANGE = 100;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(0,5,12,0.9)';
  ctx.fillRect(0, 0, W, H);

  const toMM = (wx, wz) => ({
    x: (wx + MAP_RANGE/2) / MAP_RANGE * W,
    y: (wz + MAP_RANGE/2) / MAP_RANGE * H,
  });

  // 사이트 표시
  const sites = [
    { x:30, z:-30, label:'A', color:'#00c8ff' },
    { x:-30,z:-30, label:'B', color:'#ff4757' },
    { x:0,  z:36,  label:'C', color:'#ffd700' },
  ];
  sites.forEach(s => {
    const p = toMM(s.x, s.z);
    ctx.fillStyle = s.color + '22';
    ctx.fillRect(p.x-12, p.y-12, 24, 24);
    ctx.fillStyle = s.color;
    ctx.font = 'bold 9px monospace';
    ctx.fillText(s.label, p.x-3, p.y+3);
  });

  // 봇
  bots.forEach(b => {
    if (!b.alive) return;
    const p = toMM(b.position.x, b.position.z);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI*2);
    ctx.fillStyle = b.team==='attack' ? '#ff4757' : '#00c8ff';
    ctx.fill();
  });

  // 플레이어
  const pp = toMM(playerPos.x, playerPos.z);
  ctx.beginPath();
  ctx.arc(pp.x, pp.y, 4.5, 0, Math.PI*2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(pp.x, pp.y, 3, 0, Math.PI*2);
  ctx.fillStyle = '#00ffaa';
  ctx.fill();
}

// ── 구매 메뉴 ──
export function openBuyMenu(player, onBuy) {
  const menu = document.getElementById('buy-menu');
  menu.classList.add('open');
  document.exitPointerLock();
  renderBuyMenu(player, onBuy);
}

export function closeBuyMenu() {
  document.getElementById('buy-menu').classList.remove('open');
}

function renderBuyMenu(player, onBuy) {
  const grid = document.getElementById('buy-grid');
  grid.innerHTML = '';
  document.getElementById('buy-money').textContent = `$${player.money}`;

  const sections = [
    { label: '🛡️  방어구', items: ['lightArmor','heavyArmor'] },
    { label: '🔫  권총', items: ['ghost','shorty'] },
    { label: '⚡  SMG', items: ['spectre'] },
    { label: '🎯  소총', items: ['vandal','phantom','guardian'] },
    { label: '🔭  스나이퍼 / 중화기', items: ['operator','odin'] },
  ];

  sections.forEach(sec => {
    const title = document.createElement('div');
    title.className = 'buy-section-title';
    title.textContent = sec.label;
    grid.appendChild(title);

    sec.items.forEach(id => {
      const W = WEAPONS[id];
      const card = document.createElement('div');
      const equipped = Object.values(player.weapons).includes(id);
      const cantAfford = player.money < W.price;
      card.className = 'buy-card' + (equipped?' equipped':'') + (cantAfford?' cant-afford':'');
      card.innerHTML = `
        <div class="buy-card-icon">${W.icon}</div>
        <div class="buy-card-name">${W.name}</div>
        <div class="buy-card-type">${W.type.toUpperCase()}</div>
        <div class="buy-card-price">$${W.price}</div>
        <div class="buy-card-stats">${W.stats}</div>
      `;
      if (!cantAfford && !equipped) {
        card.addEventListener('click', () => {
          if (onBuy(id)) renderBuyMenu(player, onBuy);
        });
      }
      grid.appendChild(card);
    });
  });
}
