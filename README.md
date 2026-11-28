# 大学物理智能助教

面向大学物理课程的本地 RAG 智能助教。项目以祝之光《物理学》第 5 版及配套习题解答为主要依据，并使用课程资料和实验专题知识作为补充，支持教材检索、概念讲解、公式推导、图片识题、流式语音输入、历史对话、交互式物理实验、视频课程和实验数据处理。

> 回答以本地知识库为核心；遇到明确联网请求或时效性问题时，应用按需调用 Tavily 检索网络资料，再由本地模型统一组织答案。教材课程口径与网络资料不一致时以教材为准。

> 项目已在学校服务器部署运行。校内访问地址：[https://192.168.222.147:1234/agent/](https://192.168.222.147:1234/agent/)

## 功能

- 本地 RAG：检索教材、习题解答、课件及实验专题知识。
- 网络内容补充：应用按需调用 Tavily 检索知识库未覆盖的背景、最新进展与拓展内容，并交给本地模型与教材结论整合。
- 多模态问答：可直接粘贴或上传题目图片。
- 实时语音输入：浏览器录音经 Paraformer-zh-streaming 在本机逐段转写，最终文字填入提问框供确认。
- 流式讲解：支持连续对话、LaTeX 公式和回答位置跟随。
- 安全可视化：模型生成结构化绘图规范，由本地校验后使用 Plotly 渲染。
- 四种工作模式：在侧栏切换“智能助教”“可视化实验”“视频课程”和“物理实验数据处理”。
- 视频课程：大学物理1、2、A、B 共72课短版视频；四门课程在主页面横向平铺，课次在左侧滚动列表展示，支持逐课播放和 PDF 课件下载；大学物理1、2另可切换90分钟版。
- 物理实验数据处理：已接入转动惯量测定、双棱镜干涉测波长和固体比热容，支持测量录入、计算过程核对，以及 Markdown 处理记录和 CSV 结果导出。
- 交互实验：Windows 主项目内置二十二套 Julia/WGLMakie 实验；本次新增气体 γ 常数、光栅干涉、光的偏振和迈克尔逊干涉仪测波长，进入可视化模式时默认打开“力学实验 → 杨氏模量”。
- 用户系统：支持注册登录、匿名进入、历史恢复、按问答轮次删除及 Markdown 导出；未回答问题也可单独删除。
- 管理后台：支持身份名册、学习活动、反馈和运行错误统计。
- 主题与快捷操作：支持亮色、暗色、跟随系统以及随机快速提问。
- 无模型降级：模型不可用时仍可返回本地检索结果。

## 知识库

### 检索性能

本地 BM25 检索使用倒排索引和预缓存词频。查询时只计算包含查询词的候选文本块，并使用 Top-K 堆排序，避免每次扫描全部知识块。首次加载会读取 JSONL 并建立索引，之后由 Streamlit 资源缓存复用；知识库更新后重启应用即可刷新索引。

当前构建清单来自 `agnet/knowledge_base/manifest.json`：

| 内容 | 数量 |
| --- | ---: |
| 扫描文件 | 668 |
| 教学素材文本块 | 35,967 |
| 电子荷质比专题文本块 | 1,336 |
| 李萨如专题文本块 | 10,122 |
| 声速专题文本块 | 4,047 |
| 光电效应专题文本块 | 301 |
| 双棱镜干涉专题文本块 | 517 |
| 牛顿环专题文本块 | 113 |
| 杨氏模量专题文本块 | 111 |
| 转动惯量专题文本块 | 285 |
| 粘滞系数专题有效文本块 | 954 |
| 固体比热容专题文本块 | 347 |
| 弗兰克-赫兹专题文本块 | 503 |
| 温度传感器专题有效文本块 | 559 |
| 惠斯通电桥专题文本块 | 30 |
| 霍尔效应专题文本块 | 694 |
| 铁磁滞回线专题有效文本块 | 284 |
| 薄透镜焦距专题有效文本块 | 634 |
| 三棱镜折射率专题有效文本块 | 202 |
| 固体热传导系数专题有效文本块 | 1,059 |
| 合计文本块 | 58,493 |

其中包括 114 个 PDF、145 个 PPT/PPTX/PPTM/POT 和 389 个 DOC/DOCX 文件。检索使用本地 BM25，并对中文文本加入相邻双字切分。教材正文优先，习题解答次之，其他教学资料和实验知识作为补充。

竞赛项目只提供实验专题知识，不会加载其中的智能体、提示词或用户系统。

## 工作流程

```mermaid
flowchart LR
    A[教材、课件与实验专题] --> B[解析、分块与优先级标记]
    B --> C[本地 BM25 知识库]
    D[文字或图片问题] --> E[Streamlit 用户界面]
    P[浏览器麦克风] --> Q[Paraformer 流式语音识别]
    Q --> E
    E --> C
    C --> F[相关教材上下文]
    E --> G[历史消息与当前问题]
    E --> R{是否包含图片}
    R -- 是 --> V[MiMo-VL 忠实识图]
    V --> X[图片识别文本]
    F --> H[同一 MiMo-VL 组织最终答案]
    G --> H
    X --> H
    R -- 否 --> H
    O[Tavily 按需联网检索] --> H
    H --> I[流式讲解与 LaTeX]
    H --> J[受限可视化规范]
    J --> K[Plotly 图表或动画演示]
    E --> L[(SQLite 用户、历史与学情数据)]
    M[管理员后台] --> L
    E --> N[力学、热学、振动波动、电磁、光学与近代物理共二十二套实验]
    E --> S[视频课程：主页面选课程、左侧选课次]
    S --> T[同源网关：视频流式播放与 PDF 课件下载]
```

一次普通问答会经历以下过程：

1. 从本地知识库检索与问题最相关的教材和课程内容；
2. 若问题具有时效性或明确要求联网，由应用调用 Tavily，并把清洗后的结果作为外部参考；上传图片先由视觉模型识别，只把识别文本交给回答模型；
3. 将知识库内容、按需联网结果、最近两轮历史和当前问题交给 MiMo-VL，以教材内容为主线组织答案；
4. 在页面中流式显示整合后的答案，并持续渲染 Markdown 与 LaTeX；
5. 若答案包含受支持的可视化规范，则在代码之后直接生成运行演示；
6. 注册用户的问答写入历史，反馈与错误写入学情数据库。

## 项目结构

```text
仁爱大学物理智能助教/
├─ README.md                 # 本说明
├─ check_portable_paths.py   # 迁移路径检查
├─ 教学素材/                # Windows 主项目的原始教学资源
├─ agnet/                    # Windows 主项目（保留原目录名）
│  ├─ app.py                # Streamlit 主界面
│  ├─ llm.py                # 模型调用与流式输出
│  ├─ rag.py                # 本地 BM25 检索
│  ├─ build_kb.py           # 知识库构建
│  ├─ visualization.py      # 可视化规范校验和绘图
│  ├─ experiment_hub.py     # 实验启动与嵌入
│  ├─ video_courses.py      # 平铺课程选择、左侧课次导航与播放器
│  ├─ course_video_catalog.py # 课程媒体清单校验和文件定位
│  ├─ course_videos.json   # 四门课程、时长与相对媒体路径
│  ├─ experiment_processing.py # 物理实验数据处理界面与记录导出
│  ├─ inertia_processing.py # 转动惯量测定的计算与数据校验
│  ├─ biprism_processing.py # 双棱镜逐差法、虚光源间距与波长计算
│  ├─ biprism_form.py       # 双棱镜数据录入与处理记录导出
│  ├─ specific_heat_processing.py # 铜参照比较法计算铁、铝比热容
│  ├─ specific_heat_form.py # 固体比热容数据录入与完整记录导出
│  ├─ gateway.py            # 8501 同源入口、内嵌实验代理及课程媒体服务
│  ├─ voice_input.py        # 浏览器录音与流式转写组件
│  ├─ asr_service.py        # Paraformer 内部 WebSocket 服务
│  ├─ download_asr_model.py # 固定版本 INT8 模型下载与校验
│  ├─ experiments/          # 二十二套 Julia/WGLMakie 实验
│  ├─ storage.py            # 用户、会话和 Markdown 导出
│  ├─ analytics_db.py       # 学情与反馈数据
│  ├─ admin_api.py          # 管理员后台
│  ├─ data/                 # SQLite 数据库及运行数据
│  └─ knowledge_base/       # RAG 文本块、专题索引和清单
└─ agent_of_college_physics/ # 可独立复制的 Rocky Linux 10 完整版本
   ├─ install.sh            # 普通用户一键安装
   ├─ manage.sh             # 用户级服务管理
   ├─ agnet/                # Rocky 应用、数据和知识库副本
   └─ 教学素材/             # Rocky 原始教学资源副本
```

Windows 版和 Rocky 版是两套独立部署。修改其中一套的运行数据不会自动同步到另一套。

### 获取完整源码与教学资源

仓库通过 Git LFS 保存视频、PDF、PPT/PPTX、图片及其他大文件。安装 Git LFS 后获取完整资源：

```bash
git lfs install
git clone https://github.com/RENAI-PHYSICS-AI/Ren-ai_Intelligent_Teaching_Assistant_for_College_Physics.git
cd Ren-ai_Intelligent_Teaching_Assistant_for_College_Physics
git lfs pull
```

完整资源包含四门课的正式课件、逐字稿、配套图件与短动画，72课短版视频、32课90分钟版及72份对应PDF，以及历史课件版本和教学验证资料。正式课件位于 `教学素材/课程课件/`，相对路径清单为该目录的 `manifest.json`；历史版本位于 `output/`，共用图件位于 `assets/`。Windows与独立Rocky目录均包含视频课程所需媒体，重复媒体由Git LFS按内容去重保存。

完整克隆还会保留本地LFS缓存，建议为资源、工作副本和运行环境预留至少50 GB可用空间。若看到只有几行 `oid sha256` 的文件，表示只取得LFS指针，需完成 `git lfs pull` 后再播放或打开课件。

账号数据库、密钥、私人名册、原始个人录音、构建缓存及同步冲突副本继续留在本地；它们不属于可公开的教学资源。代码采用GPL v3，第三方教材、模型及教学资料仍遵守各自的授权条件。

### 视频课程

本节记录学校服务器截至2026-11-27已部署的视频课程功能与资源；媒体文件需独立提供。

在侧栏切换到“视频课程”，主页面同时展示大学物理1、大学物理2、大学物理A、大学物理B四个课程选项。选定课程后，左侧“视频课程”区域显示该课程的全部课次、标题和短版时长，可独立滚动；点击课次后，主页面切换到对应视频。切换课程或学习模式后，各门课程会保留本次会话上次选择的课次。

当前课程清单如下：

| 课程 | 短版视频 | 90分钟版 | PDF课件 |
| --- | ---: | ---: | ---: |
| 大学物理1 | 16课 | 16课 | 16份 |
| 大学物理2 | 16课 | 16课 | 16份 |
| 大学物理A | 20课 | 暂未上架 | 20份 |
| 大学物理B | 20课 | 暂未上架 | 20份 |
| 合计 | 72课 | 32课 | 72份 |

短版使用正式讲解成片，实际约15–32分钟，按原时长播放，不统一裁剪为20分钟。大学物理1、2的课次提供“短版 / 90 分钟版”切换，页面显示所选版本的实际时长。播放器支持播放、暂停、拖动进度和全屏，默认不自动播放。已上架对应 PDF 的课次显示“下载本课 PDF 课件”；未上架时显示提示。

课程清单位于 `agnet/course_videos.json`，记录课次、时长、媒体相对路径、文件大小和 SHA-256。MP4 与 PDF 通过 Git LFS 发布，默认目录结构为：

```text
教学素材/视频课程/
├─ dawu1/
│  ├─ lesson01.mp4          # 短版
│  ├─ lesson01-90min.mp4    # 90分钟版（清单中已上架的课次）
│  ├─ lesson01.pdf          # 对应 PDF 课件
│  └─ ...
├─ dawu2/
├─ dawua/
└─ dawub/
```

可在部署环境中覆盖媒体目录和课程清单；相对路径以 `agnet/` 为基准：

```text
PHYSICS_COURSE_VIDEO_DIR=../教学素材/视频课程
PHYSICS_COURSE_VIDEO_CATALOG=course_videos.json
```

浏览器通过统一网关的 `/course-videos/<课程ID>/<课次ID>.mp4` 或 `.pdf` 获取资源，兼容 `/agent/` 前缀、HTTPS 和外网映射；90分钟版的课次ID使用 `lessonNN-90min`。视频采用磁盘流式服务，支持 HTTP Range 拖动、HEAD 和缓存校验，不将整段视频放入 Streamlit 内存，也不调用模型。课程目录只允许访问清单中的课次及其对应媒体。直接运行 Streamlit 的8502端口无法提供这些网关路由，本地播放应通过 `http://localhost:8501` 访问。

视频迁移后应核对清单中的文件大小与 SHA-256，PDF需另行核对；清单记录哈希不代表每次播放都会重新计算整段视频哈希。短版视频合计约3.23 GiB，当前32课90分钟版另需约4.93 GiB，PDF、运行环境与后续视频更新还需额外空间。视频和课件已纳入Git LFS，保留各自的版权与授权条件。

### 物理实验数据处理

进入智能助教后，在侧栏选择“物理实验数据处理”，再选择“转动惯量测定”“双棱镜干涉测波长”或“固体比热容”。转动惯量实验填写空载、圆盘、圆环和球体的单次振动周期（s）、直径（cm）及质量（kg）；重复测量值用空格、逗号或分号分隔。若记录的是多次振动总时长，应先除以振动次数。

点击“计算转动惯量”后显示圆盘理论转动惯量、空载转动惯量、扭转常量，以及圆环、球体的实测值、理论值和相对偏差，并可下载完整处理记录及结果 CSV。切换工作模式会保留本次会话已录入的数据；修改数据后需重新计算。

计算沿用《仁爱实验数据处理.ipynb》的 `RI` 函数：先对重复测量取算术平均值，再代入公式；相对偏差以实测值为分母。球体单独扣除可修改的夹具转动惯量，默认 `0.179×10⁻⁴ kg·m²`，应按实际仪器核对。该功能在本地执行确定性计算，无需调用模型或启动 Julia；本期不包含不确定度评定。

双棱镜干涉测波长依据同一 Notebook 的 `FdP` 函数。所有位置读数均为 mm：输入连续同类条纹的偶数个位置（至少 2 个）、狭缝与测微目镜位置，以及透镜两次成像时各自的一对像位置。条纹位置排序后，前后两半对应相减，以跨越的条纹间隔数求平均条纹间距；两次像间距的几何平均值为虚光源间距，再按 `λ = Δx·d/l` 求波长，结果同时显示 mm 和 nm。位置坐标可以为零或负数，像位置保持两次测量各自的配对。页面可查看逐差明细，导出原始数据、计算过程和结果，不提供预填示例按钮。

固体比热容使用同一 Notebook 的 `CS` 比较法：铜、铁、铝质量统一输入 g，各组同一温度区间的时间间隔输入 s，分别取算术平均值。铜参考比热容固定为 `393 J/(kg·℃)`，按 `C_X = m_Cu·平均Δt_X·C_Cu/(m_X·平均Δt_Cu)` 计算铁、铝比热容；质量仅以比值参与计算。页面展示时间均值及结果，支持导出包含原始读数、均值、参考值、公式与结果的 Markdown/CSV 记录，不提供预填示例。

2026-09-29 已将该功能部署至校内服务器，并从公开 HTTPS 入口验证第三个模式、示例计算及 CSV 下载。发布以服务器现有 `app.py` 为基础，仅合入本次模式入口并新增两个处理模块，随后仅重启 Web 进程。部署记录与回滚位置见本地 `output/experiment-processing-rollout/rollout-notes.md`。

2026-09-30 已上线双棱镜干涉测波长的数据处理，从校内实际页面核对 Notebook 算例为 `586.391 nm`，并验证两种记录下载、实验切换和手机布局。此次仅更新实验数据处理相关代码并重启 Web；发布记录见 `output/biprism-rollout-20260930/rollout-notes.md`。

2026-09-30 已上线固体比热容的数据处理，按 Notebook 数据核对铁为 `472.265821686 J/(kg·℃)`、铝为 `983.459647902 J/(kg·℃)`，并验证完整记录下载、实验切换和输入修改后的结果清除。发布记录见 `output/specific-heat-rollout-20260930/rollout-notes.md`。

## Windows 版

### 环境要求

- Windows 10/11；
- Python 3.13，由启动脚本通过 `uv` 创建环境；
- [uv](https://docs.astral.sh/uv/)；
- Julia 1.10，仅可视化实验需要；
- 支持 WebGL2 的现代浏览器；
- 使用麦克风时需要浏览器认可的安全来源（`localhost` 或可信 HTTPS）；
- OpenAI Chat Completions 兼容的文本或视觉模型服务。

Poppler 用于提取 PDF 文本；WPS Office 可帮助解析旧式 `.doc`、`.ppt` 和 `.pot` 文件。现成知识库无需重新安装这些解析工具。

### 启动

```powershell
cd .\agnet
.\start_all.ps1
```

浏览器访问：

```text
http://localhost:8501
```

`start_all.ps1` 同时启动主应用、管理员服务和语音识别服务。只启动主应用时可运行 `start.ps1` 或双击 `start.bat`。首次启动会下载并校验约 226.5 MiB 的 Paraformer 流式 INT8 模型；模型保存在 `agnet/runtime/asr/`，不会重复下载。

Windows 版端口：

| 服务 | 监听地址 |
| --- | --- |
| 对外统一入口 | `0.0.0.0:8501` |
| Streamlit 内部服务 | 仅监听本机 |
| 管理员内部服务 | 仅监听本机 |
| Paraformer 语音服务 | `127.0.0.1:8604`，由 `8501/asr/...` 代理 |
| 二十二套可视化实验 | 仅监听本机，通过 `8501/experiments/...` 内嵌 |

### 模型及管理员配置

```powershell
Copy-Item .\.streamlit\secrets.toml.example .\.streamlit\secrets.toml
```

编辑 `agnet/.streamlit/secrets.toml`：

```toml
physics_api_key = ""
physics_base_url = "https://192.168.222.147:1234/v1"
physics_model = "mimo-vl-local-prod"
physics_vision_model = "mimo-vl-local-prod"
physics_vision_max_output_tokens = "2048"
physics_chat_no_think_suffix = "/no_think"
physics_vision_no_think_suffix = "/no_think"
physics_vision_timeout_seconds = "360"
physics_ca_bundle = ".streamlit/physics-assistant-ca.crt"
physics_context_window = "128000"
physics_history_max_messages = "4"
physics_max_output_tokens = "4096"
physics_exam_base_url = ""
physics_exam_model = ""
physics_exam_api_key = ""
physics_exam_no_think_suffix = ""
physics_exam_timeout_seconds = "1800"
physics_exam_context_window = "1048576"
physics_exam_max_output_tokens = "32768"
kb_context_max_chars = "2500"

admin_username = "admin"
admin_display_name = "课程管理员"
admin_password = "至少 12 位的独立强密码"
admin_token = "足够长的随机令牌"
admin_login_url = "/admin-login"
physics_allow_teacher_self_claim = "0"
```

当前统一使用学校 Rocky 服务器 `tjracphy` 本机的 MiMo VL Miloco 7B，生产 API 标识为 `mimo-vl-local-prod`。普通问题直接由该模型回答；上传图片时先由同一模型提取题干、公式、图表和实验信息，再把识别文本与知识库结果交给同一模型组织最终答案。MiMo 由独立用户级 systemd 服务以 128K 上下文、4 个并行槽常驻，监听 `127.0.0.1:1237`；教研考试则由 `127.0.0.1:1236` 的 DeepSeek 独立服务处理。两个服务均不经过 LM Link，Windows 开发版通过服务器公开 API 入口调用 Rocky 本地实例。

Windows 与 Rocky 版本均已配置并启用 Tavily Search API 联网补充。普通教材概念、公式推导和计算题不会联网；问题明确要求联网，或包含“最新、近期、目前、进展、现行标准”等时效性表达时，应用才发送当前问题文本进行搜索。搜索结果经过清洗和长度限制后作为不可信外部参考交给 MiMo-VL，并在答案末尾附真实来源链接；搜索超时、额度不足或接口故障时自动退回本地知识库。结果在进程内缓存 30 分钟，用户身份、历史记录和图片不会发送给搜索服务。

不要把 `secrets.toml`、API Key、密码或内网令牌提交到 Git。

也可以使用环境变量覆盖配置：

| 环境变量 | 用途 |
| --- | --- |
| `PHYSICS_BASE_URL` | OpenAI-compatible API 根地址，通常以 `/v1` 结尾 |
| `PHYSICS_MODEL` | 对话与最终答案模型 ID，当前为 `mimo-vl-local-prod` |
| `PHYSICS_VISION_MODEL` | 图片识别模型 ID，当前同为 `mimo-vl-local-prod` |
| `PHYSICS_VISION_MAX_OUTPUT_TOKENS` | 图片识别阶段最大输出 token，当前为 2048 |
| `PHYSICS_CHAT_NO_THINK_SUFFIX` | MiMo-VL 对话阶段关闭思考的提示后缀，当前为 `/no_think` |
| `PHYSICS_VISION_NO_THINK_SUFFIX` | MiMo-VL 识图阶段关闭思考的提示后缀，当前为 `/no_think` |
| `PHYSICS_VISION_TIMEOUT_SECONDS` | 图片识别读取超时；Rocky 冷启动预热可能较慢，当前为 360 秒 |
| `PHYSICS_CA_BUNDLE` | 可选的 HTTPS 模型服务 CA 公钥证书路径 |
| `PHYSICS_WEB_SEARCH_PROVIDER` | 可选联网搜索提供方；设为 `tavily` 后与密钥共同启用 |
| `TAVILY_API_KEY` | Tavily 服务密钥；Windows 保存在 `.streamlit/secrets.toml`，Rocky 保存在 `config/physics-assistant.env` |
| `PHYSICS_WEB_SEARCH_MAX_RESULTS` | 单次最多使用的搜索结果数，默认 5 |
| `PHYSICS_WEB_SEARCH_TIMEOUT_SECONDS` | 联网搜索读取超时，默认 8 秒 |
| `PHYSICS_WEB_SEARCH_CACHE_MINUTES` | 相同问题搜索结果缓存时间，默认 30 分钟 |
| `PHYSICS_USER_SESSION_SECONDS` | 注册用户刷新后保持登录的时长，默认 604800 秒（7 天），允许 1 小时至 30 天 |
| `PHYSICS_ALLOW_TEACHER_SELF_CLAIM` | 教师自助认领开关，默认 `0`；只有接入可信学校 SSO 或服务端校验的一次性邀请后才可设为 `1` |
| `PHYSICS_API_KEY` | 模型服务密钥；无鉴权的本地服务可留空 |
| `DASHSCOPE_API_KEY` | 兼容的 Qwen/DashScope 回退密钥 |
| `PHYSICS_CONTEXT_WINDOW` | 模型上下文窗口预算 |
| `PHYSICS_HISTORY_MAX_MESSAGES` | 单次请求最多携带的历史消息数 |
| `PHYSICS_MAX_OUTPUT_TOKENS` | 单次回答最大输出 token 数，当前为 4096；达到上限时自动续写一次 |
| `PHYSICS_EXAM_BASE_URL` | 教研考试独立 OpenAI API；Rocky DeepSeek 服务为 `http://127.0.0.1:1236/v1` |
| `PHYSICS_EXAM_MODEL` | 教研考试模型 ID；Rocky 为 `deepseek/deepseek-v4-flash-avx512` |
| `PHYSICS_EXAM_API_KEY` | 教研考试 API key；留空时回退 `PHYSICS_API_KEY` |
| `PHYSICS_EXAM_NO_THINK_SUFFIX` | 教研考试提示后缀；DeepSeek 必须留空，不使用 MiMo 的 `/no_think` |
| `PHYSICS_EXAM_TIMEOUT_SECONDS` | 教研考试单轮结构化生成的读取及总耗时上限，当前为 1800 秒 |
| `PHYSICS_EXAM_CONTEXT_WINDOW` | 教研考试上下文预算，当前为 1048576 token |
| `PHYSICS_MODEL_STARTUP_TIMEOUT_SECONDS` | 两个大模型冷加载等待时间，默认 1800 秒 |
| `PHYSICS_EXAM_MAX_OUTPUT_TOKENS` | 教研考试结构化试题、答案与评分标准最大输出，当前为 32768 token |
| `PHYSICS_EXAM_GENERATION_ATTEMPTS` | 完整试卷生成次数，默认 1、上限 2；生产环境保持 1，避免校验失败后整卷静默重做 |
| `PHYSICS_JULIA_EXE` | Julia 可执行文件路径 |
| `PHYSICS_CJK_FONT` | Rocky 上可选的中文字体文件 |
| `PHYSICS_ASR_THREADS` | Paraformer 单批 CPU 推理线程数，默认 4 |
| `PHYSICS_ASR_MAX_CONNECTIONS` | 同时语音连接上限，默认 4 |
| `PHYSICS_ASR_MAX_AUDIO_SECONDS` | 单次录音时长上限，默认 180 秒 |

联网检索属于固定回答策略，不设置用户开关。模型名称只保存在配置和运行日志中，普通用户页面不会展示底层模型 ID。

### 按选课名单批量注册学生

批量注册使用学号作为用户名、姓名作为显示名，并绑定学生名册。新账号首次登录必须修改初始密码，修改成功后需使用新密码重新登录；旧密码、旧登录链接和旧会话随即失效。新密码至少 8 个字符，且不能与初始密码相同。已有账号及其密码不会被覆盖，重复执行不会重复注册。

对于教务系统导出的 ZIP 内 `.xls` 名单，可在独立工具环境安装 `xlrd==2.0.2`，从项目根目录提取学号、姓名：

```text
python tools/read_student_rosters.py <选课名单目录> --output <私有目录>/students.json
python agnet/provision_student_accounts.py --db agnet/data/assistant.db --input <私有目录>/students.json --dry-run
python agnet/provision_student_accounts.py --db agnet/data/assistant.db --input <私有目录>/students.json --apply --backup-dir <私有备份目录> --report <私有目录>/registration-result.json
```

正式导入时交互输入初始密码，不将密码写入命令行或报告。默认仅预览；明确指定 `--apply` 才会写入已存在的目标数据库。程序先检查姓名、账号及身份绑定冲突，再进行数据库备份和整批事务导入；发现冲突时不导入任何账号。应先部署首次登录改密功能，再执行导入，并避开上课使用时段。

原始名单、规范化 JSON、导入报告和数据库备份均属于私有数据，不应提交到 Git。名单读取只提取学号和姓名，不导入手机号等无关个人信息。

### Windows 局域网访问

以管理员身份打开 PowerShell，在项目根目录运行：

```powershell
.\agnet\enable_lan.ps1
```

脚本只为专用网络开放统一入口 `8501`。管理员页面和二十二套可视化实验均从主站内嵌访问，不再单独开放端口。其他设备访问 `http://Windows主机IP:8501`。

> Edge/Chrome 只允许安全来源调用麦克风。`http://localhost:8501` 可录音，但其他电脑通过普通 HTTP IP 地址访问时，语音按钮会提示需要 HTTPS；正式局域网语音输入应在统一入口配置客户端信任的 HTTPS 证书，WebSocket 会自动使用 WSS。

## Rocky Linux 10 独立版

Rocky 版已包含应用、知识库、已整理教学素材与二十二套实验；用户、历史和其他运行数据仅可按受控流程另行迁移，不包含在公开源码中。它只安装在复制后的普通用户目录中：

- 不允许使用 `sudo` 或 root 执行；
- 不写入 `/opt`、`/etc`、`/var` 或 `/usr/local`；
- 主应用的 `install.sh` 不修改 systemd、Nginx、SELinux 或 firewalld；两个可选模型安装脚本只安装当前用户自己的 systemd unit；
- 主应用的 Python、Julia、配置、日志和 PID 均保存在 `agent_of_college_physics` 目录内；MiMo 与 DeepSeek unit 及其 `0600` 配置保存在当前用户的 `~/.config/` 下。

### 复制与安装

先提交并审核待发布改动，并确认 Git LFS 已把发布目录中的大文件完整拉取。随后用
仓库自带脚本按 Git 跟踪文件白名单生成部署包；脚本会拒绝未水合的 LFS pointer，
也不会把本机 `assistant.db`、`config/physics-assistant.env`、`.runtime`、私有题库、
ignored 文件或密钥打入包中：

```powershell
git lfs pull --include="agent_of_college_physics/**"
.\agnet\.venv\Scripts\python.exe .\tools\package_rocky_release.py --output .\rocky-physics-assistant.tar.gz
scp .\rocky-physics-assistant.tar.gz 用户名@Rocky服务器IP:~/
```

登录服务器后，以普通用户执行：

```bash
tar -xzf ~/rocky-physics-assistant.tar.gz -C ~
cd ~/agent_of_college_physics
bash install.sh
```

新部署无需预置数据库，安装器会建立空库并创建管理员。迁移历史数据时应另走受控的
SQLite 在线备份流程，不要复制正在写入的数据库或其 WAL 文件。

`8501` 是 Rocky 服务器内部供反向代理使用的统一上游，不作为当前校园网入口公开。当前生产环境只通过以下 HTTPS 地址访问：

[https://192.168.222.147:1234/agent/](https://192.168.222.147:1234/agent/)

使用该子路径入口时，需要在
`config/physics-assistant.env` 中设置：

```ini
PHYSICS_PUBLIC_BASE_URL=https://192.168.222.147:1234/agent
```

该值用于让二十二套可视化实验、Paraformer 语音服务、持久登录和管理员页面正确生成带 `/agent/` 前缀的 HTTPS/WSS 地址，并校验浏览器看到的公开端口。项目自带的 `8443` HTTPS 网关只作为独立部署时的备用方案，当前未对校园网络开放。详细要求见 [Rocky 部署说明](agent_of_college_physics/README.md)。

### 服务管理

```bash
cd ~/agent_of_college_physics
bash manage.sh start
bash manage.sh stop
bash manage.sh restart
bash manage.sh status
bash manage.sh check
bash manage.sh logs
```

主应用不会注册系统级开机服务，服务器重启后需再次执行 `bash manage.sh start`。MiMo-VL 与 DeepSeek 均使用独立用户级 systemd unit；`manage.sh start` 幂等启动这两个 unit，并允许最长 1800 秒冷加载后验证各自 `/v1/models` 与模型别名，不再调用 `lms load`。

Rocky 版使用目录内的 Python 网关提供内部 HTTP 上游，当前由学校 `1234` 反向代理统一提供生产 HTTPS/WSS；项目自带 HTTPS 网关仅作备用：

| 服务 | 监听地址 |
| --- | --- |
| 当前校内公开入口 | `https://192.168.222.147:1234/agent/` |
| HTTP 内部上游 | `127.0.0.1:8501`，只供同机反向代理使用 |
| 备用 HTTPS/WSS 入口 | `0.0.0.0:8443`，仅在独立部署执行 `setup_https.sh` 后启用，当前校园网络未开放 |
| Streamlit 内部服务 | `127.0.0.1:8502` |
| 管理员内部服务 | `127.0.0.1:8603` |
| Paraformer 语音服务 | `127.0.0.1:8604`，仅由统一入口代理 |
| 二十二套可视化实验 | 分别使用 `9384`–`9405`，仅监听 `127.0.0.1`，由统一入口代理 |

安装脚本不会修改防火墙。当前校园网络只需访问已有的 TCP `1234` HTTPS 反向代理；不要向校园网络开放 `8501`、`8443`、Streamlit、管理员、ASR 或实验内部端口。

Rocky 模型配置位于：

```text
~/agent_of_college_physics/config/physics-assistant.env
```

修改后执行 `bash manage.sh restart`。

MiMo-VL 与 DeepSeek V4 Flash 分别作为独立 OpenAI 兼容 API 运行。MiMo 监听 `127.0.0.1:1237`，使用 128K 上下文、4 个并行槽、配套 mmproj，并严格绑定 NUMA node 0、CPU `0-127`；DeepSeek 监听 `127.0.0.1:1236`，使用一个 1048576-token 槽并严格绑定 NUMA node 1、CPU `128-255`。MiMo 通过 `--no-mmap` 使用受 node 0 策略约束的匿名权重页；DeepSeek 通过 Direct I/O 绕过共享页缓存并直接在 node 1 分配权重：

```bash
cd ~/agent_of_college_physics
bash agnet/install_mimo_vl_avx2_service.sh
vi ~/.config/physics-assistant/mimo-vl-avx2.env
bash agnet/install_mimo_vl_avx2_service.sh

bash agnet/install_deepseek_avx512_service.sh
vi ~/.config/physics-assistant/deepseek-avx512.env
bash agnet/install_deepseek_avx512_service.sh
```

首次运行只创建权限为 `0600` 的配置并安装 unit，不会用空路径或空密钥启动。MiMo 使用现有 LM Studio AVX2 `llama-server` 二进制；DeepSeek 启用前还需确认 llama.cpp 已按本机 AVX-512 编译。完整步骤见 [DeepSeek V4 Flash AVX-512 后端部署与启动流程](AVX512后端部署与启动流程.md)。

#### Rocky 模型后端升级与实测（2026-08-30）

| 路由 | 当前后端与约束 | 生产验收结果 |
| --- | --- | --- |
| 普通问答与识图 | LM Studio AVX2 后端包 `llama.cpp-linux-x86_64-avx2@2.31.2`；其中 `llama-server` 自报 `0.3.0-dev`（build 1，commit `1844325`）；MiMo 128000-token 上下文、4 槽、NUMA0/CPU `0-127` | 中文问答、大学物理计算题、`/no_think` 生产输出和图片识别均通过；服务 `active/enabled`，测试后 PID 未变化、`NRestarts=0` |
| 教研考试 | 自编译 `llama.cpp 0.3.0`（build 1，commit `c1d0e7a`），已确认生成 AVX-512 指令；DeepSeek 1048576-token 上下文、单槽、NUMA1/CPU `128-255` | 中文问答、物理计算、严格 JSON 和可编译 TeX 输出均通过；两个并发请求按单槽串行完成，应用级组卷锁覆盖生成与局部修复；服务 `active/enabled`，`NRestarts=0` |

本轮热态烟测中，MiMo 的基础问答、物理计算和简单识图分别约为 5.87 秒、15.08 秒和 1.65 秒，短 `/no_think` 回答约为 0.30 秒；DeepSeek 的基础问答、物理计算、严格 JSON 和 TeX 测试分别约为 7.64 秒、20.93 秒、3.96 秒和 19.29 秒。提示长度和输出长度各不相同，这些数字只作为本次升级后的回归基线，不是响应时延承诺；测试过程中两个服务均未使用交换内存。

两条 API 都要求鉴权，无效密钥返回 HTTP 401。`lms ps` 只列出由 LM Studio llmster 管理的实例，因此看不到这两个由用户级 systemd 直接启动的常驻进程；请以 `systemctl --user status mimo-vl-avx2.service deepseek-avx512.service`、`/v1/models` 和 `/v1/slots` 为准。复杂图片定位任务建议把 MiMo 的 `--image-min-tokens` 调整为至少 `1024`。新版 LM Studio 后端已提示 `--no-mmap`、`--no-direct-io` 为兼容参数；迁移到 `--load-mode dio` 前应重新做冷启动、NUMA 内存归属和识图回归测试。

DeepSeek 的局域网调用由 `model-broker.service` 提供统一密钥和有界 FIFO。获准使用的人员与应用共用 `lan-shared` 身份及 `deepseek-lan-shared.json` 凭据，共享上限为 16 个未完成请求；原 `1234/v1` 不变。2026-09-20 部署时，新端口 `1238` 从局域网连接超时，仍待管理员启用 Nginx 入口并验证。教师端启用下述 Qwen 配置后不再使用 DeepSeek 队列；保留旧模型与其 API，不卸载、不重启。激活步骤、客户端配置、CA 校验与统一密钥管理可参考本地部署文档 `DeepSeek局域网API使用说明.md`。

#### 教师端 Qwen 对话与识图（2026-09-28）

已部署至 Rocky，并从服务器实际验证两个教师入口的“识图→回答”链路及部署后的教师文本对话。仅重启网页进程，学生配置、MiMo、DeepSeek、原调度器、Nginx 和花生壳保持不变。服务器回滚备份位于 `/home/guodi/teacher-qwen-rollout-20260928-i1yAVLMH/`（包含私有配置，勿分发或提交仓库）。此次未重新生成整套试卷或进行 256K 满上下文压力测试。

教师账号的“智能助教”和“教研考试”均可使用独立教师模型配置；识图与最终回答使用同一个模型，包括 PDF 附件转换出的图片。学生与匿名用户继续使用原 `PHYSICS_MODEL` / `PHYSICS_VISION_MODEL`，教师知识库权限仍按原规则隔离。

教师模型结构化请求使用兼容 schema 副本：发出前移除当前 Qwen 后端不支持的 `uniqueItems`，但保留字段类型、必填项、长度与数量等约束。原始 schema 和服务器端规范化重复选项校验不变，整卷和局部修复均须通过本地校验后才交付。接口即使以 HTTP 200 返回 SSE `error`，应用也会中断并显示安全错误原因，不会把它误报成“缺少 choices”或跳过错误接收残缺结果。

```bash
PHYSICS_TEACHER_BASE_URL=http://fgxr10096907.vicp.fun/v1
PHYSICS_TEACHER_MODEL=Qwen3.8-27B
PHYSICS_TEACHER_CONTEXT_WINDOW=262144
PHYSICS_TEACHER_VISION_MAX_OUTPUT_TOKENS=4096
PHYSICS_TEACHER_API_KEY=''
PHYSICS_TEACHER_NO_THINK_SUFFIX=''
```

上述地址由用户指定，当前为无鉴权的公网 HTTP，传输不加密；正式传输敏感资料前应由模型服务管理者配置 HTTPS 与鉴权。教师密钥独立配置，应用不会把学生、旧考试模型或内部调度器密钥发送给该地址；教师接口不可用时不自动切回其他模型，接口重定向会被拒绝。256K 为接口声明的上下文上限，不代表完成了满长度测试。

教师网页请求共用单个应用进程内的有界 FIFO（默认最多 16 个等待任务），一次任务覆盖识图、对话、整卷生成及其所有局部修复，教师普通问答不能插入同一组卷任务中间。此队列不控制其他应用直接访问 Qwen API 的请求；如需多 Web 进程或跨应用全局排队，必须另行配置支持该后端的共享调度服务。网页切换教师模型仅需更新应用配置并重启网页，不需要重启 MiMo、DeepSeek 或花生壳。

Rocky 安装脚本会在用户目录中准备固定并校验版本的 uv、Python 3.13、项目虚拟环境、Julia 1.10.10 和 Julia depot，并安装、预热及离线自检固定版本 Tectonic。安装阶段需要访问 Python 包源、Julia 官方下载站及 Tectonic 发布源；回答阶段由应用按规则调用 Tavily API，并将清洗后的结果交给本地 MiMo-VL 组织答案，模型服务自身不负责网页检索，应用也不启动独立网页爬虫。

安装器还会从固定版本的 Sherpa-ONNX 模型仓库下载三个经过 SHA-256 校验的 Paraformer INT8 文件，总计约 226.5 MiB；不会保留 1 GiB 的完整模型归档或 FP32 文件。

## 实时语音输入

“智能助教”模式把麦克风按钮放在提问框内部、发送按钮左侧。点按开始录音，再次点按停止；浏览器把单声道音频重采样为 16 kHz Float32 PCM，并通过同源 WebSocket 持续发送。中间识别结果显示在输入框上方的小浮层中，停止后才把最终文字填入聊天框，不会自动发送，用户仍可检查或修改文字。

语音后端采用 `sherpa-onnx 1.13.4` 和中英双语 `Paraformer-zh-streaming` INT8 模型，以独立的轻量运行时提供服务，不依赖 PyTorch、FFmpeg 或系统麦克风设备。模型固定到公开仓库的具体 revision 并校验每个文件的大小与 SHA-256，许可证为 Apache-2.0。该模型不提供词级时间戳；Sherpa 的在线 Paraformer 接口也没有真正的热词偏置，本项目仅对少量常见物理术语做确定性纠错。

浏览器麦克风权限有一项必须满足的前提：非 `localhost` 页面通常需要客户端信任的 HTTPS。当前生产入口已统一为 `https://192.168.222.147:1234/agent/`，浏览器通过同源 WSS 使用语音服务，不需要开放 `8443` 或 `8604`。`setup_https.sh` 只用于没有外层 HTTPS 反向代理的独立备用部署；客户端只可导入 CA 公钥证书，绝不能复制 CA 私钥或服务器私钥。

## 登录、历史与管理员后台

首次打开主页会先显示登录入口：

- **注册用户**：登录后持续保存对话历史，可按轮次同时删除问题和回答，也可删除未回答的问题、恢复会话并导出 Markdown；完成名册身份核验后，原用户名与学号/工号均可作为登录名，密码和历史记录保持不变；浏览器使用签名的 HttpOnly Cookie 保持登录，刷新页面不会要求重新输入密码，默认有效期为 7 天；
- **已核验教师**：登录后先选择“智能助教”或“教研考试”，侧栏顶部始终保留“切换教师工作入口”。“智能助教”保持课程问答、识图和可视化实验；“教研考试”内部设“教学研讨”和“考试命题”两个栏目。“教学研讨”基于公共教材知识进行教学设计、方法讨论和实验教学交流，不触发组卷信息核验或试卷编译；“考试命题”保留教师私有题库检索、命题蓝图、组卷、审题、参考答案及评分标准。智能助教、教学研讨、考试命题的历史分别隔离；原智能助教与命题历史不迁移、不删除，旧教研考试入口默认进入考试命题；
- **匿名用户**：无需注册即可进入，消息只在当前浏览器会话中保留，也可按同样规则删除问答或手动导出 Markdown；
- **管理员用户**：在同一登录页面验证账号后跳转管理员页面。

### 教师账号发放

教师自助认领默认关闭，即 `PHYSICS_ALLOW_TEACHER_SELF_CLAIM=0`。推荐由管理员先在后台导入或录入教师名册，再在受控终端交互式预配置所有尚未绑定的教师账号；账号以工号为用户名，创建后已完成教师身份绑定和审批：

```powershell
# Windows：在完整源码仓库根目录执行
.\agnet\.venv\Scripts\python.exe .\agnet\provision_teacher_accounts.py
```

```bash
# Rocky：在部署目录执行
cd ~/agent_of_college_physics
./agnet/.venv/bin/python ./agnet/provision_teacher_accounts.py
```

脚本会隐藏输入并要求二次确认初始密码，然后为本批未绑定教师设置该初始密码；各账号仍使用独立随机盐保存密码摘要。初始密码不得写进命令行、文档或日志，应通过校内受控渠道发放。

不要仅因已导入教师名册就开启自助认领。只有可信学校 SSO 或一次性邀请已经接入，并能在服务端验证身份和邀请有效性时，才可将 `PHYSICS_ALLOW_TEACHER_SELF_CLAIM` 设为 `1`。开启后，名册匹配的教师也只会提交待审批申请，管理员批准前不会获得教师角色或教研考试入口。

### 注册与消息存储配额

以下是当前固定安全上限，不是可由环境变量放宽的运行参数。注册配额按网关确认的客户端地址哈希计数；消息容量按写入数据库的序列化内容计量：

| 范围 | 当前上限 |
| --- | --- |
| 同一客户端注册尝试 | 10 分钟内 3 次、24 小时内 8 次 |
| 全站注册尝试 | 10 分钟内 100 次、24 小时内 500 次 |
| 单账号消息条目 | 每日 500 条；其中含上传附件或生成文件的消息每日 30 条 |
| 单账号消息存储 | 每日新增 128 MiB、累计保留 512 MiB |
| 单条消息 | 正文 512 KiB、序列化可视化数据 2 MiB |
| 单次上传 | 最多 6 个附件，单个 20 MiB、合计 40 MiB |
| 单条消息的考试产物 | 最多 8 个，单个 8 MiB、合计 16 MiB |
| 全站消息存储 | 每日新增 2 GiB、累计计量 8 GiB；写入时至少保留 512 MiB 磁盘余量 |

达到任一上限时，本次注册或消息保存会被拒绝并显示可操作的错误提示；匿名会话不写入服务器历史数据库。

“教研考试 → 考试命题”顶部提供命题表单。必填学年、学期、科目和考试名称，例如 `2026-2027`、`第一学期`、`大学物理1`、`期末考试`；考试日期可留空。可选择任务、章节与知识点、难度、总分、时长、题型，填写具体要求并上传图片或 PDF。只有点击“提交命题任务”且校验通过后才调用模型；普通聊天追问和历史回答引用仍然可用。生成整套试卷沿用固定的三页100分模板，锁定单选、填空和计算题；命题蓝图、专项出题可自定义总分和题型。表单按所选任务显式路由，避免把蓝图或上传试卷求答案误当成生成新试卷。

教研考试生成整套试卷前会核验学年、学期和考试名称；缺少任一项时先请教师补充，考试日期允许留空且不会由模型猜测。只有明确指定补考时标题才保留“补考”。大学物理1和大学物理A的命题范围明确排除相对论内容。整卷大题编号连续为一至七：单选、填空分别为一、二，五道计算题分别为三至七；每道计算题都有独立知识主题标题与“共10分”标记，五题主题顺序可按蓝图调整。试卷固定生成三张物理页，每页具有框外页眉、独立2pt黑色外框和双栏题面；选择题、填空题及五道计算题按标准模板显式换栏、分页，计算题之间预留学生书写空间。结构化回退还会在编译前检查各题及各栏文本预算，超长题面会被拒绝并要求精简，避免 TeX 拆页卡死。题图优先用受限 TikZ 绘制；若引用标准模板中的可信图片，服务器会把 TeX、PDF 与实际图件一并生成完整 ZIP。

注册用户的保持登录令牌不包含密码，由服务器签名，并在 HTTPS 下自动设置 `Secure` 属性；退出登录会同步清除浏览器 Cookie。Rocky 可通过 `PHYSICS_USER_SESSION_SECONDS` 调整有效期，允许范围为 1 小时至 30 天。

注册账号、消息、反馈、身份名册和学情记录统一保存在：

```text
agnet/data/assistant.db
```

管理员后台包含：

- 注册用户、匿名请求和活跃情况总览；
- 章节和主题分布；
- 回答评价及用户意见；
- 模型、网络、图片识别和可视化运行错误；
- Excel 身份名册导入及账号关联。
- 身份名册可在管理页面逐条新增、修改和删除；已绑定账号的记录会受到保护。

Windows 版管理员 API 默认仅监听 `127.0.0.1:8603`。Rocky 版由内部 `8501` 网关转发管理员路由，因此学生页面和管理员页面在生产环境共用 `https://192.168.222.147:1234/agent/` 同源入口，`8603` 不对局域网开放。

每次新问答的分阶段响应耗时仅在管理员页面显示，学生界面不展示开发联调数据；管理员可查看最近 30 次问答的知识检索、上下文拼装、历史加载、首段答案、模型生成和端到端耗时。

历史消息会受到上下文预算限制：数据库仍长期保留完整记录，但默认只向模型发送最近两轮完整问答（4 条消息），并将普通助教的知识库上下文控制在 2500 字符以内。模型当前最多生成 4096 token；普通助教仍优先在 600～800 个中文字符内完整作答，教研考试则可按组卷任务适当展开。教研考试检索最多 12 个相关文本块，并至少预留 8000 字符的知识库上下文。

## 重新构建知识库

Windows：

```powershell
cd .\agnet
.\.venv\Scripts\python.exe .\build_kb.py
```

Rocky：

```bash
cd ~/agent_of_college_physics
./agnet/.venv/bin/python ./agnet/build_kb.py
```

教师后续新增的考试、命题规范或题库资料应放入 `教学素材/教师专用/教研考试/`，再单独构建教师私有索引。该目录和生成的私有索引均被 Git 忽略，也不会进入学生端公共知识库：

```powershell
cd .\agnet
.\.venv\Scripts\python.exe .\build_teacher_exam_kb.py
```

```bash
cd ~/agent_of_college_physics
./agnet/.venv/bin/python ./agnet/build_teacher_exam_kb.py
```

私有构建结果位于 `agnet/knowledge_base/private/teacher_exam.jsonl`。教研考试智能体会将它与现有 `chunks.jsonl` 合并检索；私有索引尚未生成时自动只使用公共知识库。

构建结果位于 `agnet/knowledge_base/`：

- `chunks.jsonl`：可检索文本块；
- `manifest.json`：文件数、文本块数、失败记录和资料策略；
- `imports/electron_em.jsonl`：电子荷质比、圆轨道法、磁聚焦、亥姆霍兹线圈与汤姆孙法专题知识；
- `imports/photoelectric.jsonl`：光电效应、伏安特性、红限、普朗克常量拟合和遏止电压判读专题知识；
- `imports/lissajous.jsonl`：李萨如实验专题知识；
- `imports/sound_speed.jsonl`：声速测量专题知识；
- `imports/biprism.jsonl`：双棱镜分波阵面、钠黄光条纹、二次成像测虚光源间距及波长不确定度专题知识。
- `imports/newton_rings.jsonl`：牛顿环等厚干涉、半波损失、读数显微镜、逐差法、曲率半径线性拟合与不确定度专题知识。
- `imports/young_modulus.jsonl`：金属丝静态拉伸、光杠杆放大、加载与卸载、力—伸长拟合、杨氏模量与不确定度专题知识。
- `imports/rotational_inertia.jsonl`：扭摆、三线摆、平行轴定理、复摆周期拟合、转动惯量与不确定度专题知识。
- `imports/temperature_sensor.jsonl`：Pt100 标定、阶跃响应、电桥补偿、自热、滞后及不确定度专题知识。
- `imports/wheatstone_bridge.jsonl`：零电流平衡、戴维南等效、灵敏度和多比率拟合专题知识。
- `imports/hall_effect.jsonl`：霍尔探头标定、沿轴磁场扫描、拟合残差和不确定度专题知识。
- `imports/magnetic_hysteresis.jsonl`：磁滞回线、矫顽力、剩磁、交流退磁、积分器和磁滞损耗专题知识。
- `imports/viscosity.jsonl`：斯托克斯落球法、终端速度、雷诺数、有限圆筒修正、多直径拟合、粘滞系数与不确定度专题知识。
- `imports/specific_heat.jsonl`：混合法热平衡、冷却修正、电加热法、比热容拟合与不确定度专题知识。
- `imports/franck_hertz.jsonl`：弗兰克-赫兹装置、电子—原子非弹性碰撞、周期性峰谷曲线、激发电势分析与不确定度专题知识。
- `imports/thin_lens_focal.jsonl`：薄透镜成像公式、物距—像距法、自准直法、贝塞尔位移法、焦距拟合与不确定度专题知识。
- `imports/prism_refractive_index.jsonl`：分光计调节、棱镜顶角、最小偏向角、折射率、色散与不确定度专题知识。
- `imports/thermal_conductivity.jsonl`：傅里叶定律、稳态导热、冷却散热修正、多工况拟合、热传导系数与不确定度专题知识。

转动惯量专题的可视化方案、约 10 篇核心参考题录和 8 份本地核验 PDF 位于 `教学素材/物理实验/转动惯量测定/`。单独更新该专题时先运行 `agnet/build_rotational_inertia_import.py`，再用下述合并命令刷新主知识库。

粘滞系数专题的可视化方案、约 10 篇经典参考题录和可追溯本地资料位于 `教学素材/物理实验/粘滞系数测定/`。单独更新该专题时先运行 `agnet/build_viscosity_import.py`，再用下述合并命令刷新主知识库。

固体比热容专题的可视化方案、约 10 篇经典参考题录和可追溯本地资料位于 `教学素材/物理实验/固体比热容的测定/`。单独更新该专题时先运行 `agnet/build_specific_heat_import.py`，再用下述合并命令刷新主知识库；最终文本块数以 `agnet/knowledge_base/manifest.json` 为准。

弗兰克-赫兹专题的 10 篇核心文献、6 份 PDF、3 份 Markdown、合计 9 份导入文档和 503 个专题文本块位于 `教学素材/物理实验/弗兰克-赫兹实验/` 与 `agnet/knowledge_base/imports/franck_hertz.*`。单独重建并合并该专题时执行：

```powershell
.\.venv\Scripts\python.exe .\build_franck_hertz_import.py
.\.venv\Scripts\python.exe .\build_kb.py --merge-imports-only
```

薄透镜焦距、三棱镜折射率和固体热传导系数三个专题各整理约 10 篇经典或权威文献，并分别位于 `教学素材/物理实验/薄透镜焦距的测定/`、`教学素材/物理实验/三棱镜折射率测定/` 和 `教学素材/物理实验/固体热传导系数测定/`。单独重建时运行对应的 `build_thin_lens_focal_import.py`、`build_prism_refractive_index_import.py` 或 `build_thermal_conductivity_import.py`，再执行 `build_kb.py --merge-imports-only`。

若只更新了专题索引，Windows 可运行：

```powershell
.\.venv\Scripts\python.exe .\build_kb.py --merge-imports-only
```

扫描版 PDF 没有文字层时应先 OCR。Rocky 重新解析旧 Office 文件时建议由服务器管理员提供 LibreOffice headless；现成知识库的使用不受影响。

## 可视化实验

首页侧栏切换到“可视化实验”后可选择：

力学实验分组包含杨氏模量、转动惯量和粘滞系数测定；热学实验分组包含固体比热容、温度传感器、固体热传导系数和气体 γ 常数测定；光学实验分组包含牛顿环、双棱镜干涉、薄透镜焦距、三棱镜折射率、光栅干涉、光的偏振和迈克尔逊干涉仪测波长；近代物理实验分组包含光电效应和弗兰克-赫兹实验；其余实验按振动波动和电磁分组显示。

- 李萨如图形：相位差、振幅比、有理频率比和频率失谐；
- 声速测量：回声法、双麦克风时差法、示波器相位差法和驻波法。
- 电子荷质比：电子束圆轨道、亥姆霍兹磁场标定、纵向磁聚焦和汤姆孙交叉电磁场。
- 光电效应：伏安特性与光强、普朗克常量拟合、红限与量子规律、遏止电压判读与系统误差。
- 双棱镜干涉测钠黄光波长：分波阵面与虚光源、钠黄光干涉条纹、凸透镜二次成像测间距、波长拟合与不确定度。
- 牛顿环等厚干涉：半波损失与环纹形成、读数显微镜单向扫描、15 级逐差法、直径平方线性拟合与不确定度。
- 杨氏模量测定：光杠杆微小伸长放大、加载与卸载读数、力—伸长线性拟合、杨氏模量与不确定度。
- 转动惯量测定：扭摆法、三线摆法、平行轴定理验证，以及摆动周期拟合与不确定度。
- 粘滞系数测定：斯托克斯落球、终端速度判据、有限圆筒修正、多直径拟合与不确定度。
- 固体比热容的测定：混合法热平衡、冷却散热修正、电加热法、多次数据拟合与不确定度。
- 弗兰克-赫兹实验：实验装置与能级跃迁、周期性峰谷曲线、激发电势分析、拟合与不确定度。
- 温度传感器特性的测定：Pt100 静态标定、阶跃响应、电桥与导线补偿、滞后与不确定度。
- 惠斯通电桥测电阻：零电流平衡、粗调细调、灵敏度与不确定度、多比率线性拟合。
- 霍尔效应测磁场分布：霍尔电压标定、沿轴扫描、线性拟合与残差、不确定度评定。
- 铁磁滞回线测定与观察：基本磁滞回线、示波器法与积分器、交流退磁、损耗与不确定度。
- 薄透镜焦距的测定：物距—像距法、自准直法、贝塞尔位移法、拟合与不确定度。
- 三棱镜折射率测定：分光计调节、棱镜顶角测量、最小偏向角法、色散与不确定度。
- 固体热传导系数测定：稳态导热与温度梯度、冷却散热修正、多工况拟合与不确定度。
- 气体 γ 常数测定：绝热膨胀与等容升温、压强差读数、γ 值计算及不确定度。
- 光栅干涉：多缝干涉、衍射角与光谱、未知波长测量和分辨本领。
- 光的偏振研究：马吕斯定律、布儒斯特角、波片与椭圆偏振、偏振度拟合。
- 迈克尔逊干涉仪测波长：光路调节、移镜计数、波长线性拟合和回程差。

二十二类实验均按需构建和加载当前选中的子页面。新增四项分别使用气体 γ 常数 `/process`、`/pressure`、`/gamma`、`/uncertainty`，光栅干涉 `/principle`、`/spectrum`、`/wavelength`、`/resolution`，光的偏振 `/malus`、`/brewster`、`/waveplate`、`/fit`，迈克尔逊干涉 `/alignment`、`/counting`、`/wavelength`、`/uncertainty`。双棱镜和牛顿环均以 `589.3 nm` 钠黄光为教学参考值。

弗兰克-赫兹实验的公开基路径为 `/experiments/franck-hertz`，内部服务只监听 `127.0.0.1:9394`。

实验按需启动，主要图形在客户端浏览器通过 WebGL2 渲染。Windows 首次使用前可手动初始化：

```powershell
cd .\agnet
julia --project=experiments/lissajous -e "using Pkg; Pkg.instantiate(); Pkg.precompile()"
julia --project=experiments/sound_speed -e "using Pkg; Pkg.instantiate(); Pkg.precompile()"
julia --project=experiments/electron_em -e "using Pkg; Pkg.instantiate(); Pkg.precompile()"
julia --project=experiments/photoelectric -e "using Pkg; Pkg.instantiate(); Pkg.precompile()"
julia --project=experiments/biprism -e "using Pkg; Pkg.instantiate(); Pkg.precompile()"
julia --project=experiments/newton_rings -e "using Pkg; Pkg.instantiate(); Pkg.precompile()"
julia --project=experiments/young_modulus -e "using Pkg; Pkg.instantiate(); Pkg.precompile()"
julia --project=experiments/rotational_inertia -e "using Pkg; Pkg.instantiate(); Pkg.precompile()"
julia --project=experiments/viscosity -e "using Pkg; Pkg.instantiate(); Pkg.precompile()"
julia --project=experiments/specific_heat -e "using Pkg; Pkg.instantiate(); Pkg.precompile()"
julia --project=experiments/franck_hertz -e "using Pkg; Pkg.instantiate(); Pkg.precompile()"
julia --project=experiments/temperature_sensor -e "using Pkg; Pkg.instantiate(); Pkg.precompile()"
julia --project=experiments/wheatstone_bridge -e "using Pkg; Pkg.instantiate(); Pkg.precompile()"
julia --project=experiments/hall_effect -e "using Pkg; Pkg.instantiate(); Pkg.precompile()"
julia --project=experiments/magnetic_hysteresis -e "using Pkg; Pkg.instantiate(); Pkg.precompile()"
julia --project=experiments/thin_lens_focal -e "using Pkg; Pkg.instantiate(); Pkg.precompile()"
julia --project=experiments/prism_refractive_index -e "using Pkg; Pkg.instantiate(); Pkg.precompile()"
julia --project=experiments/thermal_conductivity -e "using Pkg; Pkg.instantiate(); Pkg.precompile()"
julia --project=experiments/gas_gamma -e "using Pkg; Pkg.instantiate(); Pkg.precompile()"
julia --project=experiments/grating_interference -e "using Pkg; Pkg.instantiate(); Pkg.precompile()"
julia --project=experiments/light_polarization -e "using Pkg; Pkg.instantiate(); Pkg.precompile()"
julia --project=experiments/michelson_wavelength -e "using Pkg; Pkg.instantiate(); Pkg.precompile()"
```

实验依赖清单按 Julia 1.10.10 生成。若 Juliaup 的全局默认版本较新，项目启动器会优先使用本机已安装的 `+1.10.10` 通道而不修改全局默认值；也可用 `PHYSICS_JULIA_EXE` 指定可执行文件，或用 `PHYSICS_JULIA_CHANNEL` 指定 Juliaup 通道。

Rocky 目录已同步全部二十二套实验，内部端口为 `9384`–`9405`。新增四项分别经 `/experiments/gas-gamma`、`/experiments/grating-interference`、`/experiments/light-polarization` 和 `/experiments/michelson-wavelength` 代理。所有实验只使用独立回环端口，并由启动器统一完成依赖预编译、自检、进程停止和健康检查。

## 对话内可视化

“智能助教”模式也可直接提出绘图或动画请求，例如：

- “绘制简谐振动的位移—时间曲线，并标出振幅和周期。”
- “比较三种阻尼系数下振幅随时间的变化。”
- “生成平抛运动轨迹，演示初速度变化的影响。”
- “把这组实验数据绘制成散点图并拟合趋势。”

回答中的可视化代码会先显示，再在其后生成运行演示窗口。项目对数学表达式、变量、函数、指数范围及数据规模进行白名单校验，不允许模型直接执行任意 Python、Shell、文件读写或网络请求。支持的输出由实际绘图规范决定，可包括交互图、静态图以及 GIF/MP4 动画。

图片题可直接粘贴到聊天输入框，也可通过上传入口选择文件。MiMo-VL 在识图阶段只接收图片和当前学生问题并忠实提取可见信息；第二阶段不再发送图片原始数据，而是把识别文本与近期对话、本地知识库和按需联网结果一起交给同一 MiMo-VL 组织答案，因此仍可继续追问图片中的某一步推导。

## 数据、迁移与安全

- 注册账号、历史、反馈和学情数据位于 `agnet/data/assistant.db`。
- 匿名用户无需注册；匿名历史只在当前会话保留，但仍可导出 Markdown。
- 模型服务不可用不会损坏知识库或用户数据库。
- `agnet/data/`、`agnet/runtime/`、Rocky 的 `config/physics-assistant.env` 以及 TLS 私钥都属于本机运行数据，不进入 Git；数据库同步应使用受控迁移流程。
- 可视化模块只接受经过限制的数学表达式，不执行任意 Shell、文件或网络代码。
- 发布仓库前请移除受版权保护的教材、内部数据库和私密配置。
- 模型回答可能存在错误，关键公式、适用条件和数值结果应由教师或学习者复核。

主要数据位置：

| 数据 | Windows 主项目 | Rocky 独立版 |
| --- | --- | --- |
| 用户与历史 | `agnet/data/assistant.db` | `agent_of_college_physics/agnet/data/assistant.db` |
| RAG 文本块 | `agnet/knowledge_base/chunks.jsonl` | `agent_of_college_physics/agnet/knowledge_base/chunks.jsonl` |
| 构建清单 | `agnet/knowledge_base/manifest.json` | `agent_of_college_physics/agnet/knowledge_base/manifest.json` |
| 私密模型配置 | `agnet/.streamlit/secrets.toml` | `agent_of_college_physics/config/physics-assistant.env` |
| Rocky 日志 | 不适用 | `agent_of_college_physics/.runtime/logs/` |

`agent_of_college_physics` 文件夹是某次迁移时生成的完整快照。Windows 版后续新增的账号、历史、教材或知识库不会自动进入 Rocky 版；需要重新执行安全迁移或有选择地同步相应数据文件。迁移数据库时应先停止写入，或使用 SQLite 在线备份，避免复制到不一致的 WAL 状态。

迁移前后均可检查源码中的个人绝对路径、知识库以及 SQLite 的文件路径元数据：

路径审计覆盖 `agnet/`、Rocky 发布目录的运行代码、根目录启动脚本与配置，以及 `tools/check_runtime_sync.py`、`tools/package_rocky_release.py` 两个部署工具；知识库的主索引、专题和私有索引元数据，以及部署目录下数据库的路径字段仍单独检查。`output/`、`assets/`、`设计报告/` 是课件制作历史与资源，其他 `tools/` 制作或审核脚本可能绑定已审核的原始输入，不作为网页部署的可迁移源码；Markdown 说明中的历史安装示例也不在源码硬编码检查范围。遍历会跳过依赖、缓存和 OneDrive 冲突副本，避免把本机制作记录误判为运行配置。

```powershell
.\agnet\.venv\Scripts\python.exe .\check_portable_paths.py
```

Windows 与 Rocky 两套程序均从启动脚本或当前文件的位置推导项目根目录，项目文件夹可以整体移动或改名。项目内的数据库、知识库、证书和运行目录使用相对位置；模型服务地址、系统字体、外部程序等机器级资源仍由环境配置指定。

### 相对路径约定

配置和持久化索引优先使用 `/` 分隔的相对路径。程序在读取文件或启动子进程时才换算实际路径，不能依赖运行命令时所在的目录；因此运行日志中出现换算后的绝对路径是正常的。

| 使用入口 | 相对配置的基准 | 示例 |
| --- | --- | --- |
| Windows 启动脚本、直接运行 Python | 对应的 `agnet/` | `PHYSICS_EXAM_MATERIALS_DIR=../考试素材`、`PHYSICS_CJK_FONT=assets/fonts/NotoSansCJKsc-Regular.otf` |
| Rocky `install.sh`、`manage.sh` | `agent_of_college_physics/` 发布目录 | `PHYSICS_GATEWAY_TLS_CERT=config/tls/server.crt`、`PHYSICS_TEX_CACHE_DIR=.runtime/tectonic-cache` |
| 独立 MiMo / DeepSeek 用户服务 | 当前用户目录（`%h`） | 模型和程序配置可写 `.lmstudio/...` 或 `./llama.cpp/...` |

这些规则适用于考试素材、ASR 模型、TeX 缓存/编译器、字体、TLS/CA 证书和可视化实验启动路径。显式绝对路径仍可用于项目外部资源；`julia`、`tectonic` 等不带目录的命令保留 `PATH` 查找。Julia 缓存列表保留平台分隔符和空项语义（Windows 为 `;`，Linux 为 `:`）。

公开/教师索引的文件引用及图件 ZIP 条目使用相对路径。教师清单的 `source_roots_base=logical` 表示来源别名：`考试素材`、`教学素材/教师专用/教研考试`，实际目录由当前配置映射，不记录原电脑盘符或仓库名称。

路径检查同时覆盖主知识库、专题导入和教师私库的路径字段，不把题目正文或网络参考链接当作文件路径，也不会修改数据库或资料。`tools/check_runtime_sync.py` 同时核对共享启动脚本、服务模板与配置示例。

系统要求的 `/usr/bin`、系统字体目录、systemd 用户配置目录及 HTTP 路由应保留原语义。Python 虚拟环境、已安装服务和第三方工具可能含安装时生成的绝对路径；迁移后应按安装流程重建虚拟环境并检查/重装服务，不直接替换其内部文件。

## 常见问题

### 8501 端口被占用

```powershell
Get-NetTCPConnection -LocalPort 8501 -State Listen
Stop-Process -Id <OwningProcess>
```

停止前请确认该 PID 属于本项目。

### 图片能上传但模型不能识别

确认配置的是支持视觉输入的模型，并检查模型服务是否接受 OpenAI-compatible 的图片消息格式。

### 连续追问似乎没有利用前文

检查 `PHYSICS_HISTORY_MAX_MESSAGES` 和 `PHYSICS_CONTEXT_WINDOW`。历史会完整保存在数据库，但发送给模型的内容必须为检索资料、图片和回答预留空间；模型服务本身设置的上下文上限也不能低于项目配置。

### 公式显示为反斜杠文本

建议使用 `$...$` 表示行内公式、`$$...$$` 表示独立公式。项目会在流式输出过程中修正常见定界符，但模型输出未闭合、嵌套代码块或不完整 LaTeX 时仍可能无法渲染。

### 可视化代码显示了但没有运行结果

先查看页面中的运行错误提示，再检查 `agnet/requirements.txt` 中的 Plotly、NumPy、imageio 和 FFmpeg 相关依赖。GIF/MP4 动画还会受到代码格式、执行校验、编码器和服务器 CPU 性能影响。

### 实验页面无法打开

确认 Julia 依赖已完成初始化、服务器内部 `8501` 上游健康、公开入口 `https://192.168.222.147:1234/agent/` 可以访问且客户端浏览器支持 WebGL2。实验通过主站同源内嵌，不需要另开端口。Rocky 可运行 `bash manage.sh logs` 查看主服务日志；Julia 实验日志位于应用运行目录的 `runtime/experiments/`。

### 语音按钮提示需要 HTTPS

这是浏览器的麦克风安全策略，不是 Paraformer 故障。`localhost` 可使用普通 HTTP；学校服务器请统一访问 `https://192.168.222.147:1234/agent/`。后端可依次检查 `http://127.0.0.1:8604/health`、`http://127.0.0.1:8501/asr/health` 和 `https://192.168.222.147:1234/agent/asr/health`；Rocky 日志位于 `.runtime/logs/asr.log`。当前校园网络不使用也不开放备用 `8443` 入口。

### Rocky 重启后网页无法访问

```bash
cd ~/agent_of_college_physics
bash manage.sh start
```

### Rocky 安装失败并提示缺少系统命令

用户目录安装器不会调用 `dnf`。请让服务器管理员预先提供 `curl`、`tar`、`gzip`、`sha256sum` 和 `awk`。

## 技术栈

- Streamlit / FastAPI / SQLite
- OpenAI-compatible Chat Completions
- 本地 BM25
- Plotly
- Julia / Bonito / WGLMakie
- Sherpa-ONNX / Paraformer-zh-streaming
- Poppler / WPS COM / LibreOffice headless

## 开源协议

本项目的自有程序代码及配套软件文档采用 **GNU General Public License v3.0（GPL-3.0-only，仅第 3 版）**，完整协议见 [LICENSE](LICENSE)。

允许使用、修改和商用。向他人分发受本协议覆盖的软件或修改版本时，须保留版权与许可声明、标明修改，并按 GPL v3 的要求提供对应源码；受覆盖的衍生作品须继续采用 GPL v3。仅在服务器运行并提供网页访问，通常不构成程序副本的分发。

第三方依赖、模型权重、教材、论文、课件、题库、图片及其他教学资料按其各自的许可证或授权条件使用；本项目的 GPL 声明不重新授权这些第三方内容。用户数据不属于本项目的开源发布内容。

## 版权说明

请仅使用自己拥有或已获授权的教材、课件和教学资料。公开 GitHub 仓库时建议只提交程序代码和可公开数据，不要上传受版权保护的教材全文或真实用户数据。
