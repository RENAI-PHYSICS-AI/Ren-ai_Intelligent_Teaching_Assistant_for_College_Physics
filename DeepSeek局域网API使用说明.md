# MiMo 与 DeepSeek 局域网 API

## 当前部署状态（2026-10-03）

已安装并启用 `lan-model-gateway.service`，只监听 `127.0.0.1:8606`。MiMo 通过它校验客户端密钥并限制并发；DeepSeek 通过它进入原来的公共调度器，共享原来的队列。此次没有重启网页、MiMo、DeepSeek 或原调度器。

12 项代理测试全部通过；服务器真实调用和隔离 Nginx HTTPS 测试分别完成 11 项检查，包含两个模型的鉴权、模型列表、普通回复、SSE 回复及 MiMo 图片识别。测试中保持 CA 和服务器证书校验。隔离 Nginx 已停止。

**正式入口已加载并从管理员 Windows 本机验证通过。** 两个模型共 11 项真实 API 检查全部通过：无密钥和错误密钥返回 `401`，正确密钥可获取模型列表、普通回复、SSE 回复，MiMo 图片识别正常。全程校验 CA 和服务器证书。原有 `/v1/models` 与网页 `/agent/agent-health/admin` 仍返回 `200`，两个模型与原调度器进程未重启，最终两个队列均为空。其他局域网来源网段仍需各自验证。

`1238`、`8443`、`8501` 从本机连接超时，具体网络设备或端口策略尚未定位。正式模型入口复用现有 `1234`，客户端无需直连这些端口。

浏览器直接访问 `/mimo/v1` 或 `/deepseek/v1` 返回 `404` 是正常现象：它们是客户端使用的 Base URL，不是网页，也没有对应的根路径处理器。实际接口为其下的 `/models`、`/chat/completions` 和 `/queue`；访问这些接口需要客户端 API Key。浏览器直接打开 `/mimo/v1/models` 而不提供密钥，应返回 `401`。

管理员已在 **renai_server 的终端** 执行以下安装步骤；重新安装时脚本会检查现有配置，不必重复修改：

```bash
sudo bash /home/guodi/.local/state/lan-model-api-20261003/install_nginx_models.sh
```

脚本确认原配置未变化，备份、替换、检查并重新加载；检查或加载失败会还原。原有 `/agent/` 和 `/v1/` 配置保持原样，模型后台密钥不会写入 Nginx。当前 SSH 会话的 `sudo -n` 仍要求密码，正式配置由管理员加载。2026-09-20 的旧安装脚本只处理 DeepSeek，请使用上面的新脚本。

安装后在本机项目目录运行：

```powershell
& agnet/.venv/Scripts/python.exe agnet/check_lan_models.py
```

其他局域网机器可使用该脚本，安装 `requests` 并通过 `--credentials`、`--ca` 指定管理员发放的私有凭据与 CA 证书。脚本检查两个入口，遇到未加载的配置会明确报告 `404`；遇到网段限制会报告 `403`。全部通过才可确认该机器已经能够调用。

## 部署状态（2026-09-20）

2026-09-28 补充：教师网页已增加独立 `PHYSICS_TEACHER_MODEL` 配置。启用 Qwen 后，教师对话、识图、组卷与局部修复进入网页进程内的独立任务队列，不再占用本篇所述 DeepSeek 调度器；本篇的跨网页/API 共享租约仅适用于未启用独立教师模型的旧 DeepSeek 路径。DeepSeek API 仍保留原统一密钥与限额。Qwen 的独立公网调用不受此调度器控制。

调度服务已安装并启用，网页教研调用已接入共享队列；服务器上已验证真实模型调用和“组卷调用 → 局部修复 → 外部请求”的完整任务互斥。模型本身未重启。

已切换为统一密钥 `lan-shared`，共享上限为 16 个未完成请求，原 `admin-lan` 测试密钥已停用。此次仅在队列空闲时重启调度服务，网页和两个模型均未重启。统一凭据保存在 Rocky 的 `~/.config/physics-assistant/model-broker-credentials/deepseek-lan-shared.json`（权限 `0600`）；管理员本机副本为 `C:/Users/junmo/.config/renai-physics/deepseek-lan-shared.json`，同目录有 CA 公钥证书 `physics-assistant-ca.crt`。这些是私有配置文件，不在 Git 仓库中。

以上为 2026-09-20 的历史部署记录。密钥发放与入口启用是两步：凭据文件中填写了新地址，不代表局域网已能连接；最新入口配置与验证状态见本篇开头。

## 客户端配置

