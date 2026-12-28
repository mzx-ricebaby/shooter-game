# SHOOTER ARENA

**Language / 言語 / 언어 / 语言:** [English](#english) · [日本語](#日本語) · [한국어](#한국어) · [简体中文](#简体中文)

---

## English

**SHOOTER ARENA · Browser 3D Arena Shooter**

A browser 3D arena shooter inspired by [Cryzen.io](https://cryzen.io): pure front-end, zero build — just open the page and play.
First-person 3D scenes are rendered with Three.js, and you fight 5 AI opponents in a 60×60 neon arena in a solo deathmatch. You win at 50 kills; the enemies win at 15 kills.

### Play Online

👉 https://mzx-ricebaby.github.io/shooter-game/

### Controls

| Action | Key |
|---|---|
| Move | `W` `A` `S` `D` / arrow keys |
| Look / aim | Mouse (pointer is locked automatically after clicking Start) |
| Fire | Left mouse button |
| Aim down sights (ADS) | Hold right mouse button (the sniper rifle has a scope) |
| Sneak (silent, 55% slower) | `Shift` |
| Jump | `Space` |
| Reload | `R` |
| Switch weapon | `1` rifle / `2` shotgun / `3` sniper |
| Pause / release mouse | `Esc` |
| Mute | `M` |

### Features

- **3 weapons**: assault rifle (full-auto, 30-round magazine; headshots deal 160 damage at close range and 140 at mid-long range), shotgun (8 pellets, devastating up close; 1.5x on headshots), sniper rifle (slow bolt-action, lethal on any hit)
- **Armor & medkits**: both you and bots have 50 armor that absorbs damage before health; 5 medkit spawn points (four map corners + near the center) are marked by red discs. Each medkit holds 500 durability and restores 30 HP per second after a 3-second delay
- **5 AI opponents**: they roam, take cover, peek out and trade fire, strafe to dodge, and each has its own health and kill count
- **5 difficulty levels**: Low / Mid / High / Xhigh / Max — difficulty increases in that order, making bots more accurate, faster, quicker to react and harder-hitting (all tiers strengthened further); selectable in the start and pause menus and saved locally
- **Movement & firing**: enemies can move freely but must stand still while firing; you can move while firing, but moving greatly increases weapon spread and reduces accuracy
- **ADS on all three weapons (hold right mouse button)**: the rifle / shotgun raise to the shoulder and smoothly align their iron sights (front post + rear sight) with the center of the screen, with 1.25x zoom, tighter spread and slower movement; the sniper rifle raises its scope for a 5x magnified circular scope view (circle + crosshair + center dot)
- **Complete combat feedback**: recoil, crosshair spread, hit markers, kill notifications, muzzle flash, tracers, spark particles, red damage vignette, WebAudio synthesized sound effects
- **Arena**: 60×60 arena + 17 covers / platforms / pillars, neon light strips and a grid floor
- **HUD**: health and armor bars, ammo, score, timer, live minimap, kill feed
- **Rules**: 5-minute deathmatch; you win at 50 kills and the enemies win at 15 kills; if time runs out, the enemies win (you lose)
- **Respawn protection**: after respawning you are invulnerable, invisible to enemies and move at 3× speed until you fire your first shot
- **Sensitivity settings**: adjustable in both the start and pause menus, saved automatically in browser local storage

### Run Locally

Just double-click `index.html` to open it in a browser, or start any static server:

```bash
python -m http.server 8080
# then open http://localhost:8080 in your browser
```

> Desktop Chrome / Edge recommended (keyboard, mouse and WebGL required).

### Project Structure

```
.
├── index.html          # Page and HUD structure
├── style.css           # UI styles
├── game.js             # Main game logic (scene / combat / AI / audio)
└── vendor/
    └── three.min.js    # three.js r149 (MIT)
```

### Technical Notes

- Rendering: Three.js r149 (bundled locally, no CDN needed)
- Audio: all sound effects are synthesized in real time with the WebAudio API — no audio asset files
- Textures: floor / crates / muzzle flash are procedurally generated with Canvas
- No dependencies, no build step — deploy directly to static hosting such as GitHub Pages

### License

MIT

---

## 日本語

**SHOOTER ARENA · ブラウザ 3D アリーナシューター**

[Cryzen.io](https://cryzen.io) にオマージュを捧げたブラウザ 3D アリーナシューター：フロントエンドのみ、ビルド不要、ページを開くだけで遊べます。
Three.js で一人称 3D シーンを描画し、5 体の AI 相手と 60×60 のネオンアリーナでソロデスマッチを繰り広げます。プレイヤーは 50 キル、敵は 15 キルで勝利です。

### オンラインプレイ

👉 https://mzx-ricebaby.github.io/shooter-game/

### 操作方法

| 操作 | キー |
|---|---|
| 移動 | `W` `A` `S` `D` / 矢印キー |
| 視点 / エイム | マウス（開始クリック後に自動でポインターロック） |
| 射撃 | マウス左ボタン |
| サイト表示（ADS） | マウス右ボタンを押し続ける（スナイパーはスコープ付き） |
| 忍び足（無音・移動速度 55% 減少） | `Shift` |
| ジャンプ | `Space` |
| リロード | `R` |
| 武器切替 | `1` アサルトライフル / `2` ショットガン / `3` スナイパー |
| ポーズ / マウス解放 | `Esc` |
| ミュート | `M` |

### ゲーム内容

- **3 種類の武器**：アサルトライフル（フルオート、30 発マガジン。ヘッドショットは近距離 160・中遠距離 140 ダメージ）、ショットガン（8 ペレット、近接戦に強い。ヘッドショット ×1.5）、スナイパーライフル（ボルト操作は遅いが、命中すれば一撃必殺）
- **アーマーと救急パック**：プレイヤーと敵の双方に、HP より先にダメージを吸収する耐久値 50 のアーマーがあります。アリーナの四隅と中央付近の計 5 か所に赤い円盤で示された救急パックのスポーン地点があり、各救急パックは耐久値 500 を持ち、3 秒の準備後に毎秒 30 HP 回復します
- **5 体の AI 相手**：徘徊し、遮蔽物を探し、顔を出して撃ち合い、ストレイフで回避します。それぞれ独立した HP とキル数を持ちます
- **5 段階の難易度**：Low / Mid / High / Xhigh / Max — この順に難しくなり、AI の命中率・移動速度・反応・ダメージが強化されます（全ランクをさらに強化済み）。開始メニューとポーズメニューで選択でき、ローカルに保存されます
- **移動と射撃**：敵は普段自由に移動できますが、射撃中は静止しなければなりません。プレイヤーは射撃中も移動できますが、移動中の射撃は武器のブレが大幅に増え、命中精度が大きく低下します
- **3 武器すべてで右クリックの ADS に対応**：アサルトライフル / ショットガンは銃を肩に引き寄せ、機械照準器（フロントサイト + リアサイト）が画面中央にスムーズに合い、視野が 1.25 倍に拡大、弾のブレが収まり移動速度が低下します。スナイパーはスコープを覗き込み、5 倍に拡大された円形スコープ視界（円 + 十字線 + 中央の点）になります
- **充実した戦闘フィードバック**：リコイル、クロスヘアのブレ、ヒットマーカー、キル通知、マズルフラッシュ、曳光弾、スパークパーティクル、被弾時の赤い画面、WebAudio による合成効果音
- **アリーナ**：60×60 のフィールド + 17 個の遮蔽物 / 台座 / 柱、ネオンライトとグリッド床
- **HUD**：HP バーとアーマーバー、弾薬、スコア、タイマー、リアルタイムミニマップ、キルフィード
- **ルール**：5 分間のデスマッチ。プレイヤーは 50 キル、敵は 15 キルで勝利。時間切れの場合は敵の勝利（プレイヤーの敗北）
- **リスポーン保護**：リスポーン後、最初の射撃を行うまで無敵・敵から不可視・移動速度 3 倍になります
- **感度設定**：開始メニューとポーズメニューの両方で調整可能、ブラウザのローカルストレージに自動保存

### ローカルで実行

`index.html` をダブルクリックしてブラウザで開くか、任意の静的サーバーを起動します：

```bash
python -m http.server 8080
# ブラウザで http://localhost:8080 にアクセス
```

> デスクトップ版 Chrome / Edge を推奨（キーボード・マウスと WebGL が必要）。

### プロジェクト構成

```
.
├── index.html          # ページと HUD の構造
├── style.css           # UI スタイル
├── game.js             # ゲーム本体のロジック（シーン / 戦闘 / AI / 音声）
└── vendor/
    └── three.min.js    # three.js r149 (MIT)
```

### 技術メモ

- レンダリング：Three.js r149（ローカルに同梱、CDN 不要）
- 音声：効果音はすべて WebAudio API でリアルタイム合成、音声ファイルなし
- テクスチャ：床 / 木箱 / マズルフラッシュは Canvas でプロシージャル生成
- 依存関係なし、ビルド手順なし。GitHub Pages などの静的ホスティングにそのままデプロイ可能

### ライセンス

MIT

---

## 한국어

**SHOOTER ARENA · 브라우저 3D 아레나 슈터**

[Cryzen.io](https://cryzen.io) 에 오마주를 바치는 브라우저 3D 아레나 슈터: 순수 프런트엔드, 빌드 없음, 웹 페이지를 열면 바로 플레이할 수 있습니다.
Three.js 로 1인칭 3D 장면을 렌더링하며, 5명의 AI 상대와 60×60 네온 아레나에서 솔로 데스매치를 펼칩니다. 플레이어는 50킬, 적은 15킬을 달성하면 승리합니다.

### 온라인 플레이

👉 https://mzx-ricebaby.github.io/shooter-game/

### 조작 방법

| 동작 | 키 |
|---|---|
| 이동 | `W` `A` `S` `D` / 방향키 |
| 시점 / 조준 | 마우스 (시작 클릭 후 자동으로 포인터 잠금) |
| 사격 | 마우스 왼쪽 버튼 |
| 조준경(ADS) | 마우스 오른쪽 버튼 누르고 있기 (저격소총은 스코프) |
| 잠행 (소음 없음, 이동 속도 55% 감소) | `Shift` |
| 점프 | `Space` |
| 재장전 | `R` |
| 무기 전환 | `1` 돌격소총 / `2` 산탄총 / `3` 저격소총 |
| 일시정지 / 마우스 해제 | `Esc` |
| 음소거 | `M` |

### 게임 내용

- **3종 무기**: 돌격소총(완전 자동, 30발 탄창; 헤드샷은 근거리 160, 중원거리 140 대미지), 산탄총(8개 탄환, 근접 폭발력; 헤드샷 ×1.5), 저격소총(볼트 조작이 느리지만 명중 시 즉사)
- **방어구와 구급상자**: 플레이어와 적 모두 체력보다 먼저 피해를 흡수하는 내구도 50의 방어구를 가집니다. 아레나 네 모서리와 중앙 부근 총 5곳에 빨간 원판으로 표시된 구급상자 스폰 지점이 있으며, 각 구급상자는 내구도 500을 가지고 3초 대기 후 초당 30 HP를 회복합니다
- **5명의 AI 상대**: 돌아다니고, 엄폐물을 찾고, 고개를 내밀어 교전하고, 스트레이프로 회피하며, 각자 체력과 킬 수를 가집니다
- **5단계 난이도**: Low / Mid / High / Xhigh / Max — 이 순서대로 어려워지며 AI의 명중률·이동 속도·반응·대미지가 강해집니다(모든 등급 추가 강화). 시작 메뉴와 일시정지 메뉴에서 선택할 수 있고 로컬에 저장됩니다
- **이동과 사격**: 적은 평소 자유롭게 이동하지만 사격 중에는 멈춰 서야 합니다. 플레이어는 사격 중에도 이동할 수 있지만 이동 사격 시 무기 탄 퍼짐이 크게 늘어 명중률이 크게 떨어집니다
- **세 무기 모두 오른쪽 클릭 ADS 지원**: 돌격소총 / 산탄총은 총을 어깨에 붙이고 기계식 조준기(전방 가늠쇠 + 후방 가늠자)가 화면 중앙에 부드럽게 정렬되며 시야가 1.25배 확대되고 탄 퍼짐이 줄고 이동 속도가 느려집니다. 저격소총은 스코프를 올려 5배 확대된 원형 스코프 시야(원 + 십자선 + 중앙 점)로 들어갑니다
- **완성도 높은 전투 피드백**: 반동, 조준선 퍼짐, 히트 마커, 킬 알림, 총구 화염, 예광탄, 스파크 입자, 피격 시 붉은 화면, WebAudio 합성 효과음
- **아레나**: 60×60 필드 + 17개 엄폐물 / 단상 / 기둥, 네온 조명과 그리드 바닥
- **HUD**: 체력 및 방어구 바, 탄약, 점수, 타이머, 실시간 미니맵, 킬 피드
- **규칙**: 5분 데스매치; 플레이어는 50킬, 적은 15킬 달성 시 승리; 시간이 끝나면 적의 승리(플레이어 패배)
- **리스폰 보호**: 리스폰 후 첫 사격을 할 때까지 무적, 적에게 보이지 않음, 이동 속도 3배가 적용됩니다
- **감도 설정**: 시작 메뉴와 일시정지 메뉴 모두에서 조절 가능, 브라우저 로컬 저장소에 자동 저장

### 로컬 실행

`index.html` 을 더블 클릭해 브라우저로 열거나, 아무 정적 서버나 실행하세요:

```bash
python -m http.server 8080
# 브라우저에서 http://localhost:8080 접속
```

> 데스크톱 Chrome / Edge 권장 (키보드·마우스 및 WebGL 필요).

### 프로젝트 구조

```
.
├── index.html          # 페이지 및 HUD 구조
├── style.css           # UI 스타일
├── game.js             # 게임 핵심 로직 (장면 / 전투 / AI / 사운드)
└── vendor/
    └── three.min.js    # three.js r149 (MIT)
```

### 기술 노트

- 렌더링: Three.js r149 (로컬 번들, CDN 불필요)
- 사운드: 모든 효과음은 WebAudio API 로 실시간 합성, 오디오 파일 없음
- 텍스처: 바닥 / 상자 / 총구 화염 모두 Canvas 로 절차적 생성
- 의존성 없음, 빌드 단계 없음 — GitHub Pages 등 정적 호스팅에 바로 배포 가능

### 라이선스

MIT

---

## 简体中文

**SHOOTER ARENA · 浏览器 3D 竞技射击**

一个致敬 [Cryzen.io](https://cryzen.io) 的浏览器 3D 竞技场射击游戏：纯前端、零构建，打开网页即可游玩。
使用 Three.js 渲染第一人称 3D 场景，自带 5 名 AI 对手，在 60×60 的霓虹竞技场里进行单人死斗，我方先拿到 50 杀获胜，敌方先拿到 15 杀获胜。

### 在线游玩

👉 https://mzx-ricebaby.github.io/shooter-game/

### 操作说明

| 操作 | 按键 |
|---|---|
| 移动 | `W` `A` `S` `D` / 方向键 |
| 视角 / 瞄准 | 鼠标（点击开始后自动锁定鼠标） |
| 射击 | 鼠标左键 |
| 开镜（瞄准） | 按住鼠标右键（狙击枪带瞄准镜） |
| 静步（消除脚步声，速度降低 55%） | `Shift` |
| 跳跃 | `空格` |
| 换弹 | `R` |
| 切换武器 | `1` 步枪 / `2` 霰弹枪 / `3` 狙击枪 |
| 暂停 / 释放鼠标 | `Esc` |
| 静音 | `M` |

### 游戏内容

- **3 种武器**：突击步枪（全自动、30 发弹匣；爆头近距离 160 伤害、中远距离 140 伤害）、霰弹枪（8 颗弹丸、近战爆发；爆头 ×1.5）、狙击枪（拉栓慢、命中即致命）
- **护甲与血包**：我方和敌方都有 50 耐久度护甲，会先于生命值吸收伤害；地图四角与中心区域共 5 个血包刷新点，红色圆盘标记刷新位置，每个血包 500 耐久度，靠近后等待 3 秒开始每秒回复 30 生命值
- **5 名 AI 对手**：会游走、寻找掩体、探头交火、走位躲避，并拥有独立血量与击杀数
- **5 档难度**：Low / Mid / High / Xhigh / Max，难度依次递增——等级越高，AI 的命中率、移速、反应与伤害越强（每档进一步加强）；可在开始菜单与暂停菜单切换，自动保存到本地
- **移动与开火**：敌方平时可以自由移动，但开火期间必须站定无法移动；我方开火时可以移动，但移动开火会大幅增加武器散布、明显降低精准度
- **三种武器均支持右键开镜**：步枪 / 霰弹枪端枪收肩、机械瞄具（前准星 + 后照门）平滑对准屏幕中心，视野放大 1.25x，散布收窄、移速降低；狙击枪举镜进入 5x 放大的圆形瞄准镜视野（圆圈 + 十字分划 + 中心点）
- **完整的战斗反馈**：后坐力、准星散布、命中标记、击杀提示、枪口火焰、曳光弹、火花粒子、受击红屏、WebAudio 合成音效
- **竞技场**：60×60 场地 + 17 个掩体 / 高台 / 立柱，霓虹灯带与网格地面
- **HUD**：血条、护甲条、弹药、比分、倒计时、实时小地图、击杀播报
- **规则**：5 分钟死斗，我方先达成 50 杀获胜、敌方先达成 15 杀获胜；时间耗尽则敌方胜利，我方失败
- **复活保护**：复活后直到第一次开火前处于无敌、敌方不可见且移动速度 3 倍的状态
- **灵敏度设置**：开始菜单与暂停菜单均可调节，自动保存到浏览器本地

### 本地运行

直接双击 `index.html` 用浏览器打开即可；或者启动任意静态服务器：

```bash
python -m http.server 8080
# 浏览器访问 http://localhost:8080
```

> 推荐使用电脑端 Chrome / Edge（需要键鼠与 WebGL 支持）。

### 项目结构

```
.
├── index.html          # 页面与 HUD 结构
├── style.css           # 界面样式
├── game.js             # 游戏主逻辑（场景 / 战斗 / AI / 音效）
└── vendor/
    └── three.min.js    # three.js r149 (MIT)
```

### 技术说明

- 渲染：Three.js r149（本地打包，无需联网加载 CDN）
- 音效：全部由 WebAudio API 实时合成，无任何音频资源文件
- 贴图：地面 / 箱子 / 枪口火焰均为 Canvas 程序化生成
- 无依赖、无构建步骤，可直接部署在 GitHub Pages 等静态托管平台

### 许可

MIT
