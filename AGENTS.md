# AGENTS.md

面向 AI 编码代理 / 协作者的仓库工作指南。改代码前请先读本文件。

## 项目概览

**SHOOTER ARENA** 是一个纯前端、零构建的浏览器 3D 第一人称竞技场射击游戏：

- 渲染：Three.js r149（本地打包在 `vendor/three.min.js`，不走 CDN）
- 玩法：玩家与 5 个 AI Bot 在 60×60 霓虹竞技场进行单人死斗，3 分钟 / 先到 20 杀获胜
- 零依赖、零构建，直接双击 `index.html` 或任意静态服务器即可运行
- 在线地址：https://mzx-ricebaby.github.io/shooter-game/

## 硬性规则（必须遵守）

以下三条任何情况下都不得违反：

1. **先开分支，禁止直接推送到 `main`**
   - 任何修改都必须先从 `main` 开一个新分支（如 `fix/xxx`、`feat/xxx`、`docs/xxx`）
   - 在分支上提交并推送，然后**开 PR 给项目所有者看**，不要直接往 `main` 推送
   - PR 的合并由项目所有者决定；未收到“合并”指令前不要自行合并，也不要绕过 PR 直接改 `main`
2. **严禁上传密钥、密码和本地凭据**
   - 不得把 token、API key、密码、cookie、SSH 私钥、`.env`、`.npmrc`、`hosts.yml`、`gh-auth.cfg`、`git-credentials` 等提交到仓库
   - 不得把凭据写进代码、README、AGENTS.md、提交信息、PR / Issue 内容或截图 / 日志中
   - 需要临时用凭据调用 API 时，只在系统临时目录生成临时文件，用完立即删除，并且不要打印到终端输出
3. **改完必须跑网页检查**
   - 任何改动（尤其是 `game.js` / `index.html` / `style.css`）提交前，必须在浏览器里实际跑一遍页面
   - 优先用无头 Chrome + CDP（见下文「无头浏览器验证」）：页面能正常加载、目标功能可用、控制台无 JS 报错；涉及 UI / 视觉的改动需要截图确认
   - 未通过网页检查的改动不得提交、不得开 PR

## 仓库结构

```
.
├── index.html          # 页面骨架 + HUD DOM（血条 / 弹药 / 比分 / 小地图 / 击杀播报 / 瞄准镜遮罩）
├── style.css           # 全部界面样式（霓虹主题、菜单卡片、瞄准镜、命中标记等）
├── game.js             # 全部游戏逻辑（单文件、单 IIFE，约 2300 行）
├── vendor/three.min.js # three.js r149 (MIT)，不要修改
├── README.md           # 四语言文档（English / 日本語 / 한국어 / 简体中文）
├── AGENTS.md           # 本文件
└── LICENSE             # MIT
```

## 运行与调试

本地运行：

```bash
# 方式一：浏览器直接打开 index.html
# 方式二：静态服务器
python -m http.server 8080
# 访问 http://localhost:8080
```

- 需要键鼠 + WebGL，推荐桌面版 Chrome / Edge
- 改完 JS 先做语法检查：`node --check game.js`
- 游戏通过 `window.__SHOOTER__` 暴露少量调试对象：`{ game, player, bots, camera, startMatch }`（只能在控制台 / 自动化脚本里访问，不是公开 API）

### 无头浏览器验证（推荐）

仓库没有测试框架。验证可用无头 Chrome + CDP（Node 22+ 自带 WebSocket）：

