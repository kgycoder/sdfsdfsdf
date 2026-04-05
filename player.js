// player.js
import { WEAPONS, buildViewModel } from './weapons.js';

export class Player {
  constructor(camera, scene) {
    this.camera = camera;
    this.scene = scene;

    // 스탯
    this.hp = 100; this.maxHp = 100;
    this.armor = 0; this.maxArmor = 50;
    this.money = 800; // 시작 머니
    this.kills = 0; this.deaths = 0; this.assists = 0;
    this.alive = true;

    // 이동
    this.vel = new THREE.Vector3();
    this.speed = 7;
    this.height = 1.7;
    this.onGround = false;
    this.gravity = -18;
    this.jumpForce = 5.5;
    this.yaw = 0; this.pitch = 0;
    this.recoilPitch = 0; this.recoilYaw = 0;

    // 무기
    this.weapons = { primary: null, secondary: 'classic', melee: 'knife' };
    this.currentSlot = 'secondary';
    this.viewModel = null;
    this.vmBob = 0; this.vmBobDir = 1;
    this.vmRecoilY = 0; this.vmRecoilZ = 0;

    // 사격
    this.ammo = 0; this.reserveAmmo = 0;
    this.reloading = false;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.firing = false;
    this.spread = 0; // 현재 스프레드 확대값

    // 입력
    this.keys = {};
    this.collidables = [];

    this._equip('classic');
    this._bindInput();
  }

  _bindInput() {
    document.addEventListener('keydown', e => {
      this.keys[e.code] = true;
      if (!this.alive) return;
      if (e.code === 'KeyR') this.startReload();
      if (e.code === 'Digit1') this._switchSlot('primary');
      if (e.code === 'Digit2') this._switchSlot('secondary');
      if (e.code === 'Digit3') this._switchSlot('melee');
    });
    document.addEventListener('keyup', e => { this.keys[e.code] = false; });
    document.addEventListener('mousemove', e => {
      if (!document.pointerLockElement || !this.alive) return;
      this.yaw   -= e.movementX * 0.0018;
      this.pitch -= e.movementY * 0.0018;
      this.pitch = Math.max(-1.3, Math.min(1.3, this.pitch));
    });
    document.addEventListener('mousedown', e => {
      if (e.button === 0) this.firing = true;
    });
    document.addEventListener('mouseup', e => {
      if (e.button === 0) this.firing = false;
    });
  }

  setCollidables(c) { this.collidables = c; }

  get weaponData() {
    const id = this.weapons[this.currentSlot];
    return id ? WEAPONS[id] : null;
  }

  _equip(id) {
    if (!WEAPONS[id] || WEAPONS[id].type === 'armor') return;
    const slot = WEAPONS[id].type === 'rifle' || WEAPONS[id].type === 'smg'
                 || WEAPONS[id].type === 'sniper' || WEAPONS[id].type === 'heavy'
                 ? 'primary'
                 : WEAPONS[id].type === 'pistol' ? 'secondary' : 'melee';
    this.weapons[slot] = id;
    if (this.viewModel) { this.scene.remove(this.viewModel); this.viewModel = null; }
    const W = WEAPONS[id];
    if (W.type !== 'armor') {
      this.ammo = W.magSize;
      this.reserveAmmo = W.reserveAmmo;
      this.currentSlot = slot;
      this._rebuildViewModel();
    }
  }

  _rebuildViewModel() {
    if (this.viewModel) this.scene.remove(this.viewModel);
    const id = this.weapons[this.currentSlot];
    if (!id) return;
    this.viewModel = buildViewModel(this.scene, id);
  }

  _switchSlot(slot) {
    if (!this.weapons[slot]) return;
    if (this.currentSlot === slot) return;
    this.currentSlot = slot;
    const id = this.weapons[slot];
    const W = WEAPONS[id];
    this.ammo = W.magSize;
    this.reserveAmmo = W.reserveAmmo;
    this.reloading = false; this.reloadTimer = 0;
    this._rebuildViewModel();
  }

