// main.js — 메인 게임 루프 (5v5 라운드제)
import { Player } from './player.js';
import { Bot } from './enemy.js';
import { buildMap, SPAWN_ATTACK, SPAWN_DEFEND } from './map.js';
import { WEAPONS } from './weapons.js';
import {
  updateHUD, showHitMarker, showKillBonus, showRoundBanner,
  addKillfeed, initMinimap, updateMinimap, openBuyMenu, closeBuyMenu
} from './ui.js';

// ── 렌더러 ──
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference:'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
document.body.appendChild(renderer.domElement);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ── 씬 ──
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05080f);
scene.fog = new THREE.FogExp2(0x05080f, 0.012);

const camera = new THREE.PerspectiveCamera(90, window.innerWidth / window.innerHeight, 0.05, 200);
camera.position.set(0, 1.7, 46);

// ── 맵 ──
const collidables = buildMap(scene);

// ── 파티클 풀 ──
const particles = [];
function spawnParticle(pos, color = 0xffaa00, count = 4) {
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 4, 4),
      new THREE.MeshBasicMaterial({ color })
    );
    mesh.position.copy(pos);
    const vel = new THREE.Vector3(
      (Math.random()-0.5)*4, Math.random()*3+1, (Math.random()-0.5)*4
    );
    scene.add(mesh);
    particles.push({ mesh, vel, life: 0.4 + Math.random()*0.3 });
  }
}

function updateParticles(dt) {
  for (let i = particles.length-1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.vel.y -= 9.8 * dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    p.mesh.material.opacity = p.life / 0.5;
    if (p.life <= 0) { scene.remove(p.mesh); particles.splice(i,1); }
  }
}

// ── 플레이어 ──
const player = new Player(camera, scene);
player.setCollidables(collidables);

// ── 라운드 상태 ──
const MAX_ROUNDS = 24;
const WIN_ROUNDS = 13;
let scoreA = 0; // 공격팀 (플레이어 팀)
let scoreB = 0; // 수비팀 (봇 팀)
let round = 0;
let roundPhase = 'menu'; // menu | buy | playing | roundEnd | gameOver
let roundTimer = 0;
let bots = [];
let playerTeam = 'attack'; // 홀수 라운드 공격, 짝수 수비 (절반 지점에서 스왑)
let buyMenuOpen = false;

// ── 라운드 무기 가격 ──
const BOT_WEAPON_POOLS = {
  eco:  ['classic','shorty'],
  semi: ['spectre','ghost'],
  full: ['vandal','phantom','operator','guardian'],
};

// ── 라운드 시작 ──
function startRound() {
  round++;
  roundPhase = 'buy';
  roundTimer = 30; // 구매 30초

  // 팀 스왑 (하프타임)
  if (round === 13) {
    playerTeam = playerTeam === 'attack' ? 'defend' : 'attack';
    showRoundBanner('HALFTIME', '팀 진영 교체', '#ffd700');
  }

  // 플레이어 리스폰
  const spawnPts = playerTeam === 'attack' ? SPAWN_ATTACK : SPAWN_DEFEND;
  player.respawn(spawnPts[0].clone());
  player.yaw = playerTeam === 'attack' ? 0 : Math.PI;

  // 봇 스폰 (적팀)
  spawnBots();

  // 구매 시간 자동 시작
  openBuyMenuNow();

  showRoundBanner(`ROUND ${round}`, `공격: ${playerTeam==='attack'?'아군':'적군'} · 구매 시간`, '#00c8ff');
}

