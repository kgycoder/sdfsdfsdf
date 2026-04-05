// enemy.js — AI 봇 (사격·순찰·추격 포함)
import { WEAPONS } from './weapons.js';

const BOT_NAMES = ['Viper','Jett','Sage','Omen','Reyna','Killjoy','Cypher','Raze','Phoenix','Breach'];

export class Bot {
  constructor(scene, pos, team, weaponId = 'vandal') {
    this.scene = scene;
    this.team = team; // 'attack' | 'defend'
    this.weaponId = weaponId;
    this.weapon = WEAPONS[weaponId];
    this.name = BOT_NAMES[Math.floor(Math.random()*BOT_NAMES.length)] + '_' + Math.floor(Math.random()*99);

    this.hp = 100; this.maxHp = 100;
    this.armor = Math.random() > 0.5 ? 50 : 0;
    this.alive = true;
    this.kills = 0;

    // AI 상태
    this.state = 'patrol';   // patrol | chase | attack | peek | fallback
    this.target = null;      // 플레이어 또는 봇
    this.lastSeenPos = null;
    this.losTimer = 0;       // Line-of-sight 유지 시간
    this.peekTimer = 0;
    this.fireTimer = 0;
    this.reloadTimer = 0;
    this.ammo = this.weapon.magSize;
    this.reserveAmmo = this.weapon.reserveAmmo;
    this.stateTimer = 0;
    this.accuracy = 0.88 + Math.random() * 0.08; // 88~96% 정확도

    // 이동
    this.vel = new THREE.Vector3();
    this.speed = 4.5 + Math.random() * 1.5;
    this.moveTarget = pos.clone();
    this.patrolPoints = [];
    this.patrolIdx = 0;
    this.collidables = [];

    this._buildMesh(pos);
    this._buildHpBar();
  }

