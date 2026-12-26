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

## 角色与地块

默认使用 `Cast.glb` 的 CampusB 学生和行李。仅开发模式下，可把原有带 Idle、Walk 动作的本地角色放到 `local/player.glb`，在根目录 `.env.local` 中写入 `VITE_LOCAL_PLAYER_URL=/local/player.glb` 后重启 Vite。加载失败会回退到学生。两个文件均已忽略。请将私有模型留在 `public/` 之外，Vite 会把整个 `public/` 复制到生产目录。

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