function spawnBots() {
  // 이전 봇 제거
  bots.forEach(b => { if (b.group) scene.remove(b.group); });
  bots = [];

  const enemyTeam = playerTeam === 'attack' ? 'defend' : 'attack';
  const friendlyTeam = playerTeam;

  // 적 봇 4마리
  const enemySpawns = enemyTeam === 'defend' ? SPAWN_DEFEND : SPAWN_ATTACK;
  const weaponPool = round <= 4 ? BOT_WEAPON_POOLS.eco
                   : round <= 8 ? BOT_WEAPON_POOLS.semi
                   : BOT_WEAPON_POOLS.full;

  for (let i = 0; i < 4; i++) {
    const sp = enemySpawns[i+1] ? enemySpawns[i+1].clone() : enemySpawns[0].clone();
    sp.x += (Math.random()-0.5)*3;
    sp.z += (Math.random()-0.5)*3;
    const wId = weaponPool[Math.floor(Math.random()*weaponPool.length)];
    const bot = new Bot(scene, sp, enemyTeam, wId);
    bot.setCollidables(collidables);

    // 순찰 경로 설정
    const patrol = generatePatrolPoints(enemyTeam);
    bot.setPatrolPoints(patrol);
    bots.push(bot);
  }

  // 아군 봇 4마리 (아군팀 스폰)
  const friendlySpawns = friendlyTeam === 'attack' ? SPAWN_ATTACK : SPAWN_DEFEND;
  for (let i = 0; i < 4; i++) {
    const sp = friendlySpawns[i+1] ? friendlySpawns[i+1].clone() : friendlySpawns[0].clone();
    sp.x += (Math.random()-0.5)*3;
    sp.z += (Math.random()-0.5)*3;
    const bot = new Bot(scene, sp, friendlyTeam, 'vandal');
    bot.setCollidables(collidables);
    bot.setPatrolPoints(generatePatrolPoints(friendlyTeam));
    bots.push(bot);
  }
}

function generatePatrolPoints(team) {
  const aPts = [
    new THREE.Vector3(30,-0,-30), new THREE.Vector3(20,-0,-20),
    new THREE.Vector3(15,-0,-15), new THREE.Vector3(18,-0,-7),
  ];
  const bPts = [
    new THREE.Vector3(-30,0,-30), new THREE.Vector3(-20,0,-20),
    new THREE.Vector3(-15,0,-15), new THREE.Vector3(-18,0,-7),
  ];
  const midPts = [
    new THREE.Vector3(0,0,0), new THREE.Vector3(8,0,-8),
    new THREE.Vector3(-8,0,8), new THREE.Vector3(0,0,18),
  ];
  const arr = team === 'attack' ? [...aPts, ...midPts] : [...bPts, ...midPts];
  return arr.sort(() => Math.random()-0.5).slice(0,4);
}

// ── 구매 메뉴 ──
function openBuyMenuNow() {
  buyMenuOpen = true;
  openBuyMenu(player, (id) => {
    const ok = player.buyWeapon(id);
    if (ok) updateHUD(player, round, scoreA, scoreB, roundTimer, bots);
    return ok;
  });
}

document.addEventListener('keydown', e => {
  if (e.code === 'KeyB' && roundPhase === 'playing' && roundTimer > 20) {
    openBuyMenuNow();
  }
  if (e.code === 'Escape' && buyMenuOpen) {
    buyMenuOpen = false;
    closeBuyMenu();
    renderer.domElement.requestPointerLock();
  }
  if (e.code === 'KeyB' && roundPhase === 'buy') {
    buyMenuOpen = false;
    closeBuyMenu();
    renderer.domElement.requestPointerLock();
  }
});

document.getElementById('buy-close-btn').addEventListener('click', () => {
  buyMenuOpen = false;
  closeBuyMenu();
  renderer.domElement.requestPointerLock();
});

// ── 사격 레이캐스팅 ──
const raycaster = new THREE.Raycaster();

