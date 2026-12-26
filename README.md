# 厦大 GTA（鹭岛新生）

> 谨以此项目，怀念我在厦门大学信息学院计算机系度过的四年本科时光。
> 走惯了这里的路，吹惯了这里的风。想给这四年留点什么，就把记忆里的校园一点点搭进三维世界里。不求多宏大，只希望多年以后再点开它，还能想起当年刚进校门时的样子。

目标为完整还原厦门大学全校区的非商业开源 3D 开放世界项目，与 Rockstar Games / Take-Two Interactive 无关。当前已完成翔安校区东门经敬贤路至群贤东路环岛的首个可玩样片，场景、表演、交通及后续校区地块持续扩展迭代中。

- macOS 可直接运行 [启动.command](启动.command)（Python 3），关闭终端停止服务。发行包仅在本地保留，不进入公开 Git 历史。
- [制作规则](AGENTS.md) · [协作指南](CONTRIBUTING.md) · [工作流与管线](docs/WORKFLOW.md) · [制作日志](docs/LOG.md) · [交叉审查](docs/REVIEW.md) · [参考档案](refs/来源.md) · [协作者任务](tasks/README.md)
- 从东门右侧沿盲道直走。第一位同学靠近时按 E。看到红棚可以先不办手续，沿原方向多走约 25 米借车。向前骑过两个开口，在环岛前刹停，按 B 等车头转过来。红棚附近先刹车，按 F 下车，再用 E 取箱和登记。骑车等人时看右上角同伴距离。也可以独自报到。
- 存档在浏览器当前来源的 localStorage，刷新不会自动加载，按 L 恢复。K 手动覆盖单槽，报到成功也写入同一槽。正式构建、开发服务的端口不同，存档各自独立。

## 环境与常用命令

需要 Node.js 22、Python 3.12+（工具链仅用标准库；地形与材质脚本依赖见 [requirements-dev.txt](requirements-dev.txt)）以及 Blender 5.2.2 LTS（仅建模与校准渲染时需要）。

```sh
npm ci
npm run budget       # 检测硬件、统一内存与磁盘余量，输出 .work/machine.json
npm run pilot        # 通过 tools/slot 运行双视角 640×400、8 样本校准渲染
npm run dev -- --port 5187
npm test             # tsc + 框架单元测试 + 清单/隐私/GLB 检查
npm run build        # 类型检查 + Vite 构建 + dist 卫生检查
npm run preview -- --port 4187
```

更多受检打包、审计与协作者校验命令见 [docs/WORKFLOW.md](docs/WORKFLOW.md)。

## 公开与本地边界

- 坐标约定：Blender 中 1 单位 = 1 米，X 向北（横跨校门），Y 向西（入校），Z 向上，东门中心为原点；glTF 导出后 +X 向北、−Z 向西、+Y 向上。
- 资产依赖、来源与许可集中登记在 [art/manifest.json](art/manifest.json)。公开仓库包含原创源代码、工具脚本、协作文档与原创/CC0 派生模型。
- 本地私有角色副本（`NaiLong` 相关文件）、旧对比产物 `public/Jingxian.glb`、原始参考照片、视频及 `.work/` 缓存均被 `.gitignore` 排除，不进入公开 Git。当前本地版 `src/scene/engine.ts` 仍引用 `/NaiLong.glb`，公开版本切换至原创 `Cast.glb` 列在待完成清单中。
- 可编辑门楼源在 `art/Jingxian.blend`（由 `art/build.py` 生成并导出 `art/exports/Gate.glb`，再经 `npm run pack -- gate` 压缩输出至 `public/Gate.glb`）。手工编辑 Blender 原稿后请先另存，勿直接用生成脚本覆盖唯一原稿。
