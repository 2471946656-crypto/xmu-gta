## 改动摘要
- 

## 涉及模块
- [ ] 框架 / 工具 / CI
- [ ] 建筑与场地
- [ ] 车辆 / 道具
- [ ] 人物 / 动作
- [ ] 材质 / 光影
- [ ] 玩法 / UI / 声音
- [ ] 协作者任务结果提交

## 构建渲染与实机预览截图（建模 / 场景 / 地形 PR 必填，无图暂缓合入）
> 请将 Blender 渲染的 4 角度构建图（正立面 / 近处细部 / 45°斜面 / 背面绕看）及引擎实机截图保存至 `docs/previews/<asset-id>/`（或直接拖入下方评论框），在此直接展示以便审图合入（严禁上传原始实拍参考图）：

- 正立面 / 全景：
- 近处细部与接地：
- 45° 斜面与背面绕看：
- 引擎实机（晴 / 雨 / 夜）：

## 隐私与工程检查
- [ ] 未包含 `NaiLong`、`public/Jingxian.glb`、原始参考图/视频、个人路径、密钥或缓存目录
- [ ] 已运行 `python3 tools/check.py --privacy-staged`
- [ ] 已运行 `npm test` 与 `npm run build`
- [ ] 若改动 `.blend` / `.glb`，已通过 `npm run pack -- <id>` 打包、在本地执行 `npm run audit:blend`，并附上了上方 Blender 构建渲染截图
- [ ] 若改动画面/动作/空间关系，已附修改前后同机位对比证据并更新 [docs/REVIEW.md](docs/REVIEW.md)

## 工具版本（如有资产或算力结果）
- OS / Arch：
- Blender：
- Node：