1. 把仓库复制到临时目录（**不要污染仓库**），在副本 `game.js` 的 `window.__SHOOTER__` 中按需临时加测试钩子
2. 启动：`chrome --headless=new --remote-debugging-port=9333 --use-angle=swiftshader --enable-unsafe-swiftshader --allow-file-access-from-files --window-size=1280,720 --user-data-dir=<tmp> about:blank`
3. 用 CDP `Page.navigate` 打开 `file:///.../index.html`，`Runtime.evaluate` 执行脚本，`Page.captureScreenshot` 截图
4. 常见注入：`Object.defineProperty(document, 'pointerLockElement', { get: () => document.getElementById('game') })` 绕过指针锁定；用 `canvas.dispatchEvent(new MouseEvent('mousedown', { button: 2, bubbles: true }))` 模拟右键开镜
5. 注意：无头软渲染帧率低，`dt` 被钳到 0.05，计时/动画可能比真实时间慢，必要时用测试钩子固定状态
6. 测完删除临时目录

## game.js 代码地图（自上而下）

| 分区 | 内容与关键符号 |
|---|---|
| 基础工具 | `clamp` `rand` `lerpAngle` `turnToward` `smooth01` `seg` `easeInQuad` |
| 常量 / 地图 | `ARENA_HALF=30` `TARGET_KILLS=20` `MATCH_TIME=180` `BOT_COUNT=5` `BASE_FOV=78` `SPAWNS` `CRATES`(17 个掩体) `WALL_BOXES` `colliders` `WEAPONS` `SNIPER_BOLT` `HEADSHOT` `BOT_DEFS` `DIFFICULTIES` `fovForZoom()` |
| 渲染器 / 场景 / 相机 | WebGLRenderer、雾、灯光 |
| 贴图工厂 | `makeTex()`（Canvas 程序化生成地面 / 箱体贴图） |
| 世界搭建 | `addNeon()` `getCrateMat()` 场地、箱子、霓虹灯带 |
| 音效 | `AudioSys`（WebAudio 实时合成，无音频文件）：`shoot` `botShoot` `hit` `kill` `hurt` `empty` `reload` `reloadDone` `step` `switchWeapon` `jump` `toggleMute` |
| 玩家 / 武器状态 | `player` `weaponState` `curWeapon` `aiming` `aimT` `scopeShown` `scopeAlpha` `adsLocked` `game`（含 `sens` / `difficulty`）|
| 第一人称枪械模型 | `buildGun(kind)`（返回 `group/muzzlePos/bolt/basePos/baseRot/aimPos/aimRot`）、`gunModels`、`muzzleFlash`、`sniperBoltT` |
| 敌人（Bot） | `drawBotTag` `createBot`（命中盒：`hitbox` 躯干 + `headbox` 头部）`placeBotAtSpawn` `respawnBot` `pickRoamTarget` |
| 碰撞 / 射线 | `resolveCollisions` `pointBlocked` |
| 特效 | `addTracer` `addSparks` `updateEffects` |
| DOM 引用 | `$` `ui` 对象（所有 HUD 元素） |
| 小地图 | `drawMinimap` |
| 输入 | `keys` `mouseDown` `fireQueued`、键盘 / 鼠标 / 指针锁定事件 |
| 界面 | `controlsHTML` `difficultyHTML` `setDifficulty` `showStartOverlay` `showPauseOverlay` `showEndOverlay` |
| 比赛流程 | `resetAim` `spawnPlayer` `startMatch` `beginPlaying` `pauseGame` `resumeGame` `goMenu` `endMatch` |
| 战斗逻辑 | `startReload` `switchWeapon` `triggerMuzzleFlash` `tryShoot` `damageBot` `damagePlayer` `botShoot` `botMove` `updateBotAI` `updateBots` |
| 玩家更新 | `updatePlayer` `updateWeapons` `updateAim` `updateCamera` `updateCrosshair` `updateBotVisuals` `updateHurtFlash` |
| 菜单相机 / 主循环 / 初始化 | `updateMenuCamera` `animate`、`window.__SHOOTER__` |

主循环 `animate()` 在 `game.state === 'playing'` 时每帧依次调用：
`updatePlayer → updateWeapons → updateBots → updateAim → updateCamera → updateBotVisuals → updateCrosshair → updateHurtFlash → syncHUD → drawMinimap`。

## 核心玩法参数（改数值前先看这里）

### 武器（`WEAPONS`，`game.js` 顶部）

