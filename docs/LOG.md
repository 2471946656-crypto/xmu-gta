# 制作日志

记录阶段性成果、实测数据、已知问题与交接点。只写入可公开的事实，不包含本机绝对路径或私有参考。

## 2026-12-26 · 思明山海地形与演武大桥（#19）

从翔安右下角或 `/?campus=siming` 进入独立地形漫游。群贤校门中线为局部零点，地表、湖岸和地面道路共用同一张高程网格，演武大桥另设高程层。按 8 查看匝道，按 T 切换天气，按 H 收起面板后保留数据署名。

两轮复核修正了分合流高差、匝道内的护栏与灯杆、急弯外侧的桥板缺口，以及博学路和大学路上方的净空。补充桥板底面、灯具、桥墩和树干的实例检查。详见[数据与复建](../refs/terrain/SIMING.md)、[审查记录](REVIEW.md#思明山海地形与演武大桥)和[实机预览](previews/siming-terrain/)。目标显卡的 1080p 帧率仍待复测。

## 2026-12-26 · 公开主角与敬贤路地块（#1）

公开版使用 Cast 的学生与行李。主角根据行走速度、交接、登记和踏板角度更新姿势。游戏从东门出发按距离加载两块建筑，离开地块时同时移除碰撞体。接入方式见[工作流](WORKFLOW.md#角色与地块)，实机数据和待复验项见[审查记录](REVIEW.md#公开主角与敬贤路地块)。

## 2026-12-26 · 协作与自动化框架补齐

### 已完成
- 完善仓库卫生规则：更新 `.gitignore`（补充 `tests/**/.cache/` 与 `**/.cache/` 忽略，放行 `refs/cast/` 下 CC0 许可说明），新增 `.gitattributes` 与 `requirements-dev.txt`。
- 建立资产依赖清单 [art/manifest.json](../art/manifest.json) 与公开资产基线 [docs/baseline/assets.json](baseline/assets.json)（不包含本地私有 `NaiLong` 及 `public/Jingxian.glb`）。
- 补齐统一工具链：
  - `tools/budget.py` 补充 Windows 内存探测支持。
  - 新增 `tools/pack.py`：串行调用 `inspect_blend.py` 与 `gltf-transform meshopt`，支持基于内容摘要的增量打包、原子替换与 GLB 校验，并拒绝打包 `local-only` 资产。
  - 新增 `tools/check.py`：覆盖清单完整性、隐私与个人路径门禁、GLB 二进制/NaN 检查、基线对比告警与 `dist/` 卫生检查。
  - 新增 `tools/collab.py`：固定协作者任务清单、PNG 帧完整性/缺帧/过期检查与提交结果校验。
- 统一打包入口：`package.json` 补齐 `budget`、`pilot`、`audit:blend`、`pack`、`check`、`collab:tasks` 并接入 `test`/`build`；`art/pack`、`art/source/transport_build.sh`、`tests/arch/bake.sh` 均已委托至 `tools/pack.py`。
- 新增协作规范与模板：[CONTRIBUTING.md](../CONTRIBUTING.md)、[docs/WORKFLOW.md](WORKFLOW.md)、[docs/REVIEW.md](REVIEW.md)、[tasks/README.md](../tasks/README.md)、[tasks/catalog.json](../tasks/catalog.json) 及 `.github/` CI 工作流与 Issue/PR 模板。
- 新增框架单元测试 [tests/framework/test_tools.py](../tests/framework/test_tools.py)。

### 上一阶段（建模中断点，待继续）
- 硬件基线（基准机）：Apple M5（10 线程 CPU，8 核 GPU，16 GiB 统一内存），Blender 5.2.2 LTS，Node v22.23.2；双视角校准渲染（640×400，8 样本）首帧 94.3s（含首次 Metal 编译），第二帧 1.94s。
- 现有 9 个本地 `.blend` 文件只读审计均无报错/警告/高开销修改器/未缓存模拟；其中 8 个公开文件已写入基线。
- 三个建模方向中断位置（本次框架搭建未改动任何模型文件）：
  - **建筑与运动场（`Campus`、`CampusWest`）**：楼下接地、玻璃亮度、植被及东门实测高度（当前按照片比例估 21.57 m）待核实与调整。
  - **车辆（`TransportCycle`、`TransportScooter`）**：电摩细节脚本改写中断，待重跑构建与复验。
  - **人物与动作（`Cast`）**：手部截面诊断脚本 `tests/cast/analyze_hand.py` 已落盘，待继续验证；运行时主角仍指向本地私有 `/NaiLong.glb`，公开版尚未切换至 `Cast.glb`。

### 待发起人确认
1. 公开仓库名称、是否启用 Git LFS（当前公开 `.blend` + `.glb` 约 20 MB，本机未安装 `git-lfs`）。
2. 何时将运行时 `src/scene/engine.ts` 默认角色切换至公开 `Cast.glb`（以保证公开仓库克隆后开箱可跑）。
3. 首个 Git 基线提交与推送时机。
