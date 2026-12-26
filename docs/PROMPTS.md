# 群友协作 AI Prompt 模板

仓库已在 [GitHub Issues](https://github.com/dangzitou/xmu-gta/issues) 按**独立场景地块、通用道具包、运行时引擎、算力校准与交叉审片**拆好了互不冲突的任务单。每个 Issue 底部都附有**该任务的专属一键复制 Prompt**；如果你想让 AI 先帮你检查电脑配置并从当前待认领列表里挑活，可直接复制下方通用模板（兼容 Codex、Antigravity、Claude Code、Cursor 等）。

> **防撞车约定**：选定某个 Issue 后，先在该 Issue 评论区留一句「我认领这个」，再让 AI 切独立分支开工。

---

## 1. 万能入伙 Prompt（自动查机器配置 + 拉取 Issue 挑任务）

```text
我想参与开源项目「厦大 GTA（鹭岛新生）」的协作：https://github.com/dangzitou/xmu-gta.git

请你严格按以下步骤带我开始：
1. 如本地尚未克隆仓库，先 `git clone https://github.com/dangzitou/xmu-gta.git` 并进入目录。
2. 完整阅读 AGENTS.md、CONTRIBUTING.md、docs/WORKFLOW.md、docs/LOG.md 和 art/manifest.json。
3. 检查我本机的 Node.js、Python、Blender 版本，运行 `npm ci` 与 `npm run budget` 探测内存/统一内存与磁盘余量（未经我确认不要启动长时间渲染；所有重型 Blender / gltf-transform / 浏览器压测任务必须经过 `tools/slot` 串行排队，防止卡死电脑）。
4. 读取 https://github.com/dangzitou/xmu-gta/issues 中当前开放且未被他人认领的 Issue，结合我的电脑配置（是否安装 Blender 5.2 LTS、内存余量）向我推荐最适合认领的 3~4 个任务（涵盖场景地块建模渲染、引擎功能、交叉审片或零门槛算力校准），让我挑一个。
5. 等我选定并在对应 Issue 留言认领后，创建独立分支，严格按该 Issue 里的专属交付标准与文件边界推进。
6. 提交 PR 前必须通过 `npm test`、`npm run build` 和 `python3 tools/check.py --privacy-staged`，确保绝不包含本机绝对路径（如 /Users/...）、主机名/邮箱等个人信息、原始参考照片、私有模型或缓存目录；凡涉及 Blender 建模或场景/地形渲染的任务，**必须将 Blender 实际渲染的多角度构建预览图（正立面、近处细部、45°斜面、背面绕看）及实机截图保存到 `docs/previews/<id>/` 随分支提交，并在 PR 正文中直接用 Markdown 图片嵌入展示**，方便维护者直接看图合入。
```

---

## 2. 分区场景建模与渲染通用 Prompt（一区一档，互不冲突）

如果你已经在 Issues 里认领了某个校区地块（例如南光公寓与竞丰餐厅、林积灿楼与芙蓉公寓、德旺图书馆与芙蓉湖、信息学院楼群、通用街道道具包等），可直接把 `<Issue 编号与地块名>` 填进下面这段（或直接复制该 Issue 底部的专属 Prompt）：

```text
我已在 https://github.com/dangzitou/xmu-gta/issues 认领场景任务：<填入 Issue 编号与地块名称>。

请先完整阅读 AGENTS.md、CONTRIBUTING.md 第 5 节、docs/WORKFLOW.md、src/scene/campus.ts 和 art/manifest.json，并严格按以下规范执行：
1. 设备校准与并发保护：先运行 `npm ci`、`npm run budget`（首次新机再跑 `npm run pilot`）。所有 Blender 导出、Cycles 小样渲染与 gltf-transform 压缩必须通过 `tools/slot` 串行执行，默认单任务 3 线程。
2. 独立文件边界：严格只读写本 Issue 指定的独立源脚本 `art/source/<zone>.py`、可编辑工程 `art/<Zone>.blend` 与运行产物 `public/<Zone>.glb`，绝不覆盖其他地块文件；若手工编辑过 .blend，重跑生成脚本前必须先备份。
3. 空间与材质统一：
   - 1 Blender 单位 = 1 米；Blender 内统一 X 向北、Y 向西、Z 向上（glTF 导出后 +X 北、-Z 西、+Y 上）。
   - 三大校区使用各自独立的局部原点与文件前缀，严禁混用大坐标：
     * 翔安校区（`campus-xiangan`）：翔安东门中心为 (0,0,0)，产物位于 `public/<Zone>.glb`
     * 思明校区（`campus-siming`）：群贤校门中线为 (0,0,0)，源脚本 `art/source/sm_<zone>.py` → `art/SM_<Zone>.blend` → `public/sm/<Zone>.glb`
     * 马来西亚分校（`campus-malaysia`）：XMUM 主校门中线为 (0,0,0)，源脚本 `art/source/my_<zone>.py` → `art/MY_<Zone>.blend` → `public/my/<Zone>.glb`
   - 楼座接地高程与对应校区的地形/道路纵坡同源，严禁让路面跟随 30m DSM 中的屋顶和树冠起伏。
   - 嘉庚风格外立面优先复用项目既有共享材质名（`CampusPearl` 花岗岩、`CampusRed` 红砖、`CampusTiles` 嘉庚瓦屋顶、`CampusGlass` 室内视差玻璃、`CampusVent` 百叶、`CampusLamp` 夜景灯），重复构件使用链接数据与实例。
   - 现场照片只作尺度与构造参考，严禁直接贴立面；所有建筑与道具必须支持 360° 绕看，严禁删背面或用粗糙占位几何体冒充成品。
4. 两阶段渲染交付（重点）：
   - 【阶段一 · Blender 小样渲染过审】：先完成一个典型单体或立面母版，保存并重开 .blend 自检网格/法线/UV/材质槽，在 Blender 中实际渲染 4 个机位（正立面 `blender-front.png`、近处接地与细部 `blender-detail.png`、45° 斜面 `blender-oblique.png`、背面绕看 `blender-rear.png`，建议 960x600 或 1280x720），停下来让我先发到 Issue 给发起人确认审美和比例；
   - 【阶段二 · 全地块铺开、预览图归档与实机晴雨夜渲染】：小样确认通过后再铺开整个地块，运行 `npm run audit:blend` 与 `npm run pack -- <asset-id>`，登记 art/manifest.json，接入引擎并在晴天、雨天、夜晚三套光影下实机截图验证接地、遮挡和 1080p@60FPS 帧率。**必须将最终 Blender 4 角度构建渲染图与引擎实机截图保存到 `docs/previews/<asset-id>/`（单张建议 ≤400KB，严禁放原始参考照片）随分支一起提交。**
5. 提交 PR 前跑通 `npm test`、`npm run build` 和 `python3 tools/check.py --privacy-staged`；调用 `gh pr create`（或撰写 PR 描述）时，**必须在 PR 正文中直接用 Markdown `![视角说明](https://raw.githubusercontent.com/<fork>/<repo>/<branch>/docs/previews/<asset-id>/...)` 嵌入上述 Blender 渲染图与实机截图**，确保维护者点开 PR 即可直接审图合入，并注明 Closes #<Issue编号>。
```

---

## 3. 零门槛贡献算力 / 跨平台校准 Prompt

适合没有 3D 建模或前端经验、想用自己电脑（Mac / Windows 独显 / Linux / 核显）帮项目测算力和审计资产的群友：

```text
我想参与 https://github.com/dangzitou/xmu-gta.git 的零门槛跨平台算力校准与资产审计任务。

请你：
1. 克隆仓库（如未克隆），阅读 CONTRIBUTING.md 第 6 节、tasks/README.md 和 tasks/catalog.json。
2. 先把准备运行的固定命令列给我确认，绝不执行 tasks/catalog.json 以外的陌生脚本。
3. 执行 `npm ci` 和 `npm run budget`；若本机安装了 Blender 5.2 LTS，则通过 `tools/slot` 依次运行 `pilot-calibrate`（两帧 640x400 8-sample 校准渲染）和 `blend-audit`（公开 .blend 只读审计）；若未安装 Blender 则运行 `glb-check`。
4. 将脱敏产物整理到 `submissions/<task-id>/<os>-blender<ver>-node<ver>/`，生成符合规范的 `result.json`（严禁包含邮箱、姓名、主机名、用户名、IP、本机绝对路径或任何私有资产报告）。
5. 运行 `python3 tools/collab.py verify <提交目录>` 与 `python3 tools/check.py --privacy-staged` 全部通过后，帮我切分支提交并准备 PR。
```

---

## 4. 独立交叉审片与性能压测 Prompt

```text
我想作为独立审片人对 https://github.com/dangzitou/xmu-gta.git 当前场景进行交叉审查与性能巡检。

请先阅读 AGENTS.md、docs/REVIEW.md 与 docs/WORKFLOW.md，帮我启动本地环境（如本地缺少私有 NaiLong.glb，可在不提交该临时改动的前提下用公开的 Cast.glb 临时验证前端场景），按以下 6 个独立维度对当前东门—敬贤路—环岛及已合入地块做多角度（正面、近处、斜面、反向、连续运动帧）实机检查：
1. 模型结构（比例失真、背面缺失、浮空或台阶悬空）
2. 材质（UV 拉伸、花岗岩/红砖接缝、玻璃反射异常）
3. 光影（晴/雨/夜三套天气切换下的曝光、阴影断裂与夜景灯）
4. 人物与载具动作（脚底/轮胎接地、握把偏移、骑行上下车衔接）
5. 空间关系（道路纵坡是否异常起伏、穿模、碰撞盒漏挡）
6. 性能表现（1920x1080 画布下首载耗时、稳态 60 秒移动帧率、P95 > 22ms 卡顿位置与三角面/Draw Call 统计）

请把发现的具体问题、复现坐标/视角、实机截图和复验标准整理成符合 docs/REVIEW.md 模板的脱敏报告，供我提交到 GitHub Issue 或 PR。
```
