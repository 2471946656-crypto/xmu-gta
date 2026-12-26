# 翔安地形小样 · #13

## 群贤北路桥与埕前水库

从运行时的分块网格提取同一座桥、桥下河床和两岸，按东门坐标转换到 Blender。保存并重开工程后，使用 Blender 5.2 LTS、Cycles、3 线程、每像素 5 个样本渲染。以下为 960 × 600 构建图，使用简化的地表材质检查形体，路面标线和天气以实机为准。

| 正向看两岸高差 | 近看护栏和桥面 |
| --- | --- |
| [![正向](blender-front.png)](blender-front.png) | [![桥面局部](blender-detail.png)](blender-detail.png) |
| **斜看桥跨与两岸** | **反向看接坡** |
| [![斜面](blender-oblique.png)](blender-oblique.png) | [![反向](blender-rear.png)](blender-rear.png) |

## 实机 · 1920 × 1080

使用测试页调用 Three.js 场景、地形更新、灯光与相机。独立加载两包敬贤路建筑，保留实机阴影。以下为画布截图，测试机位只存在于测试目录。远景展示山体、水面和道路，其他地块的建筑与植被由对应任务制作。

[![东环岛、芙蓉湖和北部水域](overview.jpg)](overview.jpg)

| 北侧山体 | 西侧丘陵 |
| --- | --- |
| [![北山](north.jpg)](north.jpg) | [![西丘](west.jpg)](west.jpg) |
| **芙蓉湖近水面** | **雨天群贤北路桥** |
| [![芙蓉湖](lake.jpg)](lake.jpg) | [![雨天桥面](bridge.jpg)](bridge.jpg) |
| **晴天楼座与台阶接地** | **夜间和木楼与人行道** |
| [![台阶](steps.jpg)](steps.jpg) | [![夜间](night.jpg)](night.jpg) |

这七个静态机位每帧有 48–183 次绘制、21.7 万至 44.4 万个三角形。统计来自 `renderer.info.render`，机位不含人车。

## 与公开角色联调

在独立工作区叠加 [#28 的公开角色和地块加载](https://github.com/dangzitou/xmu-gta/pull/28)（`4b05b2a`），用游戏的跟随相机从群贤北路桥上读档并骑行起步。下图使用项目的 Cast 角色。该机位有 125 次绘制、486,757 个三角形。这里只收录联调截图，#28 的代码由原作者提交。

[![群贤北路桥上骑行起步，晴天](ride-bridge.jpg)](ride-bridge.jpg)

联调时让 `streamCampus()` 使用与预览相同的 `elevation`，为 E04、E05R、HMB、HMS 四片补登记碰撞。离开敬贤路后旧地块已卸载，返回后七组楼座恢复到各自的台地。此时 E04 楼内坐标的碰撞检查返回“建筑”。上述截图与运行观察来自原联调版本。主线合入 #28 后，本次候选已在 `792e372` 基础上沿用这些接地和碰撞调整。

## 复验

在仓库根目录先运行 `npm ci` 和 `npm run budget`。按本机预算调整以下配额，新机器先跑 `npm run pilot`。重建前保留已有可编辑小样，导出数据只写到忽略目录。

```sh
npm run test:terrain
tools/slot --budget 1900,0,256 node tests/terrain/export.mjs
tools/slot --budget 3300,0,420 blender -b -t 3 --python-exit-code 1 -P tests/terrain/render.py
```

启动 `npm run dev -- --host 127.0.0.1 --port 5187` 后，另一终端串行运行以下命令。使用系统 Chrome 或指定 CHROME_BIN。

```sh
tools/slot --budget 4050,1300,512 node tests/terrain-preview.mjs http://127.0.0.1:5187/
```

主线已采用 #28 的公开角色。启动完整游戏后，运行下列命令从东门按 W 步行 60 秒。将 URL 改为 `http://127.0.0.1:5187/tests/terrain.html` 可单测地形与静态地块。软件渲染需另加 `--swiftshader`。报告标明运行场景、渲染器、实际画布、首载、预热、帧数和计时。样本不足 20 帧时不报 P95，不足 100 帧时不报 1% low。

```sh
tools/slot --budget 4050,1300,512 node tests/terrain/performance.mjs http://127.0.0.1:5187/ 60
```

云端 Chromium 158 使用 SwiftShader，实测记录见[审查记录](../../REVIEW.md)。独显 60 FPS 仍待验证。

高程来自仓库的 Copernicus GLO-30 栅格。矢量来自 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，详见[数据来源、许可与误差](../../../refs/terrain/README.md)。
