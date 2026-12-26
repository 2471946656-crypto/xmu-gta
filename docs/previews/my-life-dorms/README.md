# D 区和 LY 公寓

从翔安按 M，选择雪邦主校门，或直接打开 `/?campus=malaysia`。按顺序查看学生公寓、LY 公寓、餐厅，按 T 切换天气。默认是第三人称跟随。WASD 行走，拖动改变朝向，滚轮改变距离。各楼仅开放室外空间。

D1 至 D5 每栋分南北两翼，各七层。将营业雨棚、灯箱、空调和落水管按楼层分开，LY3 用两层，D6 餐厅用三层。每种层高与开间组合只建一套链接网格。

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
python3 tools/slot --budget 2650,0,485 blender --factory-startup -b -t 3 --disable-autoexec --python-exit-code 1 -P art/source/my_life_dorms.py
npm run pack -- my-life-dorms
python3 tools/slot --budget 2800,0,360 blender --factory-startup -b -t 3 --disable-autoexec --python-exit-code 1 -P tests/terrain/sepang_render.py -- LifeDorms
node tests/terrain/sepang.mjs
npm run audit:blend
npm test
npm run build
python3 tools/check.py --privacy-staged
```
