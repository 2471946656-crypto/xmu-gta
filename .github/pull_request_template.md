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

## 隐私与工程检查
- [ ] 未包含 `NaiLong`、`public/Jingxian.glb`、原始参考图/视频、个人路径、密钥或缓存目录
- [ ] 已运行 `python3 tools/check.py --privacy-staged`
- [ ] 已运行 `npm test` 与 `npm run build`
- [ ] 若改动 `.blend` / `.glb`，已通过 `npm run pack -- <id>` 打包并在本地执行 `npm run audit:blend`
- [ ] 若改动画面/动作/空间关系，已附修改前后同机位对比证据并更新 [docs/REVIEW.md](docs/REVIEW.md)

## 工具版本（如有资产或算力结果）
- OS / Arch：
- Blender：
- Node：
