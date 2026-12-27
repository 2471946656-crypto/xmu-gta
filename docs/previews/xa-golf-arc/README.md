# 翔安高尔夫练习场 · 打位棚落位复核

[#77](https://github.com/dangzitou/xmu-gta/issues/77) 指出打位棚偏北。原先按整片球场试排，旧棚质心比单体轮廓偏北 28.27 米、偏东 29.49 米。按[打位棚轮廓](https://www.openstreetmap.org/way/1472969115)重新排布 30 个打位，沿用翔安原点和其余建筑的位置。

![两版运行时屋面投影与 OSM 轮廓](footprint.svg)

## 平面依据

[翔安地形切片](../../../refs/terrain/)中用 `Survey('xiangan', …).feature(1472969115)` 取 22 个点，单位为米，X 向北、Z 向东。对前檐、常规后檐、东端后檐拟合同心弧，圆心约在 (699.585, −1074.126)，三个半径约为 116.17、122.74 和 127.00 米。自南向西 5.6° 至 51.8° 等分成 30 个梯形开间，东端 8 个打位加深。台地分三段找平，过渡带避开南强北路。

| 屋面平面投影 | 原版 `7b630de` | 修复后 |
| --- | ---: | ---: |
| 质心 (X, Z)，米 | (622.89, −1096.00) | (594.54, −1125.31) |
| 到 OSM 质心的距离 | 40.85 m | 0.19 m |
| 与 OSM 相交面积 | 0 m² | 742.82 m² |
| 覆盖 OSM 棚面比例 | 0% | 97.72% |
| 交并比 | 0% | 96.92% |

解码 `XA_BaminHill.glb` 的 Meshopt 网格并应用世界变换。取 `Tee*` 下三个顶点均高于台地 3 米的三角面，投影到 XZ 平面求并集，与 OSM 多边形（760.14 m²）直接求交。上图仅为展示简化了细小接缝。数值衡量与地图的吻合程度，实地柱距、檐高和东端进深分界仍待核实。

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，[ODbL](https://opendatacommons.org/licenses/odbl/1-0/)。[场地和外观依据](../../../refs/来源.md)。

## 游戏同机位对照

生产构建，Edge WebGL2，1920 × 1080，DPR 1，晴天。两版读入相同的玩家平面坐标和朝向，使用游戏自带的跟随及第一人称视角。

| 机位 | 修复前 | 修复后 |
| --- | --- | --- |
| 跟随，(644, −1097)，yaw −0.935 | ![旧棚横穿前景](across-before.jpg) | ![新棚退至草坪对侧](across-after.jpg) |
| 第一人称，(602, −1128)，yaw −1.04 | ![原位置为空地](near-before.jpg) | ![打位、柱列和后通道](near-after.jpg) |

## Blender 复核

| 正面 | 斜俯视 | 背面 |
| --- | --- | --- |
| ![前檐](blender-range-front.jpg) | ![弧线和东侧加深段](blender-range-oblique.jpg) | ![背面柱列](blender-range-rear.jpg) |

按[八闽园构建步骤](../xa-bamin-hill/)重新生成台地、可编辑源和压缩模型。重开源文件后，用以下命令复拍三视角。地形只在预览中加载。

```sh
python3 tools/slot --budget 3650,0,320 blender --factory-startup -b -t 3 --disable-autoexec --python-exit-code 1 -P tests/terrain/bamin_render.py -- range-front range-oblique range-rear
```

## 回归与代价

- `node tests/terrain/bamin.mjs` 检查五处 OSM 截线的前后檐内外侧、旧址清空、读档碰撞和南侧接近时的预加载。两轮装卸各采样 30 个打位的后通道、地板、垫面与前沿，连同既有检查共 248 个接地点，最大误差 0.55 毫米以内。三条路段共采样 179,651 点，路面高差均小于 1 毫米。
- 新增一种加深打位母版，GLB 从 800,136 增至 808,692 字节，近景地块从 98 增至 105 个可绘制对象。其余 812 个根对象的 1,979 个网格在两版解码后几何、世界变换及所查材质参数一致。
- 从东起第 15 个打位前出发，跟随视角按 W、S 往返 5 次，每段约 6 秒，均穿过垫面和后通道，未发生卡位或 WebGL 上下文丢失。约 60 秒内记录 10,842 次浏览器动画帧间隔，P95 为 5.6 毫秒，最慢 1% 平均约 136 帧/秒。该读数仅反映本机本路线的浏览器回调节奏。
- 本地通过 `npm test`、`npm run build` 和 `python3 tools/check.py --ci --dist`。
