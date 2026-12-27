# 翔安西北山地宿舍与二期运动场

南强西路内侧的四栋国光高层沿山坡排开，双翼之间用天井和连廊分隔。首层的石拱下方可以横穿，两端各有一座高差 1.44 米的室外楼梯。按游戏中的台地标高，国光 14 号楼的下层步道比二期运动场高约 15.45 米，丰庭餐厅比运动场低约 2.10 米。定位、楼层与误差见[来源说明](../../../refs/来源.md)。

## 楼型与门牌

| 楼型 | 范围 | 数量 |
| --- | --- | ---: |
| 长条形架空楼 | 映雪 1–6、博学 1–11、凌云 1–7、国光 1–11、笃行 1–10、丰庭 1–4 | 49 |
| H 形双翼石拱楼 | 国光 12–15 | 4 |
| 转角院落 | 至善 1–4、毓秀 1–9 | 13 |

## 重开工程后的 Cycles 构建图

| 国光 12–15 号楼组团 | 国光 14 号楼正立面开间 |
| --- | --- |
| ![高层组团](blender-oblique.png) | ![开间](blender-front.png) |
| 石拱、台阶与花池 | 另一侧外廊与平台 |
| ![接地](blender-detail.png) | ![背面](blender-rear.png) |

![二期运动场、球门、灯柱和七段看台](blender-track.png)

Blender 保留各楼座的局部标高，棚拍铺设临时地坪。游戏加载时从翔安地形计算各楼基座，按楼座整体抬升。门牌与入口五金由引擎添加。

## 生产构建

| 国光 14 号楼，晴天 | 映雪宿舍，雨天 |
| --- | --- |
| ![国光](engine-day.jpg) | ![映雪](engine-rain.jpg) |
| 丰庭餐厅，夜间 | 二期运动场，晴天 |
| ![餐厅](engine-night.jpg) | ![运动场](engine-field.jpg) |

采用 1920 × 1080 画布、1 倍渲染和游戏第三人称跟随视角。逐处读档并用鼠标调整俯仰。朝向 0 为西，正值转向北，俯仰负值为抬头。单帧计数包含地形、角色、其他可见地块和阴影通道。

| 场景 | 角色 X、Z（米） | 朝向、俯仰（弧度） | 绘制调用 | 三角面 |
| --- | --- | ---: | ---: | ---: |
| 国光 | 461，−1592 | 1.39，−0.314 | 171 | 1,335,856 |
| 映雪 | 470，−1170 | 1.02，−0.174 | 205 | 586,076 |
| 餐厅 | −25，−1686 | 1.16，−0.149 | 234 | 997,596 |
| 运动场 | 131，−1774 | 2.295，0.041 | 199 | 1,171,146 |

测图使用 Chromium 的 SwiftShader 逐帧采样。目标显卡复测可从国光南面上平台，经拱廊转身，再沿南强西路进运动场。分别记录载入停顿和 60 秒行走的帧率、P95、1% low。

## 复建和验证

使用 Blender 5.2.2 和已安装工程依赖的 Node 环境，在仓库根目录执行。生成器会先将旧工程存入本地备份，再保存重开、更新楼座和碰撞数据并导出 GLB。

```sh
python3 tools/slot --budget 2850,0,100 blender --factory-startup -b -t 3 --disable-autoexec --python-exit-code 1 -P art/source/xa_dorms_nw.py
npm run pack -- xa-dorms-nw
npm run audit:blend
python3 tools/slot --budget 2900,0,160 blender --factory-startup -b -t 3 --disable-autoexec --python-exit-code 1 -P tests/terrain/northwest_render.py
node tests/terrain/northwest.mjs
npm test
npm run build
python3 tools/check.py --ci --dist
python3 tools/check.py --privacy-staged
```

构建图输出至 `.work/northwest-render/`。专项测试用压缩包的实际网格复验踏步、净空和平台收边，复查门牌、场地基础、倾斜院墙、台地分区边界、近景细节切换、异步占位和两轮卸载。