| id | rate（开火间隔 s） | damage | 弹匣 | 换弹 | 射程 | 开镜倍率 | 备注 |
|---|---|---|---|---|---|---|---|
| `rifle` | 0.105（全自动） | 18 | 30 | 1.6s | 90 | 1.25x | 爆头：≤20m 140，>20m 70 |
| `shotgun` | 0.85 | 11 × 8 弹丸 | 6 | 2.1s | 30 | 1.25x | 14m 后衰减；爆头 ×1.5 |
| `sniper` | 1.85（拉栓慢） | 150（任何命中致命） | 5 | 2.5s | 150 | 5x | 爆头 ×1.5；开火强制退镜并锁定到拉栓结束 |

- 开镜放大倍率通过 `aimZoom` 定义，FOV 由 `fovForZoom(zoom)` 按 `BASE_FOV` 换算（不要直接写死 FOV）
- 爆头相关常量：`HEADSHOT = { rifleNear: 140, rifleFar: 70, rifleNearDist: 20, otherMul: 1.5 }`
- 步枪爆头距离用 `eyePos.distanceTo(endPoint)` 计算，≤20m 用 `rifleNear`，否则 `rifleFar`
- 目标没有爆头判定时不要直接改 `damageBot` 调用点：`tryShoot` 里射线命中 `headbox`（`userData.headshot = true`）才算爆头

### 狙击枪拉栓 / 开镜锁

- `SNIPER_BOLT` 定义拉栓节奏（秒，自开火起算）：`tiltIn/backStart/backEnd/fwdStart/fwdEnd/tiltOut/done`
- 动画（`updateCamera`，`sniperBoltT` 驱动）与音效（`AudioSys.shoot('sniper')` 中的延迟音）共用这套常量，调整节奏只改这里
- 开火时（`tryShoot`）：`sniperBoltT = 0`、`aiming = false`、`adsLocked = true`
- `updateAim`：`canAim` 要求 `aiming && !adsLocked && !boltActive`；`adsLocked` 只在「拉栓结束且右键已松开」时解除，之后必须**重新按下右键**才能再开镜（不要改成自动回镜）
- `updateCamera`：`boltTilt` 让枪身收回画面中央并侧倾，`bolt` 子模型沿 z 后拉 0.09 再前推

### 难度（`DIFFICULTIES`，索引 0–4）

| 索引 | 名称 | 说明 |
|---|---|---|
| 0 | Low | 轻松热身 |
| 1 | Mid | 普通 |
| 2 | High（默认） | 与初始版本手感一致，所有倍率基准 = 1 |
| 3 | Xhigh | 更准、更快、更痛 |
| 4 | Max | 极限挑战 |

- 倍率字段：`dmgMul` `accMul` `spreadMul` `fireMul` `burstMul` `speedMul` `turnMul` `range` `react`，读取位置：`botShoot`（伤害 / 散布 / 命中率）与 `updateBotAI`（距离 / 转向 / 移速 / 连发 / 开火间隔 / 反应延迟）
- 新增或调整难度时必须保证 5 档从上到下**严格递增**（难度越大：伤害 / 命中 / 移速 / 转向 / 连发 / 距离越大，散布 / 间隔 / 反应越小）
- 默认 `game.difficulty = 2`；`setDifficulty()` 会写 `localStorage`

### 设置持久化（localStorage）

- `shooter.sens`：鼠标灵敏度（0.3–2.5）
- `shooter.difficulty`：难度 id 字符串（`low` / `mid` / `high` / `xhigh` / `max`）

## 编码约定

