# 参与协作指南

感谢参与「厦大 GTA（鹭岛新生）」厦门大学全校区 3D 开放世界项目的公开协作。本项目按 **公开工具与原创资产** 与 **本地私有输入** 严格分离的方式维护。

## 1. 公开与本地边界

- **允许提交**：源代码、工具脚本、测试、文档、原创或明确许可的 `.blend` / `.glb`、CC0 许可说明、固定小任务的校验结果 JSON 与必要的脱敏截图（需明确授权）。
- **禁止提交**：客户/私人提供的角色原件（如 `NaiLong` 相关文件）、`public/Jingxian.glb`、原始参考照片与视频、个人路径（`/Users/...`、`/home/...`、`C:\Users\...`）、密钥/环境变量、网页调试记录、未经清理的构建缓存。
- 提交前先运行：`python3 tools/check.py --privacy-staged`

## 2. 本地环境准备

- Node.js 22（`npm ci`）
- Python 3.12+（仅标准库即可运行 `tools/budget.py`、`tools/slot`、`tools/check.py`、`tools/pack.py`、`tools/collab.py`；地形与材质脚本可选安装 `.venv` + `requirements-dev.txt`）
- Blender 5.2.2 LTS（仅参与建模审计或校准渲染时需要）

首次在新机器运行：

```sh
python3 tools/budget.py
npm run pilot
```

`tools/budget.py` 会探测硬件配置、统一内存/系统内存与磁盘余量，并写入 `.work/machine.json`（已被 `.gitignore` 忽略，不会进入 Git）。`npm run pilot` 会通过 `tools/slot` 串行队列执行两个 640×400、8 样本的校准渲染，验证设备链路。

## 3. 领取固定小任务（算力协作）

为保证安全与可复核性，协作者**只自愿执行已审阅过的固定小任务**：

1. 查看任务清单：`npm run collab:tasks` 或阅读 [tasks/README.md](tasks/README.md) 与 [tasks/catalog.json](tasks/catalog.json)。
2. 人工阅读对应命令，确认只写入 `.work/` 或指定的提交目录；**不要自动执行陌生来源的脚本或任意远程指令**。
3. 不要在 `result.json` 中填写邮箱、手机号、姓名、IP、主机名、用户名或本机绝对路径。
4. 结果按 `submissions/<task-id>/<env-tag>/` 分目录存放，Blender/Node 版本不一致的结果分开保留，不覆盖不同版本的数据。
5. 提交前执行校验：`python3 tools/collab.py verify submissions/<task-id>/<env-tag>`

## 4. 提交 PR 前检查

- 修改代码或框架：`npm test` 与 `npm run build`
- 修改公开资产或清单：走受检打包入口 `npm run pack -- <asset-id>`（底层调用 `tools/pack.py`），再执行 `npm run audit:blend`（本地有 Blender 时）和 `python3 tools/check.py --ci`
- 涉及审美、光影、材质、结构、人物动作或空间关系改动：附上修改前后同机位对比证据，并在 [docs/REVIEW.md](docs/REVIEW.md) 登记独立复审结论。

## 5. 坐标与工程约定

- Blender：1 单位 = 1 米，X 向北，Y 向西，Z 向上，东门中心为原点。
- glTF 导出后：+X 向北，−Z 向西，+Y 向上。
- 路面与地形同源，禁止让路面跟随 30 米 DSM 屋顶/树冠起伏。
- 大型模型/渲染任务必须经过 `tools/slot --budget RAM,GPU,DISK <cmd>`，默认单机同时只运行一份重作业。
