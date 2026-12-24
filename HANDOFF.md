# MotionPlay · AI 开发交接

## 从哪里继续

先读 [AGENTS.md](AGENTS.md) 顶部与 S 系列任务、[README](README.md) 和 [设计](MotionPlay-Design.md)，再运行 `git status -sb`、`git log -3 --oneline`。任务状态以 AGENTS 当前表为准，历史实验不能当作当前默认值。唯一推送目标为 tomhunts/MPG。

可直接交给下一位 AI 的任务：

> 接手 v0.4.0 近距离单手射击，优先处理 S2g。先核对当前实现和可用实测记录，复现快速横移时准星消失。若没有新日志，先用合成输入测试日志统计，并提供可在本机运行的离线分析工具。区分无手、重复检测、身份异常、越界、结果过期和回调断流。找到证据后一次只改一个变量。保留免校准、丢失禁射、恢复复位和单发计分。运行测试和构建，把证据与未验证项写回 AGENTS.md。

## 代码地图

| 入口或模块 | 修改位置与约束 |
|---|---|
| [index.html](index.html)、[range.ts](src/range.ts) | 射击页面、默认参数、生命周期、帧调度、游戏与日志接线。旧版 lab.html 和 src/main.ts 仅供回归 |
| [capture.ts](src/capture.ts) | 请求前置相机，理想值 1280×720、60 FPS，浏览器实际交付可能更低。停止时释放视频轨 |
| [pose.ts](src/pose.ts)、[inference.ts](src/inference.ts) | 通用 Worker 管线，游戏仅用 hand。一次一帧，忙时跳过中间帧。GPU 报错或加载、单次推理超时 5 秒回退 CPU |
| [aim.ts](src/aim.ts) | 同手锁定、掌心 0/5/9/13/17 平均、水平镜像、活动框、滤波和丢手保护。不要重复镜像或按屏幕左右换手 |
| [trigger.ts](src/trigger.ts) | 拇指 2/3/4 号点，弯曲触发与伸直复位分开。弯指入画、丢手和预测位置不得开火 |
| [game.ts](src/game.ts) | practice → countdown → playing → finished。用有效时间计时，时间戳去重，epoch 防止旧帧击中新靶。命中和绘制共用几何 |
| [rangeView.ts](src/rangeView.ts)、[range.css](src/range.css)、[shot.ts](src/shot.ts) | Canvas、预览、特效、页面和本地枪声。渲染不能产生射击事件 |
| [diagnostics.ts](src/diagnostics.ts) | 环形日志、输入宽度和限频。帧字段在 range.ts 的 log.add 构造 |
| [prepare.mjs](prepare.mjs) | 下载并校验模型、复制 WASM、生成 Worker。改 inference.ts 后重启 pnpm dev。不要直接改 public、.aim-public 或 dist |

## S2g · 先量化快速移动问题

**已知证据**　v0.3.1 阶段一次 108 帧日志中，CPU、480×270 平均约 5.7 FPS，8 帧出现两只右手、7 帧无手。之后已调整超时逻辑。该样本没有给出 GPU 对照、相机曝光或动作到屏幕的实测延迟，不能推导 15 FPS 是上限。私人日志未随仓库分发。

**复测步骤**

1. 固定设备、浏览器、光照、距离和惯用手。打开性能监控和识别日志，预热后开始。保持默认 CPU、480 px、60 FPS 上限、45% 框、标准防抖。
2. 先保持拇指伸直，在框内慢移和快移各 10 次，静止 5 秒，再原地单发 10 次，出框恢复 5 次。出现异常时点标记。每组导出 JSON，另记实际动作和相机 FPS。
3. 每次只改一项并与默认值比较。先降输入到 360 px，再单独试 15 FPS 上限，最后在原设置下试 GPU。记录实际 backend，回退 CPU 的样本单独列出。
4. 同一动作重复测。优先减少框内无有效准星的总时长，同时核对误发、漏发和命中。若降低分辨率导致拇指漏检增加，记录代价后再决定默认值。

**如何读 schema 1**　筛选 entries 中 type 为 frame 的记录，按 round、配置及连续记录区间分组。时间单位是毫秒。先看 overwritten，避免把被覆盖的样本当作完整一局。

- 用相邻 receivedAt 间隔统计实际回调频率和长间隔。inferenceMs 是模型耗时，receivedAt − time 是提交到结果的耗时，建议同时报告中位数和 P95。二者均不等于端到端延迟。
- stale 表示结果超过 400 ms。回调断流则可能根本没有新日志行，要看相邻记录间隔并排除后台、停止和结算。仅靠间隔不能证明相机故障。
- 对新鲜帧检查 hands 数量、label、score、aim.reason、aim.warning 和 aim.point。灰色 aim.ghost 不可射击。分别统计无手、重复或多手、身份变化、越界与待确认，保留未分类帧。失效帧比例和失效时长分别报告。
- 核对 hands[].thumb.angle、aim.trigger、shot、outcome、stage 和 score。真实误发或漏发需对照人工动作记录。日志不含视频，不能仅凭无手断定运动模糊。

记录模板：设备 / 浏览器 / 光照与距离 / 相机分辨率和 FPS / 实际后端 / 输入宽度与上限 / 动作次数 / 回调 FPS / 结果耗时 P50、P95 / 框内中断次数和时长 / 漏发与误发 / 端到端延迟及测量方法。缺失项写未测。

## S1a · 边缘手感

固定手掌朝向和深度，按等距离标记横移，分别对比 45% 与 60% 活动框、关闭与标准防抖。比较镜像后的 aim.palm 和 aim.point。同一轴在框内的理想值为 `0.5 + (palm - 0.5) / range`。合成等距输入没有复现明显边缘衰减。若掌心已偏移，先查姿态、距离和识别。若掌心稳定而准星滞后，再查滤波。暂不默认加入非线性加速。

## 每次交付前

- 运行 `pnpm test`、`pnpm build`、`git diff --check`。重点看 [aim](test/aim.mjs)、[trigger](test/trigger.mjs)、[game](test/game.mjs) 和 [diagnostics](test/diagnostics.mjs)。
- 真人回归覆盖练习、倒计时、空枪、命中、越界暂停、伸直恢复、结算、重开和退出灭灯。区分自动测试、临时虚拟相机回放和真人实测。仓库的单元测试不包含浏览器回放脚本。
- 更新任务表、顶部摘要及日志。保留历史记录，不提交个人 JSON、相机画面或生成目录。未收到新方向前不扩展全身识别或手机配对。