| 项目 | 值 |
| --- | --- |
| DeepSeek Base URL（Nginx 启用后） | `https://192.168.222.147:1234/deepseek/v1` |
| DeepSeek 模型 | `deepseek/deepseek-v4-flash-avx512` |
| MiMo Base URL（Nginx 启用后） | `https://192.168.222.147:1234/mimo/v1` |
| MiMo 模型 | `mimo-vl-local-prod` |
| 鉴权 | `Authorization: Bearer <管理员分配的统一 API Key>` |
| 共享身份 / 凭据文件 | `lan-shared` / `deepseek-lan-shared.json` 或 `mimo-lan-shared.json` |
| 接口（相对于 Base URL） | `GET /models`、`POST /chat/completions`、`GET /queue` |
| 响应 | Chat Completions 兼容，支持 JSON 和 SSE 流式响应；MiMo 支持图片 |

两个凭据文件使用同一客户端密钥，只是 `base_url` 和 `model` 不同，均已保存在管理员本机的 `C:/Users/junmo/.config/renai-physics/` 与服务器 `~/.config/physics-assistant/model-broker-credentials/` 私有目录。配置支持兼容接口的客户端时，选择自定义 OpenAI 兼容服务，填写对应 Base URL、模型名和该客户端密钥，并设置信任 CA。

局域网调用采用统一密钥：管理员创建一次，将同一份客户端凭据通过可信渠道分发给获准使用的人员或应用，客户端配置一次即可，无需逐人创建密钥。使用现有助教网页不需要额外输入此密钥，网页仍使用自己的登录与内部调度流程。

统一密钥共享请求限额，无法按个人限额或单独撤销某个人；泄露时必须轮换密钥并更新所有客户端。网站密码、学生初始密码、模型后端密钥均不是局域网 API 密钥。本接口只提供模型推理，不自动加载知识库、教师私有试卷或网页对话历史；消息和上下文由调用方提供。

`1234/v1` 仍是原有 LM Studio 接口。不要使用 SSH 隧道直连 `1236` 绕过队列；不要向客户端分发后端或内部调度密钥。

## 证书与网络

复用现有服务器 HTTPS 证书，SAN 为 `192.168.222.147`。客户端需要信任服务器 CA，或仅在程序中指定 CA 文件，不必修改操作系统信任库。

CA 公钥证书为服务器项目下的 `config/tls/physics-assistant-ca.crt`，通过可信 SSH 通道或管理员获取。不要分发 `.key` 私钥，不要长期使用 `verify=False`、`curl -k` 或关闭证书校验。

新配置默认允许 `192.168.222.144/29`、`192.168.250.0/24` 和回环地址。Nginx 检查真实连接来源，代理与调度服务另外检查客户端密钥；不信任客户端自报的转发 IP 请求头。其他教学网段需管理员明确添加到 `/mimo/` 和 `/deepseek/` 的访问规则。经 VPN 或路由转发的机器，以服务器实际看到的来源地址为准；如果返回 `403`，先由管理员检查 Nginx 访问日志，不能仅根据客户端本机地址猜测允许网段。

客户端只访问 `1234`。`8606`、`1237`、`1236` 均保持回环监听；DeepSeek 内部租约接口仍为 `8605`。新入口关闭请求与响应缓冲，允许最多 8 MiB 请求体，不受原 `/agent/` 默认上传限制或缓冲行为影响。

## 队列和限额

以下单槽租约规则针对 DeepSeek；MiMo 使用独立限额，不占用 DeepSeek 队列。

- 单槽 FIFO：网页教研问答、组卷和外部调用共用队列，不是并行生成。
- 整卷任务持续保留同一租约，覆盖初次生成和全部局部修复。
- 全局最多 16 个等待任务；每个外部密钥最多 16 个未结束请求（包含正在执行的请求）。统一密钥下，所有外部用户合计受这 16 个请求的限制，而不是每人各 16 个；网页任务也占用全局等待容量。
- 排队最长 900 秒；单次上游请求最长 1800 秒。客户端总超时建议不少于 2800 秒。
- 外部默认输出上限 4096 tokens、最多 8192；内部考试最多 32768；`n` 只能为 1。
- 请求体最多 8 MiB，读取请求体有超时限制。默认 `reasoning_effort=none`，也可以显式指定。
- 请求断开或超时后，确认后端空闲才放行下一项。重启后旧租约失效，不会退回直连模型。
- `401` 为密钥无效/停用；`403` 为网段不允许；`429` 为全局队列或共享密钥的请求数已满；`504` 为排队/生成超时。不要无限自动重试生成请求。
- `/v1/queue` 只显示忙闲、等待人数和容量，不泄露其他用户或问答内容。

MiMo 的局域网代理最多执行 4 个请求，最多接收 16 个未完成请求（包含正在执行的请求，所有客户端合计），排队最多 900 秒，生成最多 1800 秒。它与助教网页使用同一个 MiMo 后端，4 个名额不表示为局域网预留了独占计算资源。客户端断开后，代理继续读取上游直到生成结束，再释放名额；超时或代理重启后，确认 MiMo 后端空闲才恢复接收。恢复期间返回 `503`。