  _buildMesh(pos) {
    const teamColor = this.team === 'attack' ? 0xff3355 : 0x3355ff;
    const dark = this.team === 'attack' ? 0x330011 : 0x001133;

    // 재질
    const bodyMat = new THREE.MeshStandardMaterial({ color: teamColor, roughness: 0.7, emissive: dark, emissiveIntensity: 0.3 });
    const headMat = new THREE.MeshStandardMaterial({ color: teamColor, roughness: 0.5 });
    const eyeMat  = new THREE.MeshStandardMaterial({ color: this.team==='attack'?0xff0000:0x0088ff, emissive: this.team==='attack'?0xff0000:0x0088ff, emissiveIntensity: 3 });
    const gearMat = new THREE.MeshStandardMaterial({ color: 0x1a2030, roughness: 0.4, metalness: 0.6 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xc8a882, roughness: 0.8 });

    this.group = new THREE.Group();

    // 몸통
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.7, 0.35), bodyMat);
    torso.position.y = 1.05;
    torso.castShadow = true;

    // 조끼
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.65, 0.32), gearMat);
    vest.position.y = 1.05;

    // 하체
    const hip = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.4, 0.32), bodyMat);
    hip.position.y = 0.62;

    // 다리
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.6, 0.26), bodyMat);
    legL.position.set(-0.16, 0.22, 0);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.6, 0.26), bodyMat);
    legR.position.set(0.16, 0.22, 0);

    // 머리
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.52, 0.46), headMat);
    head.position.y = 1.65;
    head.castShadow = true;

    // 헬멧
    const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.26, 0.50), gearMat);
    helmet.position.y = 1.82;

    // 눈
    const eyeGeo = new THREE.BoxGeometry(0.1, 0.07, 0.06);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.12, 1.67, 0.23);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.12, 1.67, 0.23);

    // 팔
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.55, 0.22), bodyMat);
    armL.position.set(-0.43, 1.02, 0);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.55, 0.22), bodyMat);
    armR.position.set(0.43, 1.02, 0);

    // 손
    const handL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.2), skinMat);
    handL.position.set(-0.43, 0.68, 0);
    const handR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.2), skinMat);
    handR.position.set(0.43, 0.68, 0);

    // 총기 (간단한 형태)
    const gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.45), gearMat);
    gunBody.position.set(0.43, 0.92, -0.2);
    const gunBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02,0.02,0.3,6), gearMat);
    gunBarrel.rotation.x = Math.PI/2;
    gunBarrel.position.set(0.43, 0.97, -0.42);

    // 머즐 플래시 포지션
    this.muzzlePos = new THREE.Object3D();
    this.muzzlePos.position.set(0.43, 0.97, -0.6);

    this.group.add(torso, vest, hip, legL, legR, head, helmet, eyeL, eyeR,
                   armL, armR, handL, handR, gunBody, gunBarrel, this.muzzlePos);
    this.group.position.copy(pos);
    this.scene.add(this.group);

    this.headBox = new THREE.Box3();
    this.bodyBox = new THREE.Box3();
  }

  _buildHpBar() {
    const canvas = document.createElement('canvas');
    canvas.width = 128; canvas.height = 16;
    this._hbCtx = canvas.getContext('2d');
    this._hbTex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map:this._hbTex, depthTest:false });
    this._hbSprite = new THREE.Sprite(mat);
    this._hbSprite.scale.set(1.4, 0.15, 1);
    this._hbSprite.position.y = 2.2;
    this.group.add(this._hbSprite);
    this._drawHpBar();
  }

  _drawHpBar() {
    const ctx = this._hbCtx;
    ctx.clearRect(0,0,128,16);
    ctx.fillStyle = '#220000';
    ctx.fillRect(0,0,128,16);
    const pct = this.hp / this.maxHp;
    ctx.fillStyle = pct > 0.5 ? (this.team==='attack'?'#ff4757':'#00c8ff') : '#ffaa00';
    ctx.fillRect(2,2,124*pct,12);
    this._hbTex.needsUpdate = true;
  }

  setCollidables(c) { this.collidables = c; }
  setPatrolPoints(pts) { this.patrolPoints = pts; this.patrolIdx = 0; }

  update(dt, playerRef, allBots) {
    if (!this.alive) return;

    // 장전
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const need = this.weapon.magSize - this.ammo;
        const take = Math.min(need, this.reserveAmmo);
        this.ammo += take; this.reserveAmmo -= take;
      }
    }

    this.stateTimer -= dt;
    this.fireTimer = Math.max(0, this.fireTimer - dt);

    // 시야 체크
    const myHead = this.group.position.clone().setY(this.group.position.y + 1.65);
    let canSeePlayer = false;
    let distToPlayer = Infinity;
    if (playerRef.alive) {
      distToPlayer = myHead.distanceTo(playerRef.position);
      canSeePlayer = distToPlayer < 45;
    }

    // 상태 전이
    if (canSeePlayer) {
      this.target = playerRef;
      this.lastSeenPos = playerRef.position.clone();
      this.losTimer = 3.0;
      this.state = distToPlayer < 20 ? 'attack' : 'chase';
    } else if (this.losTimer > 0) {
      this.losTimer -= dt;
      this.state = this.losTimer > 1.5 ? 'chase' : 'patrol';
    } else {
      this.state = 'patrol';
      this.target = null;
    }

    // 상태별 행동
    switch (this.state) {
      case 'attack': this._doAttack(dt, playerRef); break;
      case 'chase':  this._moveTo(this.lastSeenPos || this.group.position, dt); break;
      case 'patrol': this._doPatrol(dt); break;
    }

    // 바닥 고정
    this.group.position.y = 0;
    this._drawHpBar();

    // 바운딩 박스 갱신
    this.headBox.set(
      new THREE.Vector3(this.group.position.x-0.25, 1.4, this.group.position.z-0.23),
      new THREE.Vector3(this.group.position.x+0.25, 1.9, this.group.position.z+0.23)
    );
    this.headBox.translate(this.group.position.clone().setY(0));
    this.bodyBox.set(
      new THREE.Vector3(-0.35, 0, -0.18), new THREE.Vector3(0.35, 1.4, 0.18)
    );
    this.bodyBox.translate(this.group.position);
  }

  _doPatrol(dt) {
    if (this.patrolPoints.length === 0) return;
    const target = this.patrolPoints[this.patrolIdx];
    const dist = this.group.position.distanceTo(target);
    if (dist < 1.5) {
      this.patrolIdx = (this.patrolIdx + 1) % this.patrolPoints.length;
    }
    this._moveTo(target, dt, this.speed * 0.5);
  }

  _doAttack(dt, playerRef) {
    if (!playerRef || !playerRef.alive) return;
    const toPlayer = new THREE.Vector3().subVectors(playerRef.position, this.group.position);
    toPlayer.y = 0;
    const dist = toPlayer.length();

    // 회전
    if (dist > 0.1) {
      this.group.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);
    }

    // 최적 교전거리 유지
    if (dist > 18) {
      this._moveTo(playerRef.position, dt);
    } else if (dist < 6) {
      // 후퇴
      const back = toPlayer.clone().negate().normalize();
      this.group.position.addScaledVector(back, this.speed * dt * 0.7);
    } else {
      // 사이드 스텝
      if (this.stateTimer <= 0) {
        this._strafeDir = Math.random() > 0.5 ? 1 : -1;
        this.stateTimer = 0.5 + Math.random() * 0.8;
      }
      const side = new THREE.Vector3(toPlayer.z, 0, -toPlayer.x).normalize();
      this.group.position.addScaledVector(side, this._strafeDir * this.speed * 0.4 * dt);
      this._resolveCollisions();
    }

    // 사격
    if (this.fireTimer <= 0 && this.ammo > 0 && this.reloadTimer <= 0) {
      this._shoot(playerRef);
    } else if (this.ammo <= 0 && this.reloadTimer <= 0 && this.reserveAmmo > 0) {
      this.reloadTimer = this.weapon.reloadTime;
    }
  }

  _moveTo(target, dt, spd) {
    if (!target) return;
    const dir = new THREE.Vector3().subVectors(target, this.group.position);
    dir.y = 0;
    const dist = dir.length();
    if (dist < 0.5) return;
    dir.normalize();
    this.group.position.addScaledVector(dir, (spd || this.speed) * dt);
    this.group.rotation.y = Math.atan2(dir.x, dir.z);
    this._resolveCollisions();
  }

  _resolveCollisions() {
    const pos = this.group.position;
    const r = 0.45;
    for (const bb of this.collidables) {
      if (pos.x+r>bb.min.x && pos.x-r<bb.max.x &&
          pos.z+r>bb.min.z && pos.z-r<bb.max.z &&
          bb.min.y < 2) {
        const cx = (bb.min.x+bb.max.x)/2, cz = (bb.min.z+bb.max.z)/2;
        const dx = pos.x-cx, dz = pos.z-cz;
        if (Math.abs(dx) > Math.abs(dz)) pos.x = cx + Math.sign(dx)*(r+(bb.max.x-bb.min.x)/2);
        else pos.z = cz + Math.sign(dz)*(r+(bb.max.z-bb.min.z)/2);
      }
    }
  }

  _shoot(target) {
    this.ammo--;
    this.fireTimer = 1 / this.weapon.fireRate;

    // 명중 판정 (정확도 기반)
    const hit = Math.random() < this.accuracy;
    if (hit && target && target.alive) {
      const headshot = Math.random() < 0.12;
      const dmg = headshot ? this.weapon.damage * 2.5 : this.weapon.damage;
      target.takeDamage(dmg, headshot);
    }

    // 머즐 플래시 효과
    this._spawnMuzzleFlash();
  }

  _spawnMuzzleFlash() {
    const flash = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xffaa00 })
    );
    const wp = new THREE.Vector3();
    this.muzzlePos.getWorldPosition(wp);
    flash.position.copy(wp);
    this.scene.add(flash);
    setTimeout(() => this.scene.remove(flash), 50);
  }

  takeDamage(amount, isHeadshot = false) {
    if (!this.alive) return false;
    let dmg = amount;
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, dmg * 0.55);
      dmg -= absorbed;
      this.armor = Math.max(0, this.armor - absorbed);
    }
    this.hp = Math.max(0, this.hp - dmg);

    // 피격 빨개지기
    this.group.children.forEach(c => {
      if (c.material && c.material.emissive) {
        c.material.emissive.setHex(0xff2200);
        setTimeout(() => { if (c.material && c.material.emissive) c.material.emissive.setHex(0x000000); }, 80);
      }
    });

    if (this.hp <= 0) { this.die(); return true; }
    return false;
  }

  die() {
    this.alive = false;
    // 쓰러진 자세
    this.group.rotation.x = Math.PI / 2;
    this.group.position.y = -0.5;
    this._hbSprite.visible = false;
    setTimeout(() => {
      this.group.rotation.x = 0;
      this.group.visible = false;
    }, 3000);
  }

  get position() { return this.group.position; }

  getBoundingBoxes() {
    return { head: this.headBox, body: this.bodyBox };
  }
}
