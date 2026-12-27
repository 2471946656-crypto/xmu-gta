# 从校道走到门口 · 三校区实机复验

2026-12-27，以 `7b630de` 的生产构建作对照。翔安使用正常读档、拖箱角色和跟随相机，雪邦和思明使用游戏自带地点按钮。关闭界面后取 1920 × 1080 游戏画布，保留人车、阴影和天气。截图采用 WebP 压缩。坐标为游戏内 X、Z，角度为弧度。

## 同机位检查

| 观察位置 | 修改前 | 修改后 |
| --- | --- | --- |
| 翔安 · 博学 1 号楼正门<br>373，−1265，朝向 1.57 | ![原画面](gap-before.webp) | ![修复后](gap.webp) |
| 丰庭餐厅 · 门框和窗台<br>−19，−1703，朝向 1.57 | ![原画面](dining-before.webp) | ![修复后](dining.webp) |
| 一期学生公寓站 · 背面<br>269，−361，朝向 −0.835 | ![原画面](back-before.webp) | ![修复后](back.webp) |
| 南光骑楼 · 六间店面<br>278，−263，朝向 0.815 | ![原画面](shop-before.webp) | ![修复后](shop.webp) |
| 南光 · 书店近看<br>293，−275，朝向 1.74 | ![原画面](books-before.webp) | ![修复后](books.webp) |
| 八闽 · 天鹅池石岸<br>946.8，−790，朝向 −1.39 | ![原画面](pond-before.webp) | ![修复后](pond.webp) |
| 雪邦 · 音乐广场脚底与草皮 | ![原画面](my_music-before.webp) | ![修复后](my_music.webp) |
| 餐厅 · D6 连廊支撑面 | ![原画面](my_food-before.webp) | ![修复后](my_food.webp) |
| 德旺主楼 · 前庭和入口铺装 | ![原画面](my_center-before.webp) | ![修复后](my_center.webp) |
| 湖畔 · 水线和灌木 | ![原画面](my_lake-before.webp) | ![修复后](my_lake.webp) |
| 泳池 · 侧边与场地交界 | ![原画面](my_pool-before.webp) | ![修复后](my_pool.webp) |
| 泳池 · 向左转看第三块球场 | ![原画面](my_deck-before.webp) | ![修复后](my_deck.webp) |
| 思明 · 群贤校门岔路和路缘 | ![原画面](sm_port-before.webp) | ![修复后](sm_port.webp) |
| 湖畔白鹭 · 水边碎石和低草 | ![原画面](sm_lake-before.webp) | ![修复后](sm_lake.webp) |

## 补充视角

| 区域 | 细部与斜视 | 雨天或夜间 |
| --- | --- | --- |
| 翔安博学 | ![门侧树池和座椅](side.webp) | ![夜间返回正门](yardNight.webp) |
| 丰庭 | ![门斗对侧视线](slant.webp) | ![夜间门框](dusk.webp) |
| 一期公寓站 | ![两端坡口](busRain.webp) | ![站背导视](busNight.webp) |
| 南光 | ![邮政柜与包裹台](post.webp) | ![从银行看向店铺](shopNight.webp) |
| 德旺主楼和音乐广场 | ![主轴雨天](my_rain.webp) | ![夜间舞台](my_dark.webp) |
| 群贤校门 | ![雨中路面](sm_gateRain.webp) | ![夜间路口](sm_gateNight.webp) |

## 怎么复核

- 以主校道连通分量为起点，读浏览器绘制的 4096² 翔安铺装图。每个像素对应 0.5625 米，RGB 最大值至少 128，按上下左右连通。取 66 栋宿舍的楼垫中心，连到主路的从 9 栋增加至 66 栋。另用碰撞剔除后的栅格复核 115 处门口、8 个塔楼梯口和丰庭餐厅。
- 沿西北 212 段支路采 37,579 个约 25 厘米间距的点，最大相邻高差 6.61 厘米。另查 9,384 个不超过一米的区间，最大高差 24.52 厘米。对 11 个视点的地形网格采 7,080 次，最大相邻高差 24.42 厘米。坡道仍有起伏。塔楼台地和楼基保持原标高。
- 雪邦在真实地形三角网上垂直投射 1,041 条舞台射线，原有 572 点草皮高出台面，调整后草皮全部位于台面以下，最小间距 16 厘米。再按导出几何检查 39 处楼座、74 跨连廊和 264 级台阶。泳池旋转视角从「泳池」出发，拖动鼠标 −221、+88 像素，滚轮向下 1,400 单位，前后操作一致。
- 三块露天球场中心 Z 从 270、296、322 调至 268、290.5、315.5 米。保留 28 × 16 米比赛线与篮筐相对位置，仅调整缓冲地坪和场间距。体育馆 4.8 米步道位于 5 米间隙内，泳池侧留 1.5 米。对场线、球架、泳池出发台、B3 廊下长椅及广场街具分别检查实例与碰撞。
- 思明群贤校门使用 2048 × 1536 局部铺装图，地面精度约 15.6 厘米每像素。检查 15 组标线、2,041 处道路采样、325 级踏步。芙蓉湖北岸的两批实例保留白鹭起落区。水面反射按帧更新，跨帧反射差异不能用作岸线改动证据。

