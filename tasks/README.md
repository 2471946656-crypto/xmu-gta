# 外部协作者固定小任务说明

本目录定义外部协作者可以自愿执行的**固定、已审阅、可重复核验的小任务**。

## 安全原则

1. 协作者只在自己的电脑上执行自己已阅读并确认安全的命令；本项目**不派发任意指令，不自动下载或执行陌生脚本**。
2. 不收集任何个人身份信息（禁止在 `result.json` 或提交说明中填写邮箱、手机号、姓名、IP、主机名、用户名或本机绝对路径）。
3. 任务产物禁止包含 `.blend`、可执行脚本（`.py` / `.sh` / `.js` / `.exe` 等）、`.zip`、私钥、原始参考图或私人模型（`NaiLong` / `Jingxian.glb`）。

## Windows 校准与审计

先确认命令行可以运行 Blender 和 Python 3。若系统只有 `python` 命令，可在仓库根目录依次运行以下命令，分别对应预算检查、校准和只读审计。

```powershell
python tools/budget.py
python tools/slot --budget 1940,940,220 blender --factory-startup -b -t 3 --disable-autoexec --python-exit-code 1 -P tools/pilot.py -- 1 2
python tools/check.py --blend
```

校准默认读取仓库内的 `art/Calibration.blend`，只向 `.work/` 写入结果。仅在需要重建场景时使用 `npm run pilot -- model`，它会覆盖校准源文件并重新导出 `Hoop.glb`。提交前请用下方的 `verify` 检查图片，旧版渲染的 PNG 可能含有记录本机路径的 `File` 字段，遇到此提示请重新校准。

## 目录结构与版本隔离

手动提交结果时，请按以下结构存放：

```text
submissions/<task-id>/<os>-blender<ver>-node<ver>/
├── result.json
└── <expected output files...>
```

工具版本不一致（例如 Blender 5.2.2 与 5.1.x）的结果必须放在不同的子目录中分开保留，禁止互相覆盖。

## `result.json` 最小规范

```json
{
  "schemaVersion": 1,
  "taskId": "glb-check",
  "toolVersions": {
    "node": "22.x",
    "python": "3.12.x",
    "blender": "5.2.2 LTS"
  },
  "platform": "darwin-arm64",
  "outputs": [
    {
      "path": "check.json",
      "sha256": "<sha256 hex of check.json>"
    }
  ],
  "notes": "Optional sanitized summary with no personal paths."
}
```

`outputs` 须列出该任务在 `tasks/catalog.json` 中 `expectedOutputs` 的全部文件，漏写任何一项都不能通过校验。

`verify` 会检查提交目录中的所有 JSON 文件，包括未列入 `outputs` 的附加报告和超过 2 MiB 的文件。请删除报告中各层的 `hostname`、`username` 等身份字段和本机个人路径，再计算文件摘要。

## 校验命令

```sh
python3 tools/collab.py tasks
python3 tools/collab.py verify submissions/<task-id>/<env-tag>
```

校验通过后，通过 PR 或对应 GitHub Issue 手动提交。
