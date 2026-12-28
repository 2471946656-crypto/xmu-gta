# 工程工作流与协作管线

本文件说明各框架工具的职责与衔接方式，详细约束见 [AGENTS.md](../AGENTS.md)。

## 目录职责

| 路径 | 职责 |
|---|---|
| `art/source/` | Blender 参数化建模与材质烘焙脚本 |
| `art/` | 可编辑 `.blend` 源文件与资产依赖清单 `art/manifest.json` |
| `art/library/` | 本地 CC0 原始贴图采样（大文件被忽略，保留脚本） |
| `public/` | 运行时加载的压缩 `.glb` 与 WebP 贴图 |
| `src/` | Three.js 运行时场景、渲染、角色、交通、声音与交互 |
| `tools/` | 硬件预算、任务串行锁、校准渲染、只读审计、受检打包、自动检查与协作者校验工具 |
| `tasks/` | 已审阅的固定协作者任务目录与结果规范 |
| `docs/` | 工作流说明、制作日志、交叉审查记录与公开资产基线 |
| `tests/framework/` | 框架脚本的自动化单元测试 |
| `.work/` | 本机缓存、任务锁、指标日志与审计报告（不入 Git） |

## 管线流程

```mermaid
flowchart LR
  A["art/source/*.py"] --> B["art/*.blend"]
  B --> C["tools/inspect_blend.py (via tools/slot)"]
  C --> D["art/exports/*.glb"]
  D --> E["tools/pack.py (incremental + gltf-transform)"]
  E --> F["GLB header / NaN check"]
  F --> G["public/*.glb"]
  G --> H["tools/check.py + npm test + npm run build"]
```

## 常用命令

| 命令 | 说明 |
|---|---|
| `npm run budget` | 生成本机配置与资源报告 `.work/machine.json` |
| `npm run pilot` | 通过 `tools/slot` 执行双视角 640×400、8 样本校准渲染 |
| `npm run audit:blend` | 通过 `tools/slot` 对 `art/manifest.json` 中公开 `.blend` 做只读审计 |
| `npm run pack -- <id...>` | 增量检查 `.blend` 并按清单参数压缩导出至 `public/`（支持 `--all`、`--force`） |
| `npm run check` | 运行清单、隐私、GLB 二进制/NaN 与基线回归检查（无需 Blender） |
| `npm test` | `tsc --noEmit` + 框架单元测试 + `tools/check.py --ci` |
| `npm run build` | 类型检查 + Vite 构建 + `dist/` 卫生检查 |
| `npm run collab:tasks` | 查看可领取的固定协作者任务 |
| `python3 tools/check.py --privacy-staged` | 提交前仅扫描已暂存文件是否含隐私/个人路径/禁止资产 |
| `python3 tools/collab.py frames <dir>` | 校验渲染序列 PNG 完整性（签名/IHDR/IEND/CRC）、缺帧与依赖过期 |
| `python3 tools/collab.py verify <dir>` | 校验外部协作者手动提交的结果目录 |

## 基线与增量策略

- 公开资产基线保存在 [docs/baseline/assets.json](baseline/assets.json)，只包含 `visibility: "public"` 的 `.blend` 与 `.glb` 指标，不含本地私有资产。
- `tools/check.py` 在发现文件体积或三角面数相对基线增长超过 `art/manifest.json` 中 `diagnostics.growthWarningRatio`（默认 20%）时会发出告警，由负责人结合视觉效果判断是否更新基线；明确损坏、NaN、缺失必需资产和隐私违规会直接拦截退出码 1。
- 确需刷新基线时显式运行 `python3 tools/check.py --blend-reports --update-baseline`。
- `tools/pack.py` 将 `(export sha256, blend sha256, packOptions)` 摘要写入 `.work/cache/pack-state.json`，未变动时自动跳过重打包。

## 打包与公开仓库注意事项

- `art/pack`、`art/source/transport_build.sh` 与 `tests/arch/bake.sh` 均已委托至 `tools/pack.py`，确保所有入口走同一受检管线。
- Git LFS 暂未在本机启用；[.gitattributes](../.gitattributes) 已预留 LFS 注释配置，若公开资产体积持续增长再由发起人统一决定是否启用。

## 人物精修

翔安东门人物的[实机与动作复核](previews/char-arrival/README.md)以一次入学为单位。依次检查从东门出发、接近迎新同伴、挥手、交出或接回行李、骑行、到接待处。先记录方案、空间约束、退路和基线机位，交叉审查后再动源模型。每轮保留失败样本，修复后从常用跟随视角和反方向复看。近景放大检查发根、后颈、衣领、肩带、指尖和鞋底。

### 主角资产

