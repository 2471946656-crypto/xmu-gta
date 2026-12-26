# 教学连廊、运动场与音乐广场

从翔安按 M，选择雪邦主校门，或直接打开 `/?campus=malaysia`。按顺序查看教学连廊、体育馆、音乐广场，按 T 切换天气。默认是第三人称跟随。WASD 行走，拖动改变朝向，滚轮改变距离。各楼仅开放室外空间。

B1 取现有轮廓，B2–B4 和体育馆按功能区试排。亲水看台使用扇形平面，泳池按 50×25 米建模，室外场地和田径设施位置为估算。教学区与体育区两块台地高差明显，构建图用分层棚拍地面。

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
python3 tools/slot --budget 2650,0,485 blender --factory-startup -b -t 3 --disable-autoexec --python-exit-code 1 -P art/source/my_academic_sports.py
npm run pack -- my-academic-sports
python3 tools/slot --budget 2800,0,360 blender --factory-startup -b -t 3 --disable-autoexec --python-exit-code 1 -P tests/terrain/sepang_render.py -- AcademicSports
node tests/terrain/sepang.mjs
npm run audit:blend
npm test
npm run build
python3 tools/check.py --privacy-staged
```
