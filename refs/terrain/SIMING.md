# 思明山海地形 · #19

启动 `npm run dev`，在翔安右下角选择「思明 · 地形漫游」，也可直接打开 `/?campus=siming`。切换会重新加载页面，离开翔安前可按 K 存档。预览使用独立相机、网格和坐标。拖动环视，右键平移，滚轮缩放，数字键 1–7 定位，T 切换晴雨夜，H 收起面板。

## 复建

在仓库根目录执行。原始文件放在忽略的 `.work/` 中。首次构建使用 Python 3、NumPy 2.3.5、SciPy 1.17.0 和 Pillow 13.0.0。检查命令比较全部解码高程、轴和要素，兼容不同 gzip 实现。

```sh
mkdir -p .work
tile=Copernicus_DSM_COG_10_N24_00_E118_00_DEM
curl -fL "https://copernicus-dem-30m.s3.amazonaws.com/$tile/$tile.tif" -o .work/cop30.tif
curl -fL 'https://api.openstreetmap.org/api/0.6/map?bbox=118.08,24.427,118.117,24.459' -o .work/siming.osm
python3 -m venv .work/dem
.work/dem/bin/python -m pip install numpy==2.3.5 scipy==1.17.0 Pillow==13.0.0
tools/slot .work/dem/bin/python refs/terrain/siming.py --check
npm run test:siming
```

更新数据时先保留旧输入，去掉 `--check` 生成新网格，再核对道路端点与坡度。OSM 是活动数据库，编辑后 way 可能拆分、调向或重新编号。首次输入 SHA-256 分别为

- `cop30.tif` — `9b4f96fbe1f09a4ed64f8a8e8e49dad2e0b2eef17d3842692be252ee92e0c8a6`
- `siming.osm` — `037fdf0a78d08d7f9dbc729a1df899e45677d1b65f3ac042cbd175bbca986622`

## 数据与精度

- 高程采用 [Copernicus GLO-30](https://registry.opendata.aws/copernicus-dem/) 的 N24 E118 瓦片。地形归属声明为 “produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.”
- 群贤门、道路、运动场、岸线及水体采用 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 的公开数据。`survey-siming.json` 内的 OSM 衍生要素数据库遵循 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。构建脚本列出所用 way 与处理过程。以[保卫处道路图与招生地图](../来源.md)核对方位与分区，未嵌入图像。支路分组、无名路段名称、宽度、台地高度与桥面均属估计。
- 群贤门 way 1362798450 四角均值约为北纬 24.43978285°，东经 118.08854960°。小范围近似投影每纬度 110778 米，每经度 101418 米。渲染坐标 X 北、Z 东、Y 上，单位米。门心地面为零，海面 Y 为 −5.86 米。换成估计海拔时加上基准面 `datum`。Blender 坐标为 (X, −Z, Y)。
- 30 米 DSM 先做低分位与高斯滤波。道路共享平滑高程并受相邻坡差约束，上弦场按球场长轴压平台面并抬升北侧弧形边坡。芙蓉湖和思源谷估计水位分别为海拔 5 米与 51.8 米。按岸线内外有符号距离下挖，凌云路靠库岸弯道局部南移至多 7 米。白城海岸以海拔零米分隔沙滩和浅海。演武高架双向桥面和两条匝道单独拟合。
- 583 × 897 个顶点，内区间隔 4 米，外围 16 米。X 快变、Z 慢变，按厘米量化并做连续差分、小端有符号 16 位、gzip 和 Base64 编码。地表查询按渲染三角形对角线插值。网格间距与编码精度不代表测量精度。

## 复核

`npm test` 的后置测试覆盖门心零点、山海和东部范围、球场与弧形北坡、湖岛和库岸、道路与桥面。沿 54 条路段每米检查中轴及两侧共 58170 点，最大相邻中轴高差约 0.116 米。路灯与桥墩用到最近道路线段的距离筛选，分别预留 0.35 米和 1.4 米。另检验桥面中心线、两侧边缘及匝道端点。独立抽查 493 个地面灯位和 181 座桥墩，未发现车道内冲突。桥面按每段横向 9 点、纵向 21 点抽查共 243999 点，端接横坡最大入土约 4.50 厘米。这里是地貌漫游，建筑、隧道开挖、车辆碰撞和角色接地随对应地块另验。

[实机预览目录](../../docs/previews/siming-terrain/)采用生产构建与 1920 × 1080 视口。采集环境为 Chromium 软件渲染，尚需在目标显卡以相同尺寸连续绕行、记录帧时间并验证 60 FPS。静态截图只用于检查景别、地貌、照明和运行时切换。

实机首帧（含阴影、初始化）记录 21–24 次绘制调用、约 293 万提交三角形，主要包含地形与实例几何的主视图和阴影重绘。相机移动后阴影焦点变化超过 85 米才会更新阴影贴图。晴天全景、芙蓉湖、白城雨景和夜间上弦场分别取首帧检查，未测连续移动的帧时间。
