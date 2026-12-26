# 贡献指南（Contributing Guide）

感谢你关注并参与 **厦大 GTA（鹭岛新生）** 的开发与制作。为了在多人协作下保持三维世界尺度一致、性能可控、资产来源清晰且无隐私泄露，请在提交 Issue 或 Pull Request 前阅读本指南。

完整的制作准则以 [AGENTS.md](AGENTS.md) 为准，工具链细节参见 [docs/WORKFLOW.md](docs/WORKFLOW.md)。若使用 Codex / Claude Code / Antigravity / Cursor 等 AI Agent 辅助开发或建模，可直接前往 [GitHub Issues 任务大厅](https://github.com/dangzitou/xmu-gta/issues) 认领任务并复制 Issue 内的专属 Prompt，或使用 [docs/PROMPTS.md](docs/PROMPTS.md) 中的通用模板。

---

## 目录

1. [参与方式](#1-参与方式)
2. [合规与隐私红线](#2-合规与隐私红线)
3. [本地开发环境](#3-本地开发环境)
4. [代码与运行时开发规范](#4-代码与运行时开发规范)
5. [三维建模与资产提交流程](#5-三维建模与资产提交流程)
6. [外部算力协作（固定小任务）](#6-外部算力协作固定小任务)
7. [分支、提交与 PR 检查清单](#7-分支提交与-pr-检查清单)

---

## 1. 参与方式

本项目支持三类协作贡献：

- **引擎与玩法开发**：维护 `src/` 与 `tools/`，包括分区流式加载、交通系统、角色动作、音效、UI 与自动化测试。
- **三维资产制作与独立审查**：基于公开图纸与现场尺度依据在 Blender 中制作校园建筑、植被、道具与角色，或对他人作品进行独立维度的交叉审查。
- **算力与跨设备验证**：自愿领取 [tasks/catalog.json](tasks/catalog.json) 中已审阅的固定小任务，在不同硬件平台上验证校准帧、审计报告或运行指标。

涉及重大审美取向、时代风貌取舍与核心创意方向时，请先通过 Issue 讨论对齐后再展开大规模制作。

## 2. 合规与隐私红线

仓库严格执行**公开共享内容**与**本地私有输入**分离。任何违反下表禁令的提交都会被自动化检查与 CI 拦截：

| 允许提交至公开仓库 | 严禁进入 Git 历史 |
|---|---|
| 原创源码、工具脚本、自动化测试与文档 | 私人/委托方提供的专有模型（如 `NaiLong` 相关文件）与 `public/Jingxian.glb` |
| 原创或具备明确开源许可（如 CC0）的 `.blend` / `.glb` / `.webp` | 原始实拍参考照片、视频、未授权字体与第三方受版权保护素材 |
| 公开参考出处索引（`refs/来源.md`）与 CC0 许可文件 | 任何本机绝对路径（`/Users/...`、`/home/...`、`C:\Users\...`） |
| 脱敏后的固定任务校验结果与修改前后同机位对比摘要 | 密钥、Token、`.env*`、`.work/`、`.cache/`、网页调试日志与身份信息 |

- **实拍图使用原则**：现场照片仅作几何比例、材质层次与老化细节参考，**严禁直接贴到建筑立面或道具表面**。
- **提交前强制自检**：每次 `git add` 后运行 `python3 tools/check.py --privacy-staged`。

## 3. 本地开发环境

### 依赖版本

| 工具 | 版本要求 | 用途 |
|---|---|---|
| Node.js | `22.x` | TypeScript 类型检查、Vite 构建、`gltf-transform` 网格压缩 |
| Python | `3.9+`（推荐 `3.12+`） | 运行 `tools/` 下全部标准库检查、队列、打包与协作脚本 |
| Blender | `5.2.2 LTS` | 可选；建模、只读 `.blend` 审计与 Cycles 校准渲染 |
| Python `.venv` | 见 [requirements-dev.txt](requirements-dev.txt) | 可选；仅运行地形剖面分析或程序化材质烘焙脚本时需要 |

### 新设备初始化与校准

首次在新机器上参与开发或渲染前，请先执行硬件预算探测与双视角小样校准：

```sh
npm ci
npm run budget   # 检测内存/统一内存、GPU 与磁盘余量，写入本地 .work/machine.json
npm run pilot    # 通过 tools/slot 串行队列渲染两帧 640×400 (8 samples) 校准场景
```

> [!IMPORTANT]
> 所有重型 CPU/GPU 任务（Blender 导出/渲染、`gltf-transform`、浏览器基准测试）必须通过 `tools/slot --budget RAM,GPU,DISK <command>` 串行执行，单机同一时刻只运行一份重作业，并保留至少 `8 GiB` 可用磁盘与 `800 MiB` 可回收内存余量。未经项目发起人确认，不得启动长时间全片正式渲染。

## 4. 代码与运行时开发规范

- **模块化维护**：场地、灯光、渲染、相机、动作、声音、玩法与 UI 按模块拆分维护，避免跨层硬编码。
- **性能目标**：默认目标画布 `1920×1080`（`1x` 渲染）、`60 FPS`（单帧 `16.7 ms`，P95 初始警戒 `22 ms`）。预算超标时先定位瓶颈并权衡后处理，**禁止通过擅自删减资产、隐藏阴影、关闭人车或缩小画布来迎合指标**。
- **生产构建纯净度**：每次提交必须保持可编译、可运行；禁止将实验开关、辅助调试相机或测试页面混入正式上线包（`npm run build` 会自动检查 `dist/`）。

## 5. 三维建模与资产提交流程

### 空间与几何规范

1. **统一坐标与单位**：`1` Blender 单位 = `1` 米，翔安东门中心为原点。Blender 内 `X` 向北、`Y` 向西、`Z` 向上；glTF 导入引擎后 `+X` 向北、`−Z` 向西、`+Y` 向上。
2. **完整三维空间**：所有建筑、道具与人物必须支持 360° 绕看与合理碰撞；严禁为单一镜头删除背面、挪动地标或用遮罩伪造体积，严禁以占位几何体冒充成品。
3. **同源接地**：地形、楼座、台阶交界、行走接触面与相机必须同源；道路纵坡不能继承 30 米 DSM 数据中的屋顶或树冠起伏。
4. **母版与复用**：先做典型母版小样验证网格、变换、UV、材质槽、骨骼和接地，通过后再批量铺开。重复构件优先采用链接数据（Linked Data）、集合实例（Collection Instances）与共享材质图集；贴图默认 `1K` 或 `2K`。

### 受检打包与清单登记

1. **保护手调原稿**：若在 Blender 中手工编辑过 `.blend` 文件，运行参数化生成脚本前必须先另存备份，禁止用脚本覆盖唯一手调原稿。
2. **只读审计与增量打包**：
   ```sh
   npm run audit:blend          # 通过 tools/inspect_blend.py 对公开 .blend 做只读结构与修改器审计
   npm run pack -- <asset-id>   # 审计通过后经 gltf-transform 压缩并原子更新 public/<Name>.glb
   ```
3. **更新资产清单**：新增或修改公开资产时，同步在 [art/manifest.json](art/manifest.json) 中明确源脚本、输入、导出物、量化参数与开源许可归属。若三角面数或体积相对 [docs/baseline/assets.json](docs/baseline/assets.json) 增长超过 20%，须在 PR 中说明视觉收益与性能实测代价。
4. **独立交叉审查**：模型结构、材质、光影、人物动作、空间关系与性能须分别审查；作者修复后由其他协作者在相同机位/路线复验，并将前后对比与结论登记至 [docs/REVIEW.md](docs/REVIEW.md)。

## 6. 外部算力协作（固定小任务）

不熟悉代码或 Blender 的协作者，也可以贡献本机算力参与跨平台校准和审计：

1. 查看当前开放的固定任务：
   ```sh
   npm run collab:tasks
   ```
2. 阅读 [tasks/README.md](tasks/README.md) 与 [tasks/catalog.json](tasks/catalog.json) 中对应任务的说明，**人工确认命令安全后自行在本地终端运行**（本项目不接收远程动态指令，也不要求运行任何未经审阅的外部脚本）。
3. 将输出文件放入按环境隔离的目录：`submissions/<task-id>/<os>-blender<ver>-node<ver>/`，切勿覆盖不同工具版本的结果，也不要在 `result.json` 中写入姓名、邮箱、IP、主机名或本机路径等个人信息。
4. 提交前在本地执行校验：
   ```sh
   python3 tools/collab.py verify submissions/<task-id>/<os>-blender<ver>-node<ver>
   ```

## 7. 分支、提交与 PR 检查清单

### 分支与提交信息建议

- 分支命名：`feat/<topic>`、`fix/<topic>`、`art/<asset-id>`、`docs/<topic>`、`collab/<task-id>-<env>`
- 提交说明建议采用精炼的 Conventional Commits 前缀：
  - `feat:` 新增运行时特性或模块
  - `fix:` 修复缺陷、穿模、接地或性能退化
  - `art:` 新增或更新公开三维资产与材质
  - `tools:` / `test:` / `ci:` 工具链、测试与持续集成调整
  - `docs:` 文档、制作日志与审查记录更新

### 提交 PR 前必跑检查

```sh
# 1. 类型检查 + 框架单元测试 + 清单/GLB/隐私检查
npm test

# 2. 生产构建与 dist 纯净度验证
npm run build

# 3. 暂存区隐私与禁止文件门禁（必须 0 errors）
python3 tools/check.py --privacy-staged
```

如涉及三维建模、场景地块、地形、动作或画面变更，**必须在 PR 正文中直接展示 Blender 多角度构建渲染图（正立面、近处细部、45° 斜面、背面绕看）与引擎实机截图**（建议将脱敏渲染预览图存放于 `docs/previews/<asset-id>/` 随分支提交并在 PR 描述中嵌入链接，或直接拖入 PR 描述框；无构建截图的资产 PR 将暂缓合入）。模板已内置于 [.github/pull_request_template.md](.github/pull_request_template.md)。
