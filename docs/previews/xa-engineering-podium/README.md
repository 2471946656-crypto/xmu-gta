# 翔安新工科大楼 · 东端与北侧裙楼

[#77](https://github.com/dangzitou/xmu-gta/issues/77) 初查标为“缺东翼”。旧楼的东檐已经抵达 [OSM 单体东界](https://www.openstreetmap.org/way/947171132)，差异集中在北缘。对照[厦大基建处竣工照](https://jjc.xmu.edu.cn/info/1021/1492.htm)的背面航拍和裙房转角近照，[施工日志](https://jjc.xmu.edu.cn/info/1020/54591.htm)也记载了裙楼玻璃幕墙、包柱和采光井。旧模型把上部九层一直延伸到后墙，缺少一层裙楼和退台。

## 单体平面

![完整三角面投影与 OSM 单体边界](footprint.svg)

保持原南入口、门廊、东西端点和 49.25 米总高。塔楼南北进深从 58 米收至约 40 米，后接约 25 米的单层裙房。东、西端用浅色中央窗带、窄窗和红墙收边。裙楼沿转角布置玻璃幕墙、红柱、横向百叶和门斗，顶上有两组框架采光顶。进深、门窗分格和采光顶数量根据照片比例估计，仍待现场核实。

| 解码后投影 | 原版 `7b630de` | 修复后 |
| --- | ---: | ---: |
| 与 OSM 相交面积 | 6,732.24 m² | 7,575.82 m² |
| 全楼覆盖率 | 88.11% | 99.15% |
| 东半覆盖率 | 88.75% | 99.79% |
| 东端 20 米覆盖率 | 89.00% | 99.93% |

**测法**　以 [sites.json](../../../tools/terrain/sites.json) 第 17 项中的 way 947171132 为基准，X 向北、Z 向东。四个角点取整到 0.1 米，面积约 7,640.48 m²。将运行时 `XA_BaminHill.glb` 中 `Portico`、`Research*`、`Crown`、`PlantDeck` 的三角面解码、施加世界变换、投影至 XZ 后求并集。覆盖率为并集与目标的交集面积除以目标面积，没有加容差。东半以 Z = −951.5 米为界。坡道、相邻实验楼和树木不计入。

**原图差异**　原版屋面的大三角形跨越整栋楼，仅取顶点会漏掉内部。以 (700, −1030) 为网格原点，顶点向下取整到 2 米格，做 3 × 3 闭运算，再以欧氏距离 6 米统计，原版 1,907 个点只命中 882 个（46.25%）。这是对采样误差的演示，原核查脚本未随底图发布，无法确认其具体算法。上表和[离线回归](../../../tests/terrain/engineering.mjs)均填充三角面内部。回归按 20 厘米网格采样 191,040 个点，与面积法有小量离散差异。

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，[ODbL](https://opendatacommons.org/licenses/odbl/1-0/)。[造型与尺度来源](../../../refs/来源.md)。

## 生产版游戏复核

Edge WebGL2，1920 × 1080，DPR 1。读入同一玩家位置和朝向，用游戏自带跟随相机和第一人称视角取景。

| 机位 | 修复前 | 修复后 |
| --- | --- | --- |
| 东北侧全景，(815, −841)，yaw −0.55 | ![旧版整高侧墙](further-before.jpg) | ![退台与裙房](further-after.jpg) |
| 东北角近景，(797, −882)，yaw −0.69 | ![原北墙](close-before.jpg) | ![幕墙和入口](close-after.jpg) |
| 同一转角的天气复核 | ![雨天](rain.jpg) | ![夜间](night.jpg) |

第一稿裙楼北柱与坡道之间只留了约 1.1 米，连续转身后会撞到栏杆端点。保留挑檐，把北墙与柱列后退 1 米。第二轮从 (791.84, −940) 沿通道交替按 W 和 S 各约 15 秒，两次往返都走到坡道中段并回到起点附近。约 60 秒内记录 9,328 个浏览器动画帧间隔，P95 为 6.6 毫秒，仅反映本机这段路线的回调节奏。

## Blender 重开检查

| 正立面 | 东端近景 |
| --- | --- |
| ![门廊与塔楼](blender-engineering-front.jpg) | ![裙楼与柱脚](blender-engineering-detail.jpg) |
| 东北斜俯视 | 背面与坡道 |
| ![塔楼和裙楼](blender-engineering-oblique.jpg) | ![采光顶与坡道净空](blender-engineering-rear.jpg) |

按[八闽园构建步骤](../xa-bamin-hill/)重建。预览会重开可编辑源，地形仅用于棚拍。

```sh
node tests/terrain/bamin_ground.mjs
python3 tools/slot --budget 3650,0,320 blender --factory-startup -b -t 3 --disable-autoexec --python-exit-code 1 -P tests/terrain/bamin_render.py -- engineering-front engineering-detail engineering-oblique engineering-rear
node tests/terrain/bamin.mjs
```

## 回归与代价

- 两轮装卸分别检查幕墙、百叶、上部退台、采光顶、读档碰撞和坡道旁三条通行线。端墙与近景遮阳的 616 条射线、128 个接地点和 167,892 个道路采样仍通过。脚底最大误差小于 0.55 毫米。
- 压缩 GLB 从 800,136 增至 886,408 字节。近景地块可绘制对象从 98 增至 100，三角面从 460,006 增至 463,630。其余 831 个根对象下 2,104 个网格的几何、世界变换和所查材质参数与主分支一致。
