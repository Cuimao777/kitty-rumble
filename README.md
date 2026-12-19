<h1 align="center">猫咪大作战 · Kitty Rumble</h1>
<p align="center"><strong>中文</strong> · <a href="README.en.md">English</a></p>
<p align="center">从真猫的四爪步序到天台上的一次反压。一款可以边玩边拆解动作的第三人称 3D 游戏。</p>
<p align="center">
  <a href="https://play.taptap.com/p/xzq4v2-mao-mi-da-zuo-zhan"><strong>在 TapTap 开玩</strong></a> ·
  <a href="docs/GAIT.zh-CN.md"><strong>步态研究</strong></a> ·
  <a href="https://github.com/Cuimao777/kitty-rumble/releases/download/v1.0.0/kitty-rumble-gait.html">交互实验室</a> ·
  <a href="https://github.com/Cuimao777/kitty-rumble/releases/download/v1.0.0/kitty-rumble.html">下载中文离线版</a> ·
  <a href="https://github.com/Cuimao777/kitty-rumble/releases/download/v1.0.0/kitty-rumble-30s.mp4">30 秒实机演示</a> ·
  <a href="docs/ENGINEERING.zh-CN.md">工程设计</a>
</p>

[![游戏骨骼步行动图，四个颜色标记对应四爪与同步高度曲线](docs/images/stride-zh-CN.webp)](docs/GAIT.zh-CN.md)

## 一只猫走路，四只爪子先后怎么落？

看薄荷色的左后爪。它刚刚放低，橙色的左前爪还在往前探。**左后 → 左前 → 右后 → 右前**，这是我们在一段真猫行走记录里复查的顺序。到了游戏里，玩家推一下摇杆，24 根骨骼就要在移动、上坡、出爪之间接上这个节奏。

| 从真猫身上观察 | 用游戏骨骼实现 | 用程序复查 |
| --- | --- | --- |
| 读取一段 120 Hz、28 个标记点的平地行走记录，估算同侧后爪和前爪进入低速段的时差 | 让水平速度推动步态相位，分别控制前腕、后腿和脊背。加速时，前爪和对侧后爪的落点在时间上更接近 | 采样 72 条爪垫高度曲线，检查落爪顺序、首尾姿势和低位时机 |