- **纯前端、零依赖、零构建**：不引入 npm / 打包器 / CDN / 外部字体或图片；音效全部用 `AudioSys` 里的 `noise()` / `tone()` 合成，贴图用 Canvas 生成
- **ES5 风格**：`game.js` 全部使用 `var` + `function`，不使用 `let` / `const` / 箭头函数 / 模板字符串 / 可选链等；新代码请保持一致
- **单 IIFE + 严格模式**：所有逻辑写在 `game.js` 的 `(function () { 'use strict'; ... })()` 里；不要往全局挂变量（调试对象除外）
- **注释与界面文案用中文**：代码注释、菜单 / HUD / 击杀播报均为中文；`index.html` 的 `lang="zh-CN"`
- **不要动 `vendor/three.min.js`**，Three.js 固定为 r149（UMD，`window.THREE`）
- **不要整体重排 / 重格式化文件**：只改相关行，保持原有缩进（2 空格）和 CRLF 工作区风格，避免产生整文件 diff
- 游戏对象 / UI 引用通过 `ui` 对象和 `setText()` 缓存更新；新增 HUD 元素时同步改 `index.html`、`style.css`、`ui` 引用三处
- 新增要持久化的设置：在 `game` 对象加默认值 → 初始化处读 localStorage → 对应输入事件里写 localStorage（参考 `sens` / `difficulty` 的写法）
- 关键状态命名保持语义清晰：`aimT`（0–1 开镜插值）、`scopeShown/scopeAlpha`（狙击镜遮罩）、`gunKick`（后坐力）、`switchBlend`（切枪）、`adsLocked`（狙击开镜锁）

## README 约定

README 有四个完整语言版本，**顺序固定**：

1. `## English`
2. `## 日本語`
3. `## 한국어`
4. `## 简体中文`

- 文件最开头是品牌名 `# SHOOTER ARENA` + 四语语言切换超链接（锚点：`#english` `#日本語` `#한국어` `#简体中文`），不要改成纯英文标题或删掉链接
- 每个语言段落开头有一行本地化的完整标题（如 `**SHOOTER ARENA · 浏览器 3D 竞技射击**`）
- 每个语言段落都包含相同的 7 个小节：在线游玩 / 操作说明 / 游戏内容 / 本地运行 / 项目结构 / 技术说明 / 许可
- **改功能或数值说明时，四种语言必须同步修改**，保持内容一致
- 代码块里的注释在各语言版本中也要翻译（如 `# 页面与 HUD 结构`）

## Git / PR 工作流

- 主分支：`main`（GitHub Pages 直接从 `main` 发布，推送即上线）——**禁止直接向 `main` 推送**，必须走分支 + PR
- 修改流程：从 `main` 开特性分支（如 `fix/headshot-damage`）→ 提交 → 推送分支 → 开 PR 给所有者审阅 → （收到指令后）合并
- 提交信息使用中文 + Conventional Commits 前缀：`feat:` / `fix:` / `docs:`（参考 `git log`）
- 提交信息里写清具体改动点（分条列出）；修复 Issue 时在提交或 PR 描述中写 `Closes #N` / `Fixes #N`，GitHub 会在合并后自动关闭对应 Issue
- PR 描述用中文写清「问题 / 改动 / 验证」；合并后删除已合并的远程分支并同步本地 `main`
- **凭据纪律**：不提交任何密钥 / 密码 / 本地凭据文件；临时测试目录、截图、凭据文件一律不进仓库，测试在系统临时目录里做，用完清理

## 修改后的自检清单

- [ ] 已在从 `main` 切出的分支上提交，**没有直接推送到 `main`**，并已开 PR 给所有者审阅
- [ ] 未提交任何密钥 / 密码 / 本地凭据，也未在 PR / 提交信息 / 日志中泄露凭据
- [ ] **已跑网页检查**（浏览器 / 无头 Chrome 实际运行页面，目标功能可用，控制台无 JS 报错；UI 改动有截图确认）
- [ ] `node --check game.js` 通过
- [ ] 实际跑一遍相关功能（开镜、切枪、射击、换弹、菜单、暂停），确认无报错
- [ ] 涉及 UI 的改动：开始菜单、暂停菜单、结算界面都看一眼
- [ ] 涉及数值的改动：确认与 README 的描述一致，且四种语言已同步
- [ ] 没有引入外部依赖 / CDN / 构建步骤
