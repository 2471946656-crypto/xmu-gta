# 思明核心教学区与国光北院补建（#77）

对应 [#77 落位核查清单](https://github.com/dangzitou/xmu-gta/issues/77)中思明校区核心楼栋漏建项。基于 `main @ c452a99`，新增 **69 栋建筑（总基底约 49,757 m²）+ 图书馆前水景池**，沿用群贤校门局部原点 `(24.43978285, 118.0885496)` 与既有地形高程（`survey-siming.json` 未改写磁盘文件）。

## 落位覆盖与平面图

![思明核心教学区与国光北院落位对照](footprint.svg)

全部 69 栋建筑与图书馆水景池轮廓均提取自 OpenStreetMap（`© OpenStreetMap contributors`, ODbL 1.0），生成脚本见 [refs/terrain/siming_academic.py](../../../refs/terrain/siming_academic.py)，确定性定位表见 [src/scene/simingAcademic.json](../../../src/scene/simingAcademic.json)。

- **核心地标与学院（10 栋独立外壳）**：厦门大学图书馆总馆（`8,170 m²`）、经济学院（`4,835 m²`）、化学化工学院/卢嘉锡楼（`3,274 m²`）、南强二（庄汉水楼，`1,163 m²`）、克立楼（`1,095 m²`）、厦大访客中心（`983 m²`，在 Siming 平面平移 `(-1.0, +2.0) m` 以使整段南侧弧边净距演武路 `0.98 m`）、钟铭选楼（`970 m²`）、国光第一/第二/第三（`1,497 / 1,496 / 1,348 m²`）。
- **教学科研与附属（19 栋合并批处理）**：建文楼、同安二（向西北平移 4.6 m 以避让群贤内街）、南强一/南翼、化学科研北楼、物理/机电西楼、群贤北西翼楼、北院教学楼组团等。
- **北院山坡宿舍（40 栋合并批处理）**：`NorthDorm01..40`，带凹进阳台、砖墙栏板、百叶空调位与花岗岩勒脚。
- **图书馆水景池**：按 OSM `way 156166000` 建花岗岩压顶石岸、深色镜面水体、4 座石凳与 8 盏矮柱灯。

解码压缩后 GLB 三角面投影至 XZ 平面（无容差 2 m 网格采样），10 处核心地标覆盖率均为 **100%**；144 个主入口踏步射线点最大高程误差 **2.36 mm**，全部 16 处入口的首级踏步高差落在 `[-0.05, +0.28] m` 且向上底面射线确认阶梯基础均深入整平地面至少 `0.5 m`；2,709 个既有道路采样点高程零变化，69 栋建筑完整周长（0.5 m 采样）距道路均 `>= 0.5 m`。

## 同机位前后对照（1920 × 1080 Metal WebGL）

| 机位 | 补建前 | 补建后 |
| --- | --- | --- |
| 山海全景 | ![补建前全景](before-panorama.jpg) | ![补建后全景](after-panorama.jpg) |
| 核心教学区鸟瞰 | ![补建前核心区](before-core.jpg) | ![补建后核心区](after-core.jpg) |
| 总图书馆前视 | ![补建前图书馆场地](before-library.jpg) | ![补建后总图书馆](after-library.jpg) |

## 天气、近景与多角度核查

| 雨天（湿地屋面反光） | 夜晚（逐实例随机暖窗与灯牌） |
| --- | --- |
| ![总图书馆雨天](library-rain.jpg) | ![总图书馆夜晚](library-night.jpg) |
| **总图书馆主入口与匾额** | **钟铭选楼（红百叶与石拱廊）** |
| ![总图书馆主入口](library-close.jpg) | ![钟铭选楼](zhong-close.jpg) |
| **经济学院多翼院落** | **化学化工学院与水景池** |
| ![经济学院](economics.jpg) | ![化学化工学院](chemistry.jpg) |
| **厦大访客中心（曲脊双坡屋顶）** | **南强与钟铭选衔接群贤楼群** |
| ![访客中心](visitor-close.jpg) | ![南强钟铭选](nanqiang-zhong.jpg) |
| **国光组团与北院山坡宿舍** | **克立楼与建文楼** |
| ![国光北院](guoguang-north.jpg) | ![克立建文](keli-jianwen.jpg) |

**北院宿舍阳台近景**

![国光北院宿舍阳台细节](guoguang-close.jpg)

## Blender 重开 Cycles 四角度验证

| 正立面（图书馆与水景池） | 入口细部（拱廊、台阶与柱廊） |
| --- | --- |
| ![正立面](blender-front.jpg) | ![入口细部](blender-detail.jpg) |
| **核心区斜俯视** | **国光 1–3 与北院山坡背面** |
| ![核心区斜视](blender-oblique.jpg) | ![国光与宿舍背面](blender-rear.jpg) |

## 开销与性能实测

环境：Apple M5（统一内存）、1920 × 1080、DPR 1、Chrome ANGLE Metal。统计值取自 `renderer.info.render`，包含阴影贴图与芙蓉湖倒影附加绘制。

| 机位 | 绘制调用（前 → 后） | 提交三角面（前 → 后） |
| --- | ---: | ---: |
| 山海全景 | 931 → 1,349 | 5,300,395 → 7,694,431 |
| 核心教学区鸟瞰 | 762 → 1,199 | 5,691,906 → 8,151,780 |
| 总图书馆（晴） | 730 → 1,110 | 5,518,482 → 7,903,070 |
| 总图书馆（雨 / 夜） | 732 → 1,112 | 5,550,274 → 7,921,166 |
| 经济学院 | 486 → 887 | 5,118,937 → 7,540,813 |
| 化学化工学院 | 334 → 623 | 4,279,078 → 6,349,411 |
| 南强钟铭选 | 518 → 936 | 4,633,012 → 7,065,872 |
| 国光北院 | 229 → 532 | 4,114,082 → 6,297,666 |

资产体积：`art/SM_AcademicNorth.blend` 约 **1.50 MB**（1,496,478 字节，2,085 对象、2,054 链接复用，解压字节零本机路径/用户名残留），`public/sm/AcademicNorth.glb` 约 **2.95 MB**（2,948,592 字节）。

修正前同规模版本（2.96 MB，调用数一致 ±1）生产包 `dist/` 连续 60 秒交互拖拽环视、缩放并循环切换 9 处机位：采集 **3,607 帧**，平均帧时 **16.89 ms（59.2 FPS）**，P95 **16.8 ms**，P99 **16.8 ms**，1% low **59.5 FPS**，最慢单帧 **199.9 ms**，零控制台错误。

## 复建命令

```sh
python3 refs/terrain/siming_academic.py
python3 tools/slot --budget 2800,0,500 blender --factory-startup -b -t 3 --disable-autoexec --python-exit-code 1 -P art/source/sm_academic.py
npm run pack -- sm-academic-north
npm run audit:blend
python3 tools/slot --budget 2800,0,400 blender --factory-startup -b -t 3 --disable-autoexec --python-exit-code 1 -P tests/arch/siming_academic_render.py
npm run test:siming
```

[数据来源与推定说明](../../../refs/来源.md#思明核心教学区与国光北院77) · [交叉审查记录](../../REVIEW.md#2026-12-28--思明核心教学区与国光北院77)