  buyWeapon(id) {
    const W = WEAPONS[id];
    if (!W || this.money < W.price) return false;
    this.money -= W.price;
    if (W.type === 'armor') {
      this.armor = Math.min(this.maxArmor, this.armor + W.armor);
      return true;
    }
    this._equip(id);
    return true;
  }

  update(dt) {
    if (!this.alive) return;

    // 카메라 회전
    const totalPitch = this.pitch + this.recoilPitch;
    const totalYaw   = this.yaw   + this.recoilYaw;
    this.camera.quaternion.setFromEuler(new THREE.Euler(totalPitch, totalYaw, 0, 'YXZ'));
    this.recoilPitch = THREE.MathUtils.lerp(this.recoilPitch, 0, 10 * dt);
    this.recoilYaw   = THREE.MathUtils.lerp(this.recoilYaw,   0, 10 * dt);

    // 이동
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const rgt = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const mv  = new THREE.Vector3();
    if (this.keys['KeyW']) mv.addScaledVector(fwd, 1);
    if (this.keys['KeyS']) mv.addScaledVector(fwd, -1);
    if (this.keys['KeyA']) mv.addScaledVector(rgt, -1);
    if (this.keys['KeyD']) mv.addScaledVector(rgt, 1);
    const moving = mv.lengthSq() > 0;
    if (moving) mv.normalize();

    this.vel.x = mv.x * this.speed;
    this.vel.z = mv.z * this.speed;
    this.vel.y += this.gravity * dt;
    if (this.onGround && this.keys['Space']) { this.vel.y = this.jumpForce; this.onGround = false; }

    const pos = this.camera.position;
    pos.x += this.vel.x * dt; this._collideAxis('x');
    pos.z += this.vel.z * dt; this._collideAxis('z');
    pos.y += this.vel.y * dt;
    if (pos.y <= this.height) { pos.y = this.height; this.vel.y = 0; this.onGround = true; }
    else this.onGround = false;

    // 스프레드 회복
    const W = this.weaponData;
    if (W) {
      const recoverRate = moving ? 0.5 : 2.0;
      this.spread = Math.max(0, this.spread - recoverRate * dt);
    }

    // 장전 타이머
    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) this._finishReload();
    }

    // 자동사격
    if (this.firing) this.tryShoot();
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);

    // 뷰모델 업데이트
    this._updateViewModel(dt, moving);
  }

  _collideAxis(axis) {
    const pos = this.camera.position;
    const r = 0.38;
    for (const bb of this.collidables) {
      if (pos.x+r>bb.min.x && pos.x-r<bb.max.x &&
          pos.z+r>bb.min.z && pos.z-r<bb.max.z &&
          pos.y>bb.min.y && pos.y-this.height<bb.max.y) {
        if (axis==='x') { pos.x = this.vel.x>0 ? bb.min.x-r : bb.max.x+r; this.vel.x=0; }
        else             { pos.z = this.vel.z>0 ? bb.min.z-r : bb.max.z+r; this.vel.z=0; }
      }
    }
  }

  _updateViewModel(dt, moving) {
    if (!this.viewModel) return;
    const cam = this.camera;

    // 뷰모델을 카메라 로컬로 부착
    const offset = new THREE.Vector3(0, 0, -0.3);
    const worldOffset = offset.clone().applyQuaternion(cam.quaternion);
    this.viewModel.position.copy(cam.position).add(worldOffset);
    this.viewModel.quaternion.copy(cam.quaternion);

    // 걷기 밥
    if (moving && this.onGround) {
      this.vmBob += dt * 8;
    }
    const bobY = Math.sin(this.vmBob) * 0.004;
    const bobX = Math.cos(this.vmBob * 0.5) * 0.003;

    // 반동 뷰모델
    this.vmRecoilY = THREE.MathUtils.lerp(this.vmRecoilY, 0, 12 * dt);
    this.vmRecoilZ = THREE.MathUtils.lerp(this.vmRecoilZ, 0, 12 * dt);

    // 로컬 오프셋 적용
    const localOff = new THREE.Vector3(bobX, bobY + this.vmRecoilY, this.vmRecoilZ);
    const worldOff2 = localOff.applyQuaternion(cam.quaternion);
    this.viewModel.position.add(worldOff2);
  }

  tryShoot() {
    const W = this.weaponData;
    if (!W || this.reloading || this.fireCooldown > 0) return false;
    if (W.type === 'melee') { this._shootMelee(); return true; }
    if (this.ammo <= 0) { this.startReload(); return false; }
    if (!W.auto && this._lastAutoFire) return false;

    this.ammo--;
    this.fireCooldown = 1 / W.fireRate;
    this.spread = Math.min(0.06, this.spread + W.spread);
    this.recoilPitch -= (0.015 + Math.random() * 0.008);
    this.recoilYaw   += (Math.random() - 0.5) * 0.006;
    this.vmRecoilY   += 0.008;
    this.vmRecoilZ   += 0.012;

    // 크로스헤어 스프레드
    const ch = document.getElementById('crosshair');
    ch.classList.add('spread');
    setTimeout(() => ch.classList.remove('spread'), 80);

    return true;
  }

  _shootMelee() {
    this.fireCooldown = 1 / 1.2;
  }

  startReload() {
    const W = this.weaponData;
    if (!W || W.type === 'melee') return;
    if (this.reloading || this.ammo === W.magSize || this.reserveAmmo <= 0) return;
    this.reloading = true;
    this.reloadTimer = W.reloadTime;

    // 장전 바
    const bar = document.getElementById('reload-bar');
    const wrap = document.getElementById('reload-bar-wrap');
    wrap.style.display = 'block';
    bar.style.transition = `width ${W.reloadTime}s linear`;
    bar.style.width = '0';
    setTimeout(() => { bar.style.width = '100%'; }, 20);
  }

  _finishReload() {
    const W = this.weaponData;
    const need = W.magSize - this.ammo;
    const take = Math.min(need, this.reserveAmmo);
    this.ammo += take;
    this.reserveAmmo -= take;
    this.reloading = false;
    document.getElementById('reload-bar-wrap').style.display = 'none';
    document.getElementById('reload-bar').style.width = '0';
    document.getElementById('reload-bar').style.transition = 'none';
  }

  takeDamage(amount, isHeadshot = false) {
    if (!this.alive) return;
    let dmg = amount;
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, dmg * 0.6);
      dmg -= absorbed;
      this.armor = Math.max(0, this.armor - absorbed);
    }
    this.hp = Math.max(0, this.hp - dmg);

    // 피격 이펙트
    const v = document.getElementById('damage-vignette');
    v.style.opacity = '1';
    setTimeout(() => { v.style.opacity = '0'; }, 250);

    if (this.hp <= 0) this.die();
  }

  die() {
    this.alive = false;
    this.deaths++;
    this.firing = false;
    const dead = document.getElementById('dead-overlay');
    dead.classList.add('dead');
  }

  respawn(pos) {
    this.alive = true;
    this.hp = 100;
    this.camera.position.copy(pos);
    this.vel.set(0,0,0);
    document.getElementById('dead-overlay').classList.remove('dead');
    // 장전 리셋
    this.reloading = false; this.reloadTimer = 0;
    this._rebuildViewModel();
  }

  get position() { return this.camera.position; }
  get direction() {
    const d = new THREE.Vector3();
    this.camera.getWorldDirection(d);
    return d;
  }
  get shootDirection() {
    // 스프레드 적용된 방향
    const d = this.direction.clone();
    const sp = this.spread;
    d.x += (Math.random()-0.5) * sp;
    d.y += (Math.random()-0.5) * sp;
    d.z += (Math.random()-0.5) * sp;
    return d.normalize();
  }
}
