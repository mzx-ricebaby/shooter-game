# NOTES

## 项目概况

- 浏览器端 3D 竞技场 FPS，Three.js 直接渲染，无构建步骤、无新增依赖。
- 仓库：`mzx-ricebaby/shooter-game`（本地 `D:/pi-demo/shooter-game`）
- 线上地址：https://mzx-ricebaby.github.io/shooter-game/
- 远端：`ssh://git@ssh.github.com:443/mzx-ricebaby/shooter-game.git`
- 当前分支 / 最新提交：`main` @ `a26fde1`（已与 `origin/main` 同步）
- 文件结构：
  - `index.html`：页面结构、HUD/菜单、引入 `style.css` 与 `game.js?v=...`
  - `game.js`：全部游戏逻辑
  - `style.css`：界面样式
  - `vendor/three.min.js`：Three.js
  - `README.md`：英 / 日 / 韩 / 中四语言说明

## 当前玩法与规则

- 3 分钟死斗：我方 50 杀获胜，敌方 15 杀获胜；时间耗尽时击杀数高者获胜。
- 5 档 AI 难度：`Low / Mid / High / Xhigh / Max`，参数在 `DIFFICULTIES`。
- 敌方开火扫射期间站定不动；我方移动开火会显著增大散布（`playerShotSpread`，ADS 无法抵消移动惩罚）。
- 三种武器：步枪 / 霰弹枪 / 狙击枪；右键 ADS（步枪/霰弹 1.25x，狙击 5x 圆形瞄准镜）；支持爆头。
- 护甲上限 50；`restoreVitals(entity)` 统一负责出生/复活/回菜单时回满生命与护甲。
- 医疗包：
  - 5 个刷新点 `MEDKIT_SPOTS = [[-26,26],[26,26],[-26,-26],[26,-26],[0,6]]`
  - 红色圆盘标记 + 医疗包模型；耐久 500，3 秒后开始治疗，30 HP/s，耗尽后 20 秒刷新
- 复活保护（当前逻辑，2026-12-27 改为“直到第一次开火”）：
  - 仅复活触发，首次开局不触发
  - 保护期间：无敌、敌方无法发现/瞄准/开火、移动速度 3 倍
  - 第一次实际开火（`tryShoot` 成功扣弹）或返回菜单时结束
  - 状态字段：`player.respawnProtect`（布尔值）
  - 相关位置：`spawnPlayer`、`goMenu`、`tryShoot`、`damagePlayer`、`botShoot`、`updateBotAI`、`updatePlayer`
- 调试接口：`window.__SHOOTER__` 暴露 `game/player/bots/startMatch/damagePlayer/damageBot/updatePlayer/updateBotAI/tryShoot/...`，用于浏览器自动化测试。

## 缓存版本（重要）

- GitHub Pages 有缓存，修改静态资源后必须更新 `index.html` 中的查询版本号：
  - 当前：`game.js?v=20261227-6`
  - 当前：`style.css?v=20261227-3`
- 改 `game.js` 或 `style.css` 时同步递增 `?v=` 版本号。

## 验证方式

- 语法检查：`node --check game.js`
- 必须用浏览器实际打开页面验证（AGENTS 要求），不能只看文件存在。
- 无头 Chrome 测试可用：
  - Chrome：`C:/Program Files/Google/Chrome/Application/chrome.exe`
  - 本地服务：`python -m http.server <port> --bind 127.0.0.1`
  - 参数：`--headless=new --enable-unsafe-swiftshader --use-angle=swiftshader --remote-debugging-port=<port>`
  - 无头软件渲染帧率较低，涉及计时的逻辑测试应直接调用 `updatePlayer(dt)` 分步推进，不要依赖真实等待时间。
- 测试脚本放在 `D:/pi-demo`，验证后删除，不要提交临时文件或截图。
- 部署验证：推送后轮询 `https://mzx-ricebaby.github.io/shooter-game/index.html?cb=<时间戳>`，确认出现新的 `?v=`，再检查线上 `game.js` 包含新逻辑（Pages 生效通常约 40–60 秒）。

## Git / GitHub 操作

- 无 `gh` CLI；GitHub API 用 `curl --ssl-no-revoke`。
- Token 获取：
  - `printf 'protocol=https\nhost=github.com\n\n' | git credential fill`
- 默认流程：开分支 → 提交 → 开 PR（写清楚改了什么、怎么验证的、会不会影响线上；关联 Issue 写 `Closes #N`）→ 等用户确认后合并。
- 用户明确说“直接合并 main / 直接推送到 main”时，可直接提交并推送 `main`。
- 不要使用 `--force` / `--hard`；不要提交密钥、密码、`.env`；不要安装新依赖（必须先问）。
- 回复用户使用简体中文；README 改动需同步英、日、韩、中四语言小节。
- 当前工作区注意：`AGENTS.md` 有本地未提交修改（规则段落被删减），不要误提交或覆盖该改动。

## 近期已完成

- Issue #5：医疗包与护甲、爆头、AI 5 档加强（PR #6 已合并）
- Issue #7：复活护甲归零修复（PR #8 已合并）
- 5 个医疗包刷新点 + 红色圆盘标记（PR #9 已合并）
- Issue #10：复活保护（PR #11 已合并并自动关闭 Issue）
- AI 全档进一步加强、敌方开火站定、移动散布增强
- 胜负目标改为我方 50 杀 / 敌方 15 杀
- 静态资源版本号避免浏览器缓存旧页面