function doShoot() {
  if (!player.tryShoot()) return;

  const W = player.weaponData;
  if (!W) return;

  // 머즐 플래시
  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xffcc44 })
  );
  const dir = player.direction;
  muzzleFlash.position.copy(camera.position).addScaledVector(dir, 0.3);
  muzzleFlash.position.y -= 0.12;
  scene.add(muzzleFlash);
  setTimeout(() => scene.remove(muzzleFlash), 55);

  // 레이캐스트
  const shootDir = player.shootDirection;
  raycaster.set(camera.position, shootDir);
  raycaster.far = W.range;

  if (W.type === 'melee') {
    // 근접 판정
    bots.forEach(b => {
      if (!b.alive) return;
      const dist = b.position.distanceTo(player.position);
      if (dist < W.range) {
        const killed = b.takeDamage(W.damage);
        showHitMarker(killed);
        if (killed) onBotKilled(b);
      }
    });
    return;
  }

  // 봇 히트박스 체크
  const enemyBots = bots.filter(b => b.alive && b.team !== playerTeam);
  let hitBot = null, hitHead = false, hitDist = Infinity;

  for (const bot of enemyBots) {
    const boxes = bot.getBoundingBoxes();
    // 머리 체크 (헤드샷 판정)
    const origin = raycaster.ray.origin;
    const direction = raycaster.ray.direction;
    const headIntersect = raycaster.ray.intersectsBox(boxes.head);
    const bodyIntersect = raycaster.ray.intersectsBox(boxes.body);

    if (headIntersect) {
      const d = origin.distanceTo(bot.position);
      if (d < hitDist) { hitDist = d; hitBot = bot; hitHead = true; }
    } else if (bodyIntersect) {
      const d = origin.distanceTo(bot.position);
      if (d < hitDist) { hitDist = d; hitBot = bot; hitHead = false; }
    }
  }

  if (hitBot) {
    const dmg = hitHead ? W.damage * 2.5 : W.damage;
    const killed = hitBot.takeDamage(dmg, hitHead);
    showHitMarker(killed);
    spawnParticle(hitBot.position.clone().setY(hitHead ? 1.7 : 1.0), 0xff2222, killed ? 6 : 3);

    if (killed) {
      onBotKilled(hitBot);
    }
  } else {
    // 환경 히트 — 탄흔
    const wallHits = raycaster.intersectObjects(scene.children, false);
    if (wallHits.length > 0) {
      spawnParticle(wallHits[0].point, 0xaaaaaa, 2);
    }
  }
}

function onBotKilled(bot) {
  bot.kills; // 봇 킬
  player.kills++;
  const bonus = 300;
  player.money = Math.min(9000, player.money + bonus);
  addKillfeed('YOU', bot.name, player.weaponData?.name || '?', false);
  showKillBonus(bonus, 'KILL');
  showHitMarker(true);
  checkRoundEnd();
}

function onPlayerKilled() {
  addKillfeed('BOT', 'YOU', '?', true);
  checkRoundEnd();
}

// ── 라운드 종료 체크 ──
function checkRoundEnd() {
  const enemyBots = bots.filter(b => b.team !== playerTeam && b.alive);
  const friendlyBots = bots.filter(b => b.team === playerTeam && b.alive);
  const playerAlive = player.alive;

  const attackersDead = playerTeam === 'attack'
    ? !playerAlive && friendlyBots.length === 0
    : enemyBots.length === 0;

  const defendersDead = playerTeam === 'defend'
    ? !playerAlive && friendlyBots.length === 0
    : enemyBots.length === 0;

  if (defendersDead) { // 공격팀 승
    endRound('attack');
  } else if (attackersDead) { // 수비팀 승
    endRound('defend');
  }
}

function endRound(winner) {
  if (roundPhase !== 'playing') return;
  roundPhase = 'roundEnd';

  const playerWon = winner === playerTeam;
  if (winner === 'attack') scoreA++;
  else scoreB++;

  // 라운드 보너스 머니
  const moneyBonus = playerWon ? 3000 : 1900;
  player.money = Math.min(9000, player.money + moneyBonus);

  const color = playerWon ? '#00c8ff' : '#ff4757';
  const title = playerWon ? 'ROUND WIN' : 'ROUND LOST';
  const sub = `${scoreA} : ${scoreB} · +$${moneyBonus}`;
  showRoundBanner(title, sub, color);

  // 게임 종료 체크
  if (scoreA >= WIN_ROUNDS || scoreB >= WIN_ROUNDS || round >= MAX_ROUNDS) {
    setTimeout(() => endGame(), 3000);
  } else {
    setTimeout(() => startRound(), 4000);
  }
}

