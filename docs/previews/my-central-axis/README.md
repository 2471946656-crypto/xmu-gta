# 主校门、A1–A5 和中心湖

从翔安按 M，选择雪邦主校门，或直接打开 `/?campus=malaysia`。按顺序查看德旺主楼、临湖台阶、湖畔，按 T 切换天气。默认是第三人称跟随。WASD 行走，拖动改变朝向，滚轮改变距离。各楼仅开放室外空间。

A3 采用九层、中央门厅两侧配翼的轮廓。屋脊增加独立脊瓦，两侧檐口保留瓦楞，门厅有 16 级踏步。较早的模型参数错位把基准地面抬高到 12 米。重新标定后，入口按 2.1 米台地起步。

## 重新打开 Blender 四向复查

| 正面 | 细部 |
| --- | --- |
| ![正面](blender-front.png) | ![细节](blender-detail.png) |
| **斜向总览** | **背面** |
| ![斜面](blender-oblique.png) | ![背面](blender-rear.png) |

## 生产包跟随视角

| 晴天 | 阵雨 | 夜间 |
| --- | --- | --- |
| ![晴天](engine-day.jpg) | ![阵雨](engine-rain.jpg) | ![夜间](engine-night.jpg) |

## 复建

在项目根目录使用 Node 24、Blender 5.2.2。新机先完成 npm ci、npm run budget 和 npm run pilot。单独重建此地块后，再跑三组共同的接地回归。来源及误差见[测绘说明](../../../refs/terrain/SITES.md)。

```sh
python3 tools/slot --budget 2650,0,485 blender --factory-startup -b -t 3 --disable-autoexec --python-exit-code 1 -P art/source/my_central_axis.py
npm run pack -- my-central-axis
python3 tools/slot --budget 2800,0,360 blender --factory-startup -b -t 3 --disable-autoexec --python-exit-code 1 -P tests/terrain/sepang_render.py -- CentralAxis
node tests/terrain/sepang.mjs
npm run audit:blend
npm test
npm run build
python3 tools/check.py --privacy-staged
```

## 雪邦主校门接驳

![主校门接驳标识](engine-gate.jpg)

按 M 选思明，抵达后再选翔安，最后在翔安确认返回雪邦。带接驳牌的版本完成整轮往返。各校区抵达后均为一个活动画布。正门场景包含主楼、两侧长廊和接驳牌，取景时含阴影共 457 次绘制。
