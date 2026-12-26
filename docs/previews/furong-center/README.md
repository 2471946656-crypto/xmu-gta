# 林积灿楼、芙蓉 1–3 与一期学生公寓站

## 验收路线

沿群贤东路向北，过西侧广场到林积灿楼。沿红砖圆厅与门厅之间的连廊下方由东向西穿行。折返至南光路口后往西北看一期学生公寓站，再从群贤北路进入芙蓉一、二号楼之间。西面是带折角的三号楼。坐标为游戏中的 X、Z。

| 视角 | 坐标（米） | 观察点 |
| --- | --- | --- |
| 晴天 | 154, −348 | 深底金字竖牌、正立面和台阶 |
| 雨天 | 300, −391 | 斜楼外廊、晾衣杆与坡地 |
| 夜间 | 176, −356 | 入口灯和分间窗光 |
| 站点 | 263, −369 | 无棚站牌、照明、垃圾桶与港湾 |
| 台阶 | 179, −365 | 六级踏步、扶手和门廊碰撞 |
| 三号楼 | 355, −465 | 折角与长走廊 |

## 重新生成

使用 Blender 5.2.2、Node 24。先执行 npm ci 与 npm run budget，在新机上完成 npm run pilot。脚本会把已有同名源文件备份到 .work，再生成可编辑源、原始导出和接触表。只读审计与压缩均走项目队列。

```sh
python3 tools/slot blender --factory-startup -b -t 3 --disable-autoexec --python-exit-code 1 -P art/source/furong_center.py
npm run pack -- furong-center
npm run audit:blend
python3 tools/slot blender --factory-startup -b -t 3 --disable-autoexec --python-exit-code 1 -P tests/terrain/furong_render.py
node tests/terrain/furong.mjs
npm test
npm run build
python3 tools/check.py --privacy-staged
```

构建图重开源文件后在局部地坪上布光。实际地块按地形路网高程整组抬升。林积灿楼地坪高 1.355 米，宿舍台地高 5.619 米，站牌单独采样。楼层用链接网格，运行时按几何和材质合并实例。建筑内部未开放。现场尺度与原型依据见[来源](../../../refs/来源.md)。

## Blender

![正面](blender-front.png)
![门厅和台阶](blender-detail.png)
![宿舍斜面](blender-oblique.png)
![背面](blender-rear.png)

## 游戏实机

![晴天](engine-day.jpg)
![雨天](engine-rain.jpg)
![夜间](engine-night.jpg)
![站点](engine-stop.jpg)
![台阶](engine-stair.jpg)
![三号楼](engine-third.jpg)

## 运行时近景复核

[原机位](engine-stair.jpg)与下图均取林积灿楼门廊，游戏坐标 X、Z 为 (179, −365) 米，画布 1920 × 1080。柱头分层、木格吊顶、灯槽边框与阳台滴水线补足雨棚底面。推门有成对铜把手与两道磨砂防撞线，踏步收边只贴在六级立面。三栋宿舍的阳台增加百叶与沿口。

![林积灿楼门廊近景](refined.jpg)

近景按距离分批显隐，林积灿楼 68 米，宿舍 72 米，回到启用范围时保留 12% 滞回。每批复用一个单位盒体，单次渲染通道增加一次绘制。图中主体这批有 136 个实例。全区共 4 批，全部展开最多增加 20,052 个三角面，远景沿用原模型。新增构件随分区卸载，不参与通行判定。两轮回归检查 432 个踏面采样，最大高差在 0.82 毫米以内。

同机位实测包含阴影等通道，整帧绘制从 194 次增至 196 次，三角面提交从 601,835 增至 605,099。此处统计提交量，帧率需在目标设备复测。
