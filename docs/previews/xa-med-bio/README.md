# 翔安 · 医药学部与天文台

## 观察路线

由庄瑾楼西侧走上盘山路，转向南侧，走两段台阶到观测台入口。沿群贤西路检查医学院三座斜置的丁字楼和爱礼楼。检查黄朝阳楼南廊后经交流中心向西南到南三门。天文台顶、台地位置与楼名以[来源记录](../../../refs/来源.md)为准。

| 游戏 X、Z（米） | 观察点 |
| --- | --- |
| −86, −1259 | 晴天，天文台、大小圆顶与山坡 |
| −347, −1445 | 雨天，成义楼与临街门廊 |
| −433, −1251 | 夜间，黄朝阳楼南翼 |

## 复建

按项目说明先安装依赖，运行预算与新机校准。以下命令从仓库根目录运行。地形采样中间文件写入本地缓存，生成脚本自动备份旧源文件。使用 Blender 5.2.2 与 Node 24。

```sh
node tests/terrain/med_profile.mjs
python3 tools/slot blender --factory-startup -b -t 3 --disable-autoexec --python-exit-code 1 -P art/source/xa_med_bio.py
npm run pack -- xa-med-bio
npm run audit:blend
node tests/terrain/med_proof.mjs
python3 tools/slot blender --factory-startup -b -t 3 --disable-autoexec --python-exit-code 1 -P tests/terrain/med_render.py
node tests/terrain/med.mjs
npm test
npm run build
python3 tools/check.py --privacy-staged
```

## Blender 构建

![正面](blender-front.png)
![接地细部](blender-detail.png)
![双圆顶](blender-oblique.png)
![北侧](blender-rear.png)

## 实机

![晴天](engine-day.jpg)
![雨天](engine-rain.jpg)
![夜间](engine-night.jpg)

## 运行时近景复核

[原机位](engine-day.jpg)与下图均取天文台双穹顶，游戏坐标 X、Z 为 (−86, −1259) 米，画布 1920 × 1080。两座穹顶沿子午线增加活动罩接缝、成对导轨和分段回转支座。弧形窗补上扇形竖梃与拱顶石，门廊下增加金属包边和格栅。另有十一座医药学部及配套建筑沿各自门槛补齐柱脚、柱头和把手。

![天文台双穹顶近景](refined.jpg)

近景按距离分批显隐，天文台 82 米，其余门廊 52 米，回到启用范围时保留 12% 滞回。每批复用一个单位盒体，单次渲染通道增加一次绘制。图中主体这批有 445 个实例。全区共 12 批，全部展开最多增加 11,544 个三角面，远景沿用原模型。新增构件随分区卸载，不参与通行判定。两轮回归检查 1,242 个踏面采样，最大高差在 0.53 毫米以内。

同机位实测包含阴影等通道，整帧绘制从 214 次增至 216 次，三角面提交从 1,147,794 增至 1,158,474。此处统计提交量，帧率需在目标设备复测。