MiMo 图片使用 `messages[].content` 中的 `image_url`，地址必须为 `data:image/...;base64,...`，不接受让服务器下载远程图片的 URL。请求的全部 JSON 内容合计不得超过 8 MiB。MiMo 可能在正文中包含 `<think>` 内容，`reasoning_effort=none` 不保证关闭它；应给完整回答足够的输出上限。

## Python 示例

将管理员通过可信渠道发放的统一凭据 JSON 和 CA 证书放在自己的私有目录；不要上传 Git 或公开聊天群，不要转发给未获准使用的人。

```python
import json
from pathlib import Path
import requests

credentials = json.loads(Path("deepseek-lan-shared.json").read_text(encoding="utf-8"))
with requests.Session() as client:
    client.trust_env = False
    response = client.post(
        credentials["base_url"] + "/chat/completions",
        headers={"Authorization": "Bearer " + credentials["api_key"]},
        json={
            "model": credentials["model"],
            "messages": [{"role": "user", "content": "简要说明牛顿第二定律的适用条件。"}],
            "max_tokens": 512,
            "reasoning_effort": "none",
            "stream": False,
        },
        verify="physics-assistant-ca.crt",
        timeout=(10, 2800),
        allow_redirects=False,
    )
    response.raise_for_status()
    print(response.json()["choices"][0]["message"]["content"])
```

调用 MiMo 时，将上例凭据文件换成 `mimo-lan-shared.json`，其余代码相同。识图时可按下面的方法构造消息：

```python
import base64
from pathlib import Path

image_url = "data:image/png;base64," + base64.b64encode(Path("question.png").read_bytes()).decode("ascii")
messages = [{"role": "user", "content": [
    {"type": "text", "text": "请解释图片中的物理题。"},
    {"type": "image_url", "image_url": {"url": image_url}},
]}]
```

## 管理员操作

在 Rocky 项目根目录执行，密钥明文只写入指定的私有文件，不显示在终端。以下首次配置只执行一次；已有 `lan-shared` 时直接使用管理员保管的凭据，不要重复创建：

```bash
agnet/.venv/bin/python agnet/manage_model_broker_keys.py create lan-shared \
  --credential-file "$HOME/.config/physics-assistant/model-broker-credentials/deepseek-lan-shared.json" \
  --base-url https://192.168.222.147:1234/deepseek/v1

agnet/.venv/bin/python agnet/manage_model_broker_keys.py list
```

将服务配置中的 `MODEL_BROKER_PER_CLIENT_LIMIT` 设为 `16`，保留 `MODEL_BROKER_MAX_WAITERS=16`。修改服务环境配置需要在队列为空且后端空闲时重启 `model-broker.service`，不需要重启两个模型。仅创建或停用密钥则不需要重启调度服务。

首次迁移到统一密钥后，应验证新凭据再停用原 `admin-lan` 测试密钥（仅在该身份存在时执行）：

```bash
agnet/.venv/bin/python agnet/manage_model_broker_keys.py revoke admin-lan
```

轮换统一密钥时，先创建一个未使用过的新身份和新的私有文件；以下名称仅作示例，不能覆盖旧凭据：

```bash
agnet/.venv/bin/python agnet/manage_model_broker_keys.py create lan-shared-v2 \
  --credential-file "$HOME/.config/physics-assistant/model-broker-credentials/deepseek-lan-shared-v2.json" \
  --base-url https://192.168.222.147:1234/deepseek/v1
```

通过可信渠道把新凭据分发给所有使用者，更新客户端并验证后，停用上一身份。若旧密钥已经泄露，应先停用它，接受更新完成前的短暂不可用：

```bash
agnet/.venv/bin/python agnet/manage_model_broker_keys.py revoke lan-shared
```

查看服务状态与日志：

```bash
systemctl --user status model-broker.service
journalctl --user -u model-broker.service -n 50 --no-pager
systemctl --user status lan-model-gateway.service
tail -n 50 ~/.local/state/lan-model-api-20261003/gateway.log
```

密钥管理命令由管理员串行执行。服务每次鉴权及排队到执行前检查最新名册，停用无需重启；已开始的生成可以完成。停用共享身份会影响所有持有该密钥的人，不能用于单独撤销某位用户。

`config/model-broker-clients.json` 只保存密钥的 SHA-256 散列与启用状态。服务配置为 `~/.config/physics-assistant/model-broker.env`（权限 `0600`）。内部接口 `127.0.0.1:8605` 与后端 `127.0.0.1:1236` 使用不同密钥，均不向局域网开放。

应用设置 `PHYSICS_MODEL_BROKER_URL=http://127.0.0.1:8605` 及 `PHYSICS_MODEL_BROKER_INTERNAL_KEY` 后，租约丢失或续租失败时拒绝调用，不降级为直连。

调度器必须为单进程，不能增加多个 worker 或独立实例：内存队列不会跨实例共享。计划重启前先确认队列为空；更换模型或 NUMA 配置需另行安排维护。
