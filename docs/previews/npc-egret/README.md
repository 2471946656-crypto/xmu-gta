# 思明 · 芙蓉湖白鹭（#38 方向 A）

打开 `?campus=siming`，点「湖畔白鹭」。拖动绕看，T 切换晴、雨、夜，H 隐藏界面。初始镜头左侧为像素版，右侧为动画版。

![白鹭从起飞、落水到返岸的完整循环](engine-loop.webp)

上图是生产构建的实机画面，按 90 ms 间隔采样并裁剪到湖岸，不是帧率测量。每只白鹭的循环为 14.04 秒：岸边 5.4 秒，三次振翅入水 1.62 秒，划水 5.4 秒，再三次振翅返岸 1.62 秒。两只相差 2.18 秒。

| 像素 · [岸上循环](loop.webp) | 手绘动画风 · [岸上循环](cel-loop.webp) |
| --- | --- |
| ![像素版透明帧](poses.png) | ![动画版透明帧](cel-poses.png) |

两版都是项目原创程序绘制（Project-original, procedural），不使用第三方图片、字体或模型。图集从左到右、从上到下为张望、站立、眨眼、俯身、探头、啄食。运行时只加载单帧无损 RGBA WebP，不加载预览图。

- [像素源](../../../art/source/npc_egret.py)：112 × 96，脚底中点 (44, 93)，最近邻放大。
- [动画源](../../../art/source/npc_egret_cel.py)：448 × 384，脚底中点 (176, 372)，曲线勾勒、分层着色、超采样。场景内以双脚为轴左右翻转。
- 两只共用 1.12 × 0.96 米画幅。每套有 6 张岸上姿态、4 张翼姿和 2 张浮水姿态。脚底坐标从图像左上角起算，切帧不裁切。近景立牌随镜头水平转动，双脚沿岸坡贴地，110 米外隐藏。

| 同机位原岸线 | 晴天 |
| --- | --- |
| ![改动前](engine-before.jpg) | ![改动后](engine-day.jpg) |
| ![动画版起飞](engine-takeoff.jpg) | ![像素版振翅](engine-wings.jpg) |
| ![浮水与倒影](engine-swim.jpg) | ![返岸](engine-landing.jpg) |
| ![雨](engine-rain.jpg) | ![夜](engine-night.jpg) |
| ![斜看](engine-oblique.jpg) | ![反向](engine-reverse.jpg) |

使用支持 WebP 的 Pillow（本次为 11.3.0），从仓库根目录重建并验证：

```sh
python3 art/source/npc_egret.py
python3 art/source/npc_egret_cel.py
python3 -m unittest discover -s tests -p test_egret.py -v
```