## 同机位单帧开销

Linux x86-64，Node 24.24.0，Chromium / SwiftShader。计数来自 WebGL 绘制入口，含阴影及该帧实际发生的反射等额外通道。流式加载、实例裁剪和水面更新会影响读数。没有实体 GPU 的帧时间、显存峰值或 1% low 结果。

| 位置 | 绘制调用 前 → 后 | 提交三角形 前 → 后 |
| --- | ---: | ---: |
| 翔安 · 博学 1 号楼正门 | 155 → 168 | 639,962 → 741,978 |
| 丰庭餐厅 · 门框和窗台 | 212 → 216 | 1,309,417 → 1,314,781 |
| 南光骑楼 · 六间店面 | 280 → 281 | 857,070 → 858,030 |
| 八闽 · 天鹅池石岸 | 349 → 349 | 1,408,390 → 1,408,390 |
| 雪邦 · 音乐广场脚底与草皮 | 351 → 352 | 1,314,958 → 1,315,066 |
| 餐厅 · D6 连廊支撑面 | 134 → 134 | 1,125,840 → 1,125,840 |
| 德旺主楼 · 前庭和入口铺装 | 496 → 521 | 1,366,268 → 1,426,920 |
| 湖畔 · 水线和灌木 | 212 → 216 | 1,022,056 → 1,034,080 |
| 思明 · 群贤校门岔路和路缘 | 283 → 285 | 4,141,736 → 4,171,710 |
| 湖畔白鹭 · 水边碎石和低草 | 550 → 554 | 4,763,622 → 4,798,274 |

博学样段的棕榈和花坛增加近景面数。雪邦的灌木近景采用原枝叶，远景使用六张倾斜叶片，按分组在 58 至 70 米之间切换。思明局部铺装图按 RGBA8 与完整 mip 链估算约 16 MiB，湖岸增加 9,142 个三角形。思明高负载视角仍需真机测试。

## 资料与边界

翔安支路走向参考 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 的 way 1283323933、1484081658、1484081659、1484081665、1484081666、1484081674、1484084921 与 1503330573。3.2 米连接道、4.7 米组团步道、收坡、景观和陈列按已有楼座与净空估算。未做新的实地测量。三校区原点、楼座定位和车辆道路数据不变，建筑落位仍随 [#77](https://github.com/dangzitou/xmu-gta/issues/77) 单独复核。

本轮在运行时装配、批处理和地表着色层修改。下表为仓库原有 Blender 母版构建图，改后效果以上方实机为准。未改写 Blender、GLB 或原始素材。

| 母版 | 正面 | 细部 | 斜面 | 背面 |
| --- | --- | --- | --- | --- |
| 翔安西北 | [查看](../xa-dorms-nw/blender-front.png) | [查看](../xa-dorms-nw/blender-detail.png) | [查看](../xa-dorms-nw/blender-oblique.png) | [查看](../xa-dorms-nw/blender-rear.png) |
| 芙蓉 | [查看](../furong-center/blender-front.png) | [查看](../furong-center/blender-detail.png) | [查看](../furong-center/blender-oblique.png) | [查看](../furong-center/blender-rear.png) |
| 南光 | [查看](../nanguang-life/blender-front.png) | [查看](../nanguang-life/blender-detail.png) | [查看](../nanguang-life/blender-oblique.png) | [查看](../nanguang-life/blender-rear.png) |
| 八闽 | [查看](../xa-bamin-hill/blender-front.png) | [查看](../xa-bamin-hill/blender-detail.png) | [查看](../xa-bamin-hill/blender-oblique.png) | [查看](../xa-bamin-hill/blender-rear.png) |
| 雪邦主轴 | [查看](../my-central-axis/blender-front.png) | [查看](../my-central-axis/blender-detail.png) | [查看](../my-central-axis/blender-oblique.png) | [查看](../my-central-axis/blender-rear.png) |
| 雪邦公寓 | [查看](../my-life-dorms/blender-front.png) | [查看](../my-life-dorms/blender-detail.png) | [查看](../my-life-dorms/blender-oblique.png) | [查看](../my-life-dorms/blender-rear.png) |
| 雪邦文体 | [查看](../my-academic-sports/blender-front.png) | [查看](../my-academic-sports/blender-detail.png) | [查看](../my-academic-sports/blender-oblique.png) | [查看](../my-academic-sports/blender-rear.png) |
| 思明群贤 | [查看](../sm-qunxian-songen/blender-front.png) | [查看](../sm-qunxian-songen/blender-detail.png) | [查看](../sm-qunxian-songen/blender-oblique.png) | [查看](../sm-qunxian-songen/blender-rear.png) |