- `art/Cast.blend` 是共用母版。由 `art/source/char_arrival.py` 读取 CampusB，单独生成 `art/Char_Arrival.blend` 和中间导出。先备份已有手调文件，生成器会写入上述专用路径。只验证运行时改动时使用已提交的 GLB。
- 面部、服装、背包共用 `Arrival_Near`。保留 `CampusB_` 关节前缀、`Tone` 顶点色、`Finish` 槽位与粗糙度。修改眼球壳体须同步更新眼球枢轴。拉片转轴设在拉链头，包带固定到胸部。骨骼修改后复开母版，跑六个机位，并用打包后的网格复核权重和接触。
- `public/char/Arrival.glb` 专供玩家跟拍。加载异常时沿用原版 CampusB。翔安第一位志愿者使用 `public/char/Welcome.glb`。行李、其他迎新同伴、接待和行人沿用 `Cast.glb`。原有人物头、手的 CC0 出处见 [refs/cast](../refs/cast/README.md)。

在仓库根目录使用已校准的 Blender。以下 RAM、GPU、磁盘预算是本次样本，按本机实测修订。

```sh
python3 tools/slot --budget 2000,0,180 blender -b --factory-startup -t 3 --disable-autoexec --python-exit-code 1 -P art/source/char_arrival.py
npm run pack -- char-arrival --force
python3 tools/slot --budget 2300,0,160 blender -b --factory-startup -t 3 --disable-autoexec --python-exit-code 1 -P art/source/char_arrival_views.py
python3 tools/slot --budget 1050,0,48 node tests/terrain/castMotion.mjs
```

### 动作与验收

- `src/game.ts` 先更新碰撞后的位移、朝向、地面与同伴路径。`src/scene/arrival.ts` 完成箱体避让、转向、握柄坐标转换和地面采样。最后由 `cast.ts` 求解骨架。手掌位置和朝向必须从本帧箱柄读回，失去接触时张手，回到可达范围再抓握。
- `bodyMotion.ts` 处理加减速、侧倾、注视、起跳、落地和鞋底贴合。`expression.ts` 与 `packMotion.ts` 处理主角面部和背包。读档时清除上一次的惯性。相机、行走碰撞与存档位置始终跟随物理根节点。
- 用生产 GLB 测支撑期逐帧滑移、坡地、跳跃、挥手、转交、踏板、远处分档与缺失资源回退。检查入口同时覆盖角色单独调用与迎新队列调用。握点误差只说明两个标记位置，手指穿透另看近景。对比晴、雨、夜原画布及含阴影绘制量，帧率须在目标设备另测。

### 人物精修二期 · 双人交接、变向与骑行

[东门同机位图与数据](previews/arrival-contact/README.md)以 b241931 为基线。每轮先保存旧版同一动作的失败帧，写明谁承重、谁控制位移、发生中断时退回哪里。按模型结构、动作、材质光影和空间关系分别复核后实施。开发者和复审者从普通跟拍、反向和手部特写重新看一遍。

1. **双人交接**。`game.ts` 响应 E 请求，等玩家停稳，再让 `handoff.ts` 校验同伴路径、站位、行李净空与高差。每帧先更新站位与箱子，再算两人各自的局部握点。骨架求解后读回掌心。两点各距目标小于 9 mm 且共同持续至少 0.20 秒，原持有人才开始松手。二期在收回箱子后提交归属。三期已将提交提前到共握完成的同一帧。读档和中断要覆盖交出、接回两个方向。保留现有存档格式。
2. **手部**。检查横杆直段与指节蒙皮，沿杆区分左右握点。调整 `cast.ts` 的握点、肘部方向、前臂旋转或拇指时，连测箱子、车把、芙蓉推车和挥手。取相同手指姿势的曲率无法证明碰到了杆，须看指尖是否绕到下方、掌指是否互穿。
3. **变向**。`footPlant.ts` 从实际父节点读取运动量。脚跟或前掌承重时保持接触，过度扭转时围绕支撑处转脚并提早迈步。记录每段支撑的累计水平滑移、触地次数、骨盆下限和腾空帧。急转要包含两个方向、跨越 ±π、刹停和传送。远景、骑乘、跳跃与重置后清除旧支点。
4. **骑行**。`people.ts` 与 `rack.ts` 共用托架宽度。箱子上架才挂载织带，下车时从层级脱离。检查四轮支撑、后轮、箱顶提手、背包净空及斜坡上的整体变换。

专项复跑命令如下。完整回归由 `npm test` 调用相同步骤。

```sh
python3 tools/slot --budget 1600,0,120 bash -ec '
  for part in castMotion handoff gripSurface arrivalRoute turning rack furongGrip
  do
    node "tests/terrain/$part.mjs"
  done
'
```

### 翔安人物三期 · 东门到红棚

[同机位图、测量与限制](previews/arrival-motion/README.md) · [脚底滑移对照](previews/arrival-motion/movement.md)

