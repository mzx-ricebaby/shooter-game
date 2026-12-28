/* SHOOTER ARENA - 浏览器 3D 竞技射击
 * 依赖：vendor/three.min.js (three.js r149, UMD)
 */
(function () {
  'use strict';

  if (!window.THREE) {
    document.body.innerHTML = '<div style="color:#fff;padding:40px;font-family:sans-serif">three.js 加载失败，请检查 vendor/three.min.js 是否存在。</div>';
    return;
  }
  var THREE = window.THREE;

  // ============================================================
  // 基础工具
  // ============================================================
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function lerpAngle(a, b, t) {
    var d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  }
  function turnToward(cur, target, maxStep) {
    var d = ((target - cur + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (d < -Math.PI) d += Math.PI * 2;
    if (Math.abs(d) <= maxStep) return target;
    return cur + Math.sign(d) * maxStep;
  }
  function smooth01(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function seg(p, a, b) { return clamp((p - a) / (b - a), 0, 1); }
  function easeInQuad(t) { return t * t; }

  // ============================================================
  // 常量 / 地图
  // ============================================================
  var ARENA_HALF = 30;      // 场地半边长（60 x 60）
  var WALL_H = 6;
  var PLAYER_RADIUS = 0.45;
  var EYE_HEIGHT = 1.7;
  var PLAYER_TARGET_KILLS = 50;
  var BOT_TARGET_KILLS = 15;
  var RESPAWN_SPEED_MUL = 3;
  var MATCH_TIME = 300;     // 秒（5 分钟）
  var BOT_TURN_RATE = Math.PI / 2; // 游走转向速度：180°/2 秒 = 90°/秒（弧度/秒）
  var BOT_COMBAT_TURN_RATE = Math.PI * 2; // 交火转向速度（玩家在正面 60° 内时）：360°/秒（弧度/秒）
  // 敌方开火条件：目标需在正面 ±60° 范围内才会被发现/转向；转向对准（正对玩家）后才能开火
  var BOT_FIRE_HALF_ANGLE = Math.PI / 3;
  var BOT_FIRE_FRONT_COS = Math.cos(BOT_FIRE_HALF_ANGLE);
  // 脚步声：敌方看不到 60° 外的玩家，但能听到脚步声并以 30°/秒 转向声源
  var BOT_HEAR_RATE = Math.PI / 6; // 30°/秒
  var BOT_HEAR_RANGE = 30;         // 可听到脚步声的距离
  var PLAYER_SPEED = 8.8;            // 玩家基础移动速度上限
  var PLAYER_SNEAK_SPEED_MUL = 0.45; // 静步速度：降低 55%
  var PLAYER_STEP_NOISE_TIME = 0.5;  // 每次脚步声可被听到的持续时间（秒）
  var BOT_COUNT = 5;
  var BASE_FOV = 78;        // 基础垂直视野

  var SPAWNS = [
    [24, 24], [-24, 24], [24, -24], [-24, -24],
    [0, 25], [0, -25], [25, 0], [-25, 0],
    [14, 24], [-14, -24], [24, -14], [-24, 14]
  ];

  // 掩体
  var CRATES = [
    { x: 0, z: 0, w: 4, d: 4, h: 2.4 },
    { x: -12, z: -10, w: 3, d: 3, h: 2.4 },
    { x: 12, z: -10, w: 3, d: 3, h: 2.4 },
    { x: -12, z: 10, w: 3, d: 3, h: 2.4 },
    { x: 12, z: 10, w: 3, d: 3, h: 2.4 },
    { x: -20, z: 0, w: 2, d: 8, h: 3.2 },
    { x: 20, z: 0, w: 2, d: 8, h: 3.2 },
    { x: 0, z: -18, w: 10, d: 2, h: 2.2 },
    { x: 0, z: 18, w: 10, d: 2, h: 2.2 },
    { x: -18, z: -18, w: 4, d: 4, h: 3.4 },
    { x: 18, z: -18, w: 4, d: 4, h: 3.4 },
    { x: -18, z: 18, w: 4, d: 4, h: 3.4 },
    { x: 18, z: 18, w: 4, d: 4, h: 3.4 },
    { x: 6, z: -6, w: 2, d: 2, h: 1.4 },
    { x: -6, z: 6, w: 2, d: 2, h: 1.4 },
    { x: -7, z: -7, w: 1.2, d: 1.2, h: 4 },
    { x: 7, z: 7, w: 1.2, d: 1.2, h: 4 }
  ];

  var WALL_BOXES = [
    { x: -(ARENA_HALF + 0.5), z: 0, w: 1, d: ARENA_HALF * 2 + 2 },
    { x: (ARENA_HALF + 0.5), z: 0, w: 1, d: ARENA_HALF * 2 + 2 },
    { x: 0, z: -(ARENA_HALF + 0.5), w: ARENA_HALF * 2 + 2, d: 1 },
    { x: 0, z: (ARENA_HALF + 0.5), w: ARENA_HALF * 2 + 2, d: 1 }
  ];

  // 碰撞 AABB 列表（XZ 平面）
  var colliders = [];
  WALL_BOXES.concat(CRATES).forEach(function (b) {
    colliders.push({
      minX: b.x - b.w / 2, maxX: b.x + b.w / 2,
      minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2
    });
  });

  // 武器
  var WEAPONS = [
    {
      id: 'rifle', name: '突击步枪', auto: true, rate: 0.105,
      damage: 18, spread: 0.011, moveSpread: 0.06, pellets: 1,
      magSize: 30, reloadTime: 1.6, range: 90, kick: 0.011,
      aimZoom: 1.25, aimSpread: 0.5, aimSpeed: 0.6, adsRate: 11
    },
    {
      id: 'shotgun', name: '霰弹枪', auto: false, rate: 0.85,
      damage: 11, spread: 0.085, moveSpread: 0.075, pellets: 8,
      magSize: 6, reloadTime: 2.1, range: 30, kick: 0.05,
      aimZoom: 1.25, aimSpread: 0.72, aimSpeed: 0.68, adsRate: 11
    },
    {
      id: 'sniper', name: '狙击枪', auto: false, rate: 1.85,
      damage: 150, spread: 0.002, moveSpread: 0.08, pellets: 1,
      magSize: 5, reloadTime: 2.5, range: 150, kick: 0.085,
      aimZoom: 5, aimSpread: 0.06, aimSpeed: 0.45, adsRate: 8
    }
  ];

  // 狙击枪拉栓节奏（秒，自开火起算；音效与枪机动画共用）
  var SNIPER_BOLT = {
    tiltIn: 0.4, backStart: 0.48, backEnd: 0.8,
    fwdStart: 1.05, fwdEnd: 1.35, tiltOut: 1.12, done: 1.55
  };

  // 爆头伤害：步枪近距离 160 / 中远距离 140（以 20m 为分界），其他武器爆头 ×1.5
  var HEADSHOT = {
    rifleNear: 160, rifleFar: 140, rifleNearDist: 20, otherMul: 1.5
  };

  // 护甲与血包
  var ARMOR_MAX = 50;
  var MEDKIT_MAX_DURABILITY = 500;
  var MEDKIT_HEAL_DELAY = 3;
  var MEDKIT_HEAL_RATE = 30;
  var MEDKIT_RADIUS = 1.8;
  var MEDKIT_RESPAWN_TIME = 20;

  // 开镜放大倍率 → 垂直 FOV（相对基础视野换算）
  function fovForZoom(zoom) {
    return 2 * Math.atan(Math.tan(BASE_FOV * Math.PI / 360) / zoom) * 180 / Math.PI;
  }
  WEAPONS.forEach(function (w) { w.aimFov = fovForZoom(w.aimZoom); });

  var BOT_DEFS = [
    { name: '暗影', color: 0xff5470 },
    { name: '毒蛇', color: 0x9dff4d },
    { name: '烈焰', color: 0xffa02e },
    { name: '极光', color: 0x4dd2ff },
    { name: '幽魂', color: 0xc07dff }
  ];

  // 难度等级（依次递增）：影响机器人的命中率、伤害、射速、移速、反应与交战距离
  // 基准值（dmg/spread/acc/fire/speed/turn = 1）对应 High 等级
  var DIFFICULTIES = [
    { id: 'low', label: 'Low', desc: '轻松热身：反应稍慢，但已会主动压迫',
      dmgMul: 0.95, accMul: 0.95, spreadMul: 1.05, fireMul: 1.02, burstMul: 1.15, speedMul: 1.0, turnMul: 1.0, range: 32, react: 0.38 },
    { id: 'mid', label: 'Mid', desc: '普通难度：交火更积极',
      dmgMul: 1.2, accMul: 1.1, spreadMul: 0.8, fireMul: 0.82, burstMul: 1.25, speedMul: 1.1, turnMul: 1.0, range: 38, react: 0.26 },
    { id: 'high', label: 'High', desc: '标准难度：强化后的默认强度',
      dmgMul: 1.5, accMul: 1.25, spreadMul: 0.64, fireMul: 0.68, burstMul: 1.4, speedMul: 1.18, turnMul: 1.0, range: 43, react: 0.15 },
    { id: 'xhigh', label: 'Xhigh', desc: '高难度：更准、更快、更痛',
      dmgMul: 1.85, accMul: 1.38, spreadMul: 0.48, fireMul: 0.55, burstMul: 1.55, speedMul: 1.28, turnMul: 1.0, range: 48, react: 0.07 },
    { id: 'max', label: 'Max', desc: '极限挑战：枪法凶悍、反应极快',
      dmgMul: 2.3, accMul: 1.55, spreadMul: 0.34, fireMul: 0.42, burstMul: 1.8, speedMul: 1.4, turnMul: 1.0, range: 54, react: 0.02 }
  ];

  var WORLD_UP = new THREE.Vector3(0, 1, 0);

  // ============================================================
  // 渲染器 / 场景 / 相机
  // ============================================================
  var canvas = document.getElementById('game');
  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    document.body.innerHTML = '<div style="color:#fff;padding:40px;font-family:sans-serif">当前浏览器不支持 WebGL，无法运行游戏。</div>';
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070d);
  scene.fog = new THREE.Fog(0x05070d, 46, 110);

  var camera = new THREE.PerspectiveCamera(BASE_FOV, window.innerWidth / window.innerHeight, 0.05, 260);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // 灯光
  scene.add(new THREE.HemisphereLight(0x9dc4ff, 0x151a28, 1.05));
  var sun = new THREE.DirectionalLight(0xfff0d8, 1.35);
  sun.position.set(22, 38, 14);
  scene.add(sun);
  var centerGlow = new THREE.PointLight(0x2dd9ff, 1.2, 46, 2);
  centerGlow.position.set(0, 9, 0);
  scene.add(centerGlow);

  // ============================================================
  // 贴图工厂
  // ============================================================
  var maxAniso = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1;

  function makeTex(w, h, draw, repX, repY) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var g = c.getContext('2d');
    draw(g, w, h);
    var t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    if (repX) t.repeat.set(repX, repY || repX);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = maxAniso;
    return t;
  }

  // 地面网格
  var floorTex = makeTex(256, 256, function (g, w, h) {
    g.fillStyle = '#0a0f1b';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#0d1424';
    g.fillRect(0, 0, w / 2, h / 2);
    g.fillRect(w / 2, h / 2, w / 2, h / 2);
    g.strokeStyle = '#1d2c49';
    g.lineWidth = 5;
    g.strokeRect(2.5, 2.5, w - 5, h - 5);
    g.strokeStyle = '#15213a';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(w / 2, 0); g.lineTo(w / 2, h);
    g.moveTo(0, h / 2); g.lineTo(w, h / 2);
    g.stroke();
    g.fillStyle = 'rgba(45,217,255,0.25)';
    g.fillRect(w / 2 - 3, h / 2 - 3, 6, 6);
  }, 30, 30);

  var crateTexBase = function (g, w, h) {
    g.fillStyle = '#222b3d';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#28334a';
    g.fillRect(10, 10, w - 20, h - 20);
    g.strokeStyle = '#3c4d6e';
    g.lineWidth = 4;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.strokeStyle = '#161d2c';
    g.lineWidth = 3;
    g.strokeRect(20, 20, w - 40, h - 40);
    // 斜向警示条
    g.save();
    g.beginPath();
    g.rect(w - 74, h - 30, 54, 14);
    g.clip();
    for (var i = -20; i < 80; i += 12) {
      g.fillStyle = i % 24 === 0 ? '#ffb547' : '#1a2131';
      g.beginPath();
      g.moveTo(w - 74 + i, h - 30);
      g.lineTo(w - 74 + i + 8, h - 30);
      g.lineTo(w - 74 + i - 4, h - 16);
      g.lineTo(w - 74 + i - 12, h - 16);
      g.closePath();
      g.fill();
    }
    g.restore();
    // 铆钉
    g.fillStyle = '#4c6088';
    [[20, 20], [w - 20, 20], [20, h - 20], [w - 20, h - 20]].forEach(function (p) {
      g.beginPath();
      g.arc(p[0], p[1], 4, 0, Math.PI * 2);
      g.fill();
    });
  };

  // ============================================================
  // 世界搭建
  // ============================================================
  var worldTargets = []; // 用于射线检测的实体

  var floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.94, metalness: 0.12, color: 0xffffff });
  var floor = new THREE.Mesh(new THREE.PlaneGeometry(ARENA_HALF * 2 + 2, ARENA_HALF * 2 + 2), floorMat);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  worldTargets.push(floor);

  // 边界墙
  var wallMat = new THREE.MeshStandardMaterial({
    map: makeTex(128, 128, function (g, w, h) {
      g.fillStyle = '#10182a';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#1c2c4a';
      g.lineWidth = 4;
      g.strokeRect(4, 4, w - 8, h - 8);
      g.strokeStyle = '#0c1322';
      g.lineWidth = 2;
      g.strokeRect(14, 14, w - 28, h - 28);
    }, 12, 2),
    roughness: 0.85,
    metalness: 0.25
  });

  WALL_BOXES.forEach(function (b) {
    var geo = new THREE.BoxGeometry(b.w, WALL_H, b.d);
    var m = new THREE.Mesh(geo, wallMat);
    m.position.set(b.x, WALL_H / 2, b.z);
    scene.add(m);
    worldTargets.push(m);
  });

  // 墙体顶部霓虹灯带
  var neonMat = new THREE.MeshBasicMaterial({ color: 0x2dd9ff });
  var neonMatWarm = new THREE.MeshBasicMaterial({ color: 0xffb547 });
  function addNeon(x, y, z, w, h, d, mat) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    scene.add(m);
    return m;
  }
  addNeon(0, WALL_H - 0.3, -ARENA_HALF + 0.03, ARENA_HALF * 2, 0.12, 0.08, neonMat);
  addNeon(0, WALL_H - 0.3, ARENA_HALF - 0.03, ARENA_HALF * 2, 0.12, 0.08, neonMat);
  addNeon(-ARENA_HALF + 0.03, WALL_H - 0.3, 0, 0.08, 0.12, ARENA_HALF * 2, neonMat);
  addNeon(ARENA_HALF - 0.03, WALL_H - 0.3, 0, 0.08, 0.12, ARENA_HALF * 2, neonMat);
  addNeon(0, 0.1, -ARENA_HALF + 0.02, ARENA_HALF * 2, 0.1, 0.05, neonMatWarm);
  addNeon(0, 0.1, ARENA_HALF - 0.02, ARENA_HALF * 2, 0.1, 0.05, neonMatWarm);

  // 掩体
  var crateMats = {};
  function getCrateMat(w, h) {
    var key = w + '_' + h;
    if (!crateMats[key]) {
      var tex = makeTex(256, 256, crateTexBase, w / 2.6, h / 2.6);
      crateMats[key] = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72, metalness: 0.3 });
    }
    return crateMats[key];
  }
  var edgeMat = new THREE.LineBasicMaterial({ color: 0x4f6894, transparent: true, opacity: 0.55 });
  CRATES.forEach(function (c) {
    var geo = new THREE.BoxGeometry(c.w, c.h, c.d);
    var m = new THREE.Mesh(geo, getCrateMat(c.w, c.h));
    m.position.set(c.x, c.h / 2, c.z);
    scene.add(m);
    worldTargets.push(m);

    var edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
    edges.position.copy(m.position);
    scene.add(edges);

    if (c.h >= 3 && c.w <= 2) {
      // 高柱：加一条暖色灯带
      addNeon(c.x, c.h - 0.35, c.z, c.w + 0.04, 0.08, c.d + 0.04, neonMatWarm);
    }
  });

  // ============================================================
  // 血包（5 个刷新点：地图四角 + 中心区域；红色圆盘标记，500 耐久，3 秒准备后每秒回复 30 血）
  // ============================================================
  var MEDKIT_SPOTS = [
    [-26, 26], [26, 26], [-26, -26], [26, -26], [0, 6]
  ];
  var medkits = [];
  var medkitBoxMat = new THREE.MeshStandardMaterial({
    color: 0x1b6b4c, emissive: 0x0b3a29, roughness: 0.5, metalness: 0.3
  });
  var medkitCrossMat = new THREE.MeshBasicMaterial({ color: 0x7dffb0 });
  var medkitDiscMat = new THREE.MeshBasicMaterial({
    color: 0xff3b5c, transparent: true, opacity: 0.5,
    side: THREE.DoubleSide, depthWrite: false
  });

  function createMedkit(x, z) {
    var group = new THREE.Group();

    // 红色圆盘：标记血包刷新点，血包耗尽后圆盘仍保留
    var disc = new THREE.Mesh(new THREE.CircleGeometry(1.15, 40), medkitDiscMat.clone());
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.025;
    group.add(disc);

    // 血包模型：刷新时出现在圆盘上，耗尽后隐藏
    var model = new THREE.Group();
    var box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.9), medkitBoxMat);
    box.position.y = 0.30;
    model.add(box);

    var crossV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.04), medkitCrossMat);
    crossV.position.set(0, 0.31, 0.47);
    model.add(crossV);
    var crossH = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.04), medkitCrossMat);
    crossH.position.set(0, 0.31, 0.47);
    model.add(crossH);
    var topV = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.42), medkitCrossMat);
    topV.position.set(0, 0.585, 0);
    model.add(topV);
    var topH = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.12), medkitCrossMat);
    topH.position.set(0, 0.585, 0);
    model.add(topH);
    group.add(model);

    group.position.set(x, 0, z);
    scene.add(group);
    var medkit = {
      pos: new THREE.Vector3(x, 0, z),
      group: group,
      model: model,
      disc: disc,
      durability: MEDKIT_MAX_DURABILITY,
      maxDurability: MEDKIT_MAX_DURABILITY,
      active: true,
      chargeT: 0,
      respawnT: 0
    };
    medkits.push(medkit);
    return medkit;
  }
  MEDKIT_SPOTS.forEach(function (sp) { createMedkit(sp[0], sp[1]); });

  function resetMedkits() {
    for (var i = 0; i < medkits.length; i++) {
      var m = medkits[i];
      m.durability = m.maxDurability;
      m.active = true;
      m.chargeT = 0;
      m.respawnT = 0;
      m.group.visible = true;
      m.model.visible = true;
      m.disc.visible = true;
    }
  }

  function updateHealHint(text) {
    if (hudCache.healHint === text) return;
    hudCache.healHint = text;
    ui.healHint.textContent = text;
    ui.healHint.classList.toggle('hidden', !text);
  }

  function updateMedkits(dt) {
    var hint = '';
    for (var i = 0; i < medkits.length; i++) {
      var m = medkits[i];
      if (!m.active) {
        m.respawnT -= dt;
        if (m.respawnT <= 0) {
          m.durability = m.maxDurability;
          m.active = true;
          m.chargeT = 0;
          m.group.visible = true;
          m.disc.visible = true;
          m.model.visible = true;
        } else {
          m.disc.visible = true;
          m.model.visible = false;
          continue;
        }
      }
      m.disc.material.opacity = 0.42 + 0.16 * Math.sin(game.clockTime * 4 + i);
      var dx = player.pos.x - m.pos.x;
      var dz = player.pos.z - m.pos.z;
      var inRange = player.alive && Math.hypot(dx, dz) <= MEDKIT_RADIUS;
      if (inRange && player.hp < player.maxHp && m.durability > 0) {
        m.chargeT += dt;
        if (m.chargeT >= MEDKIT_HEAL_DELAY) {
          var heal = Math.min(MEDKIT_HEAL_RATE * dt, player.maxHp - player.hp, m.durability);
          player.hp += heal;
          m.durability -= heal;
          if (heal > 0) {
            hint = '血包治疗中 +30/秒 · 耐久 ' + Math.ceil(m.durability);
          }
          if (m.durability <= 0.001) {
            m.durability = 0;
            m.active = false;
            m.chargeT = 0;
            m.respawnT = MEDKIT_RESPAWN_TIME;
            m.model.visible = false;
            m.disc.visible = true;
            hint = '';
          }
        } else {
          hint = '血包准备中 ' + Math.max(0, MEDKIT_HEAL_DELAY - m.chargeT).toFixed(1) + ' 秒';
        }
      } else {
        m.chargeT = 0;
      }
    }
    updateHealHint(hint);
  }

  // ============================================================
  // 音效（WebAudio 合成，无外部资源）
  // ============================================================
  var AudioSys = (function () {
    var ctx = null, master = null, noiseBuf = null, muted = false;

    function ensure() {
      if (ctx) return true;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.5;
        master.connect(ctx.destination);
        var len = Math.floor(ctx.sampleRate * 1);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        var d = noiseBuf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        return true;
      } catch (e) {
        ctx = null;
        return false;
      }
    }

    function resume() {
      if (ensure() && ctx.state === 'suspended') {
        ctx.resume();
      }
    }

    function noise(o) {
      if (!ctx || muted) return;
      var t = ctx.currentTime + (o.delay || 0);
      var dur = o.dur || 0.12;
      var src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      var f = ctx.createBiquadFilter();
      f.type = o.type || 'lowpass';
      f.frequency.value = o.freq || 1000;
      f.Q.value = o.q || 1;
      var g = ctx.createGain();
      g.gain.setValueAtTime(o.vol || 0.4, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t); src.stop(t + dur + 0.03);
    }

    function tone(o) {
      if (!ctx || muted) return;
      var t = ctx.currentTime + (o.delay || 0);
      var dur = o.dur || 0.1;
      var osc = ctx.createOscillator();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(o.f0 || 440, t);
      if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f1), t + dur);
      var g = ctx.createGain();
      g.gain.setValueAtTime(o.vol || 0.2, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      osc.connect(g); g.connect(master);
      osc.start(t); osc.stop(t + dur + 0.03);
    }

    return {
      resume: resume,
      toggleMute: function () { muted = !muted; return muted; },
      isMuted: function () { return muted; },
      shoot: function (kind) {
        if (!ensure() || muted) return;
        if (kind === 'rifle') {
          noise({ dur: 0.09, vol: 0.42, type: 'bandpass', freq: 1700, q: 0.8 });
          tone({ f0: 180, f1: 60, dur: 0.09, vol: 0.42, type: 'triangle' });
        } else if (kind === 'shotgun') {
          noise({ dur: 0.3, vol: 0.8, type: 'lowpass', freq: 1000, q: 0.6 });
          tone({ f0: 120, f1: 40, dur: 0.22, vol: 0.55, type: 'triangle' });
        } else {
          // 狙击枪：低频轰鸣 + 爆裂瞬态 + 长尾音（类似「冥驹」的沉重手感）
          noise({ dur: 0.55, vol: 0.9, type: 'lowpass', freq: 650, q: 0.7 });
          noise({ dur: 0.07, vol: 0.8, type: 'bandpass', freq: 2400, q: 0.6 });
          noise({ dur: 0.85, vol: 0.28, type: 'lowpass', freq: 260, q: 0.5, delay: 0.03 });
          tone({ f0: 110, f1: 28, dur: 0.6, vol: 0.85, type: 'sine' });
          tone({ f0: 62, f1: 24, dur: 0.45, vol: 0.5, type: 'triangle' });
          tone({ f0: 1000, f1: 220, dur: 0.07, vol: 0.22, type: 'square' });
          // 拉栓音效：解锁 → 后拉 → 前推（与 SNIPER_BOLT 动画节奏同步）
          noise({ dur: 0.05, vol: 0.24, type: 'bandpass', freq: 1100, q: 1.5, delay: SNIPER_BOLT.tiltIn + 0.02 });
          noise({ dur: 0.07, vol: 0.34, type: 'bandpass', freq: 760, q: 1.3, delay: SNIPER_BOLT.backEnd });
          tone({ f0: 200, f1: 120, dur: 0.07, vol: 0.14, type: 'triangle', delay: SNIPER_BOLT.backEnd });
          noise({ dur: 0.06, vol: 0.36, type: 'bandpass', freq: 1000, q: 1.3, delay: SNIPER_BOLT.fwdEnd });
          tone({ f0: 150, f1: 95, dur: 0.08, vol: 0.16, type: 'triangle', delay: SNIPER_BOLT.fwdEnd });
        }
      },
      botShoot: function (dist) {
        if (!ensure() || muted) return;
        var v = clamp(0.32 * (1 - dist / 48), 0.02, 0.32);
        noise({ dur: 0.08, vol: v, type: 'bandpass', freq: 1300, q: 0.9 });
        tone({ f0: 150, f1: 60, dur: 0.08, vol: v * 0.7, type: 'triangle' });
      },
      hit: function () {
        if (!ensure() || muted) return;
        tone({ f0: 950, f1: 1350, dur: 0.045, vol: 0.16, type: 'triangle' });
      },
      kill: function () {
        if (!ensure() || muted) return;
        tone({ f0: 880, dur: 0.09, vol: 0.2, type: 'triangle' });
        tone({ f0: 1320, dur: 0.15, vol: 0.2, type: 'triangle', delay: 0.09 });
      },
      hurt: function () {
        if (!ensure() || muted) return;
        noise({ dur: 0.12, vol: 0.5, type: 'lowpass', freq: 320 });
        tone({ f0: 190, f1: 70, dur: 0.16, vol: 0.35, type: 'sine' });
      },
      empty: function () {
        if (!ensure() || muted) return;
        noise({ dur: 0.03, vol: 0.22, type: 'highpass', freq: 2200 });
      },
      reload: function () {
        if (!ensure() || muted) return;
        noise({ dur: 0.04, vol: 0.2, type: 'bandpass', freq: 1500, q: 1.5 });
        noise({ dur: 0.05, vol: 0.22, type: 'bandpass', freq: 1000, q: 1.5, delay: 0.28 });
        noise({ dur: 0.04, vol: 0.2, type: 'bandpass', freq: 1800, q: 1.5, delay: 0.6 });
      },
      reloadDone: function () {
        if (!ensure() || muted) return;
        noise({ dur: 0.05, vol: 0.24, type: 'bandpass', freq: 2000, q: 1.4 });
        tone({ f0: 700, f1: 900, dur: 0.05, vol: 0.1, type: 'square' });
      },
      step: function () {
        if (!ensure() || muted) return;
        noise({ dur: 0.05, vol: 0.1, type: 'lowpass', freq: 420 });
      },
      switchWeapon: function () {
        if (!ensure() || muted) return;
        noise({ dur: 0.04, vol: 0.18, type: 'bandpass', freq: 1600, q: 1.2 });
      },
      jump: function () {
        if (!ensure() || muted) return;
        noise({ dur: 0.08, vol: 0.12, type: 'lowpass', freq: 500 });
      }
    };
  })();

  // ============================================================
  // 玩家 / 武器状态
  // ============================================================
  var player = {
    pos: new THREE.Vector3(0, 0, 25),
    vel: new THREE.Vector3(),
    yaw: 0,
    pitch: 0,
    hp: 100,
    maxHp: 100,
    armor: ARMOR_MAX,
    maxArmor: ARMOR_MAX,
    onGround: true,
    alive: true,
    kills: 0,
    deaths: 0,
    respawnT: 0,
    deathBy: '',
    respawnProtect: false,
    lastHurt: -99,
    recoilPitch: 0,
    recoilYaw: 0,
    spreadKick: 0,
    bobT: 0,
    stepDist: 0,
    noiseT: 0,
    eyeH: EYE_HEIGHT,
    bobOffset: 0
  };

  var weaponState = WEAPONS.map(function (w) {
    return { ammo: w.magSize, cooldown: 0, reloading: false, reloadT: 0 };
  });
  var curWeapon = 0;
  var aiming = false;
  var aimT = 0;
  var scopeShown = false;
  var scopeAlpha = 0;
  // 狙击枪开火后的开镜锁：拉栓结束且松开右键后解除，需重新按下右键才能再开镜
  var adsLocked = false;

  var game = {
    state: 'menu', // menu | playing | paused | over
    time: MATCH_TIME,
    sens: 1,
    difficulty: 2, // 0 Low / 1 Mid / 2 High / 3 Xhigh / 4 Max（默认 High）
    clockTime: 0,
    hideEnemyHud: false
  };

  // 读取设置
  try {
    var savedSens = parseFloat(localStorage.getItem('shooter.sens'));
    if (isFinite(savedSens) && savedSens > 0.2 && savedSens < 4) game.sens = savedSens;
    var savedDiff = localStorage.getItem('shooter.difficulty');
    if (savedDiff) {
      for (var di = 0; di < DIFFICULTIES.length; di++) {
        if (DIFFICULTIES[di].id === savedDiff) { game.difficulty = di; break; }
      }
    }
  } catch (e) { /* ignore */ }

  // ============================================================
  // 第一人称枪械模型
  // ============================================================
  var gunRoot = new THREE.Group();
  camera.add(gunRoot);

  function boxMesh(w, h, d, mat, x, y, z) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    return m;
  }

  // 构建第一人称枪械模型
  // basePos/baseRot 为腰射姿态，aimPos/aimRot 为开镜姿态；
  // 开镜姿态保证机械瞄具（前准星 + 后照门）或狙击镜轴线正好落在相机中心（x=0, y=0）
  function buildGun(kind) {
    var g = new THREE.Group();
    var bodyMat = new THREE.MeshStandardMaterial({ color: 0x222c40, roughness: 0.58, metalness: 0.45 });
    var darkMat = new THREE.MeshStandardMaterial({ color: 0x0f1420, roughness: 0.55, metalness: 0.5 });
    var accentMat = new THREE.MeshBasicMaterial({ color: 0x1493b3 });
    var sightMat = new THREE.MeshBasicMaterial({ color: 0xffb547 });
    var muzzlePos, basePos, baseRot, aimPos, aimRot, bolt = null;

    if (kind === 'rifle') {
      g.add(boxMesh(0.085, 0.11, 0.52, bodyMat, 0, 0, -0.08));
      g.add(boxMesh(0.042, 0.042, 0.4, darkMat, 0, 0.012, -0.5));
      g.add(boxMesh(0.07, 0.2, 0.09, darkMat, 0, -0.15, -0.1));
      g.add(boxMesh(0.07, 0.16, 0.08, darkMat, 0, -0.12, 0.16));
      g.add(boxMesh(0.075, 0.11, 0.24, bodyMat, 0, -0.02, 0.3));
      g.add(boxMesh(0.09, 0.022, 0.26, accentMat, 0, 0.068, -0.12));
      g.add(boxMesh(0.05, 0.06, 0.1, darkMat, 0, 0.085, -0.02));
      // 机械瞄具：后照门（缺口）+ 前准星
      g.add(boxMesh(0.012, 0.028, 0.02, darkMat, -0.016, 0.126, 0.02));
      g.add(boxMesh(0.012, 0.028, 0.02, darkMat, 0.016, 0.126, 0.02));
      g.add(boxMesh(0.016, 0.03, 0.03, darkMat, 0, 0.048, -0.62));
      g.add(boxMesh(0.008, 0.076, 0.008, sightMat, 0, 0.101, -0.62));
      muzzlePos = new THREE.Vector3(0, 0.012, -0.72);
      basePos = new THREE.Vector3(0.27, -0.25, -0.5);
      baseRot = new THREE.Vector3(0, 0.075, 0.05);
      aimPos = new THREE.Vector3(0, -0.14, -0.48);
      aimRot = new THREE.Vector3(0, 0, 0);
    } else if (kind === 'shotgun') {
      g.add(boxMesh(0.1, 0.12, 0.5, bodyMat, 0, 0, -0.05));
      g.add(boxMesh(0.055, 0.055, 0.46, darkMat, 0, 0.03, -0.5));
      g.add(boxMesh(0.07, 0.07, 0.36, darkMat, 0, -0.045, -0.46));
      g.add(boxMesh(0.08, 0.13, 0.26, bodyMat, 0, -0.06, 0.3));
      g.add(boxMesh(0.075, 0.15, 0.08, darkMat, 0, -0.12, 0.14));
      g.add(boxMesh(0.105, 0.022, 0.24, accentMat, 0, 0.072, -0.06));
      // 机械瞄具：后缺口 + 前准星珠
      g.add(boxMesh(0.014, 0.03, 0.02, darkMat, -0.02, 0.081, 0.02));
      g.add(boxMesh(0.014, 0.03, 0.02, darkMat, 0.02, 0.081, 0.02));
      g.add(boxMesh(0.012, 0.034, 0.02, darkMat, 0, 0.064, -0.7));
      var bead = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), sightMat);
      bead.position.set(0, 0.085, -0.7);
      g.add(bead);
      muzzlePos = new THREE.Vector3(0, 0.03, -0.74);
      basePos = new THREE.Vector3(0.28, -0.26, -0.47);
      baseRot = new THREE.Vector3(0, 0.08, 0.055);
      aimPos = new THREE.Vector3(0, -0.096, -0.48);
      aimRot = new THREE.Vector3(0, 0, 0);
    } else {
      g.add(boxMesh(0.08, 0.1, 0.56, bodyMat, 0, 0, 0.02));
      g.add(boxMesh(0.036, 0.036, 0.62, darkMat, 0, 0.012, -0.56));
      g.add(boxMesh(0.07, 0.13, 0.24, bodyMat, 0, -0.06, 0.36));
      g.add(boxMesh(0.075, 0.15, 0.08, darkMat, 0, -0.12, 0.18));
      var scope = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 12), darkMat);
      scope.rotation.x = Math.PI / 2;
      scope.position.set(0, 0.115, -0.06);
      g.add(scope);
      var lens = new THREE.Mesh(new THREE.CircleGeometry(0.036, 12), new THREE.MeshBasicMaterial({ color: 0x2dd9ff }));
      lens.position.set(0, 0.115, -0.235);
      lens.rotation.y = Math.PI;
      g.add(lens);
      g.add(boxMesh(0.085, 0.02, 0.2, accentMat, 0, 0.062, -0.2));
      // 枪机拉柄（开火后的拉栓动画）
      bolt = boxMesh(0.045, 0.026, 0.075, darkMat, 0.06, 0.075, 0.13);
      var boltKnob = boxMesh(0.028, 0.04, 0.035, accentMat, 0.035, 0.02, 0.01);
      bolt.add(boltKnob);
      bolt.userData.rest = bolt.position.clone();
      g.add(bolt);
      muzzlePos = new THREE.Vector3(0, 0.012, -0.88);
      basePos = new THREE.Vector3(0.24, -0.25, -0.4);
      baseRot = new THREE.Vector3(0, 0.07, 0.05);
      // 举镜时让瞄准镜轴线对齐画面中心，再过渡到 2D 瞄准镜遮罩
      aimPos = new THREE.Vector3(0, -0.115, -0.2);
      aimRot = new THREE.Vector3(0, 0, 0);
    }
    return {
      group: g, muzzlePos: muzzlePos, bolt: bolt,
      basePos: basePos, baseRot: baseRot,
      aimPos: aimPos, aimRot: aimRot
    };
  }

  var gunModels = WEAPONS.map(function (w) {
    var model = buildGun(w.id);
    model.group.visible = false;
    gunRoot.add(model.group);
    return model;
  });

  // 枪口火焰贴图
  var flashTex = (function () {
    var c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    var g = c.getContext('2d');
    var grad = g.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.25, 'rgba(255,225,140,0.95)');
    grad.addColorStop(0.55, 'rgba(255,150,50,0.45)');
    grad.addColorStop(1, 'rgba(255,100,20,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    // 星形光芒
    g.strokeStyle = 'rgba(255,240,190,0.9)';
    g.lineWidth = 7;
    g.beginPath();
    for (var i = 0; i < 4; i++) {
      var a = i * Math.PI / 4;
      g.moveTo(64 - Math.cos(a) * 52, 64 - Math.sin(a) * 52);
      g.lineTo(64 + Math.cos(a) * 52, 64 + Math.sin(a) * 52);
    }
    g.stroke();
    var t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  })();

  var muzzleFlash = new THREE.Sprite(new THREE.SpriteMaterial({
    map: flashTex, color: 0xffe2a0, transparent: true,
    blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false
  }));
  muzzleFlash.scale.set(0.42, 0.42, 1);
  muzzleFlash.visible = false;
  gunRoot.add(muzzleFlash);

  var muzzleLight = new THREE.PointLight(0xffc66b, 0, 9, 2);
  gunRoot.add(muzzleLight);

  var flashT = 0;
  var gunKick = 0;
  var reloadBlend = 0;
  var switchBlend = 0;
  var sniperBoltT = 99;   // 狙击枪距上次开火的时间（驱动拉栓动画）

  // ============================================================
  // 敌人（Bot）
  // ============================================================
  var bots = [];

  function drawBotTag(bot) {
    var g = bot.tagCtx;
    var w = 256, h = 96;
    g.clearRect(0, 0, w, h);
    // 名字
    g.font = 'bold 38px "Segoe UI", system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 8;
    g.strokeStyle = 'rgba(0,0,0,0.72)';
    g.strokeText(bot.name, w / 2, 26);
    g.fillStyle = '#ffffff';
    g.fillText(bot.name, w / 2, 26);
    // 血条 + 护甲条
    g.fillStyle = 'rgba(0,0,0,0.68)';
    g.fillRect(38, 50, 180, 16);
    var p = clamp(bot.hp / bot.maxHp, 0, 1);
    g.fillStyle = p > 0.5 ? '#5dff8f' : p > 0.25 ? '#ffd166' : '#ff5470';
    if (p > 0) g.fillRect(41, 53, 174 * p, 10);
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 2;
    g.strokeRect(38, 50, 180, 16);
    g.fillStyle = 'rgba(0,0,0,0.68)';
    g.fillRect(38, 72, 180, 14);
    var ap = clamp(bot.armor / bot.maxArmor, 0, 1);
    g.fillStyle = '#4db8ff';
    if (ap > 0) g.fillRect(41, 75, 174 * ap, 8);
    g.strokeStyle = 'rgba(160,220,255,0.65)';
    g.strokeRect(38, 72, 180, 14);
    bot.tagTex.needsUpdate = true;
  }

  function createBot(def, index) {
    var group = new THREE.Group();
    var colorObj = new THREE.Color(def.color);
    var bodyMat = new THREE.MeshStandardMaterial({
      color: def.color, roughness: 0.5, metalness: 0.35,
      emissive: colorObj.clone().multiplyScalar(0.16)
    });
    var darkMat = new THREE.MeshStandardMaterial({ color: 0x161b28, roughness: 0.6, metalness: 0.5 });

    var body = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.82, 5, 12), bodyMat);
    body.position.y = 0.82;
    group.add(body);

    var head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), darkMat);
    head.position.y = 1.62;
    group.add(head);

    var visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.08), new THREE.MeshBasicMaterial({ color: def.color }));
    visor.position.set(0, 1.66, 0.23);
    group.add(visor);

    var gun = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.62), darkMat);
    gun.position.set(0.34, 1.16, 0.34);
    group.add(gun);

    var shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.6, 20),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    group.add(shadow);

    // 头顶名字 + 血条
    var tagCanvas = document.createElement('canvas');
    tagCanvas.width = 256;
    tagCanvas.height = 112;
    var tagCtx = tagCanvas.getContext('2d');
    var tagTex = new THREE.CanvasTexture(tagCanvas);
    tagTex.encoding = THREE.sRGBEncoding;
    var sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTex, transparent: true, depthWrite: false }));
    sprite.scale.set(2.5, 1.09, 1);
    sprite.position.y = 2.55;
    group.add(sprite);

    // 子弹命中盒（不渲染，但能被射线检测）：躯干 + 头部（爆头判定）
    var hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.35, 0.95),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitbox.position.y = 0.7;
    group.add(hitbox);

    var headbox = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.52, 0.5),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    headbox.position.y = 1.62;
    group.add(headbox);

    scene.add(group);

    var bot = {
      index: index,
      name: def.name,
      color: def.color,
      colorCss: '#' + ('000000' + def.color.toString(16)).slice(-6),
      group: group,
      hitbox: hitbox,
      headbox: headbox,
      sprite: sprite,
      tagCtx: tagCtx,
      tagTex: tagTex,
      pos: new THREE.Vector3(),
      yaw: 0,
      hp: 100,
      maxHp: 100,
      armor: ARMOR_MAX,
      maxArmor: ARMOR_MAX,
      alive: true,
      deadT: 0,
      respawnT: 0,
      kills: 0,
      deaths: 0,
      target: new THREE.Vector3(),
      stateT: 0,
      fireT: 1,
      burstLeft: 0,
      burstT: 0,
      strafeSign: Math.random() < 0.5 ? -1 : 1,
      strafeT: 1,
      los: false
    };
    hitbox.userData.bot = bot;
    headbox.userData.bot = bot;
    headbox.userData.headshot = true;
    drawBotTag(bot);
    return bot;
  }

  for (var bi = 0; bi < BOT_COUNT; bi++) {
    bots.push(createBot(BOT_DEFS[bi % BOT_DEFS.length], bi));
  }

  // 把 Bot 放到一个出生点
  function placeBotAtSpawn(bot, minDistFromPlayer) {
    var candidates = SPAWNS.filter(function (s) {
      if (player.alive) {
        var d = Math.hypot(s[0] - player.pos.x, s[1] - player.pos.z);
        if (d < (minDistFromPlayer || 0)) return false;
      }
      for (var i = 0; i < bots.length; i++) {
        var o = bots[i];
        if (o === bot || !o.alive) continue;
        if (Math.hypot(s[0] - o.pos.x, s[1] - o.pos.z) < 3) return false;
      }
      return true;
    });
    if (!candidates.length) candidates = SPAWNS;
    var sp = candidates[Math.floor(Math.random() * candidates.length)];
    bot.pos.set(sp[0], 0, sp[1]);
    bot.yaw = Math.atan2(-sp[0], -sp[1]); // 面向中心
  }

  function respawnBot(bot) {
    placeBotAtSpawn(bot, 14);
    restoreVitals(bot);
    bot.alive = true;
    bot.deadT = 0;
    bot.burstLeft = 0;
    bot.fireT = rand(0.7, 1.6);
    bot.stateT = 0;
    bot.group.position.set(bot.pos.x, 0, bot.pos.z);
    bot.group.rotation.set(0, bot.yaw, 0);
    bot.group.visible = true;
    bot.sprite.visible = true;
    pickRoamTarget(bot);
    drawBotTag(bot);
  }

  function resetBot(bot) {
    bot.kills = 0;
    bot.deaths = 0;
    bot.alive = true;
    restoreVitals(bot);
    bot.deadT = 0;
    bot.respawnT = 0;
    respawnBot(bot);
  }

  function pickRoamTarget(bot) {
    bot.stateT = rand(3.5, 7);
    for (var attempt = 0; attempt < 12; attempt++) {
      var x, z;
      if (Math.random() < 0.55 && player.alive) {
        // 偏向玩家附近，保持交火节奏
        x = clamp(player.pos.x + rand(-9, 9), -ARENA_HALF + 3, ARENA_HALF - 3);
        z = clamp(player.pos.z + rand(-9, 9), -ARENA_HALF + 3, ARENA_HALF - 3);
      } else {
        x = rand(-ARENA_HALF + 3, ARENA_HALF - 3);
        z = rand(-ARENA_HALF + 3, ARENA_HALF - 3);
      }
      var blocked = false;
      for (var i = 0; i < CRATES.length; i++) {
        var c = CRATES[i];
        if (Math.abs(x - c.x) < c.w / 2 + 0.9 && Math.abs(z - c.z) < c.d / 2 + 0.9) { blocked = true; break; }
      }
      if (!blocked) {
        bot.target.set(x, 0, z);
        return;
      }
    }
    bot.target.set(rand(-10, 10), 0, rand(-10, 10));
  }

  // ============================================================
  // 碰撞 / 射线
  // ============================================================
  var raycaster = new THREE.Raycaster();

  function resolveCollisions(pos, radius) {
    for (var i = 0; i < colliders.length; i++) {
      var c = colliders[i];
      var nx = clamp(pos.x, c.minX, c.maxX);
      var nz = clamp(pos.z, c.minZ, c.maxZ);
      var dx = pos.x - nx;
      var dz = pos.z - nz;
      var d2 = dx * dx + dz * dz;
      if (d2 < radius * radius) {
        if (d2 > 1e-8) {
          var d = Math.sqrt(d2);
          var push = radius - d;
          pos.x += (dx / d) * push;
          pos.z += (dz / d) * push;
        } else {
          // 圆心在盒子内部：沿最浅方向推出
          var penL = pos.x - c.minX + radius;
          var penR = c.maxX - pos.x + radius;
          var penB = pos.z - c.minZ + radius;
          var penT = c.maxZ - pos.z + radius;
          var m = Math.min(penL, penR, penB, penT);
          if (m === penL) pos.x = c.minX - radius;
          else if (m === penR) pos.x = c.maxX + radius;
          else if (m === penB) pos.z = c.minZ - radius;
          else pos.z = c.maxZ + radius;
        }
      }
    }
    pos.x = clamp(pos.x, -(ARENA_HALF - 0.5), ARENA_HALF - 0.5);
    pos.z = clamp(pos.z, -(ARENA_HALF - 0.5), ARENA_HALF - 0.5);
  }

  function pointBlocked(x, z, pad) {
    for (var i = 0; i < colliders.length; i++) {
      var c = colliders[i];
      if (x > c.minX - pad && x < c.maxX + pad && z > c.minZ - pad && z < c.maxZ + pad) return true;
    }
    return false;
  }

  // ============================================================
  // 特效：曳光弹 / 火花
  // ============================================================
  var tracers = [];
  var sparks = [];
  var sparkGeo = new THREE.BoxGeometry(0.055, 0.055, 0.055);

  function addTracer(from, to, color) {
    var geo = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
    var mat = new THREE.LineBasicMaterial({
      color: color, transparent: true, opacity: 0.9,
      depthWrite: false, blending: THREE.AdditiveBlending
    });
    var line = new THREE.Line(geo, mat);
    scene.add(line);
    tracers.push({ line: line, mat: mat, geo: geo, life: 0.085, ttl: 0.085 });
  }

  function addSparks(point, color) {
    if (sparks.length > 140) return;
    for (var i = 0; i < 2; i++) {
      var mat = new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 1 });
      var m = new THREE.Mesh(sparkGeo, mat);
      m.position.copy(point);
      m.scale.setScalar(rand(0.6, 1.4));
      scene.add(m);
      sparks.push({
        mesh: m, mat: mat,
        vel: new THREE.Vector3(rand(-2.6, 2.6), rand(0.8, 4), rand(-2.6, 2.6)),
        life: 0.28, ttl: 0.28
      });
    }
  }

  function updateEffects(dt) {
    var i;
    for (i = tracers.length - 1; i >= 0; i--) {
      var t = tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        scene.remove(t.line);
        t.geo.dispose();
        t.mat.dispose();
        tracers.splice(i, 1);
      } else {
        t.mat.opacity = clamp(t.life / t.ttl, 0, 1) * 0.9;
      }
    }
    for (i = sparks.length - 1; i >= 0; i--) {
      var s = sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        scene.remove(s.mesh);
        s.mat.dispose();
        sparks.splice(i, 1);
      } else {
        s.vel.y -= 10 * dt;
        s.mesh.position.x += s.vel.x * dt;
        s.mesh.position.y += s.vel.y * dt;
        s.mesh.position.z += s.vel.z * dt;
        if (s.mesh.position.y < 0.02) { s.mesh.position.y = 0.02; s.vel.y *= -0.35; }
        s.mat.opacity = clamp(s.life / s.ttl, 0, 1);
        s.mesh.scale.setScalar(Math.max(0.1, s.life / s.ttl * 1.2));
      }
    }
    // 枪口闪光
    if (flashT > 0) {
      flashT -= dt;
      if (flashT <= 0) {
        muzzleFlash.visible = false;
        muzzleLight.intensity = 0;
      } else {
        muzzleLight.intensity = 2.6 * (flashT / 0.06);
      }
    }
  }

  // ============================================================
  // DOM 引用
  // ============================================================
  var $ = function (id) { return document.getElementById(id); };
  var ui = {
    hud: $('hud'),
    crosshair: $('crosshair'),
    hitmarker: $('hitmarker'),
    hurtFlash: $('hurtFlash'),
    scopeOverlay: $('scopeOverlay'),
    topMyKills: $('topMyKills'),
    topBotKills: $('topBotKills'),
    topBotName: $('topBotName'),
    timer: $('timer'),
    minimap: $('minimap'),
    killfeed: $('killfeed'),
    healthBox: $('healthBox'),
    healthFill: $('healthFill'),
    healthNum: $('healthNum'),
    armorFill: $('armorFill'),
    armorNum: $('armorNum'),
    healHint: $('healHint'),
    weaponName: $('weaponName'),
    weaponSlots: $('weaponSlots'),
    ammoMag: $('ammoMag'),
    reloadHint: $('reloadHint'),
    deathMsg: $('deathMsg'),
    overlay: $('overlay'),
    ovCard: $('ovCard'),
    goalHint: $('goalHint')
  };
  if (ui.goalHint) ui.goalHint.textContent = '我方 ' + PLAYER_TARGET_KILLS + ' 杀 / 敌方 ' + BOT_TARGET_KILLS + ' 杀获胜';
  var minimapCtx = ui.minimap.getContext('2d');
  var slotEls = ui.weaponSlots.querySelectorAll('span');

  var hudCache = {};
  function setText(el, key, val) {
    if (hudCache[key] !== val) {
      hudCache[key] = val;
      el.textContent = val;
    }
  }

  function syncWeaponUI() {
    var w = WEAPONS[curWeapon];
    ui.weaponName.textContent = w.name;
    for (var i = 0; i < slotEls.length; i++) {
      slotEls[i].classList.toggle('active', i === curWeapon);
    }
    for (var j = 0; j < gunModels.length; j++) {
      gunModels[j].group.visible = (j === curWeapon);
    }
    syncAmmoUI();
  }

  function syncAmmoUI() {
    var w = WEAPONS[curWeapon];
    var st = weaponState[curWeapon];
    setText(ui.ammoMag, 'ammo', String(st.ammo));
    ui.ammoMag.classList.toggle('low', st.ammo <= Math.max(1, Math.floor(w.magSize * 0.25)));
    ui.reloadHint.classList.toggle('hidden', !st.reloading);
  }

  function syncHealthUI() {
    var hp = Math.max(0, Math.round(player.hp));
    setText(ui.healthNum, 'hp', String(hp));
    var pct = clamp(hp / player.maxHp, 0, 1) * 100;
    if (hudCache.hpW !== pct) {
      hudCache.hpW = pct;
      ui.healthFill.style.width = pct + '%';
    }
    var armor = Math.max(0, Math.round(player.armor));
    setText(ui.armorNum, 'armor', String(armor));
    var armorPct = clamp(armor / player.maxArmor, 0, 1) * 100;
    if (hudCache.armorW !== armorPct) {
      hudCache.armorW = armorPct;
      ui.armorFill.style.width = armorPct + '%';
    }
    ui.healthBox.classList.toggle('low', hp <= 35);
  }

  function getTopBot() {
    var top = bots[0];
    for (var i = 1; i < bots.length; i++) {
      if (bots[i].kills > top.kills) top = bots[i];
    }
    return top;
  }

  function syncScoreUI() {
    var top = getTopBot();
    setText(ui.topMyKills, 'myK', String(player.kills));
    setText(ui.topBotKills, 'botK', String(top.kills));
    setText(ui.topBotName, 'botN', top.name);
  }

  function formatTime(sec) {
    sec = Math.max(0, Math.ceil(sec));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  function syncHUD() {
    syncHealthUI();
    syncAmmoUI();
    syncScoreUI();
    setText(ui.timer, 'time', formatTime(game.time));
  }

  // 命中标记
  var hitmarkerTimer = 0;
  var lastHitSfx = 0;
  function showHitmarker(isKill, isHead) {
    ui.hitmarker.classList.remove('show', 'kill', 'head');
    // 强制重排以重启过渡
    void ui.hitmarker.offsetWidth;
    ui.hitmarker.classList.add('show');
    if (isHead) ui.hitmarker.classList.add('head');
    if (isKill) ui.hitmarker.classList.add('kill');
    hitmarkerTimer = isKill ? 0.32 : 0.16;
  }

  // 击杀信息
  function addKillFeed(html, cls) {
    var div = document.createElement('div');
    div.className = 'kfeed' + (cls ? ' ' + cls : '');
    div.innerHTML = html;
    ui.killfeed.insertBefore(div, ui.killfeed.firstChild);
    while (ui.killfeed.children.length > 4) {
      ui.killfeed.removeChild(ui.killfeed.lastChild);
    }
    setTimeout(function () { div.classList.add('fade'); }, 3200);
    setTimeout(function () { if (div.parentNode) div.parentNode.removeChild(div); }, 3900);
  }

  // 受击闪烁
  var hurtFlashVal = 0;

  // ============================================================
  // 小地图
  // ============================================================
  function drawMinimap() {
    var c = minimapCtx;
    var W = ui.minimap.width;
    var scale = W / (ARENA_HALF * 2 + 4);
    function mx(x) { return (x + ARENA_HALF + 2) * scale; }
    function mz(z) { return (z + ARENA_HALF + 2) * scale; }

    c.clearRect(0, 0, W, W);
    c.fillStyle = 'rgba(7,11,20,0.85)';
    c.fillRect(0, 0, W, W);

    // 场地边框
    c.strokeStyle = 'rgba(45,217,255,0.35)';
    c.lineWidth = 1.5;
    c.strokeRect(mx(-ARENA_HALF), mz(-ARENA_HALF), ARENA_HALF * 2 * scale, ARENA_HALF * 2 * scale);

    // 掩体
    c.fillStyle = 'rgba(88,120,176,0.6)';
    for (var i = 0; i < CRATES.length; i++) {
      var cr = CRATES[i];
      c.fillRect(mx(cr.x - cr.w / 2), mz(cr.z - cr.d / 2), cr.w * scale, cr.d * scale);
    }

    // 血包
    for (var mi = 0; mi < medkits.length; mi++) {
      var mk = medkits[mi];
      if (!mk.active) continue;
      var mx0 = mx(mk.pos.x), mz0 = mz(mk.pos.z);
      c.fillStyle = '#5dff8f';
      c.fillRect(mx0 - 2.8, mz0 - 2.8, 5.6, 5.6);
      c.fillStyle = '#ffffff';
      c.fillRect(mx0 - 1.6, mz0 - 0.5, 3.2, 1);
      c.fillRect(mx0 - 0.5, mz0 - 1.6, 1, 3.2);
    }

    // 敌人
    for (var j = 0; j < bots.length; j++) {
      var b = bots[j];
      if (!b.alive) continue;
      c.fillStyle = b.colorCss;
      c.beginPath();
      c.arc(mx(b.pos.x), mz(b.pos.z), 3.2, 0, Math.PI * 2);
      c.fill();
    }

    // 玩家箭头
    var px = mx(player.pos.x), pz = mz(player.pos.z);
    c.save();
    c.translate(px, pz);
    c.rotate(-player.yaw);
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(0, -6.5);
    c.lineTo(4.4, 5.5);
    c.lineTo(0, 3.2);
    c.lineTo(-4.4, 5.5);
    c.closePath();
    c.fill();
    c.restore();
  }

  // ============================================================
  // 输入
  // ============================================================
  var keys = {};
  var mouseDown = false;
  var fireQueued = false;
  var pendingResume = false;

  document.addEventListener('keydown', function (e) {
    if (e.repeat) {
      if (e.code === 'Space') e.preventDefault();
      return;
    }
    keys[e.code] = true;

    if (game.state === 'playing') {
      if (e.code === 'KeyR') startReload();
      if (e.code === 'Digit1') switchWeapon(0);
      if (e.code === 'Digit2') switchWeapon(1);
      if (e.code === 'Digit3') switchWeapon(2);
      if (e.code === 'KeyM') {
        var m = AudioSys.toggleMute();
        addKillFeed(m ? '🔇 已静音' : '🔊 音效开启', '');
      }
      if (e.code === 'Space') e.preventDefault();
    }
  });

  document.addEventListener('keyup', function (e) {
    keys[e.code] = false;
  });

  window.addEventListener('blur', function () {
    keys = {};
    mouseDown = false;
    fireQueued = false;
    aiming = false;
  });

  document.addEventListener('mousemove', function (e) {
    if (game.state !== 'playing') return;
    if (document.pointerLockElement !== canvas) return;
    if (!player.alive) return;
    var s = 0.0021 * game.sens * (camera.fov / BASE_FOV);
    player.yaw -= e.movementX * s;
    player.pitch -= e.movementY * s;
    player.pitch = clamp(player.pitch, -1.45, 1.45);
  });

  canvas.addEventListener('mousedown', function (e) {
    if (game.state === 'playing' && document.pointerLockElement === canvas) {
      if (e.button === 0) {
        mouseDown = true;
        if (!WEAPONS[curWeapon].auto) fireQueued = true;
      } else if (e.button === 2) {
        aiming = true;
      }
      e.preventDefault();
    }
  });

  document.addEventListener('mouseup', function (e) {
    if (e.button === 0) {
      mouseDown = false;
      fireQueued = false;
    } else if (e.button === 2) {
      aiming = false;
    }
  });

  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  canvas.addEventListener('click', function () {
    if (game.state === 'playing' && document.pointerLockElement !== canvas) {
      requestLock();
    }
  });

  function requestLock() {
    try {
      var p = canvas.requestPointerLock();
      if (p && p.catch) p.catch(function () { onLockFail(); });
    } catch (err) {
      onLockFail();
    }
  }

  function onLockFail() {
    if (game.state === 'paused') {
      pendingResume = false;
      var hint = ui.ovCard.querySelector('.lockhint');
      if (hint) hint.classList.remove('hidden');
    }
  }

  document.addEventListener('pointerlockchange', function () {
    var locked = document.pointerLockElement === canvas;
    if (locked) {
      if (game.state === 'paused' && pendingResume) {
        pendingResume = false;
        beginPlaying();
      }
    } else {
      if (game.state === 'playing') {
        pauseGame();
      }
    }
  });

  document.addEventListener('pointerlockerror', function () {
    onLockFail();
  });

  // ============================================================
  // 界面：开始 / 暂停 / 结束
  // ============================================================
  function controlsHTML() {
    return '' +
      '<div class="controls-grid">' +
      '  <div class="row"><span>移动</span><span><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd></span></div>' +
      '  <div class="row"><span>射击 / 开镜</span><span><kbd>左键</kbd> <kbd>右键</kbd></span></div>' +
      '  <div class="row"><span>静步（消除脚步声）</span><span><kbd>Shift</kbd></span></div>' +
      '  <div class="row"><span>跳跃</span><span><kbd>空格</kbd></span></div>' +
      '  <div class="row"><span>换弹</span><span><kbd>R</kbd></span></div>' +
      '  <div class="row"><span>切换武器</span><span><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd></span></div>' +
      '  <div class="row"><span>暂停 / 释放鼠标</span><span><kbd>Esc</kbd></span></div>' +
      '  <div class="row"><span>静音</span><span><kbd>M</kbd></span></div>' +
      '</div>';
  }

  function difficultyHTML() {
    var h = '<div class="diff-row">' +
      '<label>难度</label>' +
      '<div class="diff-pills">';
    for (var i = 0; i < DIFFICULTIES.length; i++) {
      h += '<button type="button" class="diff-pill' + (i === game.difficulty ? ' active' : '') + '" data-diff="' + i + '">' + DIFFICULTIES[i].label + '</button>';
    }
    h += '</div></div>';
    h += '<div class="diff-desc" id="diffDesc">' + DIFFICULTIES[game.difficulty].desc + '</div>';
    return h;
  }

  function setDifficulty(i) {
    if (!(i >= 0 && i < DIFFICULTIES.length)) return;
    game.difficulty = i;
    try { localStorage.setItem('shooter.difficulty', DIFFICULTIES[i].id); } catch (err) { /* ignore */ }
    var pills = ui.ovCard.querySelectorAll('.diff-pill');
    for (var k = 0; k < pills.length; k++) {
      pills[k].classList.toggle('active', parseInt(pills[k].getAttribute('data-diff'), 10) === i);
    }
    var desc = ui.ovCard.querySelector('#diffDesc');
    if (desc) desc.textContent = DIFFICULTIES[i].desc;
  }

  function showStartOverlay() {
    game.state = 'menu';
    ui.hud.classList.add('hidden');
    ui.overlay.classList.remove('hidden');
    ui.ovCard.innerHTML = '' +
      '<div class="logo">SHOOTER<span>ARENA</span></div>' +
      '<p class="sub">浏览器 3D 竞技射击 · 单人死斗<br>与 ' + BOT_COUNT + ' 名对手同场竞技，我方先拿到 ' + PLAYER_TARGET_KILLS + ' 杀获胜（敌方 ' + BOT_TARGET_KILLS + ' 杀）</p>' +
      controlsHTML() +
      difficultyHTML() +
      '<div class="sens-row">' +
      '  <label for="sens">鼠标灵敏度</label>' +
      '  <input id="sens" type="range" min="30" max="250" step="5" value="' + Math.round(game.sens * 100) + '">' +
      '  <span id="sensVal">' + game.sens.toFixed(2) + '</span>' +
      '</div>' +
      '<button class="btn primary" data-action="start" type="button">开始游戏</button>' +
      '<p class="tiny">点击开始后鼠标会被锁定用于瞄准；按 Esc 可暂停并释放鼠标。<br>推荐使用电脑端 Chrome / Edge 浏览器游玩。</p>';
  }

  function showPauseOverlay() {
    ui.overlay.classList.remove('hidden');
    ui.ovCard.innerHTML = '' +
      '<div class="pause-title">已暂停</div>' +
      '<p class="sub">比赛已暂停，点击继续返回战场</p>' +
      difficultyHTML() +
      '<div class="sens-row">' +
      '  <label for="sens">鼠标灵敏度</label>' +
      '  <input id="sens" type="range" min="30" max="250" step="5" value="' + Math.round(game.sens * 100) + '">' +
      '  <span id="sensVal">' + game.sens.toFixed(2) + '</span>' +
      '</div>' +
      '<div class="btn-row">' +
      '  <button class="btn primary" data-action="resume" type="button">继续游戏</button>' +
      '</div>' +
      '<div class="btn-row">' +
      '  <button class="btn small" data-action="restart" type="button">重新开始</button>' +
      '  <button class="btn small" data-action="menu" type="button">返回主菜单</button>' +
      '</div>' +
      '<p class="lockhint hidden">浏览器暂时拒绝锁定鼠标，请稍等一秒后再点一次「继续游戏」。</p>';
  }

  function showEndOverlay(result, timeout) {
    game.state = 'over';
    ui.overlay.classList.remove('hidden');
    var top = getTopBot();
    var title, sub;
    if (result === 'win') {
      title = '<div class="end-title win">胜利</div>';
      sub = '你率先达成 ' + PLAYER_TARGET_KILLS + ' 杀，统治了竞技场！';
    } else if (result === 'lose') {
      title = '<div class="end-title lose">失败</div>';
      sub = timeout
        ? '倒计时结束，时间到，我方失败，敌方胜利。'
        : '对手抢先达成了 ' + BOT_TARGET_KILLS + ' 杀，再来一局吧！';
    } else {
      title = '<div class="end-title tie">平局</div>';
      sub = '时间到，双方都没能拉开差距。';
    }

    // 排行
    var rank = [{ name: '你', colorCss: '#2dd9ff', kills: player.kills, deaths: player.deaths, me: true }];
    bots.forEach(function (b) {
      rank.push({ name: b.name, colorCss: b.colorCss, kills: b.kills, deaths: b.deaths, me: false });
    });
    rank.sort(function (a, b) { return b.kills - a.kills || a.deaths - b.deaths; });
    var rankHTML = '';
    rank.forEach(function (r, i) {
      rankHTML += '<li class="' + (r.me ? 'me' : '') + '">' +
        '<span class="nm"><span class="dot" style="background:' + r.colorCss + '"></span>' + (i + 1) + '. ' + r.name + '</span>' +
        '<span class="sc">' + r.kills + ' 杀 / ' + r.deaths + ' 阵亡</span>' +
        '</li>';
    });

    var used = MATCH_TIME - game.time;
    ui.ovCard.innerHTML = '' +
      title +
      '<p class="sub">' + sub + '</p>' +
      '<div class="stats">' +
      '  <div class="stat"><div class="v">' + player.kills + '</div><div class="k">击杀</div></div>' +
      '  <div class="stat"><div class="v">' + player.deaths + '</div><div class="k">阵亡</div></div>' +
      '  <div class="stat"><div class="v">' + formatTime(used) + '</div><div class="k">用时</div></div>' +
      '</div>' +
      '<ul class="rank-list">' + rankHTML + '</ul>' +
      '<div class="btn-row">' +
      '  <button class="btn primary" data-action="restart" type="button">再来一局</button>' +
      '</div>' +
      '<div class="btn-row">' +
      '  <button class="btn small" data-action="menu" type="button">返回主菜单</button>' +
      '</div>';
  }

  ui.ovCard.addEventListener('click', function (e) {
    if (e.target.closest) {
      var pill = e.target.closest('[data-diff]');
      if (pill) {
        setDifficulty(parseInt(pill.getAttribute('data-diff'), 10));
        return;
      }
    }
    var btn = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!btn) return;
    var action = btn.getAttribute('data-action');
    if (action === 'start' || action === 'restart') {
      startMatch();
    } else if (action === 'resume') {
      resumeGame();
    } else if (action === 'menu') {
      goMenu();
    }
  });

  ui.ovCard.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'sens') {
      game.sens = clamp(parseFloat(e.target.value) / 100 || 1, 0.3, 2.5);
      var val = ui.ovCard.querySelector('#sensVal');
      if (val) val.textContent = game.sens.toFixed(2);
      try { localStorage.setItem('shooter.sens', String(game.sens)); } catch (err) { /* ignore */ }
    }
  });

  // ============================================================
  // 比赛流程
  // ============================================================
  function resetAim() {
    aiming = false;
    aimT = 0;
    scopeShown = false;
    scopeAlpha = 0;
    adsLocked = false;
    ui.scopeOverlay.classList.add('hidden');
    ui.scopeOverlay.style.opacity = '0';
    ui.scopeOverlay.style.setProperty('--scopeScale', '1.14');
    if (Math.abs(camera.fov - BASE_FOV) > 0.01) {
      camera.fov = BASE_FOV;
      camera.updateProjectionMatrix();
    }
  }

  // 出生 / 复活时统一恢复生命与护甲，避免不同路径漏刷护甲
  function restoreVitals(entity) {
    entity.hp = entity.maxHp;
    entity.armor = entity.maxArmor;
  }

  function spawnPlayer(initial) {
    // 选一个离敌人最远的出生点
    var best = SPAWNS[0];
    var bestScore = -1;
    for (var i = 0; i < SPAWNS.length; i++) {
      var s = SPAWNS[i];
      var minD = 999;
      for (var j = 0; j < bots.length; j++) {
        if (!bots[j].alive) continue;
        minD = Math.min(minD, Math.hypot(s[0] - bots[j].pos.x, s[1] - bots[j].pos.z));
      }
      if (minD > bestScore) { bestScore = minD; best = s; }
    }
    if (!initial && Math.random() < 0.5) {
      var pool = SPAWNS.filter(function (s) {
        return bots.every(function (b) { return !b.alive || Math.hypot(s[0] - b.pos.x, s[1] - b.pos.z) > 12; });
      });
      if (pool.length) best = pool[Math.floor(Math.random() * pool.length)];
    }
    player.pos.set(best[0], 0, best[1]);
    player.vel.set(0, 0, 0);
    player.yaw = Math.atan2(best[0], best[1]); // 面向场地中心
    player.pitch = 0;
    player.onGround = true;
    restoreVitals(player);
    player.alive = true;
    // 复活后进入保护状态：无敌、敌方不可见、3 倍移速，直到第一次开火结束
    player.respawnProtect = !initial;
    player.recoilPitch = 0;
    player.recoilYaw = 0;
    player.spreadKick = 0;
    player.bobT = 0;
    player.eyeH = EYE_HEIGHT;
    player.lastHurt = -99;
    player.noiseT = 0;
    // 复活时自动补满所有武器弹匣，并取消进行中的换弹
    if (!initial) {
      weaponState.forEach(function (st, i) {
        st.ammo = WEAPONS[i].magSize;
        st.cooldown = 0;
        st.reloading = false;
        st.reloadT = 0;
      });
    }
    ui.deathMsg.classList.add('hidden');
    ui.crosshair.style.display = '';
    hudCache = {};
    updateHealHint('');
    syncHUD();
  }

  function startMatch() {
    AudioSys.resume();
    ui.overlay.classList.add('hidden');
    ui.hud.classList.remove('hidden');
    ui.killfeed.innerHTML = '';
    ui.hitmarker.classList.remove('show', 'kill', 'head');

    game.time = MATCH_TIME;
    player.kills = 0;
    player.deaths = 0;
    curWeapon = 0;
    weaponState.forEach(function (st, i) {
      st.ammo = WEAPONS[i].magSize;
      st.cooldown = 0;
      st.reloading = false;
      st.reloadT = 0;
    });
    switchBlend = 0;
    reloadBlend = 0;
    gunKick = 0;
    flashT = 0;
    sniperBoltT = 99;
    muzzleFlash.visible = false;
    muzzleLight.intensity = 0;
    keys = {};
    mouseDown = false;
    fireQueued = false;

    bots.forEach(function (b) {
      b.kills = 0;
      b.deaths = 0;
      respawnBot(b);
    });
    resetMedkits();
    spawnPlayer(true);
    syncWeaponUI();
    syncHUD();
    drawMinimap();

    resetAim();
    game.state = 'playing';
    pendingResume = false;
    requestLock();
  }

  function beginPlaying() {
    game.state = 'playing';
    ui.overlay.classList.add('hidden');
    ui.hud.classList.remove('hidden');
    keys = {};
    mouseDown = false;
    fireQueued = false;
    aiming = false;
  }

  function pauseGame() {
    if (game.state !== 'playing') return;
    resetAim();
    game.state = 'paused';
    keys = {};
    mouseDown = false;
    fireQueued = false;
    pendingResume = false;
    showPauseOverlay();
  }

  function resumeGame() {
    if (game.state !== 'paused') return;
    AudioSys.resume();
    pendingResume = true;
    var hint = ui.ovCard.querySelector('.lockhint');
    if (hint) hint.classList.add('hidden');
    requestLock();
  }

  function goMenu() {
    if (document.pointerLockElement === canvas) {
      try { document.exitPointerLock(); } catch (e) { /* ignore */ }
    }
    keys = {};
    mouseDown = false;
    fireQueued = false;
    pendingResume = false;
    resetAim();
    player.alive = true;
    restoreVitals(player);
    player.respawnProtect = false;
    resetMedkits();
    updateHealHint('');
    ui.crosshair.style.display = '';
    ui.deathMsg.classList.add('hidden');
    bots.forEach(function (b) {
      b.kills = 0;
      b.alive = true;
      restoreVitals(b);
      b.deadT = 0;
      b.group.rotation.set(0, b.yaw, 0);
      b.group.visible = true;
      b.sprite.visible = true;
      drawBotTag(b);
    });
    pickMenuCamPositions();
    showStartOverlay();
  }

  function endMatch(timeout) {
    if (game.state !== 'playing') return;
    var topBot = getTopBot();
    var result;
    if (player.kills >= PLAYER_TARGET_KILLS) result = 'win';
    else if (topBot.kills >= BOT_TARGET_KILLS) result = 'lose';
    else if (timeout) result = 'lose'; // 倒计时结束：敌方胜利，我方失败
    else result = player.kills > topBot.kills ? 'win' : (player.kills < topBot.kills ? 'lose' : 'tie');

    game.state = 'over';
    resetAim();
    keys = {};
    mouseDown = false;
    fireQueued = false;
    if (document.pointerLockElement === canvas) {
      try { document.exitPointerLock(); } catch (e) { /* ignore */ }
    }
    ui.deathMsg.classList.add('hidden');
    updateHealHint('');
    showEndOverlay(result, timeout);
  }

  // ============================================================
  // 战斗逻辑
  // ============================================================
  function startReload() {
    if (game.state !== 'playing' || !player.alive) return;
    var w = WEAPONS[curWeapon];
    var st = weaponState[curWeapon];
    if (st.reloading || st.ammo >= w.magSize) return;
    st.reloading = true;
    st.reloadT = w.reloadTime;
    AudioSys.reload();
    syncAmmoUI();
  }

  function switchWeapon(i) {
    if (game.state !== 'playing' || !player.alive || i === curWeapon || i < 0 || i >= WEAPONS.length) return;
    weaponState[curWeapon].reloading = false;
    curWeapon = i;
    switchBlend = 1;
    // 切枪后重新做一次举镜动作（避免狙击镜瞬间出现）
    if (aimT > 0) aimT = Math.min(aimT, 0.2);
    if (i === 2 && sniperBoltT < SNIPER_BOLT.done) {
      // 切到仍在拉栓的狙击枪：同样需要重新按下右键才能开镜
      aiming = false;
      adsLocked = true;
    } else {
      adsLocked = false;
    }
    AudioSys.switchWeapon();
    syncWeaponUI();
  }

  function triggerMuzzleFlash() {
    var model = gunModels[curWeapon];
    // 挂到当前武器模型下，使枪口火光跟随武器姿态（开镜、腰射、切枪）
    if (muzzleFlash.parent !== model.group) model.group.add(muzzleFlash);
    if (muzzleLight.parent !== model.group) model.group.add(muzzleLight);
    muzzleFlash.position.copy(model.muzzlePos);
    var s = rand(0.32, 0.5);
    muzzleFlash.scale.set(s, s, 1);
    muzzleFlash.material.rotation = rand(0, Math.PI);
    muzzleFlash.visible = true;
    muzzleLight.position.copy(model.muzzlePos);
    muzzleLight.intensity = 2.6;
    flashT = 0.06;
  }

  // 玩家开火散布：移动时的散布惩罚不会被开镜收束完全抵消
  function playerShotSpread(w) {
    var moving = Math.hypot(player.vel.x, player.vel.z) > 1.6;
    var spreadMul = 1 + (w.aimSpread - 1) * aimT;
    var base = (w.spread + player.spreadKick * 0.014) * spreadMul;
    return base + (moving ? w.moveSpread : 0);
  }

  function tryShoot() {
    if (game.state !== 'playing' || !player.alive) return;
    if (document.pointerLockElement !== canvas) return;
    var w = WEAPONS[curWeapon];
    var st = weaponState[curWeapon];
    if (st.cooldown > 0) return;
    if (st.reloading) return;
    if (st.ammo <= 0) {
      startReload();
      return;
    }

    st.ammo--;
    st.cooldown = w.rate;
    // 第一次开火后结束复活保护（无敌、隐身与加速同时失效）
    player.respawnProtect = false;

    var spread = playerShotSpread(w);
    var kick = w.kick * (1 - 0.28 * aimT);

    player.spreadKick = Math.min(1.6, player.spreadKick + (w.id === 'rifle' ? 0.3 : 0.55) * (1 - 0.4 * aimT));
    player.recoilPitch += kick;
    player.recoilYaw += (Math.random() - 0.5) * kick * 0.7;
    player.pitch = clamp(player.pitch + kick * 0.22, -1.45, 1.45);

    gunKick = 1;
    triggerMuzzleFlash();
    AudioSys.shoot(w.id);
    if (w.id === 'sniper') {
      // 开火立即退镜，并锁定开镜直到拉栓结束（不自动回镜，需重新按下右键）
      sniperBoltT = 0;
      aiming = false;
      adsLocked = true;
    }

    // 枪口世界坐标
    var muzzleWorld = new THREE.Vector3();
    gunModels[curWeapon].group.localToWorld(muzzleWorld.copy(gunModels[curWeapon].muzzlePos));

    var eyePos = new THREE.Vector3();
    camera.getWorldPosition(eyePos);
    var baseDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();

    var targets = worldTargets.slice();
    for (var b = 0; b < bots.length; b++) {
      if (bots[b].alive) {
        targets.push(bots[b].hitbox);
        targets.push(bots[b].headbox);
      }
    }

    var anyBotHit = false;
    var killedAny = false;
    var anyHeadHit = false;

    for (var p = 0; p < w.pellets; p++) {
      var dir = baseDir.clone();
      var yawOff = (Math.random() - 0.5) * 2 * spread;
      var pitchOff = (Math.random() - 0.5) * 2 * spread;
      dir.applyAxisAngle(WORLD_UP, yawOff);
      var rightAxis = new THREE.Vector3().crossVectors(dir, WORLD_UP).normalize();
      dir.applyAxisAngle(rightAxis, pitchOff).normalize();

      raycaster.set(eyePos, dir);
      raycaster.far = w.range;
      var hits = raycaster.intersectObjects(targets, false);
      var endPoint = eyePos.clone().add(dir.clone().multiplyScalar(w.range));
      var hitBot = null;
      var headHit = false;

      if (hits.length) {
        var h = hits[0];
        endPoint.copy(h.point);
        if (h.object.userData.bot && h.object.userData.bot.alive) {
          hitBot = h.object.userData.bot;
          headHit = !!h.object.userData.headshot;
        }
      }

      addTracer(muzzleWorld, endPoint, 0xfff0a8);
      if (!hitBot) {
        addSparks(endPoint, 0xbfe6ff);
      }

      if (hitBot) {
        var dmg = w.damage;
        var hitDist = eyePos.distanceTo(endPoint);
        if (w.id === 'shotgun') {
          var d = muzzleWorld.distanceTo(endPoint);
          if (d > 14) dmg *= Math.max(0.22, 1 - (d - 14) / 18);
          if (headHit) dmg *= HEADSHOT.otherMul;
        } else if (w.id === 'sniper') {
          dmg = headHit ? w.damage * HEADSHOT.otherMul : w.damage;
        } else if (w.id === 'rifle' && headHit) {
          // 步枪爆头：近距离 160，中远距离 140
          dmg = hitDist <= HEADSHOT.rifleNearDist ? HEADSHOT.rifleNear : HEADSHOT.rifleFar;
        }
        anyBotHit = true;
        if (headHit) anyHeadHit = true;
        var wasAlive = hitBot.alive;
        damageBot(hitBot, dmg, headHit);
        if (wasAlive && !hitBot.alive) killedAny = true;
      }
    }

    if (anyBotHit) {
      showHitmarker(killedAny, anyHeadHit);
      if (killedAny) {
        AudioSys.kill();
      } else {
        var now = performance.now();
        if (now - lastHitSfx > 45) {
          lastHitSfx = now;
          AudioSys.hit();
        }
      }
    }

    syncAmmoUI();
    if (st.ammo <= 0) startReload();
  }

  function absorbArmor(entity, dmg) {
    if (entity.armor > 0) {
      var absorbed = Math.min(entity.armor, dmg);
      entity.armor -= absorbed;
      dmg -= absorbed;
    }
    return dmg;
  }

  function damageBot(bot, dmg, isHead) {
    if (!bot.alive) return;
    dmg = absorbArmor(bot, dmg);
    bot.hp -= dmg;
    if (bot.hp <= 0) {
      bot.hp = 0;
      drawBotTag(bot);
      bot.alive = false;
      bot.deadT = 0;
      bot.respawnT = 3.0;
      player.kills++;
      bot.deaths++;
      addKillFeed('<span class="youName">你</span> <b>' + (isHead ? '爆头击杀' : '击杀') + '</b> ' + bot.name, isHead ? 'head' : '');
      syncScoreUI();
      // 击杀时爆点火花
      addSparks(bot.pos.clone().setY(1.1), new THREE.Color(bot.color).getHex());
      if (player.kills >= PLAYER_TARGET_KILLS) {
        endMatch();
      }
    } else {
      drawBotTag(bot);
    }
  }

  function damagePlayer(dmg, source) {
    if (!player.alive || game.state !== 'playing' || player.respawnProtect) return;
    var rawDmg = dmg;
    dmg = absorbArmor(player, dmg);
    player.hp -= dmg;
    player.lastHurt = game.clockTime;
    hurtFlashVal = Math.min(1, hurtFlashVal + 0.55 + rawDmg / 40);
    AudioSys.hurt();
    if (player.hp <= 0) {
      player.hp = 0;
      player.alive = false;
      player.deaths++;
      player.respawnT = 2.6;
      player.deathBy = source ? source.name : '对手';
      if (source) {
        source.kills++;
        addKillFeed(source.name + ' <b>击杀</b> <span class="youName">你</span>', 'bot');
      }
      // 隐藏枪械与准星
      aiming = false;
      gunRoot.visible = false;
      ui.crosshair.style.display = 'none';
      var topBot = getTopBot();
      var msg = '你被「' + player.deathBy + '」击杀了<small id="respawnTxt">2.6 秒后复活</small>';
      ui.deathMsg.innerHTML = msg;
      ui.deathMsg.classList.remove('hidden');
      syncScoreUI();
      if (source && source.kills >= BOT_TARGET_KILLS) {
        syncHUD();
        endMatch();
      }
    }
    syncHUD();
  }

  function botFacingPlayer(bot) {
    var toX = player.pos.x - bot.pos.x;
    var toZ = player.pos.z - bot.pos.z;
    var toLen = Math.hypot(toX, toZ) || 1;
    var fx = Math.sin(bot.yaw), fz = Math.cos(bot.yaw);
    return (toX * fx + toZ * fz) / toLen >= BOT_FIRE_FRONT_COS;
  }

  // 是否已正对玩家：朝向误差 0.15 弧度（约 8.6°）以内视为正对，正对后才允许开火
  var BOT_AIM_COS = Math.cos(0.15);
  function botAimedAtPlayer(bot) {
    var toX = player.pos.x - bot.pos.x;
    var toZ = player.pos.z - bot.pos.z;
    var toLen = Math.hypot(toX, toZ) || 1;
    var fx = Math.sin(bot.yaw), fz = Math.cos(bot.yaw);
    return (toX * fx + toZ * fz) / toLen >= BOT_AIM_COS;
  }

  function botShoot(bot, dist) {
    var diff = DIFFICULTIES[game.difficulty];
    var from = new THREE.Vector3(bot.pos.x, 1.38, bot.pos.z);
    var fx = Math.sin(bot.yaw), fz = Math.cos(bot.yaw);
    from.x += fx * 0.6 + fz * 0.28;
    from.z += fz * 0.6 - fx * 0.28;

    var target = new THREE.Vector3(player.pos.x, player.pos.y + 1.35, player.pos.z);
    // 只能从正面开枪：目标位于侧方/背后（超出正面扇区）时不能开火
    var toX = player.pos.x - bot.pos.x;
    var toZ = player.pos.z - bot.pos.z;
    var toLen = Math.hypot(toX, toZ) || 1;
    if ((toX * fx + toZ * fz) / toLen < BOT_AIM_COS) {
      return false;
    }
    var errSpan = (0.5 + dist * 0.05) * diff.spreadMul;
    target.x += (Math.random() - 0.5) * errSpan * 2;
    target.z += (Math.random() - 0.5) * errSpan * 2;
    target.y += (Math.random() - 0.5) * errSpan;

    var dir = target.clone().sub(from).normalize();
    raycaster.set(from, dir);
    raycaster.far = 60;
    var hits = raycaster.intersectObjects(worldTargets, false);
    var end = target.clone();
    var hitWall = false;
    var targetDist = from.distanceTo(target);
    if (hits.length && hits[0].distance < targetDist - 0.5) {
      end.copy(hits[0].point);
      hitWall = true;
    }
    addTracer(from, end, 0xff6a5a);
    AudioSys.botShoot(dist);

    if (!hitWall && player.alive && !player.respawnProtect) {
      var speed = Math.hypot(player.vel.x, player.vel.z);
      var hitChance = clamp(0.5 - dist * 0.011, 0.1, 0.46) * diff.accMul;
      if (speed > 6) hitChance *= 0.65;
      hitChance = clamp(hitChance, 0.03, 0.7);
      if (Math.random() < hitChance) {
        var dmg = (6 + Math.random() * 5) * diff.dmgMul;
        if (dist < 10) dmg *= 1.2;
        damagePlayer(dmg, bot);
      }
    }
    return true;
  }

  function botMove(bot, dx, dz, speed, dt) {
    var len = Math.hypot(dx, dz) || 1;
    bot.pos.x += (dx / len) * speed * dt;
    bot.pos.z += (dz / len) * speed * dt;
    resolveCollisions(bot.pos, 0.45);
  }

  function updateBotAI(bot, dt) {
    var diff = DIFFICULTIES[game.difficulty];
    // ---- 搜索目标 ----
    var dx = player.pos.x - bot.pos.x;
    var dz = player.pos.z - bot.pos.z;
    var dist = Math.hypot(dx, dz);
    var eyeBot = new THREE.Vector3(bot.pos.x, 1.45, bot.pos.z);
    var eyePlayer = new THREE.Vector3(player.pos.x, player.pos.y + 1.5, player.pos.z);
    var los = false;
    // 复活保护期间玩家处于隐身状态，敌方无法发现、瞄准或开火
    var playerVisible = player.alive && !player.respawnProtect;

    if (playerVisible && dist < 42) {
      var dir = eyePlayer.clone().sub(eyeBot);
      var dLen = dir.length();
      dir.normalize();
      raycaster.set(eyeBot, dir);
      raycaster.far = Math.max(0.1, dLen - 0.4);
      var hits = raycaster.intersectObjects(worldTargets, false);
      los = hits.length === 0;
    }
    // 只有玩家位于正面 ±60° 范围内时才算“发现”：先转向，正对后才开火
    var facingPlayer = botFacingPlayer(bot);
    var wasLos = bot.los;
    bot.los = los && facingPlayer;
    // 脚步声：60° 外看不到玩家，但在听觉范围内能听到脚步并以 30°/秒 转向声源
    var hearing = playerVisible && player.noiseT > 0 && dist < BOT_HEAR_RANGE;

    if (bot.los && playerVisible && dist < diff.range) {
      // ---- 交火状态 ----
      // 刚发现目标时按难度给出反应延迟
      if (!wasLos) bot.fireT = diff.react;
      var desiredYaw = Math.atan2(dx, dz);
      bot.yaw = turnToward(bot.yaw, desiredYaw, BOT_COMBAT_TURN_RATE * dt);

      var wasBursting = bot.burstLeft > 0;
      bot.fireT -= dt;
      if (bot.burstLeft > 0) {
        bot.burstT -= dt;
        if (bot.burstT <= 0) {
          botShoot(bot, dist);
          bot.burstLeft--;
          bot.burstT = 0.13;
        }
      } else if (bot.fireT <= 0) {
        // 正对玩家后才开始新一轮扫射
        if (botAimedAtPlayer(bot)) {
          bot.burstLeft = Math.max(1, Math.round(3 * diff.burstMul));
          bot.burstT = 0.05;
          bot.fireT = rand(0.75, 1.4) * diff.fireMul;
        }
      }

      // 开火（扫射）期间敌方必须站定，不进行位移；非开火时照常走位
      var firing = wasBursting || bot.burstLeft > 0;
      if (!firing) {
        bot.strafeT -= dt;
        if (bot.strafeT <= 0) {
          bot.strafeT = rand(1.0, 1.9);
          bot.strafeSign = Math.random() < 0.5 ? -1 : 1;
        }
        var nx = dx / (dist || 1);
        var nz = dz / (dist || 1);
        var px = -nz * bot.strafeSign;
        var pz = nx * bot.strafeSign;
        var approach = dist > 17 ? 1 : (dist < 7 ? -1 : 0.15);
        botMove(bot, nx * approach * 0.8 + px * 0.85, nz * approach * 0.8 + pz * 0.85, 4.1 * diff.speedMul, dt);
      } else {
        bot.strafeT = Math.min(bot.strafeT, 0.55);
      }
    } else {
      // ---- 游走状态 ----
      if (hearing) {
        // 听到脚步声：停下脚步，朝声源方向以 30°/秒 转向
        bot.yaw = turnToward(bot.yaw, Math.atan2(dx, dz), BOT_HEAR_RATE * dt);
      } else {
        bot.stateT -= dt;
        var tdx = bot.target.x - bot.pos.x;
        var tdz = bot.target.z - bot.pos.z;
        var tdist = Math.hypot(tdx, tdz);
        if (tdist < 1.1 || bot.stateT <= 0) {
          pickRoamTarget(bot);
        } else {
          bot.yaw = turnToward(bot.yaw, Math.atan2(tdx, tdz), BOT_TURN_RATE * dt);
          botMove(bot, tdx, tdz, 3.3 * diff.speedMul, dt);
        }
      }
      bot.burstLeft = 0;
      if (bot.fireT > 0.5) bot.fireT = 0.5;
    }
  }

  function updateBots(dt) {
    for (var i = 0; i < bots.length; i++) {
      var bot = bots[i];
      if (!bot.alive) {
        bot.deadT += dt;
        // 倒地动画
        var fall = Math.min(1, bot.deadT / 0.45);
        bot.group.rotation.x = -Math.PI / 2 * (1 - Math.pow(1 - fall, 2));
        bot.sprite.visible = false;
        bot.respawnT -= dt;
        if (bot.respawnT <= 0) {
          respawnBot(bot);
        }
        continue;
      }

      updateBotAI(bot, dt);
      bot.group.position.set(bot.pos.x, 0, bot.pos.z);
      bot.group.rotation.set(0, bot.yaw, 0);
    }
  }

  // ============================================================
  // 玩家更新
  // ============================================================
  function updatePlayer(dt) {
    // 受伤回血（脱离战斗后缓慢恢复；血包可更快回复）
    if (player.alive && game.clockTime - player.lastHurt > 5 && player.hp < player.maxHp) {
      player.hp = Math.min(player.maxHp, player.hp + 9 * dt);
    }

    if (!player.alive) {
      player.respawnT -= dt;
      var rt = Math.ceil(player.respawnT * 10) / 10;
      var rtEl = document.getElementById('respawnTxt');
      if (rtEl) rtEl.textContent = Math.max(0, rt).toFixed(1) + ' 秒后复活';
      if (player.respawnT <= 0) {
        spawnPlayer(false);
        gunRoot.visible = true;
      }
      return;
    }

    // ---- 移动 ----
    var f = 0, r = 0;
    if (keys['KeyW'] || keys['ArrowUp']) f += 1;
    if (keys['KeyS'] || keys['ArrowDown']) f -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) r += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) r -= 1;
    var moving = f !== 0 || r !== 0;
    // Shift 静步：消除脚步声，但移动速度降低 55%
    var sneak = !!(keys['ShiftLeft'] || keys['ShiftRight']);
    var aimSpeedMul = 1 - (1 - WEAPONS[curWeapon].aimSpeed) * aimT;
    var respawnSpeedMul = player.respawnProtect ? RESPAWN_SPEED_MUL : 1;
    var speed = moving ? PLAYER_SPEED * (sneak ? PLAYER_SNEAK_SPEED_MUL : 1) * aimSpeedMul * respawnSpeedMul : 0;
    var len = Math.hypot(f, r) || 1;
    f /= len; r /= len;

    var fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    var rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
    var tvx = (fx * f + rx * r) * speed;
    var tvz = (fz * f + rz * r) * speed;
    var k = 1 - Math.exp(-13 * dt);
    player.vel.x += (tvx - player.vel.x) * k;
    player.vel.z += (tvz - player.vel.z) * k;

    // 跳跃
    if (keys['Space'] && player.onGround) {
      player.vel.y = 6.4;
      player.onGround = false;
      AudioSys.jump();
    }
    if (!player.onGround) player.vel.y -= 20 * dt;

    player.pos.x += player.vel.x * dt;
    player.pos.z += player.vel.z * dt;
    resolveCollisions(player.pos, PLAYER_RADIUS);

    player.pos.y += player.vel.y * dt;
    if (player.pos.y <= 0) {
      player.pos.y = 0;
      player.vel.y = 0;
      player.onGround = true;
    }

    // 头部晃动 + 脚步声
    if (player.noiseT > 0) player.noiseT = Math.max(0, player.noiseT - dt);
    var spd = Math.hypot(player.vel.x, player.vel.z);
    if (player.onGround && spd > 1.2) {
      player.bobT += dt * spd * 1.45;
      if (!sneak) {
        player.stepDist += spd * dt;
        if (player.stepDist > 2.5) {
          player.stepDist = 0;
          AudioSys.step();
          player.noiseT = PLAYER_STEP_NOISE_TIME;
        }
      } else {
        // 静步：不产生脚步声，也不会发出可被敌方听到的声音
        player.stepDist = 0;
      }
      player.bobOffset = Math.sin(player.bobT * 2) * 0.032 * (sneak ? 0.7 : 1);
    } else {
      player.bobOffset += (0 - player.bobOffset) * (1 - Math.exp(-10 * dt));
    }

    // 后坐力恢复
    player.recoilPitch += (0 - player.recoilPitch) * (1 - Math.exp(-9 * dt));
    player.recoilYaw += (0 - player.recoilYaw) * (1 - Math.exp(-9 * dt));
    player.spreadKick *= Math.exp(-6 * dt);

    // 视角高度（死亡时下沉）
    var targetEye = player.alive ? EYE_HEIGHT : 0.5;
    player.eyeH += (targetEye - player.eyeH) * (1 - Math.exp(-8 * dt));
  }

  function updateWeapons(dt) {
    for (var i = 0; i < weaponState.length; i++) {
      var st = weaponState[i];
      if (st.cooldown > 0) st.cooldown -= dt;
      if (st.reloading) {
        st.reloadT -= dt;
        if (st.reloadT <= 0) {
          st.reloading = false;
          st.ammo = WEAPONS[i].magSize;
          if (i === curWeapon) {
            AudioSys.reloadDone();
            syncAmmoUI();
          }
        }
      }
    }

    if (!player.alive) return;
    var w = WEAPONS[curWeapon];

    if (fireQueued) {
      fireQueued = false;
      tryShoot();
    }
    if (mouseDown && w.auto) {
      tryShoot();
    }
  }

  function updateAim(dt) {
    var w = WEAPONS[curWeapon];
    // 狙击枪拉栓期间禁止开镜
    var boltActive = curWeapon === 2 && sniperBoltT < SNIPER_BOLT.done;
    if (adsLocked && !boltActive && !aiming) {
      // 拉栓结束且玩家已松开右键，解除锁定（之后需重新按下右键才会开镜）
      adsLocked = false;
    }
    var canAim = aiming && player.alive && game.state === 'playing' && !adsLocked && !boltActive;
    var target = canAim ? 1 : 0;
    aimT += (target - aimT) * (1 - Math.exp(-w.adsRate * dt));
    if (Math.abs(target - aimT) < 0.003) aimT = target;

    // 视野缩放
    var fov = BASE_FOV + (w.aimFov - BASE_FOV) * aimT;
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    // 狙击镜遮罩：举镜到位后淡入（圆圈 + 十字分划 + 中心点），带轻微缩放
    var wantScope = curWeapon === 2 && aimT > 0.55 && player.alive && game.state === 'playing';
    if (wantScope !== scopeShown) {
      scopeShown = wantScope;
      if (wantScope) ui.scopeOverlay.classList.remove('hidden');
      else ui.scopeOverlay.classList.add('hidden');
    }
    if (scopeShown) {
      var alpha = clamp((aimT - 0.55) / 0.4, 0, 1);
      var ease = 1 - Math.pow(1 - alpha, 3);
      scopeAlpha = ease;
      ui.scopeOverlay.style.opacity = ease.toFixed(2);
      ui.scopeOverlay.style.setProperty('--scopeScale', (1.14 - 0.14 * ease).toFixed(3));
    } else {
      scopeAlpha = 0;
      ui.scopeOverlay.style.opacity = '0';
      ui.scopeOverlay.style.setProperty('--scopeScale', '1.14');
    }
  }

  function updateCamera(dt) {
    // 视角
    camera.position.set(
      player.pos.x,
      player.pos.y + player.eyeH + player.bobOffset,
      player.pos.z
    );
    camera.rotation.x = player.pitch + player.recoilPitch;
    camera.rotation.y = player.yaw + player.recoilYaw;
    camera.rotation.z = 0;

    // 枪械动画（开镜时收枪并让瞄具对准画面中心，狙击镜遮罩淡入完成后隐藏枪械）
    gunRoot.visible = player.alive && game.state !== 'menu' && !(scopeShown && scopeAlpha > 0.5);
    if (player.alive && game.state === 'playing') {
      var model = gunModels[curWeapon];
      sniperBoltT += dt;
      gunKick *= Math.exp(-11 * dt);
      reloadBlend += ((weaponState[curWeapon].reloading ? 1 : 0) - reloadBlend) * (1 - Math.exp(-10 * dt));
      switchBlend *= Math.exp(-9 * dt);

      // 开镜姿态缓动：端枪先稳后定，机械瞄具最终精确落在屏幕中心
      var pose = aimT * aimT * (3 - 2 * aimT);
      // 举镜过程中带一点侧倾和上抬弧线，端平后归零
      var arc = Math.sin(Math.PI * pose);
      var tilt = arc * 0.05;
      var lift = arc * 0.01;

      var bobScale = 1 - 0.9 * aimT;
      var bx = Math.sin(player.bobT) * 0.009 * bobScale;
      var by = Math.abs(Math.cos(player.bobT)) * 0.009 * bobScale;

      var ax = model.basePos.x + (model.aimPos.x - model.basePos.x) * pose;
      var ay = model.basePos.y + (model.aimPos.y - model.basePos.y) * pose;
      var az = model.basePos.z + (model.aimPos.z - model.basePos.z) * pose;

      // —— 狙击枪拉栓：枪身微侧、枪机后拉再前推（节奏见 SNIPER_BOLT） ——
      var boltTilt = 0;
      if (model.bolt) {
        var B = SNIPER_BOLT;
        var bt = sniperBoltT;
        var boltOff = 0;
        if (bt >= B.backStart && bt < B.backEnd) boltOff = smooth01(seg(bt, B.backStart, B.backEnd));
        else if (bt >= B.backEnd && bt < B.fwdStart) boltOff = 1;
        else if (bt >= B.fwdStart && bt < B.fwdEnd) boltOff = 1 - easeInQuad(seg(bt, B.fwdStart, B.fwdEnd));
        boltTilt = smooth01(seg(bt, B.tiltIn, B.backStart)) * (1 - smooth01(seg(bt, B.tiltOut, B.done)));
        var boltRest = model.bolt.userData.rest;
        model.bolt.position.set(boltRest.x, boltRest.y, boltRest.z + boltOff * 0.09);
        // 拉栓时把枪稍稍收回画面中央并侧倾，让枪机动作清晰可见
        ax -= boltTilt * 0.13;
        ay += boltTilt * 0.035;
        az += boltTilt * 0.015;
      }

      gunRoot.position.set(
        ax + bx,
        ay - by + lift - reloadBlend * 0.16 - switchBlend * 0.22,
        az + gunKick * 0.085 * (1 - 0.35 * aimT)
      );
      gunRoot.rotation.set(
        model.baseRot.x + (model.aimRot.x - model.baseRot.x) * pose
          - reloadBlend * 0.55 - switchBlend * 0.35 - gunKick * 0.05 * (1 - 0.4 * aimT) + boltTilt * 0.02,
        model.baseRot.y + (model.aimRot.y - model.baseRot.y) * pose + reloadBlend * 0.2,
        model.baseRot.z + (model.aimRot.z - model.baseRot.z) * pose + reloadBlend * 0.35 + tilt + boltTilt * 0.2
      );
    }
  }

  // 准星散布
  function updateCrosshair() {
    var w = WEAPONS[curWeapon];
    var gap = 5 + player.spreadKick * 10 * (1 - 0.4 * aimT) + (player.onGround ? 0 : 4);
    gap += playerShotSpread(w) * 150;
    gap *= (1 - 0.55 * aimT);
    ui.crosshair.style.setProperty('--gap', gap.toFixed(1) + 'px');
    // 开镜后淡化准星，让机械瞄具接管瞄准
    ui.crosshair.style.opacity = (1 - 0.8 * aimT).toFixed(2);
    ui.crosshair.style.display = (player.alive && !scopeShown) ? '' : 'none';
    // 命中标记衰减
    if (hitmarkerTimer > 0) {
      hitmarkerTimer -= 1 / 60;
      if (hitmarkerTimer <= 0) {
        ui.hitmarker.classList.remove('show', 'kill', 'head');
      }
    }
  }

  // 敌人视觉（血条朝向、死亡下沉）
  function updateBotVisuals(dt) {
    for (var i = 0; i < bots.length; i++) {
      var b = bots[i];
      if (!b.alive) {
        var sink = Math.max(0, b.deadT - 1.8);
        b.group.position.y = -Math.min(1.6, sink * 1.2);
      }
    }
  }

  // 受伤闪屏
  function updateHurtFlash(dt) {
    if (hurtFlashVal > 0) {
      hurtFlashVal = Math.max(0, hurtFlashVal - dt * 2.2);
    }
    var v = hurtFlashVal;
    var low = player.alive && player.hp < 35 ? (0.22 + Math.sin(game.clockTime * 5) * 0.08) : 0;
    var o = Math.min(0.85, Math.max(v, low));
    ui.hurtFlash.style.opacity = o.toFixed(2);
  }

  // ============================================================
  // 菜单相机
  // ============================================================
  var menuCamAngle = 0.6;
  function pickMenuCamPositions() { menuCamAngle = 0.6; }

  function updateMenuCamera(dt) {
    menuCamAngle += dt * 0.12;
    var r = 21;
    camera.position.set(Math.cos(menuCamAngle) * r, 11, Math.sin(menuCamAngle) * r);
    camera.lookAt(0, 1.4, 0);
    gunRoot.visible = false;
  }

  // ============================================================
  // 主循环
  // ============================================================
  var lastFrame = performance.now();
  var idleBotsT = 0;

  function animate(now) {
    requestAnimationFrame(animate);
    var dt = Math.min(0.05, Math.max(0.0001, (now - lastFrame) / 1000));
    lastFrame = now;

    if (game.state === 'playing') {
      game.clockTime += dt;
      game.time -= dt;
      if (game.time <= 0) {
        game.time = 0;
        syncHUD();
        endMatch(true);
      }

      updatePlayer(dt);
      updateMedkits(dt);
      updateWeapons(dt);
      updateBots(dt);
      updateAim(dt);
      updateCamera(dt);
      updateBotVisuals(dt);
      updateCrosshair();
      updateHurtFlash(dt);
      syncHUD();
      drawMinimap();
    } else if (game.state === 'menu') {
      updateMenuCamera(dt);
      game.clockTime += dt;
    } else if (game.state === 'paused' || game.state === 'over') {
      // 保持画面，不更新逻辑
      updateCamera(dt);
    }

    updateEffects(dt);
    renderer.render(scene, camera);
  }

  // ============================================================
  // 初始化
  // ============================================================
  player.alive = true;
  spawnPlayer(true);
  bots.forEach(function (b) { respawnBot(b); });
  syncWeaponUI();
  syncHUD();
  drawMinimap();
  pickMenuCamPositions();
  showStartOverlay();
  requestAnimationFrame(function (t) { lastFrame = t; animate(t); });

  // 暴露少量调试接口（方便排查问题）
  window.__SHOOTER__ = {
    game: game,
    player: player,
    bots: bots,
    medkits: medkits,
    HEADSHOT: HEADSHOT,
    DIFFICULTIES: DIFFICULTIES,
    camera: camera,
    startMatch: startMatch,
    damagePlayer: damagePlayer,
    damageBot: damageBot,
    updateMedkits: updateMedkits,
    PLAYER_TARGET_KILLS: PLAYER_TARGET_KILLS,
    BOT_TARGET_KILLS: BOT_TARGET_KILLS,
    WEAPONS: WEAPONS,
    playerShotSpread: playerShotSpread,
    updateBotAI: updateBotAI,
    updatePlayer: updatePlayer,
    tryShoot: tryShoot
  };
})();
