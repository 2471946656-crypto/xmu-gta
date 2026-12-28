# 翔安 · 俊海浩韵学生广场（小巨蛋）

[清单 #77](https://github.com/dangzitou/xmu-gta/issues/77) 的翔安芙蓉湖一项。基线为 `c452a99`。两组图均使用游戏的跟随相机，晴天，1920 × 1080，DPR 1。坐标为玩家 X、Z（米）和朝向（弧度）。

| 站位 | 补建前 | 补建后 |
| --- | --- | --- |
| 东侧步道 (49, −570, −0.76047) | ![原湖畔草坡](side-before.jpg) | ![步道、舞台侧面与看台](side-after.jpg) |
| 看台上方 (50, −607, −1.70461) | ![原北坡](approach-before.jpg) | ![由北侧看向屏幕](approach-after.jpg) |

| 看台第一人称 (51, −608)，晴 | 同点夜景 |
| --- | --- |
| ![竹铺面与音箱](walkway.jpg) | ![灯带与屏幕](concert.jpg) |
| 东侧步道，雨 | 对岸第一人称 (−133, −612)，晴 |
| ![雨天侧面](rain.jpg) | ![临湖背面及远景红拱](bank.jpg) |

## 平面校准

![模型和 OpenStreetMap 轮廓](footprint.svg)

[地图及照片来源](../../../refs/来源.md) · © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，ODbL 1.0。沿用翔安东门原点，X 向北、Z 向东。舞台中心取 OSM 轮廓质心 (17.915, −602.680)，圆台半径 20 m，正面约北偏西 7.5°。看台有独立圆心。铺地外沿距 OSM 湖岸最近约 5.07 m，原湖岸各控制点高程不变。

从 `public/XA_LakeStage.glb` 解码 meshopt 与量化顶点，应用世界矩阵后，合并各组水平向上的三角面在 XZ 平面的投影。只计舞台竹铺面、五级环阶和独立的六级弧形看台。排除顶棚、外围 2 m 铺地及竹铺面下方的封盖。覆盖率为相交面积除以 OSM 面积，IoU 为相交面积除以并集面积。未加平面容差。

| 区域 | OSM (m²) | GLB (m²) | 相交 (m²) | 覆盖率 | IoU |
| --- | ---: | ---: | ---: | ---: | ---: |
| 舞台及环阶 | 1,251.75 | 1,256.22 | 1,250.89 | 99.93% | 99.51% |
| 看台 | 242.49 | 237.05 | 232.92 | 96.06% | 94.45% |

上述比例只衡量平面重合程度。按照片和游戏地形估计环道标高 −1.55 m、环阶每级 0.144 m、看台每级 0.155 m、拱顶距台面约 13.3 m。拱肋分格、灯位及玻璃控制室细节待现场核准。沿用湖岸，未另建外圈水渠。引擎给屏幕绘制静态待机图。

## Blender 母版

重开 [XA_LakeStage.blend](../../../art/XA_LakeStage.blend)，核对米制单位、变换、UV、材质、链接网格和远景副本的可见性。75 个对象共用 12 份网格。图中地形由游戏采样，灯光为审图用，屏幕保留底色。

| 正面 | 支座与铺地 |
| --- | --- |
| ![正面](blender-front.jpg) | ![近景](blender-detail.jpg) |
| 约 45° 斜视 | 临湖控制室 |
| ![斜视](blender-oblique.jpg) | ![背面](blender-rear.jpg) |

## 走位与资源

- 完成两次载入和卸载。向下投射 1,440 条射线，踏面与行走高度最大偏差 0.25 mm。穿过看台和环灯间隙的中线每轮检查 381 点。另测 232 组步行、骑行旧存档恢复。卸载时共释放 24 个实例网格，移除地面及阻挡。
- 新增 518,644 字节 GLB。本机从本地预览服务器请求约 3.9 ms，另预热 4.1 秒再开始计时。距地块边界 243 m 载入、300 m 卸载。相机离开舞台至 112 m 简化拱肋与灯具，返回约 99 m 恢复。按可见网格及实例数统计，近景 78,065 三角面、21 次绘制，远景 37,877 面、18 次绘制，均不含阴影。
- Windows x64、Edge WebGL2、晴天、默认跟随。起点 (51.87154, −607.15393)，朝向 −1.70180。依次按 W、S、W、S，每段约 15.1 秒，经过看台和圆台，两次前进 X 位移约 −25.6 m，退回后 X 差约 0.2 m。画布保持 1920 × 1080，未丢失 WebGL 上下文。
- 下表以浏览器 `requestAnimationFrame` 间隔统计，1% low 按最慢 1% 间隔的均值换算。仅供同机比较，未测 GPU 独立耗时。

| 版本 | 样本 | 平均回调频率 (Hz) | 1% low (Hz) | P95 (ms) | 最长 (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| c452a99 | 9,328 | 154.37 | 149.92 | 6.6 | 13.1 |
| 补建后 | 9,331 | 154.38 | 149.94 | 6.6 | 13.1 |

## 复验

本机 Node 24.24.0、Blender 5.3.1。以下预算单位为 MiB，其他机器按可用资源调整。直接检查仓库内模型时从第三行开始，前两行用于从源脚本重建并打包。

```sh
python3 tools/slot --budget 2570,120,295 blender --factory-startup -b -t 3 --disable-autoexec --python-exit-code 1 -P art/source/xa_lake_stage.py
python3 tools/pack.py xa-lake-stage
python3 tools/slot --budget 1700,0,200 node tests/terrain/centralAxis.mjs --studio
python3 tools/slot --budget 2850,0,295 blender --factory-startup -b -t 3 --disable-autoexec --python-exit-code 1 -P tests/terrain/lakeStage_render.py
```

`--studio` 将地面采样和轮廓三角面写入 `.work/`。可选的面积复算只需在仓库根目录使用 Shapely 2 和含下列两个 way 及完整节点的 `.work/geo77/xiangan.osm`。正常测试无需地图下载或 Shapely。地图后续编辑可能改变数值。

```python
from pathlib import Path
import json
import shapely as s
from refs.terrain.campus_sites import Survey

osm = Survey('xiangan', Path('.work/geo77'))
triangles = json.loads(Path('.work/lake-stage-footprints.json').read_text())
for group, way in [('stage', 1466730532), ('gallery', 1467233384)]:
    ref = s.Polygon(osm.feature(way)['points'])
    mesh = s.union_all(s.polygons(triangles[group]))
    hit = mesh.intersection(ref).area
    print(group, ref.area, mesh.area, hit, hit/ref.area, hit/ref.union(mesh).area)
```
