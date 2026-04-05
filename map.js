// map.js — 전술 맵 빌더 (Haven 스타일)

export const MAP_BOUNDS = { minX:-48, maxX:48, minZ:-48, maxZ:48 };

export function buildMap(scene) {
  const collidables = [];

  // ── 재질 팔레트 ──
  const M = {
    floor:  mat(0x0d1520, 0.9, 0.05),
    wall:   mat(0x172030, 0.8, 0.2),
    wall2:  mat(0x1a1428, 0.8, 0.2),
    cover:  mat(0x1e2d3d, 0.7, 0.3),
    metal:  mat(0x1a2535, 0.4, 0.8),
    glow:   matEmit(0x00c8ff, 0x00c8ff, 1.2),
    glow2:  matEmit(0xff4757, 0xff4757, 1.0),
    glow3:  matEmit(0xffd700, 0xffd700, 0.8),
    plate:  mat(0x111a24, 0.6, 0.5),
  };

  function mat(c, r=0.8, m=0.1) {
    return new THREE.MeshStandardMaterial({ color:c, roughness:r, metalness:m });
  }
  function matEmit(c, e, i=1) {
    return new THREE.MeshStandardMaterial({ color:c, emissive:e, emissiveIntensity:i, roughness:0.4 });
  }

  function box(w,h,d, x,y,z, mat, collidable=true, castShadow=true) {
    const geo = new THREE.BoxGeometry(w,h,d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y+h/2, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    scene.add(mesh);
    if (collidable) {
      const bb = new THREE.Box3().setFromObject(mesh);
      collidables.push(bb);
    }
    return mesh;
  }

  function cylinder(rt,rb,h, x,y,z, mat, seg=8, collidable=true) {
    const geo = new THREE.CylinderGeometry(rt,rb,h,seg);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y+h/2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    if (collidable) {
      const bb = new THREE.Box3().setFromObject(mesh);
      collidables.push(bb);
    }
    return mesh;
  }

  // ══ 바닥 ══
  const floorGeo = new THREE.PlaneGeometry(100, 100, 40, 40);
  const floorMesh = new THREE.Mesh(floorGeo, M.floor);
  floorMesh.rotation.x = -Math.PI/2;
  floorMesh.receiveShadow = true;
  scene.add(floorMesh);

  // 바닥 그리드 패턴
  const gridMat = matEmit(0x001520, 0x003040, 0.15);
  for (let i=-5;i<=5;i++) for (let j=-5;j<=5;j++) {
    if ((i+j)%2===0) {
      const tile = new THREE.Mesh(new THREE.PlaneGeometry(9.8,9.8), gridMat);
      tile.rotation.x = -Math.PI/2;
      tile.position.set(i*10, 0.005, j*10);
      scene.add(tile);
    }
  }

  // ══ 외벽 ══
  box(100,8,1.5,  0, 0,-50, M.wall); // 북
  box(100,8,1.5,  0, 0, 50, M.wall); // 남
  box(1.5,8,100, -50, 0,  0, M.wall); // 서
  box(1.5,8,100,  50, 0,  0, M.wall); // 동

  // ══ A 사이트 (북동) ══
  // 플랫폼
  box(20,0.6,20, 30, 0, -30, M.plate);
  // 사이트 벽
  box(20,4,0.8,  30, 0, -40, M.wall2);
  box(0.8,4,20,  40, 0, -30, M.wall2);
  box(0.8,4,8,   20, 0, -36, M.wall2);
  // 엄폐물
  box(3,1.8,1,   27, 0.6,-33, M.cover);
  box(1,1.8,3,   34, 0.6,-27, M.cover);
  box(4,1.4,1.5, 30, 0.6,-28, M.metal);
  // 박스 스택
  box(1.5,1,1.5, 25, 0.6,-35, M.cover);
  box(1.5,1,1.5, 25, 1.6,-35, M.cover);
  // 글로우 엑센트
  box(20,0.06,0.06, 30, 0.65,-40, M.glow, false, false);
  box(0.06,0.06,20, 40, 0.65,-30, M.glow, false, false);
  cylinder(0.15,0.15,4, 20,0,-20, M.glow, 8, false);
  cylinder(0.15,0.15,4, 40,0,-20, M.glow, 8, false);

  // A 사이트 스폰 박스
  box(2,2.5,2, 44, 0, -44, M.cover);
  box(1.5,1.5,1.5, 41, 0, -44, M.cover);

  // ══ B 사이트 (북서) ══
  box(20,0.6,20,-30, 0,-30, M.plate);
  box(20,4,0.8, -30, 0,-40, M.wall2);
  box(0.8,4,20, -40, 0,-30, M.wall2);
  box(0.8,4,8,  -20, 0,-36, M.wall2);
  // 엄폐물
  box(3,1.8,1,  -27, 0.6,-33, M.cover);
  box(1,1.8,3,  -34, 0.6,-27, M.cover);
  box(4,1.4,1.5,-30, 0.6,-28, M.metal);
  box(2,2,2,    -28, 0.6,-38, M.cover);
  box(2,0.5,2,  -28, 2.6,-38, M.metal);
  // 글로우
  box(20,0.06,0.06,-30,0.65,-40, M.glow2, false, false);
  box(0.06,0.06,20,-40,0.65,-30, M.glow2, false, false);

  // ══ C 사이트 (남쪽 중앙) ══
  box(18,0.6,14, 0, 0, 36, M.plate);
  box(18,4,0.8,  0, 0, 44, M.wall2);
  box(0.8,4,14,  9, 0, 37, M.wall2);
  box(0.8,4,14, -9, 0, 37, M.wall2);
  // 엄폐물
  box(4,1.8,1,   0, 0.6,33, M.cover);
  box(1,1.8,4,   7, 0.6,39, M.cover);
  box(1,1.8,4,  -7, 0.6,39, M.cover);
  box(2,2,2,     0, 0.6,40, M.metal);
  // 글로우
  box(18,0.06,0.06, 0,0.65,44, M.glow3, false, false);

  // ══ 미드 (중앙 지역) ══
  // 큰 엄폐 박스들
  box(3,2,3,    0, 0,  0, M.metal);
  box(3,2,1,    0, 2,  0, M.cover); // 위에 작은 박스
  box(2,1.6,5, -8, 0,  0, M.cover);
  box(2,1.6,5,  8, 0,  0, M.cover);
  box(5,1.6,2,  0, 0, -8, M.cover);
  box(5,1.6,2,  0, 0,  8, M.cover);

  // 미드 기둥
  cylinder(0.6,0.6,6, -15,0,-15, M.metal);
  cylinder(0.6,0.6,6,  15,0,-15, M.metal);
  cylinder(0.6,0.6,6, -15,0, 15, M.metal);
  cylinder(0.6,0.6,6,  15,0, 15, M.metal);

  // 기둥 글로우 링
  for (const [x,z] of [[-15,-15],[15,-15],[-15,15],[15,15]]) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.7, 0.04, 8, 24),
      M.glow.clone()
    );
    ring.rotation.x = Math.PI/2;
    ring.position.set(x, 2, z);
    scene.add(ring);
  }

  // ══ 통로들 ══
  // A-미드 통로 (동쪽)
  box(0.8,3.5,14, 14,0,-7, M.wall);
  box(0.8,3.5,14, 22,0,-7, M.wall);
  box(8,0.5,14,  18,3.5,-7, M.plate); // 천장
  // 통로 내부 엄폐
  box(1.5,1.5,1, 18,0,-2, M.cover);
  box(1.5,1.5,1, 18,0,-12, M.cover);

  // B-미드 통로 (서쪽)
  box(0.8,3.5,14,-14,0,-7, M.wall);
  box(0.8,3.5,14,-22,0,-7, M.wall);
  box(8,0.5,14, -18,3.5,-7, M.plate);
  box(1.5,1.5,1,-18,0,-2, M.cover);
  box(1.5,1.5,1,-18,0,-12, M.cover);

  // 미드-C 통로 (남쪽)
  box(14,3.5,0.8, 0,0, 14, M.wall);
  box(14,3.5,0.8, 0,0, 22, M.wall);
  box(14,0.5,8,   0,3.5,18, M.plate);
  box(1,1.8,1,  4,0,18, M.cover);
  box(1,1.8,1, -4,0,18, M.cover);

  // ══ 스폰 구역 (공격팀 — 남쪽) ══
  box(30,0.3,12, 0,0,46, M.plate, false);
  box(4,2.5,2, -12,0,46, M.cover);
  box(4,2.5,2,  12,0,46, M.cover);
  box(2,2.5,4,   0,0,48, M.cover);
  // 스폰 라인 글로우
  box(30,0.04,0.04, 0,0.32,41, M.glow2, false, false);

  // ══ 스폰 구역 (수비팀 — 북쪽) ══
  // A 스폰
  box(8,0.3,6,  38,0,-46, M.plate, false);
  box(2,2,2,    35,0,-46, M.cover);
  // B 스폰
  box(8,0.3,6, -38,0,-46, M.plate, false);
  box(2,2,2,   -35,0,-46, M.cover);
  // 스폰 글로우
  box(20,0.04,0.04, 0,0.32,-41, M.glow, false, false);

  // ══ 조명 ══
  const lights = [
    { x:30, z:-30, c:0x00c8ff }, // A사이트
    { x:-30,z:-30, c:0xff4757 }, // B사이트
    { x:0,  z: 36, c:0xffd700 }, // C사이트
    { x:0,  z:  0, c:0xaaccff }, // 미드
    { x:18, z: -7, c:0x5588ff }, // A통로
    { x:-18,z: -7, c:0x5588ff }, // B통로
    { x:0,  z: 18, c:0x5588ff }, // C통로
  ];
  for (const l of lights) {
    const pl = new THREE.PointLight(l.c, 1.2, 28);
    pl.position.set(l.x, 4, l.z);
    pl.castShadow = false;
    scene.add(pl);
  }

  // 환경광
  scene.add(new THREE.AmbientLight(0x101825, 1.0));
  const hemi = new THREE.HemisphereLight(0x1a2840, 0x050a10, 0.6);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0x8ab4d4, 0.8);
  sun.position.set(10, 30, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.far = 150;
  sun.shadow.camera.left = -60;
  sun.shadow.camera.right = 60;
  sun.shadow.camera.top = 60;
  sun.shadow.camera.bottom = -60;
  scene.add(sun);

  return collidables;
}

// 팀별 스폰 위치
export const SPAWN_ATTACK = [
  new THREE.Vector3(-8,1.7,46),
  new THREE.Vector3(-4,1.7,46),
  new THREE.Vector3(0,1.7,46),
  new THREE.Vector3(4,1.7,46),
  new THREE.Vector3(8,1.7,46),
];
export const SPAWN_DEFEND = [
  new THREE.Vector3(38,1.7,-46),
  new THREE.Vector3(40,1.7,-44),
  new THREE.Vector3(-38,1.7,-46),
  new THREE.Vector3(-40,1.7,-44),
  new THREE.Vector3(0,1.7,-44),
];