- `src/character/controller.ts` 对按键和相机方位做子步积分，负重和空手分别设置加速、制动及转向速度。相机与输入仍在 `game.ts`，供其他校区使用的步行入口保持原有接口。
- `src/scene/arrival.ts` 并行加载阿芷。检查骨架、眼眉、工牌和三档网格，失败或 3.5 秒内未就绪时使用原 WelcomeA。两套角色共享同一对话编号和握持流程。表情跟随动作用骨骼驱动，发尾和工牌使用独立关节。
- 六个候选站位都检验地面高度、走近路线和两侧箱体弧线。两只手握住拉杆、掌心匹配各自的目标且轴向一致时，首次有效采样记为零。连续满 200 ms 才由 `src/interaction/luggage.ts` 更新状态，游戏同一步递增交接编号。松手只负责收势。缺帧、失焦、取消、读档与再次交接都不得重复提交。
- 存档保留 `jingxian1`。可选 `arrival` v1 记录 `transferId`、原地停留 `parked` 与落地标记 `grounded`。旧档没有扩展时，按角色、原站位和真实箱距恢复。仅自提且未落地时上车挂箱。登记与交接前检查箱位和通路。

重做阿芷时保留 `art/Cast.blend` 原件。构建脚本会将上次的独立人物源文件备份至 `.work`，只跑测试时不需要重建。以下命令从仓库根目录执行，图像写入 `.work/welcome-views`。

```sh
python3 tools/slot --budget 2200,0,450 blender -b --factory-startup -t 3 --disable-autoexec --python-exit-code 1 -P art/source/char_welcome.py
npm run pack -- char-welcome
python3 tools/slot --budget 2200,0,260 blender -b --factory-startup -t 3 --disable-autoexec --python-exit-code 1 -P art/source/char_arrival_views.py -- --welcome
```

浏览器专项使用本机 Chrome，Windows 默认使用 Edge。可通过 `CHROMIUM_PATH` 指向 Chromium 或通过 `BROWSER_CHANNEL` 选择已有通道。先完成生产构建。各脚本启用独立窗口上下文，避免读写玩家的原有存档。

```sh
python3 tools/slot --budget 3050,0,440 npm run build
python3 tools/slot --budget 3350,1500,450 npm run test:arrival-browser
python3 tools/slot --budget 3350,1500,450 node tests/arrivalTrace.mjs
python3 tools/slot --budget 3350,1500,450 node tests/arrivalTrace.mjs --replay auto
python3 tools/slot --budget 3350,1500,450 node tests/arrivalFrames.mjs
python3 tools/slot --budget 3350,1500,450 node tests/arrivalLooks.mjs
python3 tools/slot --budget 3350,1500,450 node tests/arrivalBench.mjs
```

- 回归脚本按游戏提示、实际存档与交接编号判断阶段。软件渲染环境可对功能测试设 `ARRIVAL_FAST=1`，跳过中间帧的 GPU 绘制。该模式只用于行为验证。
- 采集脚本仅在本机 Vite 开发进程插入观察代码。用 `--record 30` 操作 30 秒，再用 `--replay manual` 逐帧比较。每种模式重录会替换本地同名 JSON，存放于 `.work`，回放使用记录中的帧间隔。
- 同姿势美术试样使用单独的检视镜头。生产帧时测试禁用抽帧和软件渲染，三组各跑浏览器新上下文及其热重载，按实际帧间隔测 60 秒，记录就绪时间、P50、P95、P99 和最慢 1% 平均帧时对应的帧率。首次可操作提示的时间包含加载与轮询误差。

## 角色与地块

默认使用[精修新生](#人物精修)和 `Cast.glb` 的行李。仅开发模式下，可把原有带 Idle、Walk 动作的本地角色放到 `local/player.glb`，在根目录 `.env.local` 中写入 `VITE_LOCAL_PLAYER_URL=/local/player.glb` 后重启 Vite。加载失败会回退到学生。两个文件均已忽略。请将私有模型留在 `public/` 之外，Vite 会把整个 `public/` 复制到生产目录。

新增静态地块时，在 `art/manifest.json` 登记资产，并向 `src/scene/campus.ts` 的 `districts` 添加一项。以下示例使用 glTF 世界坐标，单位为米。

```ts
{
 id:'example', url:'/Example.glb',
 bounds:[[-42,-20,-460,-390]],
 loadRadius:140, unloadRadius:180,
 collisions:()=>bounds(-42,-20,-460,-390),
}
```

`bounds` 中每组依次是最小 X、最大 X、最小 Z、最大 Z。以玩家到最近矩形的距离判断进出，卸载半径应大于加载半径。普通 GLB 按导出位置挂载。现有两块使用 `parcels:true`，按节点前缀匹配 `campusParcels` 并应用立面细节分级。游戏沿用当前平坦道路基准，建筑校验页保留测绘高程。

可选的 `collisions` 在挂载时注册碰撞体并返回清理函数。离开后移除碰撞体、几何体与材质，保留引擎共享贴图。加载失败后，仍在范围内时每隔 5 秒重试。运行 `npm test` 可检查跨界、异步返回和重试。
