# 翔安 · 嘉庚创新实验室 4 号楼

[#77](https://github.com/dangzitou/xmu-gta/issues/77) 提到约 3,748 m² 的 4 号楼疑似缺翼。对照 `c452a99` 的三个运行包，4 号楼两翼都在 `CampusWest.glb`。旧东立面向东偏约 6.55 m，北翼和南翼西端分别短约 6.8 m 和 4.9 m，东厅在内院一侧也缺少可见的墙面。玩家能看见厅外的远景，却被碰撞挡住。

## 实机对照

同一版 Edge，1920 × 1080，DPR 1。下表给出玩家的 X、Z 和 yaw（弧度）。第一人称使用游戏原有的 V 键切换。复拍时关闭 HUD，保留原场景、人物和阴影。

| 机位 | 修复前 | 修复后 |
| --- | --- | --- |
| 内院向东，第一人称 `(-108.5, -75, π)` | ![内院原貌](rear-before.jpg) | ![内院玻璃立面](rear-after.jpg) |
| 南强东路，跟随相机 `(-89, -14, -0.610726)` | ![原东立面](esplanade-before.jpg) | ![东厅及接路铺装](esplanade-after.jpg) |
| 南翼西端，第一人称 `(-107, -170, -2.766322)` | ![旧西端](westend-before.jpg) | ![南翼西端与连廊](westend-after.jpg) |

| 东入口晴天 | 南强东路雨天 | 东入口夜间 |
| --- | --- | --- |
| ![入口](entry.jpg) | ![雨天](rain.jpg) | ![夜间](afterdark.jpg) |

入口晴天、夜间均在 `(-108.5, -26, 0)` 用第一人称拍摄。雨天与表中南强东路机位相同。

## 楼座复核

![打包模型墙线与 OSM 的重合、缺口和超出部分](footprint.svg)

[OSM way 947167726](https://www.openstreetmap.org/way/947167726)（版本 7），© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，ODbL 1.0。沿用[翔安东门坐标系](../../../refs/terrain/xiangan_projection.py)，X 北、Z 东。地图轮廓取到 0.1 m，东墙两端相差 0.1 m，模型取中线 Z = −42.55 m。内院朝西，墙间距 6 m。台阶与栏杆局部占用通道。

| 墙线投影，无平面缓冲 | 修复前 | 修复后 |
| --- | ---: | ---: |
| 模型面积 | 3,659.13 m² | 3,747.74 m² |
| 与地图相交 | 3,320.76 m² | 3,746.99 m² |
| 地图内未覆盖 | 426.87 m² | 0.64 m² |
| 模型超出 | 338.37 m² | 0.75 m² |
| 楼座覆盖率 | 88.61% | 99.98% |
| 交并比 | 81.27% | 99.96% |

1. 用 Three.js 的 `GLTFLoader` 和 `MeshoptDecoder` 解码两个版本的 `CampusWest.glb`。对照相邻 `Campus.glb` 和 `SouthLab.glb`，排除 5 号楼连廊与独立的 3 号楼。
2. 取 `E04_*`，排除 `E04_Backwalk`。还原索引和量化位置，乘 `matrixWorld`。在加载地块高程前选 `CampusCut` 中高 18–20 m、高差小于 1 mm、朝下且水平投影面积大于 200 m² 的三角形。两版各有 6 片，组成顺外墙收边的三块顶板。对 X/Z 投影求并集，消除旧版门厅与两翼的重叠。
3. 用相交面积除以地图面积 3,747.635 m² 得覆盖率，除以并集面积得交并比。另将含出檐、雨篷、台阶的全部楼体三角形投影，覆盖率从 94.97% 到 100%。本表专测单栋墙线，与全校 ±6 m 栅格统计口径不同。小数反映模型对地图的拟合程度，实际建筑位置仍有地图误差。

## Blender 构建预览

| 正立面 | 入口细部 |
| --- | --- |
| ![东立面](blender-front.jpg) | ![门阶、扶手与雨篷](blender-detail.jpg) |
| **斜面与屋谷** | **西端与背面连廊** |
| ![南侧斜视](blender-oblique.jpg) | ![西面绕看](blender-rear.jpg) |

[内院第五视角](blender-court.jpg)采用西晒和较亮的环境光，便于看清回折立面。模型按[福建省住建厅项目资料](https://zjt.fj.gov.cn/ztzl/fjsjzygzlfzzl/dbxmzs/202410/P020241008363163822971.pdf#page=1)可见的四层立面和 23.96 m 高度控制比例。OSM 标记为五层。未取得施工图，玻璃分格、屋顶深色带、坡度和门阶均含估算，详见[来源记录](../../../refs/来源.md#翔安嘉庚创新实验室-4-号楼772026-12-28)。

## 复验

从项目根目录执行，重建母版时先保留手调原稿。打包入口和审计各自调用项目队列。

```sh
python3 tools/slot --budget 2860,120,350 blender --factory-startup -b -t 3 --disable-autoexec --python-exit-code 1 -P art/source/campus_west.py
npm run pack -- campus-west
python3 tools/slot --budget 2820,0,295 blender --factory-startup -b -t 3 --disable-autoexec --python-exit-code 1 -P tests/arch/south_render.py -- lab4
python3 tools/slot --budget 2920,0,420 npm test
python3 tools/slot --budget 2250,0,480 npm run build
npm run audit:blend
```

- Windows x64，Blender 5.3.1，Node 24.24.0。原包 2,099,424 字节，新包 1,964,444 字节。母版三角面从 106,724 减至 100,656。检查器对 `campus` 与 `campus-west` 的历史面数基线仍有提示。Vite 仍提示大分块。
- 保留原母版的和木楼屋脊坐标和 UV。Blender 5.3 全量重建该非目标对象时有约 0.000002 的浮点差异。最终包中 4 号楼以外的 26 个对象、101 个网格对比了变换、顶点属性、索引及材质参数，均与旧包一致。
- [地块测试](../../../tests/terrain/south.mjs)两轮装卸，检查楼座、四层双向玻璃、入口、内院、遮挡、旧存档恢复。另在 Edge 用 5 个位置分别测试步行和骑车，覆盖两翼、墙角、门厅及整栋加载时包围玩家的情形。10 组都可重新保存和读回，未重复挪动。
- 路线从 `(-108.55, -86.5, -π)` 起步。浏览器收到地块资源后预热 4.9 秒，依次按 W、S、W、S 各 15.1 秒。记录浏览器 `requestAnimationFrame` 间隔，1% low 取最慢 1% 间隔的均值再换算。循环结束时人物相对起点的 Z 位移为 +0.19 m，未丢失 WebGL 上下文。

| 同机输入，Edge WebGL2 | 修复前 | 修复后 |
| --- | ---: | ---: |
| 本机预览服务首次地块请求 | 334.7 ms | 7.9 ms |
| 回调间隔样本数 | 10,881 | 10,877 |
| 平均回调频率 | 180.00 Hz | 179.95 Hz |
| 1% low | 175.44 Hz | 170.98 Hz |
| P95 间隔 | 5.6 ms | 5.6 ms |
| 最长间隔 | 5.7 ms | 11.1 ms |

请求只取单次，受本地缓存和调度影响，不据此推算公网加载收益。未采集独立 GPU 帧时、显存驻留或其他设备数据。
