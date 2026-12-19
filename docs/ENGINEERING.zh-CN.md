# 猫咪大作战 · 工程设计

[返回中文首页](../README.md) · [步态研究与动作包](GAIT.zh-CN.md) · [English](ENGINEERING.en.md) · [在线试玩](https://play.taptap.com/p/xzq4v2-mao-mi-da-zuo-zhan)

这套工程从一个问题出发。两只猫抱在一起的那一秒里，玩家还能做什么？我们把扭打拆成能打断、能反压、能回看的短交锋。单人局、陪练和好友房使用同一套接触规则，方便在浏览器里反复试一个动作，再检查它在另一端是否仍然成立。

## 从按键到屏幕

```mermaid
flowchart TD
    Input["键鼠与触屏"] --> Client["main.js 输入和模式切换"]
    Client --> Solo["单人局与陪练"]
    Client --> Room["rooms.js 双人对战"]
    Solo --> Rules["world.js · fight.js · wrestle.js<br/>90 Hz 固定步长"]
    Rules --> Local["本机状态与事件"]
    Rules -->|构建时复用| Ref["room-core.js → dev/referee.mjs"]
    Room -->|方向、按键、外观| Ref
    Ref -->|20 Hz 状态与事件| Room
    Local --> View["画面和声音"]
    Room --> View
    View --> Skin["cats.js · render.js<br/>骨骼与 WebGL 2"]
    View --> Feedback["effects.js · hud.js · audio.js<br/>特效、界面与 Web Audio"]
```

[网页入口](../catcity-3d/index.html) 按顺序加载独立脚本。模块在 `Paw` 命名空间交换接口。[规则层](../catcity-3d/fight.js)只依赖输入、地图、种子和时间，不读取 DOM 或音频设备，因此 Node.js、浏览器和裁判能复用同一套逻辑。

[主循环](../catcity-3d/main.js)累积两帧之间的时间，每个逻辑步推进 1/90 秒。单帧最多计入 110 毫秒、处理 12 步，限制浏览器从后台恢复时的追帧开销。90 Hz 指逻辑频率，显示帧率取决于设备。为了让第一屏尽快可玩，场景先加载 `cat-light.bin`，再异步切换到 `cat.bin`。两份网格共用同一套骨骼。

## 一次反压怎样发生

| 实战中的贴身扭打 | 捏猫界面中的同一套骨骼 |
| --- | --- |
| [![两猫已侧倒，提示玩家继续出爪或跳开](images/tussle-zh-CN.jpg)](images/tussle-zh-CN.jpg) | [![三花猫面部和可选眼色](images/portrait-zh-CN.jpg)](images/portrait-zh-CN.jpg) |

1. **进入扭打。** 普通近身出爪命中时，[`link`](../catcity-3d/wrestle.js)检查双方是否着地、相距 0.39 到 1.237 米、地面是否够平，以及护盾和冷却等条件。屋顶边缘或斜坡上的空间不足时，攻击可走普通击退分支。
2. **共用姿势时间线。** 两只猫共用一个中心、方向、起始间距、翻滚方向和动作计时。三套节奏各有十个接触点，蹬击之间留出短暂停顿。每次触点产生 `scrap` 事件，重拍同时触发更明显的声画反馈。
3. **保留操作窗口。** 采用下表的时间门槛处理输入。裁判按双方有效出爪次数决定胜方，平手时先扑的一方保有优势。每方最多暂存一次新的出爪，防止同一批输入在一帧内叠成多次攻击。
4. **分离与计分。** 正常动作约 1.825 秒结束。获胜者触发重击，抢走对手持有的部分鱼干，并获得命中奖励。跳开会提前分离，跳过压制得分。

| 相对进入扭打的时间 | 当前规则 |
| --- | --- |
| 前 1.170 秒 | 手里有纸箱盾时，可以消耗它反制。双人局增加 4 点压制值。 |
| 前 1.229 秒 | 出爪计入压制。双人局同一玩家两次有效输入至少间隔 135 毫秒，单人局为 119 毫秒。 |
| 前 1.290 秒 | 可请求跳开。进入动作 0.28 秒后才能实际脱离。 |

**爪子怎样贴到另一只猫身上？** [`cats.js`](../catcity-3d/cats.js) 为每只猫生成 24 根骨骼的矩阵。先用一组球体近似胸腹，限制两个躯干重叠，再用带肘部方向约束的两段逆向运动学调整前腿。侧滚时从蒙皮后的身体和四肢估计支撑高度，单独处理尾巴和耳朵，避免一只耳朵把整只猫顶起来。外形影响显示，命中与得分由规则层计算。

**如何换角度看上一扑？** [`studio.js`](../catcity-3d/studio.js) 用花色、外形、动作类型、翻滚方向、间距、按键时刻和结果重建一次交锋。这样可以随时旋转镜头、按 1/60 秒逐步查看，也省去了录屏文件。回看只保留当前页面最近的交锋，慢放时静音。它不会重现其他四只猫和全场轨迹。

## 联机为何单独构建裁判

[`world.js`](../catcity-3d/world.js) 用一份地形定义描述五片屋顶、九条斜坡、障碍物和拾取点。[`mesh.js`](../catcity-3d/mesh.js) 据此生成几何体，碰撞、视线检查和寻路也读取同一份数据。

[构建脚本](../tools/build-room.cjs)预先计算 22 × 19 格的障碍物索引和 61 × 52 格的寻路图，保留电脑猫的决策与路线规则，减少房间启动开销。修改源模块后用 `npm run build` 生成 [裁判文件](../catcity-3d/dev/referee.mjs)。

演示在本机运行，接手时按 `fresh` 开局，已有存档优先在本机恢复。只有前台新开的天台争夺会自动匹配。默认公开队列每局六只猫，最多两人，单挑用独立的 `duel` 队列。第一位玩家立即开局，第二位玩家接管附近一只落地且未交手的电脑猫，继承的鱼干不计入个人纪录。短暂断线时电脑代打并保留席位，退出时释放席位。最后 15 秒停止接收新玩家。

- [客户端](../catcity-3d/rooms.js)发送递增序号、移动方向、朝向、瞄准目标、加速状态、按键位和外观。房间码只用来加入对局。
- [裁判](../catcity-3d/room-core.js)验证整数范围，忽略旧序号，按固定步长计算位置、道具、扭打和得分。输入超过 378 毫秒未更新时清除移动和待执行按键。
- 平台配置每秒 20 次同步。普通移动在相邻状态间平滑过渡。扭打期间两只猫跟随同一动作时钟，最多比最新到达的状态多推进 57 毫秒，避免四只前爪分别漂移。事件序号防止音效重播。
- 天台争夺、线上好友房和随机匹配都由 TapTap Play 运行裁判。附近联机通过 SDK 的 `nearby` 通道转发操作和画面，建房端运行同一套规则。官方本地预览也在窗口间转发，随机匹配时两端先选出一个窗口运行裁判。静态服务器和离线 HTML 保留单人玩法。
- [陀螺仪](../catcity-3d/gyro.js)通过平台消息接收屏幕坐标系下的角速度，按采样时间差调整镜头。原始采样留在本机。打开菜单、切后台或交还演示都会停止采样。

## 给命中留出声音空间

[`audio.js`](../catcity-3d/audio.js) 把四个音频文件解码为配乐、动作、猫叫和环境声。17 份猫声实录被剪成 25 个片段，另有 77 个动作与拟音片段。声音按相机方向分配左右声道。命中、格挡和蹬击由同一批战斗事件驱动声音、[特效](../catcity-3d/effects.js) 和触感反馈。

《踩过霓虹》按乐句选择潜行、追逐和决战段。倒计时还剩约 15 秒时，调度器对齐下一段重拍。重击时短暂压低配乐，给落爪和猫叫留出位置。浏览器需要用户先操作才能发声，宿主静音优先于游戏内设置。

## 改动与复测

| 要改什么 | 先读哪里 | 最容易漏掉的验证 |
| --- | --- | --- |
| 新道具或攻击 | [fight.js](../catcity-3d/fight.js)、[room-core.js](../catcity-3d/room-core.js) | 两个座位都试一次。新状态须能保存、同步并在两端还原。 |
| 新屋顶和坡道 | [world.js](../catcity-3d/world.js)、[mesh.js](../catcity-3d/mesh.js) | 检查地面高度、视线、摄像机遮挡和电脑猫路线。改变地图边界时同步检查裁判格子。 |
| 新花色或体型 | [cats.js](../catcity-3d/cats.js)、[studio.js](../catcity-3d/studio.js) | 检查外观编码上限、联机输入验证、旧存档和翻滚接触。 |
| 改界面文字 | [中文](../catcity-3d/locales/zh-CN.json)、[英文](../catcity-3d/locales/en.json) | 两种语言键名一致。中文元信息与 [game.json](../catcity-3d/game.json) 保持一致。 |

### 核心检查

```sh
npm run build
npm test
npm run test:balance
python tools/archive.py
```

- [基础测试](../tools/verify-game.cjs)检查了 1,332 组双猫姿势、36 个坡道站姿、810 种外观及扭打中途的存档恢复。[策略模拟](../tools/balance.cjs)用五种脚本策略观察得分和异常位置，实际胜率仍需玩家测试。
- [裁判测试](../tools/verify-room.mjs)逐帧比对源模块与生成裁判，覆盖双方反压、跳脱和整局天台争夺。测试模拟中途加入、断线回座、首位玩家退出与替补、收官停止匹配。
- [离线构建](../tools/pack.cjs)内联脚本、样式、网格、贴图、音频和两套语言表。[步态查看器](../tools/build-gait.cjs)只嵌入显示模型和场景需要的内容。[打包脚本](../tools/archive.py)按文件清单生成 ZIP，逐个读取归档成员核对内容。`dist/SHA256SUMS` 校验工程 ZIP、三个 HTML 及当前目录中已有的演示视频和动作包。
- 本地进度保存在浏览器或 TapTap 宿主。沿用 `city.paws.3` 存档键和第 3 版比赛数据格式。若改变字段或拾取点数量，请给 [`Match.resume`](../catcity-3d/fight.js) 加迁移与恢复测试。

### 可选的浏览器与 Blender 检查

```sh
npm ci
npx playwright-core install chromium
npm run test:browser
npm run screenshots
```

已有 Chrome 或 Chromium 时，可将 `XD_QUALITY_BROWSER` 设为其可执行文件的绝对路径，跳过下载浏览器。`XD_QUALITY_PLAYWRIGHT` 可指向已有的 `playwright-core` 模块目录。[浏览器测试](../tools/verify-audio.cjs)在隔离环境断网运行，检查声音解码、混音、静音、方位和完整的 60 秒对局。[截图脚本](../tools/screenshots.cjs)只在临时副本中接入镜头与时钟。要重新录制 30 秒演示，先安装带 libx264 的 FFmpeg 和中文字体，构建后运行 `node tools/mix-reel.cjs`。

```sh
node tools/verify-game.cjs --measure
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/verify-contact.py
```

[接触检测](../tools/verify-contact.py)用 Blender 5.2 的 BVH 查询默认双猫的前爪到对方网格的距离。取每条动作第 18 至 96 帧，共 948 帧。爪垫中心绝对距离小于 46 毫米，或采样点第 15 百分位距离的绝对值小于 24 毫米时，计为接近。948 帧至少有一只前爪接近，946 帧至少有两只。3,792 个爪垫样本中有 69 个可能穿插，名单输出到 `.taptap-dev/contact/summary.json`。凹面和开放边缘会影响有符号距离，这些数字用于筛选复查帧。

### 发布边界

[TapTap Play 创作指南](https://play.taptap.com/create/)说明如何配置官方预览。发布目录是 `catcity-3d/`，其中的 `game.json` 配置双人房与演示接管。源码和工程包均排除本机发布绑定、账号、研究资料和制作母带。[素材来源](../catcity-3d/CREDITS.txt)随网页工程一起提供。

社区版 `d37518330c24cffe817a` 已通过平台检查和联机检查。五种窗口尺寸用浏览器模拟。双人验证覆盖本机双窗口和裁判状态对照，尚未完成两台实体手机跨网络的整局测试。