function endGame() {
  roundPhase = 'gameOver';
  document.exitPointerLock();
  const playerWon = scoreA >= WIN_ROUNDS || (round >= MAX_ROUNDS && scoreA > scoreB);
  const overlay = document.getElementById('overlay');
  overlay.classList.remove('hidden');
  document.getElementById('overlay-title').textContent = playerWon ? 'VICTORY' : 'DEFEAT';
  document.getElementById('overlay-title').style.color = playerWon ? '#00c8ff' : '#ff4757';
  document.getElementById('overlay-sub').textContent = playerWon ? '전투에서 승리했습니다' : '다음에 다시 도전하세요';
  document.getElementById('overlay-stats').innerHTML =
    `스코어 &nbsp; <b>${scoreA} : ${scoreB}</b><br>킬 <b>${player.kills}</b> &nbsp; 데스 <b>${player.deaths}</b>`;
}

// ── 포인터 락 ──
const lockHint = document.getElementById('lock-hint');
renderer.domElement.addEventListener('click', () => {
  if (roundPhase === 'playing' && !buyMenuOpen) {
    renderer.domElement.requestPointerLock();
  }
});
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement) {
    lockHint.classList.add('hidden');
  } else {
    if (roundPhase === 'playing' && !buyMenuOpen) lockHint.classList.remove('hidden');
  }
});

// ── 사격 입력 ──
let mouseDown = false;
document.addEventListener('mousedown', e => {
  if (e.button === 0 && document.pointerLockElement && roundPhase === 'playing' && !buyMenuOpen) {
    mouseDown = true;
  }
});
document.addEventListener('mouseup', e => { if (e.button === 0) mouseDown = false; });

// ── 메인 루프 ──
let lastTime = performance.now();


function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  if (roundPhase === 'menu' || roundPhase === 'gameOver') {
    renderer.render(scene, camera);
    return;
  }

  // 구매 페이즈 타이머
  if (roundPhase === 'buy') {
    roundTimer -= dt;
    if (roundTimer <= 0) {
      roundTimer = 90;
      roundPhase = 'playing';
      if (buyMenuOpen) { buyMenuOpen = false; closeBuyMenu(); }
      renderer.domElement.requestPointerLock();
    }
  }

  // 플레이 페이즈
  if (roundPhase === 'playing') {
    roundTimer -= dt;
    if (roundTimer <= 0) {
      // 시간 종료 → 수비팀 승
      endRound('defend');
    }

    player.update(dt);

    // 사격
    if (mouseDown && document.pointerLockElement) doShoot();

    // 봇 업데이트
    bots.forEach(bot => {
      if (!bot.alive) return;
      // 아군 봇: 적 봇을 타깃으로
      if (bot.team === playerTeam) {
        const enemies = bots.filter(b => b.team !== playerTeam && b.alive);
        if (enemies.length > 0) {
          bot.target = enemies[0];
          bot.state = 'chase';
          bot.update(dt, enemies[0], bots);
        } else {
          bot.update(dt, { alive: false, position: player.position }, bots);
        }
      } else {
        // 적 봇: 플레이어와 아군봇 타깃
        bot.update(dt, player, bots);
        // 아군봇도 공격
        const friendlies = bots.filter(b => b.team === playerTeam && b.alive);
        if (friendlies.length > 0 && Math.random() < 0.01) {
          bot._shoot(friendlies[Math.floor(Math.random()*friendlies.length)]);
        }
      }
    });

    // 플레이어 사망 체크
    if (!player.alive) {
      onPlayerKilled();
    }

    // 라운드 종료 체크 (주기적)
    checkRoundEnd();

    updateParticles(dt);
    updateMinimap(player.position, bots);
    updateHUD(player, round, scoreA, scoreB, roundTimer, bots);
  }

  renderer.render(scene, camera);
}

// ── 시작 버튼 ──
function initGame() {
  scoreA = 0; scoreB = 0; round = 0;
  playerTeam = 'attack';
  player.money = 800;
  player.kills = 0; player.deaths = 0;
  document.getElementById('overlay').classList.add('hidden');
  initMinimap();
  startRound();
}

document.getElementById('overlay-btn').addEventListener('click', initGame);
animate();
