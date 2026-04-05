// weapons.js — 무기 데이터 + Three.js 뷰모델 생성

export const WEAPONS = {
  knife: {
    id:'knife', name:'Knife', price:0, type:'melee',
    damage:50, fireRate:1.2, reloadTime:0, magSize:1, reserveAmmo:0,
    spread:0, range:2.5, auto:false, icon:'🔪',
    stats:'근접 전용 · 즉사 판정',
  },
  classic: {
    id:'classic', name:'Classic', price:0, type:'pistol',
    damage:26, fireRate:4, reloadTime:1.1, magSize:12, reserveAmmo:36,
    spread:.018, range:60, auto:false, icon:'🔫',
    stats:'기본 지급 권총',
  },
  ghost: {
    id:'ghost', name:'Ghost', price:500, type:'pistol',
    damage:30, fireRate:6.75, reloadTime:1.2, magSize:15, reserveAmmo:45,
    spread:.012, range:80, auto:false, icon:'🔫',
    stats:'소음기 권총 · 정확도 우수',
  },
  shorty: {
    id:'shorty', name:'Shorty', price:200, type:'pistol',
    damage:36, fireRate:3.3, reloadTime:1.5, magSize:2, reserveAmmo:6,
    spread:.06, range:18, auto:false, icon:'🔫',
    stats:'산탄 권총 · 근거리 강력',
  },
  spectre: {
    id:'spectre', name:'Spectre', price:1600, type:'smg',
    damage:26, fireRate:13.33, reloadTime:2.3, magSize:30, reserveAmmo:90,
    spread:.028, range:50, auto:true, icon:'⚡',
    stats:'SMG · 이동사격 유리',
  },
  vandal: {
    id:'vandal', name:'Vandal', price:2900, type:'rifle',
    damage:40, fireRate:9.75, reloadTime:2.5, magSize:25, reserveAmmo:75,
    spread:.01, range:100, auto:true, icon:'🎯',
    stats:'풀오토 소총 · 헤드샷 즉사',
  },
  phantom: {
    id:'phantom', name:'Phantom', price:2900, type:'rifle',
    damage:39, fireRate:11, reloadTime:2.5, magSize:30, reserveAmmo:90,
    spread:.008, range:100, auto:true, icon:'👻',
    stats:'풀오토 소총 · 연사력 우수',
  },
  operator: {
    id:'operator', name:'Operator', price:4700, type:'sniper',
    damage:150, fireRate:0.75, reloadTime:3.7, magSize:5, reserveAmmo:15,
    spread:.001, range:200, auto:false, icon:'🎯',
    stats:'저격소총 · 몸통 즉사',
  },
  odin: {
    id:'odin', name:'Odin', price:3200, type:'heavy',
    damage:38, fireRate:12, reloadTime:5.0, magSize:100, reserveAmmo:100,
    spread:.025, range:80, auto:true, icon:'⚙️',
    stats:'LMG · 100발 탄창',
  },
  guardian: {
    id:'guardian', name:'Guardian', price:2250, type:'rifle',
    damage:65, fireRate:5.25, reloadTime:2.8, magSize:12, reserveAmmo:36,
    spread:.005, range:120, auto:false, icon:'🛡️',
    stats:'반자동 소총 · 정확도 최고',
  },
  // armor
  lightArmor: {
    id:'lightArmor', name:'Light Shield', price:400, type:'armor',
    armor:25, icon:'🛡️', stats:'경갑옷 25HP',
  },
  heavyArmor: {
    id:'heavyArmor', name:'Heavy Shield', price:1000, type:'armor',
    armor:50, icon:'🛡️', stats:'중갑옷 50HP',
  },
};

// ── 뷰모델 빌더 (Three.js primitives) ──
export function buildViewModel(scene, weaponId) {
  const group = new THREE.Group();

  // 손/팔 기반
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc8a882, roughness: 0.8 });
  const gunMat  = new THREE.MeshStandardMaterial({ color: 0x1a2030, roughness: 0.4, metalness: 0.7 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x00c8ff, emissive: 0x00c8ff, emissiveIntensity: 0.6 });

  // 오른손 팔뚝
  const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.22), skinMat);
  forearm.position.set(0.14, -0.14, -0.18);
  group.add(forearm);

  // 손
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.055, 0.09), skinMat);
  hand.position.set(0.14, -0.14, -0.07);
  group.add(hand);

  const W = WEAPONS[weaponId] || WEAPONS.classic;

  if (W.type === 'melee') {
    // 칼
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.14, 0.008), new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 1, roughness: 0.1 }));
    blade.position.set(0.12, -0.05, -0.12);
    blade.rotation.z = -0.3;
    group.add(blade);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.06, 0.018), gunMat);
    handle.position.set(0.12, -0.13, -0.12);
    handle.rotation.z = -0.3;
    group.add(handle);
  } else {
    // 총몸
    let bodyW = 0.045, bodyH = 0.06, bodyL = 0.38;
    if (W.type === 'pistol')  { bodyW=0.04; bodyH=0.055; bodyL=0.22; }
    if (W.type === 'sniper')  { bodyL=0.55; bodyH=0.05; }
    if (W.type === 'heavy')   { bodyL=0.48; bodyH=0.07; bodyW=0.06; }

    const body = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, bodyL), gunMat);
    body.position.set(0.09, -0.12, -0.18);
    group.add(body);

    // 총신
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, bodyL * 0.6, 8), gunMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0.09, -0.10, -0.28);
    group.add(barrel);

    // 탄창
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.07, 0.04), gunMat);
    mag.position.set(0.09, -0.175, -0.16);
    group.add(mag);

    // 가늠쇠
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.012, 0.01), accentMat);
    sight.position.set(0.09, -0.09, -0.26);
    group.add(sight);

    // 악센트 선
    const strip = new THREE.Mesh(new THREE.BoxGeometry(bodyW + 0.002, 0.006, bodyL), accentMat);
    strip.material = strip.material.clone();
    strip.material.emissiveIntensity = 0.3;
    strip.position.copy(body.position);
    strip.position.y -= 0.028;
    group.add(strip);

    // 스나이퍼 스코프
    if (W.type === 'sniper') {
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.18, 8), gunMat);
      scope.rotation.x = Math.PI / 2;
      scope.position.set(0.09, -0.095, -0.22);
      group.add(scope);
    }

    // 소음기
    if (weaponId === 'ghost' || weaponId === 'phantom') {
      const sil = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.08, 8), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 }));
      sil.rotation.x = Math.PI / 2;
      sil.position.set(0.09, -0.10, -0.43);
      group.add(sil);
    }
  }

  scene.add(group);
  return group;
}
