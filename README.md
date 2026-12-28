# 厦大 GTA · 鹭岛新生

[![CI](https://github.com/dangzitou/xmu-gta/actions/workflows/ci.yml/badge.svg)](https://github.com/dangzitou/xmu-gta/actions/workflows/ci.yml)
![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?logo=nodedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-7.x-3178C6?logo=typescript&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-r188-000000?logo=threedotjs&logoColor=white)
![Blender](https://img.shields.io/badge/Blender-5.2_LTS-EA7600?logo=blender&logoColor=white)

> 谨以此项目，怀念我在厦门大学信息学院计算机系度过的四年本科时光。
> 走惯了这里的路，吹惯了这里的风。想给这四年留点什么，就把记忆里的校园一点点搭进三维世界里。不求多宏大，只希望多年以后再点开它，还能想起当年刚进校门时的样子。

**厦大 GTA（鹭岛新生）** 是一个致力于在浏览器中完整还原**厦门大学全校区**的非商业开源 3D 开放世界项目。所有地形、建筑、道路、植被、角色与校园载具均按米制在完整三维空间内制作与验证，支持第一/第三人称自由漫游、骑行交互与晴/雨/夜天气切换。

[制作规则](AGENTS.md) · [贡献指南](CONTRIBUTING.md) · [AI 协作 Prompt](docs/PROMPTS.md) · [任务认领大厅 (Issues)](https://github.com/dangzitou/xmu-gta/issues) · [工程管线](docs/WORKFLOW.md) · [制作日志](docs/LOG.md) · [交叉审查](docs/REVIEW.md) · [参考索引](refs/来源.md)

---

## 项目路线图

| 阶段 / 区域 | 内容范围 | 当前状态 |
|---|---|---|
| **翔安校区 · 迎新切片** | 东门广场、敬贤路至群贤东路环岛、迎新交互、自行车与电摩骑行、昼夜与天气 | 首个可玩样片已跑通，持续打磨建筑接地、材质光影、动作与交通 |
| **翔安校区 · 全境扩展** | 全校区三维起伏地形（北山/西丘/水系下挖）、主楼群与德旺图书馆、信院与西门坡地、海洋/环生/医学生科组团、八闽园与全区宿舍生活圈 | 已按互不冲突的独立地块拆出 Issues，分模块并行推进中 |
| **思明校区 · 山海本部与海韵** | 五老峰—上弦场—白城沙滩山海地形、群贤—颂恩—芙蓉湖核心轴线、建南大会堂与演武大桥、芙蓉隧道及海韵园（信院老主场） | 已有地图与建筑研究索引，按独立校区原点开放认领 |
| **马来西亚分校（XMUM）** | 雪兰莪雪邦热带丘陵水系地形、正门广场与五联嘉庚主楼中轴湖景、教学体育场馆、学生公寓及三校区传送转场 | 按独立校区原点开放认领 |

## 快速开始

### 环境要求

- **Node.js** `22+` 与 `npm`
- **Python** `3.9+`（推荐 `3.12+`；检查与打包工具仅使用标准库，地形与材质烘焙脚本依赖见 [requirements-dev.txt](requirements-dev.txt)）
- **Blender** `5.2.2 LTS`（可选，仅在本地重新生成/审计 `.blend` 或运行设备校准渲染时需要）

### 安装与运行

```sh
# 1. 安装前端与构建依赖
npm ci

# 2. 启动本地开发服务器
npm run dev -- --port 5187

# 3. 运行类型检查、框架单元测试与资产/隐私门禁
npm test

# 4. 构建生产产物并执行 dist 卫生检查
npm run build
npm run preview -- --port 4187
```

macOS 本地试玩也可直接双击运行 [启动.command](启动.command)（基于本地 Python HTTP 服务，关闭终端即停止）。

> [!NOTE]
> [默认主角](docs/WORKFLOW.md#人物精修)来自 `public/char/Arrival.glb`，阿芷使用 [Welcome.glb](docs/previews/arrival-motion/README.md)，行李、其他同伴和备用人物来自 `public/Cast.glb`，克隆后无需额外模型。开发时可选用本地角色，配置和新增校园地块的方法见[工作流](docs/WORKFLOW.md#角色与地块)。

## 操作说明

请在英文输入法下操作。点击画面锁定鼠标视角，按 `Esc` 释放鼠标，仍可用 `E` / `Q` 回应同伴。带 `Ctrl`、`⌘` 或 `Alt` 的组合键不会触发游戏操作。

| 类别 | 按键 | 功能 |
|---|---|---|
| **移动与视角** | `W` `A` `S` `D` | 行走 / 骑行加速、刹车倒车与转向 |
| | `Shift` / `Space` | 跑步（步行时） / 跳跃（步行时）或刹停（骑行时） |
| | `R` | 自动向前行走，再次按下停止 |
| | 鼠标 / 方向键 | 环视相机视角 |
| | `V` / `B` | 切换第一人称视角 / 回望（骑行停稳后按 `B` 掉头） |
| **交互与系统** | `E` / `Q` | 接受帮助、接回行李或登记 / 谢绝或在交接前取消 |
| | `G` | 翔安读档后若行李遗失，按提示在空旷处找回 |
| | `F` | 借用车辆 / 下车 |
| | `T` | 切换天气与时段（晴天 / 雨天 / 夜晚） |
| | `H` | 隐藏或显示界面 HUD |
| | `K` / `L` | 手动写入本地单槽存档 / 读取当前端口 `localStorage` 存档 |

在翔安东门松开移动键，靠近志愿者按 `E`。看到“正在收手”时，行李已经换手。红棚接回后，等出现“办理新生报到”，再按一次 `E` 登记。

## 目录结构

```text
.
├── art/                 # 可编辑 .blend 源文件、资产依赖清单 manifest.json 与打包入口
│   ├── source/          # Blender 参数化建模与程序化材质生成脚本
│   └── library/         # CC0 材质拉取脚本（原始大体积采样文件仅留本地）
├── public/              # 运行时 meshopt 压缩 GLB 模型与无缝 WebP 贴图
├── src/                 # Three.js 运行时引擎、地形、建筑、角色、交通、音效与玩法
├── tools/               # 硬件预算探测、单机任务锁、校准渲染、Blender 审计、受检打包与检查器
├── tasks/               # 面向外部协作者的已审阅固定算力任务定义
├── docs/                # 工作流说明、制作日志、独立交叉审查记录与公开资产基线
├── refs/                # 公开参考资料出处索引与 CC0 数据许可说明
└── tests/               # 场景巡检、运动学验证与框架自动化单元测试
```

## 工程与性能基线

- **空间尺度与多校区坐标系**：`1` Blender 单位 = `1` 米；Blender 内统一 `X` 向北、`Y` 向西、`Z` 向上，导出 glTF 后 `+X` 向北、`−Z` 向西、`+Y` 向上。三大校区各自使用独立局部原点（**翔安校区**：翔安东门中心 → `public/*.glb`；**思明校区**：群贤校门中线 → `public/sm/*.glb`；**马来西亚分校**：XMUM 主校门中线 → `public/my/*.glb`），消除跨城大坐标浮点抖动。路面与行走接触面严禁跟随 30 米 DSM 中的屋顶与树冠起伏。
- **性能诊断线**：默认以 `1920×1080`、`1x` 渲染、`60 FPS`（单帧 `16.7 ms`，P95 警戒 `22 ms`）为目标，可见三角面约 `1.8M`、含阴影绘制调用约 `750` 次作为诊断参考。
- **单机资源保护**：重型 Blender 导出、渲染、网格压缩与浏览器压测统一经 `tools/slot` 串行排队，运行前通过 `npm run budget` 与 `npm run pilot` 校准本机内存/统一内存与磁盘余量。详见 [docs/WORKFLOW.md](docs/WORKFLOW.md)。

## 参与贡献

欢迎校友、同学与开源社区开发者参与协作：

- **代码与引擎开发**：地形流式加载、刚体交通、角色状态机、渲染与性能优化。
- **三维资产与交叉审查**：Blender 校区建筑/道具建模，或按结构、材质、光影、动作、空间关系独立审片。
- **群友算力协作**：自愿在本地执行 [tasks/catalog.json](tasks/catalog.json) 中已审阅的固定校准或审计小任务并提交结果。

提交前请先阅读 **[CONTRIBUTING.md](CONTRIBUTING.md)** 与 **[AGENTS.md](AGENTS.md)**。

## 许可、归属与声明

- **第三方开源组件与数据归属**：
  - 渲染引擎基于 [Three.js](https://threejs.org/)（[MIT License](Three-LICENSE.txt)）。
  - 原创角色头手基础拓扑派生自 MakeHuman Community MPFB2 的 CC0 数据集（详见 [refs/cast/README.md](refs/cast/README.md) 与 [refs/cast/LICENSE.ASSETS.md](refs/cast/LICENSE.ASSETS.md)）。
  - 基础路面与环境贴图由 [Poly Haven](https://polyhaven.com/) CC0 采样经脚本烘焙生成；各资产完整来源与许可登记于 [art/manifest.json](art/manifest.json) 及 [refs/来源.md](refs/来源.md)。
  - 本项目不将任何第三方实拍照片用作模型立面贴图；私人授权模型与原始参考照片均严格隔离于公开 Git 历史之外。
- **非商业与商标声明**：本项目为个人发起的非商业开源校园文化与三维图形学实践项目，与厦门大学官方无关，亦与 Rockstar Games / Take-Two Interactive 无任何关联、赞助或授权关系。
