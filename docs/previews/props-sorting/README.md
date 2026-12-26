# 敬贤路四分类桶站

[审样意见](https://github.com/dangzitou/xmu-gta/issues/10#issuecomment-8096892242) · [可编辑源](../../../art/PropsSorting.blend)

沿敬贤路从东门往环岛方向，走在靠实验楼一侧的人行道上。两站中心在 (−12.86, −38.50) 和 (−12.86, −56.80)。桶门朝车行道。沿路找两处长椅和树池之间的空隙，避开盲道中心线、校车站和现有路灯。位置按游戏人行道布置。

| 正面 | 接地和投口 |
| --- | --- |
| ![正面](blender-front.png) | ![细部](blender-detail.png) |
| **斜面** | **后侧检修门** |
| ![斜面](blender-oblique.png) | ![背面](blender-rear.png) |

| 晴天 | 雨天 | 夜间 |
| --- | --- | --- |
| ![晴](engine-day.jpg) | ![雨](engine-rain.jpg) | ![夜](engine-night.jpg) |

审样源保留 3 毫米倒角。运行导出打开原件，在内存里移除倒角。四种几何图标、锁眼、木格栅和后侧百叶都在近景保留。远景保留顶棚、投口色带和六只脚。距离玩家 20 米进入近景、24 米退回远景，94 米重新可见、102 米以外剔除。切换不改变碰撞边界。两站共享几何和顶点色。每档一次实例绘制，阴影单算。

## 复建

新机执行 npm ci、npm run budget 和 npm run pilot。保留现有源件时直接从第二条开始。

```sh
python3 tools/slot blender --factory-startup -b -t 3 --disable-autoexec --python-exit-code 1 -P art/source/props_sorting.py
python3 tools/slot blender --factory-startup -b -t 3 --disable-autoexec --python-exit-code 1 -P art/source/sorting_export.py
python3 tools/slot blender --factory-startup -b -t 3 --disable-autoexec --python-exit-code 1 -P art/source/props_sorting.py -- render
npm run audit:blend
npm run pack -- props-sorting
node tests/terrain/sorting.mjs
npm test
npm run build
python3 tools/check.py --privacy-staged
```

## 敬贤路近景

[首版正面](engine-day.jpg)与下图同为 1920 × 1080。沿四个投口加折边标牌，依次标明可回收物、厨余垃圾、有害垃圾和其他垃圾。底座与檐下加深，保留原有图标和检修结构。

![四分类站的中英文标签与投口](refined.jpg)

两站共用一张 1024 × 128 的运行时字图，标牌并入近景网格，每站从 3,596 增至 3,608 个三角面，远景仍为 264 个。整帧 289 次绘制、852,122 个三角面，包含阴影。两轮装卸共检验 24 个支脚采样，最大高差小于 0.1 毫米。