**自己试一次。** 打开[步态实验室](https://github.com/Cuimao777/kitty-rumble/releases/download/v1.0.0/kitty-rumble-gait.html)，选「步行」，点「左后」再按左右键。切到「小跑」，看左前和右后的时间差怎样缩小。上图和查看器均调用正式版骨骼。原始研究轨迹和游戏动画分别保存。

[观察数据、计算公式与局限](docs/GAIT.zh-CN.md) · [复现分析](gait/analyze.py) · [查看骨骼代码](catcity-3d/cats.js) · [下载 Blender / FBX 动作包](https://github.com/Cuimao777/kitty-rumble/releases/download/v1.0.0/kitty-rumble-gaits.zip)

## 五片天台，六只猫

[![橘白猫和奶牛猫在屋顶腾身碰爪，双猫陪练的引擎实拍特写](docs/images/clinch.jpg)](https://play.taptap.com/p/xzq4v2-mao-mi-da-zuo-zhan)

眼前的奶牛猫带着三条鱼干。点它飞扑，抱住后连按出爪，把鱼抢过来。也可以从它身边冲上木坡，先拿水塔下的皇冠金鱼。追兵跟上来时，回头扔一颗会弹墙的毛线弹。

**《猫咪大作战》** 是一款第三人称 3D 网页对战游戏。平时和五只电脑猫抢鱼，另一位玩家随时可能接手其中一只，和你同场 PK。键鼠和触屏都可以自由转动镜头。

## 第一局

<table>
<tr>
<td width="144" align="center"><a href="https://play.taptap.com/p/xzq4v2-mao-mi-da-zuo-zhan"><img width="123" src="docs/images/taptap.png" alt="扫码打开 TapTap Play 上的猫咪大作战"></a><br><a href="docs/images/taptap.svg">放大二维码</a></td>
<td>
<strong>手机或电脑</strong>　<a href="https://play.taptap.com/p/xzq4v2-mao-mi-da-zuo-zhan">打开游戏</a>，点击对手或按 <kbd>J</kbd>。第一次操作会解锁声音。<br><br>
<strong>天台争夺</strong>　在支持公网联机的 TapTap Play 上，直接开玩就能匹配，无需等人。蓝点标出另一位玩家。有人离开时电脑接手，位置、鱼干、道具和倒计时都保留。最后 15 秒不再补位。<br><br>
<strong>和朋友单挑</strong>　两人进入 TapTap 版，打开暂停菜单的「好友房」。一人创建房间，另一人输入完整房间码。双方各带 3 条鱼干，限时 60 秒。<br><br>
<strong>离线玩</strong>　下载 <a href="https://github.com/Cuimao777/kitty-rumble/releases/download/v1.0.0/kitty-rumble.html">单文件 HTML</a>，用新版 Chrome 或 Edge 打开。单人赛、捏猫、陪练和回看均可断网使用。
</td>
</tr>
</table>

**只想单机玩**　点平台的「离开」，或在游戏菜单里选「切回单机并暂停」。你可以用同一只猫继续，之后也不会自动联机，直到在暂停菜单里重新开启「下局大乱斗自动联机」。其他赛制、离线版和恢复的存档都留在单机。

好友房由 TapTap Play 提供实时连接，需当前设备和地区支持房间功能。仅限房间码邀请，双人对局中无法暂停。

**陀螺仪转镜头**　在暂停或联机菜单中调节转速（0.2× 至 3.0×，默认 1.0×），然后打开「陀螺仪转镜头」。竖屏时左右转手机可水平转镜头，点准星回正。「方向设置」可锁定俯仰、分别反转左右或上下。「重置」恢复默认转速和方向。设置会保留，每次打开游戏需主动开启体感。触摸拖动始终可用。

TapTap Play 使用平台提供的体感数据。用 `npm start` 或 `npm run build` 生成的网页试玩时，需使用支持运动传感器的触屏浏览器和安全环境（HTTPS 或本机 localhost）。若浏览器弹出权限提示，请点允许。

## 实机画面

| 追鱼上天台 | 出爪抢鱼 |
| :--- | :--- |
| [![橘白猫背后的第三人称视角，右上角为小地图](docs/images/rooftop-zh-CN.jpg)](docs/images/rooftop-zh-CN.jpg) | [![近身命中后的光效、鱼干掉落和得分反馈](docs/images/impact-zh-CN.jpg)](docs/images/impact-zh-CN.jpg) |
| **捏一只自己的猫** | **逐帧回看侧滚反压** |
| [![捏猫界面的六种花色和三花猫全身预览](docs/images/studio-zh-CN.jpg)](docs/images/studio-zh-CN.jpg) | [![以四分之一速度回看另一只猫如何抱住前肩](docs/images/replay-zh-CN.jpg)](docs/images/replay-zh-CN.jpg) |

点击图片可查看原图。上方横幅用陪练场景的特写镜头拍摄，四张截图保留了实际游戏界面。演示视频用引擎内编排的输入和镜头，配乐为《踩过霓虹》。

## 怎么赢

| 赛制 | 时长 | 值得试的打法 |
| --- | ---: | --- |
| 天台争夺 | 90 秒 | 先收集沿途鱼干。领先的猫靠近后，优先扑它。 |
| 金鱼快跑 | 75 秒 | 皇冠金鱼更多，刷新更快。看小地图规划一条绕行路线。 |
| 无限道具 | 60 秒 | 道具用完约 3 秒补充，尽早使用能多换几轮。 |

一次只能携带一件道具。**毛线弹**会弹墙，**纸箱盾**能格挡一次攻击并反弹毛线弹，**猫薄荷**提高跑速和出爪速度，**鲭鱼锤**能震开包围你的猫。连续命中攒满三格后，下一爪会变成旋风掌。

| 操作 | 键鼠 | 触屏 |
| --- | --- | --- |
| 走位、加速 | WASD 或方向键，按住 Shift 加速 | 左侧拖动，推到底加速 |
| 转动、缩放 | 拖动、滚轮，R 回正 | 右侧拖动，双指缩放 |
| 扑击、反压 | 点对手或按 J，抱住后连按 J | 点对手或爪印，扭打时连点 |
| 跳跃、挣脱 | 空格，空中按 J 下扑 | 点双箭头，再点爪印下扑 |
| 使用道具 | E | 点道具图标 |
| 暂停、静音 | P、M | 右上角暂停和声音按钮 |

**练一次反压。** 按 P 进入「双猫陪练」，选「侧滚」再点「迎战」。绿条走完前分四次按 J，每次间隔约 0.2 秒。再练一次，试着按空格跳开。点「慢看扭打」切到 0.25×，拖动镜头查看后腿发力和翻身时机。

**捏猫与听声。** 点左上角头像可组合 6 种花色、3 种体型、3 种耳形、3 种尾形和 5 种眼色，共 810 种外观。外观不改变战斗数值。暂停菜单的「猫语声库」收录 25 段真实猫声，「声音设置」可分别调整配乐、动作、猫叫和环境音。

## 本地开发

用 Node.js 20 或更新版本运行。从仓库启动单人游戏、构建和执行核心测试都无需安装 npm 依赖。

```sh
git clone https://github.com/Cuimao777/kitty-rumble.git
cd kitty-rumble
npm start
```

浏览器打开 [天台对战](http://127.0.0.1:8794/?lang=zh-CN)、[双猫陪练](http://127.0.0.1:8794/?lang=zh-CN&practice=1) 或 [声音设置](http://127.0.0.1:8794/?lang=zh-CN&mix=1)。服务只监听本机，可用环境变量 `PORT` 更换端口。

| 命令 | 结果 |
| --- | --- |
| `npm run build` | 重建双人房裁判、两个离线游戏和 `kitty-rumble-gait.html` |
| `npm test` | 验证四爪步态、战斗、双端状态一致性、语言表和文档链接 |
| `npm run test:balance` | 跑 3 种赛制、5 种策略、5 个种子，共 75 局模拟 |
| `python tools/archive.py` | 使用 Python 3.10+ 重建、测试并生成带 SHA-256 校验的发行包 |

[下载完整工程包](https://github.com/Cuimao777/kitty-rumble/releases/download/v1.0.0/kitty-rumble-v1.0.0.zip) 后解压，打开 `猫咪大作战.html` 即可游玩。包内包含两种语言的离线游戏、步态实验室、网页源码、运行素材、文档和测试。存档由当前浏览器或平台保存，切换设备或网址可能使用不同的进度。

## 工程思路

- **让同一次扑击在不同设备上结果一致。** [战斗逻辑](catcity-3d/fight.js)以 90 Hz 的固定步长运行。单人、陪练和双人裁判共用判定规则，画面以设备能达到的帧率绘制。
- **两只猫共用一条动作时间线。** [扭打逻辑](catcity-3d/wrestle.js)记录抱肩、侧倒、蹬击、反压和分离。[骨骼系统](catcity-3d/cats.js)根据对手的姿势修正爪子落点。回看时重建这一次交锋，玩家可以重新选镜头。
- **联机裁判只接收操作和外观。** [房间裁判](catcity-3d/room-core.js)计算位置、命中和得分。客户端按平台配置接收 20 Hz 状态更新，在两次更新之间平滑显示移动。

[阅读完整工程设计](docs/ENGINEERING.zh-CN.md) · [浏览游戏源码](catcity-3d) · [查看发行文件和校验值](https://github.com/Cuimao777/kitty-rumble/releases/tag/v1.0.0)

## 版本与素材

此版聚焦五片相连的屋顶、单人赛、随局 PK 和双人好友房。城市开放世界、多人公共街区、组队任务和 Steam 客户端尚未实现。贴身翻滚时偶尔会出现局部穿插或脚掌滑动。

[素材来源与署名](catcity-3d/CREDITS.txt) 区分了 Grab3D 猫模型、Poly Haven 材质、CC0 猫声与拟音、经剪辑混音的 Suno 配乐及冲击音。动作由实时骨骼系统生成。工程包不含研究用动捕数据、参考影片、音频母带或平台账号绑定。仓库未附通用开源许可证，复用代码或素材前请分别确认授权范围。
