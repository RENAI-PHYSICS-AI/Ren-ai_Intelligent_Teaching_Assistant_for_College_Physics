from __future__ import annotations

import copy
import json
import re
from dataclasses import dataclass, replace
from typing import Final

from exam_diagrams import DIAGRAM_SCHEMA, diagram_tikz, question_diagram, validate_diagram


MAX_BLUEPRINT_BYTES: Final = 512 * 1024
SCHEMA_VERSION: Final = 2
STANDARD_COUNTS: Final = {
    "single_choice": 10,
    "fill_blank": 5,
    "calculation": 5,
}
STANDARD_SCORES: Final = {
    "single_choice": 3,
    "fill_blank": 4,
    "calculation": 10,
}
QUESTION_TYPES: Final = tuple(STANDARD_COUNTS)
STEM_LENGTH_LIMITS: Final = {
    "single_choice": 160,
    "fill_blank": 180,
    "calculation": 320,
}
OPTION_LENGTH_LIMIT: Final = 90
CHOICE_LAYOUT_BUDGET: Final = 1400
FILL_LAYOUT_BUDGET: Final = 650
PAGE_TWO_LEFT_LAYOUT_BUDGET: Final = 800
PAGE_THREE_LEFT_LAYOUT_BUDGET: Final = 520

EXAM_BLUEPRINT_JSON_SCHEMA: Final = {
    "type": "object",
    "additionalProperties": False,
    "required": [
        "schema_version", "kind", "summary", "title", "course",
        "academic_year", "term", "exam_type", "exam_date",
        "duration_minutes", "total_score", "questions",
    ],
    "properties": {
        "schema_version": {"type": "integer", "const": SCHEMA_VERSION},
        "kind": {"type": "string", "enum": ["message", "exam"]},
        "summary": {"type": "string", "minLength": 1, "maxLength": 800},
        "title": {"type": "string", "maxLength": 120},
        "course": {"type": "string", "maxLength": 60},
        "academic_year": {"type": "string", "maxLength": 40},
        "term": {"type": "string", "maxLength": 40},
        "exam_type": {"type": "string", "maxLength": 40},
        "exam_date": {"type": "string", "maxLength": 40},
        "duration_minutes": {"type": "integer", "minimum": 0, "maximum": 360},
        "total_score": {"type": "integer", "minimum": 0, "maximum": 100},
        "questions": {
            "type": "array",
            "maxItems": 20,
            "items": {
                "type": "object",
                "additionalProperties": False,
                "required": [
                    "number", "type", "score", "title", "stem", "options", "answer",
                    "analysis", "rubric", "chapter", "difficulty", "fill_units", "diagram",
                ],
                "properties": {
                    "fill_units": {"type": "array", "maxItems": 2, "items": {"type": "string", "minLength": 1, "maxLength": 24}},
                    "diagram": DIAGRAM_SCHEMA,
                    "number": {"type": "integer", "minimum": 1, "maximum": 20},
                    "type": {
                        "type": "string",
                        "enum": ["single_choice", "fill_blank", "calculation"],
                    },
                    "score": {"type": "integer", "minimum": 1, "maximum": 10},
                    "title": {"type": "string", "maxLength": 80},
                    "stem": {"type": "string", "minLength": 8, "maxLength": 320},
                    "options": {
                        "type": "array",
                        "maxItems": 4,
                        "uniqueItems": True,
                        "items": {"type": "string", "minLength": 1, "maxLength": 90},
                    },
                    "answer": {"type": "string", "minLength": 1, "maxLength": 1200},
                    "analysis": {"type": "string", "minLength": 1, "maxLength": 4000},
                    "rubric": {
                        "type": "array",
                        "minItems": 1,
                        "maxItems": 10,
                        "items": {
                            "type": "object",
                            "additionalProperties": False,
                            "required": ["points", "criterion"],
                            "properties": {
                                "points": {"type": "integer", "minimum": 1, "maximum": 10},
                                "criterion": {
                                    "type": "string", "minLength": 1, "maxLength": 500,
                                },
                            },
                        },
                    },
                    "chapter": {"type": "string", "maxLength": 100},
                    "difficulty": {"type": "string", "maxLength": 30},
                },
            },
        },
    },
}

EXAM_BLUEPRINT_FALLBACK_INSTRUCTIONS: Final = """你正在执行教研考试的结构化安全回退。只返回一个普通 UTF-8 JSON 对象，不要使用 Markdown 代码块，不要输出解释性前后缀。
顶层所有字段必须存在：schema_version=2；kind 为 exam 或 message；summary 为简短中文说明；以及 title、course、academic_year、term、exam_type、exam_date、duration_minutes、total_score、questions。
如果本轮只是教研说明而不生成整卷：kind=message，其他元数据用空字符串或0，questions=[]。
如果生成或修改整卷：kind=exam，严格采用“25262大物1补考”的三类题结构：questions 恰好20项且 number 全局连续1～20；第1～10题为 single_choice、每题3分、options恰好四项、answer只能是A/B/C/D；第11～15题为 fill_blank、每题4分且stem中恰有两个[[BLANK]]（每空2分）、options=[]；第16～20题为 calculation、每题10分、options=[]。总分严格100分。提交前逐题核对number、type、score，第16题开始必须切换为计算题，不得延续填空题结构；两个填空答案混用数字与字母不改变题型。
每题都必须包含 title 字段：选择题和填空题的 title 必须为空字符串；五道计算题的 title 必须分别是完整、简明的大题栏目名，例如“电学计算题”或“质点动力学计算题”，不得包含“三、”等大题序号或“共10分”等分值文字。五道计算题的知识点顺序可根据组卷需要调整，服务器按 questions 中第16～20题的当前顺序依次排为大题三、四、五、六、七。
题干必须简洁以保证三页试卷版面和编译安全：single_choice 每题最多160字，每个选项最多90字；fill_blank 每题最多180字；calculation 每题最多320字。十道选择题的题干与选项合计不得超过1400字，五道填空题题干合计不得超过650字；不要用冗长背景叙述挤占学生答题空间。
元数据只能使用提问者明确提供的信息。未提供考试日期时 exam_date 必须为空字符串，严禁猜测或编造日期。exam_type 为补考时 title 必须含“补考”；exam_type 不是补考时 title 严禁含“补考”。大学物理1和大学物理A的试题、答案、解析与评分细则均不得涉及相对论主题。
每题都必须包含普通文本 title、stem、answer、analysis、rubric、chapter、difficulty；rubric 是 points 与 criterion 对象数组，points 必须为整数且逐题合计等于score。为套用“25262大物1补考/answer.tex”的固定答案版式，选择题 answer 只能填写选项字母，填空题 answer 应按两空顺序给出简短答案，计算题 analysis 必须包含完整但精炼的推导，rubric 的每个 criterion 必须按解题顺序写成可直接显示的独立给分步骤且不得自行附加分值文字。每道选择题的四个选项须在数学和物理含义上互不相同。检查重复时只能忽略空白、明确的选项序号与不影响含义的中文句读；必须保留大小写、正负号、运算符、小数点、分数、上下标、括号、希腊字母和向量符号，不得把数学符号差异视为普通标点。不得仅修改空白、选项序号或中文句读制造伪差异。选择题答案分布应尽量让A/B/C/D各出现2～3次，并避免连续多题使用同一答案；答案分布属于命题质量偏好，不得为了调整字母分布而改变题目物理语义。不得出现重复或仅替换数值的近重复题。
填空题 answer 按两空顺序给出两个答案，以中文分号分隔；每个空独立允许数值、字母或字母构成的物理表达式，两空可以混用，不要求性质或形式相同，例如“2；a”、“v；0”、“1/2；qU”、“2；-3.5e-3”、“a；v”、“qU；mv^2/2”、“ω；2π/T”。允许正负小数、分数、科学记数法、希腊字母及上下标，不得为了统一两空形式把字母强制改成数字或把数字改成字母；不含单位、解释或空号。每题新增 fill_units 数组，填空题按两空各自物理量独立给出对应单位（如 m/s、J），两空单位可以不同，无量纲量写“无量纲”；其他题型填 []。stem 中仅写 [[BLANK]]，其后不得重复写单位，服务器自动在每个空后印出对应单位。
选择题 options 只写选项内容，不要写 A.、(A)、选项A 等编号，服务器统一排印(A)～(D)。
每题新增 diagram 数组，无图时为 []。至少两道选择题和至少两道计算题必须有物理上必要、与题意一致的示意图；选择题优先在第1～5题安排一图、第6～10题安排一至两图，图形简洁、标注清楚，使十道选择题能完整排在第一页；计算题优先安排在第17、20题以保证版面。不得用无关装饰图凑数。题干中的“如图”必须有对应题图。diagram 最多24个图元，图元字段为 shape（line/arrow/rectangle/circle/label）、x、y、x2、y2、label（最多24字符，无标注为""）；所有坐标在0.3～9.7之间。画布宽10高10，原点左下，横纵实际比例为4.8cm:2.8cm，选择题按同比例缩小绘制；line/arrow/rectangle 用两点，circle 以(x,y)为圆心、abs(x2-x)为半径且不能越界，label 用(x,y)定位；标注显示在该点上方，注意留白不要交叠。使用这些图元构造力学几何、方向、场线、光路等示意图，图中条件、符号、方向必须与题干一致，不在题图泄露所求答案。服务器会生成可编辑TikZ和SVG图件。
题图须能识别物理装置：双缝图要明确两个缝口、屏和相关光路，不能仅用两条竖线代表；弹簧振子要有固定端、折线弹簧和质量块，不能把弹簧画成一条直线。图形应充分利用画布，标注分开放置，不要压在边线、箭头或其他文字上；除题干已给条件外，不得自行添加状态、方向或振幅数值。
所有字符串只能是普通可打印文本；公式请用Unicode和线性写法表达。禁止任何LaTeX命令、Markdown围栏、HTML、PDF、Base64、ASCII85、PostScript、文件路径、压缩流或二进制数据。不要自行声称已编译文件；服务器会校验JSON并生成TeX与PDF。"""

_CONTROL_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_BINARY_RE = re.compile(
    r"(?:%PDF-\d|(?:^|\n)(?:xref|startxref|endstream)\b|<~[!-u\s]{16,}~>)",
    re.I | re.S,
)
_JSON_FENCE_RE = re.compile(r"^```\s*json\s*\r?\n(?P<body>.*)\r?\n```\s*$", re.I | re.S)
_DUPLICATE_NORMALIZE_RE = re.compile(r"[^0-9a-z\u3400-\u9fff]+", re.I)
_OPTION_LABEL_PREFIX_RE = re.compile(
    r"^\s*(?:"
    r"选项\s*[A-DＡ-Ｄ]\s*[.．、:：)）]\s*"
    r"|[（(]\s*[A-DＡ-Ｄ]\s*[）)](?:\s+|(?=[\u3400-\u9fff]))"
    r"|[A-DＡ-Ｄ]\s*(?:[．、：）]\s*|[.:)](?:\s+|(?=[\u3400-\u9fff])))"
    r")",
    re.I,
)
_MAKEUP_RE = re.compile(r"补\s*考")
_COURSE_WITHOUT_RELATIVITY_RE = re.compile(
    r"(?:大学物理|大物)(?:1(?!\d)|[aAＡ](?![a-zA-Z])|Ⅰ|I(?![a-zA-Z]))",
    re.I,
)
_RELATIVITY_TOPIC_RE = re.compile(
    r"(?:狭义相对论|广义相对论|相对论(?:力学|效应|性)?|"
    r"洛伦兹变换|时间膨胀|钟慢效应|长度收缩|尺缩效应|"
    r"相对论性(?:质量|动量|能量)|质能(?:关系|方程|等价)|闵可夫斯基|"
    r"同时性的相对性|双生子佯谬|光速不变原理|"
    r"E\s*=\s*mc(?:\^?2|²)|special\s+relativity|general\s+relativity|"
    r"Lorentz\s+transformation|time\s+dilation|length\s+contraction|"
    r"mass[-\s]*energy\s+equivalence)",
    re.I,
)
_TOP_LEVEL_KEYS: Final = frozenset(EXAM_BLUEPRINT_JSON_SCHEMA["properties"])
_QUESTION_KEYS: Final = frozenset(
    EXAM_BLUEPRINT_JSON_SCHEMA["properties"]["questions"]["items"]["properties"]
)
_RUBRIC_KEYS: Final = frozenset({"points", "criterion"})
_OPTION_REPAIR_KEYS: Final = frozenset({"repairs"})
_OPTION_REPAIR_ITEM_KEYS: Final = frozenset({"number", "options"})
_TARGETED_REPAIR_KEYS: Final = frozenset({"choice_repairs", "fill_stem_repairs"})
_TARGETED_CHOICE_REPAIR_ITEM_KEYS: Final = frozenset({"number", "options"})
_TARGETED_FILL_REPAIR_ITEM_KEYS: Final = frozenset({"number", "stem"})


class ExamBlueprintError(ValueError):
    """A safe, user-presentable structured-exam validation failure."""


def _require_exact_keys(value: dict, allowed: frozenset[str], label: str) -> None:
    unknown = sorted(set(value) - allowed)
    missing = sorted(allowed - set(value))
    if unknown:
        raise ExamBlueprintError(f"{label} 含有未允许字段：{'、'.join(unknown)}")
    if missing:
        raise ExamBlueprintError(f"{label} 缺少必填字段：{'、'.join(missing)}")


@dataclass(frozen=True, slots=True)
class RubricItem:
    points: int
    criterion: str


@dataclass(frozen=True, slots=True)
class ExamQuestion:
    number: int
    question_type: str
    score: int
    title: str
    stem: str
    options: tuple[str, ...]
    answer: str
    analysis: str
    rubric: tuple[RubricItem, ...]
    chapter: str = ""
    difficulty: str = ""
    fill_units: tuple[str, ...] = ()
    diagram: tuple[dict, ...] = ()


@dataclass(frozen=True, slots=True)
class ExamBlueprint:
    kind: str
    summary: str
    title: str = ""
    course: str = ""
    academic_year: str = ""
    term: str = ""
    exam_type: str = ""
    exam_date: str = ""
    duration_minutes: int = 0
    total_score: int = 0
    questions: tuple[ExamQuestion, ...] = ()
    schema_version: int = 1


@dataclass(frozen=True, slots=True)
class ChoiceOptionRepairSpec:
    """Immutable bounds for repairing duplicate distractors in one question."""

    number: int
    stem: str
    options: tuple[str, str, str, str]
    answer: str
    analysis: str
    editable_labels: tuple[str, ...]
    keeper_labels: tuple[str, ...]
    locked_labels: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class FillBlankStemRepairSpec:
    """Immutable context for repairing one invalid double-blank stem."""

    number: int
    stem: str
    answer: str
    analysis: str
    chapter: str
    difficulty: str
    fill_units: tuple[str, ...] = ()


@dataclass(frozen=True, slots=True)
class QuestionTypeRepairSpec:
    """One fixed exam slot that needs a complete, bounded replacement."""

    number: int
    original_question: ExamQuestion
    expected_type: str
    expected_score: int
    expected_title: str
    course: str
    require_diagram: bool


@dataclass(frozen=True, slots=True)
class TargetedExamRepairPlan:
    """All and only the local repairs authorized for one otherwise-valid exam."""

    choice_repairs: tuple[ChoiceOptionRepairSpec, ...]
    fill_stem_repairs: tuple[FillBlankStemRepairSpec, ...]
    diagram_repairs: tuple[ExamQuestion, ...] = ()
    fill_answer_repairs: tuple[ExamQuestion, ...] = ()
    question_type_repairs: tuple[QuestionTypeRepairSpec, ...] = ()


def _reject_constant(value: str) -> None:
    raise ExamBlueprintError(f"JSON 不允许使用 {value}。")


def _object_without_duplicate_keys(pairs: list[tuple[str, object]]) -> dict:
    result = {}
    for key, value in pairs:
        if key in result:
            raise ExamBlueprintError(f"JSON 字段重复：{key}")
        result[key] = value
    return result


def _plain_text(
    value: object,
    field: str,
    *,
    minimum: int = 1,
    maximum: int = 2000,
) -> str:
    if not isinstance(value, str):
        raise ExamBlueprintError(f"{field} 必须是普通 UTF-8 文本。")
    try:
        value.encode("utf-8")
    except UnicodeEncodeError as exc:
        raise ExamBlueprintError(f"{field} 不是有效 UTF-8 文本。") from exc
    if _CONTROL_RE.search(value):
        raise ExamBlueprintError(f"{field} 含有二进制控制字符。")
    normalized = re.sub(r"\s+", " ", value).strip()
    if len(normalized) < minimum:
        raise ExamBlueprintError(f"{field} 不能为空。")
    if len(normalized) > maximum:
        raise ExamBlueprintError(f"{field} 超过 {maximum} 字符限制。")
    return normalized


def _optional_text(value: object, field: str, *, maximum: int) -> str:
    if value in (None, ""):
        return ""
    return _plain_text(value, field, maximum=maximum)


def _positive_integer(value: object, field: str, *, maximum: int) -> int:
    if isinstance(value, bool) or not isinstance(value, int):
        raise ExamBlueprintError(f"{field} 必须是整数。")
    if value <= 0 or value > maximum:
        raise ExamBlueprintError(f"{field} 必须在 1～{maximum} 之间。")
    return value


def _parse_json(text: str) -> dict:
    if not isinstance(text, str):
        raise ExamBlueprintError("模型输出不是普通文本。")
    normalized = text.lstrip("\ufeff").strip()
    if len(normalized.encode("utf-8", errors="ignore")) > MAX_BLUEPRINT_BYTES:
        raise ExamBlueprintError("结构化命题 JSON 超过 512 KiB 限制。")
    if _CONTROL_RE.search(normalized) or _BINARY_RE.search(normalized):
        raise ExamBlueprintError("模型输出包含 PDF、ASCII85 或二进制文件流。")
    fence = _JSON_FENCE_RE.fullmatch(normalized)
    if fence:
        normalized = fence.group("body").strip()
    if not normalized.startswith("{") or not normalized.endswith("}"):
        raise ExamBlueprintError("模型输出必须是单个 JSON 对象，不能包含说明文字或文件流。")
    try:
        data = json.loads(
            normalized,
            object_pairs_hook=_object_without_duplicate_keys,
            parse_constant=_reject_constant,
        )
    except ExamBlueprintError:
        raise
    except (json.JSONDecodeError, UnicodeDecodeError) as exc:
        raise ExamBlueprintError("模型输出不是完整、合法的 UTF-8 JSON。") from exc
    if not isinstance(data, dict):
        raise ExamBlueprintError("结构化命题的顶层必须是 JSON 对象。")
    return data


def _parse_rubric(value: object, score: int, number: int) -> tuple[RubricItem, ...]:
    if not isinstance(value, list) or not value:
        raise ExamBlueprintError(f"第 {number} 题必须给出非空 rubric 数组。")
    result = []
    for index, item in enumerate(value, 1):
        if not isinstance(item, dict):
            raise ExamBlueprintError(f"第 {number} 题 rubric[{index}] 必须是对象。")
        _require_exact_keys(item, _RUBRIC_KEYS, f"第 {number} 题 rubric[{index}]")
        points = _positive_integer(
            item.get("points"), f"第 {number} 题 rubric[{index}].points", maximum=score
        )
        criterion = _plain_text(
            item.get("criterion"),
            f"第 {number} 题 rubric[{index}].criterion",
            maximum=500,
        )
        result.append(RubricItem(points=points, criterion=criterion))
    if sum(item.points for item in result) != score:
        raise ExamBlueprintError(f"第 {number} 题评分点合计不等于该题 {score} 分。")
    return tuple(result)


def _option_key(value: str, *, strip_label: bool = True) -> str:
    """Ignore safe presentation differences without erasing mathematical notation.

    This is deliberately lexical, not an algebraic-equivalence test.  In
    particular, case-folding and Unicode compatibility normalization would merge
    distinct variables or collapse superscripts/subscripts into plain digits.
    """
    without_label = _OPTION_LABEL_PREFIX_RE.sub("", value, count=1) if strip_label else value
    compact = re.sub(r"\s+", "", without_label)
    # Chinese prose can contain incidental punctuation inside a phrase.  Apply
    # that rule only to pure prose, never to formulas, numbers, or variable names.
    if re.fullmatch(r"[\u3400-\u9fff，。！？、；：]+", compact):
        return re.sub(r"[，。！？、；：]", "", compact)
    # A Chinese full stop is unambiguous; ASCII periods, !/！, and all other
    # mathematical punctuation must survive (decimal points, factorials, etc.).
    return compact.rstrip("。")


def _duplicate_option_groups(options: tuple[str, ...]) -> tuple[tuple[int, ...], ...]:
    groups: dict[str, list[int]] = {}
    for index, option in enumerate(_option_display_values(options)):
        groups.setdefault(_option_key(option, strip_label=False), []).append(index)
    return tuple(tuple(indices) for indices in groups.values() if len(indices) > 1)


def _option_display_values(options: tuple[str, ...]) -> tuple[str, ...]:
    """Strip presentation labels, using all four peers for ambiguous A.2 forms."""
    for pattern in (
        r'^\s*([A-DＡ-Ｄ])\s*([.．、）)])\s*(.+)$',
        r'^\s*[（(]\s*([A-DＡ-Ｄ])\s*([）)])\s*(.+)$',
    ):
        matches = [re.match(pattern, option) for option in options]
        consensus = (len(options) == 4 and all(matches)
                     and all(match[1] in (chr(65 + index), chr(0xFF21 + index))
                             for index, match in enumerate(matches))
                     and len({match[2] for match in matches}) == 1)
        if consensus:
            return tuple(match[3].strip() for match in matches)
    return tuple(_OPTION_LABEL_PREFIX_RE.sub('', option, count=1).strip() or option
                 for option in options)


def _parse_options(
    value: object,
    number: int,
    *,
    allow_duplicates: bool = False,
) -> tuple[str, ...]:
    if not isinstance(value, list) or len(value) != 4:
        raise ExamBlueprintError(f"第 {number} 题必须恰有 A、B、C、D 四个选项。")
    options = []
    for index, item in enumerate(value):
        label = chr(ord("A") + index)
        options.append(
            _plain_text(
                item,
                f"第 {number} 题选项 {label}",
                maximum=OPTION_LENGTH_LIMIT,
            )
        )
    parsed = tuple(options)
    duplicate_groups = _duplicate_option_groups(parsed)
    if duplicate_groups and not allow_duplicates:
        labels = "、".join(
            "/".join(chr(ord("A") + index) for index in group)
            for group in duplicate_groups
        )
        raise ExamBlueprintError(f"第 {number} 题存在重复选项。重复选项组：{labels}。")
    return parsed


def _normalize_fill_answer(answer: str, number: int) -> str:
    """Normalize unambiguous presentation only; ambiguous answers need repair."""
    answer = answer.strip().replace("；", ";")
    if ';' not in answer:
        # Never split ASCII commas: they may be decimal/grouping marks or
        # function arguments. Only top-level Chinese list separators are safe.
        depth = 0
        separators = []
        for index, char in enumerate(answer):
            if char in '([{':
                depth += 1
            elif char in ')]}':
                depth -= 1
            elif char in '，、' and depth == 0:
                separators.append(index)
        if len(separators) == 1:
            pos = separators[0]
            answer = answer[:pos] + ';' + answer[pos + 1:]
    values = [part.strip() for part in answer.split(';')]
    expression = r"[A-Za-z0-9α-ωΑ-Ω₀-₉⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻+−*/^_().{}\[\]×÷±∞√·⋅\s-]+"
    cleaned = []
    for blank_number, val in enumerate(values, 1):
        if val.startswith('$') and val.endswith('$') and val.count('$') == 2:
            val = val[1:-1].strip()
        if (not re.fullmatch(expression, val)
                or not re.search(r"[A-Za-z0-9α-ωΑ-Ω∞]", val)
                or re.search(r'[_^]\s*[_^]', val)
                or len(val) > 120):
            raise ExamBlueprintError(
                f"第 {number} 题第 {blank_number} 空填空答案格式不规范：每空独立允许数值、字母或符号表达式，"
                "两空可混用（如2；a）。请按两空顺序用分号分隔，单位放入fill_units。"
            )
        stack = []
        for char in val:
            if char in '([{':
                stack.append(char)
            elif char in ')]}':
                if not stack or stack.pop() != {')': '(', ']': '[', '}': '{'}[char]:
                    raise ExamBlueprintError(f"第 {number} 题填空答案括号不匹配。")
        if stack:
            raise ExamBlueprintError(f"第 {number} 题填空答案括号不匹配。")
        if re.fullmatch(r"[+−-]?(?:\d+(?:\.\d*)?|\.\d+)/[+-]?0+(?:\.0+)?", val):
            raise ExamBlueprintError(f"第 {number} 题填空答案分母不能为零。")
        cleaned.append(val)
    if len(cleaned) != 2:
        raise ExamBlueprintError(f"第 {number} 题填空答案必须按两空顺序给出两个答案。")
    return '；'.join(cleaned)


def _unit_identity(unit: str) -> str:
    """Compare notation only; never convert dimensions, prefixes or scales."""
    unit = unit.replace('µ', 'μ').replace('−', '-').replace('⋅', '·').replace('*', '·')
    unit = re.sub(r'[⁻⁺⁰¹²³⁴⁵⁶⁷⁸⁹]+',
                  lambda m: '^' + m[0].translate(str.maketrans('⁻⁺⁰¹²³⁴⁵⁶⁷⁸⁹', '-+0123456789')), unit)
    unit = re.sub(r'(?<=[A-Za-zμΩ°℃])\s+(?=[A-Za-zμΩ°℃])', '·', unit)
    return re.sub(r'\s+', '', unit)


def _normalize_blank_units(stem: str, units: tuple[str, ...], number: int) -> str:
    """Remove identical inline units; refer ambiguous notation to stem repair."""
    parts = stem.split('[[BLANK]]')
    if len(parts) != 3:
        return stem  # The existing placeholder repair handles marker count.
    for index, unit in enumerate(units, 1):
        suffix = parts[index]
        # A parenthesized or dollar-wrapped unit is unambiguous only when the
        # whole wrapper equals the fixed unit. No TeX commands are interpreted.
        wrapped = re.match(r'\s*(?:\(([^()]*)\)|（([^（）]*)）|\$([^$]*)\$)', suffix)
        if wrapped:
            content = next(v for v in wrapped.groups() if v is not None)
            tail = suffix[wrapped.end():].lstrip()
            if (_unit_identity(content) == _unit_identity(unit)
                    and (not tail or tail[0] in '，。；、！？：,;!?.')):
                parts[index] = suffix[wrapped.end():]
                continue
        if unit == '无量纲' and re.match(r'\s*无量纲(?=[，。；、！？：,;!?]|$)', suffix):
            parts[index] = re.sub(r'^\s*无量纲', '', suffix, count=1)
            continue
        # Match a complete token before punctuation/end. A prefix such as m
        # must never match ms, m/s, or a following variable/word.
        token = re.match(r'\s*([A-Za-zμµΩ°℃][A-Za-zμµΩ°℃·⋅*/^().\d+−⁻⁺⁰¹²³⁴⁵⁶⁷⁸⁹\s-]*?)(?=[，。；、！？：,;!?]|$)', suffix)
        if token and _unit_identity(token[1]) == _unit_identity(unit):
            parts[index] = suffix[token.end():]
            continue
        if token and token[1].rstrip().endswith('.') and _unit_identity(token[1].rstrip()[:-1]) == _unit_identity(unit):
            parts[index] = '.' + suffix[token.end():]
            continue
        candidate = token[1] if token else (content if wrapped else '')
        # Do not mistake variable names or English continuations for units.
        # Known but inconsistent units still require a bounded, local review.
        symbols = re.findall(r'[A-Za-zμµΩ°℃]+', candidate)
        known = {'m', 's', 'kg', 'g', 'A', 'K', 'mol', 'cd', 'N', 'J', 'W', 'C',
                 'V', 'F', 'H', 'Hz', 'Pa', 'T', 'S', 'Wb', 'Ω', 'rad', 'sr',
                 'eV', 'L', 'lm', 'lx', 'Bq', 'Gy', 'Sv', '°', '℃'}
        def known_unit(symbol: str) -> bool:
            return symbol in known or any(symbol.startswith(prefix) and symbol[len(prefix):] in known
                                          for prefix in ('p', 'n', 'μ', 'µ', 'm', 'c', 'd', 'k', 'M', 'G'))
        if ((symbols and all(known_unit(symbol) for symbol in symbols))
                or re.match(r'\s*(?:\$|\\)', suffix)):
            raise ExamBlueprintError(f'第 {number} 题空后单位写法待核对，需按固定fill_units局部修复题干。')
    return '[[BLANK]]'.join(parts)


def _parse_question(
    value: object,
    expected_number: int,
    expected_type: str,
    *,
    allow_duplicate_options: bool = False,
    allow_invalid_fill_blank_markers: bool = False,
    schema_version: int = 1,
    allow_missing_diagrams: bool = False,
    allow_invalid_fill_answers: bool = False,
) -> ExamQuestion:
    if not isinstance(value, dict):
        raise ExamBlueprintError(f"第 {expected_number} 题必须是 JSON 对象。")
    question_keys = _QUESTION_KEYS if schema_version == 2 else _QUESTION_KEYS - {"fill_units", "diagram"}
    _require_exact_keys(value, question_keys, f"第 {expected_number} 题")
    number = _positive_integer(
        value.get("number"), f"第 {expected_number} 题 number", maximum=20
    )
    if number != expected_number:
        raise ExamBlueprintError(f"题号必须连续；此处应为第 {expected_number} 题。")
    question_type = str(value.get("type") or "").strip().lower()
    if question_type != expected_type:
        raise ExamBlueprintError(
            f"第 {number} 题类型应为 {expected_type}，实际为 {value.get('type')!r}。"
        )
    score = _positive_integer(value.get("score"), f"第 {number} 题 score", maximum=100)
    if score != STANDARD_SCORES[question_type]:
        raise ExamBlueprintError(
            f"第 {number} 题必须为 {STANDARD_SCORES[question_type]} 分。"
        )
    title = _optional_text(value.get("title"), f"第 {number} 题 title", maximum=80)
    if question_type == "calculation":
        if not title:
            raise ExamBlueprintError(f"第 {number} 题必须给出独立的计算题 title。")
        if re.match(r"^[一二三四五六七八九十\d]+[\s、．.]+", title):
            raise ExamBlueprintError(f"第 {number} 题 title 不得自带大题序号。")
        if re.search(r"(?:共|本题)?\s*10\s*分", title):
            raise ExamBlueprintError(f"第 {number} 题 title 不得自带分值。")
    elif title:
        raise ExamBlueprintError(f"第 {number} 题不是计算题，title 必须为空字符串。")
    stem = _plain_text(
        value.get("stem"),
        f"第 {number} 题 stem",
        maximum=STEM_LENGTH_LIMITS[question_type],
    )
    if question_type == "fill_blank":
        blank_count = stem.count("[[BLANK]]")
        if blank_count != 2 and not allow_invalid_fill_blank_markers:
            raise ExamBlueprintError(f"第 {number} 题必须且只能包含两个 [[BLANK]]。")
    elif schema_version == 2 and "[[BLANK]]" in stem:
        raise ExamBlueprintError(f"第 {number} 题不是填空题，题干不得保留 [[BLANK]]。")
    options = (
        _parse_options(
            value.get("options"),
            number,
            allow_duplicates=allow_duplicate_options,
        )
        if question_type == "single_choice"
        else ()
    )
    if question_type != "single_choice" and value.get("options") not in (None, []):
        raise ExamBlueprintError(f"第 {number} 题不是选择题，不应包含 options。")
    answer = _plain_text(value.get("answer"), f"第 {number} 题 answer", maximum=1200)
    if question_type == "single_choice":
        answer = answer.strip().upper().rstrip(".、")
        if answer not in {"A", "B", "C", "D"}:
            raise ExamBlueprintError(f"第 {number} 题 answer 必须是 A、B、C 或 D。")
    analysis = _plain_text(value.get("analysis"), f"第 {number} 题 analysis", maximum=4000)
    rubric = _parse_rubric(value.get("rubric"), score, number)
    units = ()
    diagram = ()
    if schema_version == 2:
        raw_units = value.get("fill_units")
        if not isinstance(raw_units, list) or len(raw_units) > 2:
            raise ExamBlueprintError(f"第 {number} 题 fill_units 必须是最多两项的单位数组。")
        if question_type != "fill_blank":
            # This field has no meaning outside fill questions. Validate its
            # wire shape, then discard redundant metadata without changing any
            # question content or making another model request.
            for unit in raw_units:
                _plain_text(unit, "非填空题冗余单位", maximum=24)
            raw_units = []
        elif len(raw_units) != 2:
            raise ExamBlueprintError(f"第 {number} 题 fill_units 必须按两空给出两个单位。")
        units = tuple(_plain_text(unit, "填空单位", maximum=24) for unit in raw_units)
        if any(not re.fullmatch(r"[A-Za-zμµΩ°℃·⋅*/^().\d+−⁻²³\s-]+|无量纲", unit) for unit in units):
            raise ExamBlueprintError(f"第 {number} 题单位须使用标准单位符号；无量纲量写“无量纲”。")
        if question_type == "fill_blank":
            try:
                answer = _normalize_fill_answer(answer, number)
            except ExamBlueprintError as exc:
                if not allow_invalid_fill_answers or '分母不能为零' in str(exc):
                    raise
            try:
                stem = _normalize_blank_units(stem, units, number)
            except ExamBlueprintError:
                if not allow_invalid_fill_blank_markers:
                    raise
        diagram = validate_diagram(value.get("diagram"), _plain_text, ExamBlueprintError)
        if re.search(r"如图|图示|见图", stem) and not diagram and not allow_missing_diagrams:
            raise ExamBlueprintError(f"第 {number} 题提及题图但未提供diagram。")
    return ExamQuestion(
        number=number,
        question_type=question_type,
        score=score,
        title=title,
        stem=stem,
        options=options,
        answer=answer,
        analysis=analysis,
        rubric=rubric,
        chapter=_optional_text(value.get("chapter"), f"第 {number} 题 chapter", maximum=100),
        difficulty=_optional_text(value.get("difficulty"), f"第 {number} 题 difficulty", maximum=30),
        fill_units=units,
        diagram=diagram,
    )


def _check_duplicate_questions(questions: tuple[ExamQuestion, ...]) -> None:
    seen: dict[str, int] = {}
    for question in questions:
        normalized = _DUPLICATE_NORMALIZE_RE.sub("", question.stem.lower())
        if len(normalized) < 8:
            raise ExamBlueprintError(f"第 {question.number} 题题干过短，无法可靠查重。")
        previous = seen.get(normalized)
        if previous is not None:
            raise ExamBlueprintError(f"第 {previous} 题与第 {question.number} 题题干重复。")
        current_grams = {normalized[index:index + 3] for index in range(len(normalized) - 2)}
        for other_text, other_number in seen.items():
            other_grams = {
                other_text[index:index + 3] for index in range(len(other_text) - 2)
            }
            union = current_grams | other_grams
            similarity = len(current_grams & other_grams) / len(union) if union else 0.0
            if similarity >= 0.82:
                raise ExamBlueprintError(
                    f"第 {other_number} 题与第 {question.number} 题题干疑似重复。"
                )
        seen[normalized] = question.number


def _check_layout_budget(questions: tuple[ExamQuestion, ...]) -> None:
    choices = tuple(item for item in questions if item.question_type == "single_choice")
    fills = tuple(item for item in questions if item.question_type == "fill_blank")
    calculations = tuple(item for item in questions if item.question_type == "calculation")
    choice_units = sum(
        len(item.stem) + sum(len(option) for option in item.options)
        for item in choices
    )
    if choice_units > CHOICE_LAYOUT_BUDGET:
        raise ExamBlueprintError(
            f"选择题总文本超出三页试卷版面预算（{choice_units} > "
            f"{CHOICE_LAYOUT_BUDGET}）。"
        )
    fill_units = sum(len(item.stem) for item in fills)
    if fill_units > FILL_LAYOUT_BUDGET:
        raise ExamBlueprintError(
            f"填空题总文本超出三页试卷版面预算（{fill_units} > "
            f"{FILL_LAYOUT_BUDGET}）。"
        )
    if fill_units + len(calculations[0].stem) > PAGE_TWO_LEFT_LAYOUT_BUDGET:
        raise ExamBlueprintError("第二页左栏题干超出版面预算，请精简填空题或第三大题。")
    if len(calculations[2].stem) + len(calculations[3].stem) > PAGE_THREE_LEFT_LAYOUT_BUDGET:
        raise ExamBlueprintError("第三页左栏题干超出版面预算，请精简第五、六大题。")


def _contains_makeup(value: str) -> bool:
    return bool(_MAKEUP_RE.search(value or ""))


def _validate_title_exam_type(title: str, exam_type: str) -> None:
    is_makeup = _contains_makeup(exam_type)
    title_has_makeup = _contains_makeup(title)
    if is_makeup and not title_has_makeup:
        raise ExamBlueprintError("补考试卷的 title 必须含“补考”。")
    if not is_makeup and title_has_makeup:
        raise ExamBlueprintError("非补考试卷的 title 不得含“补考”。")


def _check_course_topic_policy(
    course: str,
    questions: tuple[ExamQuestion, ...],
) -> None:
    normalized_course = re.sub(r"\s+", "", course)
    if not _COURSE_WITHOUT_RELATIVITY_RE.search(normalized_course):
        return
    for question in questions:
        fields = (
            ("stem", question.stem),
            ("title", question.title),
            ("options", " ".join(question.options)),
            ("answer", question.answer),
            ("analysis", question.analysis),
            ("chapter", question.chapter),
            ("rubric", " ".join(item.criterion for item in question.rubric)),
        )
        for field, value in fields:
            if _RELATIVITY_TOPIC_RE.search(value):
                raise ExamBlueprintError(
                    f"大学物理1/A不涉及相对论；第 {question.number} 题 {field} "
                    "含有明确的相对论主题。"
                )


def _parse_exam_blueprint_data(
    data: dict,
    *,
    allow_duplicate_options: bool = False,
    allow_invalid_fill_blank_markers: bool = False,
    allow_missing_diagrams: bool = False,
    allow_invalid_fill_answers: bool = False,
    question_type_repairs: tuple[QuestionTypeRepairSpec, ...] = (),
) -> ExamBlueprint:
    _require_exact_keys(data, _TOP_LEVEL_KEYS, "结构化命题 JSON")
    if data.get("schema_version") not in (1, SCHEMA_VERSION):
        raise ExamBlueprintError(f"schema_version 必须为 {SCHEMA_VERSION}。")
    kind = str(data.get("kind") or "").strip().lower()
    summary = _plain_text(data.get("summary"), "summary", maximum=800)
    if kind == "message":
        if (
            any(data.get(field) not in (None, "") for field in (
                "title", "course", "academic_year", "term", "exam_type", "exam_date"
            ))
            or data.get("duration_minutes") != 0
            or data.get("total_score") != 0
            or data.get("questions") != []
        ):
            raise ExamBlueprintError("message 类型不得携带试卷元数据、题目或分值。")
        return ExamBlueprint(kind=kind, summary=summary, schema_version=data["schema_version"])
    if kind != "exam":
        raise ExamBlueprintError("kind 必须是 exam 或 message。")

    raw_questions = data.get("questions")
    if not isinstance(raw_questions, list) or len(raw_questions) != 20:
        raise ExamBlueprintError("标准试卷必须包含 20 题：10 道单选、5 道双空填空、5 道计算。")
    expected_types = (
        ["single_choice"] * STANDARD_COUNTS["single_choice"]
        + ["fill_blank"] * STANDARD_COUNTS["fill_blank"]
        + ["calculation"] * STANDARD_COUNTS["calculation"]
    )
    type_specs = {spec.number: spec for spec in question_type_repairs}
    questions = tuple(
        # These projections are only for preflight validation of the fixed
        # slots. They are never returned as a successfully repaired exam.
        replace(type_specs[number].original_question,
                question_type=type_specs[number].expected_type,
                score=type_specs[number].expected_score,
                title=type_specs[number].expected_title)
        if number in type_specs else _parse_question(
            value,
            number,
            expected_types[number - 1],
            allow_duplicate_options=allow_duplicate_options,
            allow_invalid_fill_blank_markers=allow_invalid_fill_blank_markers,
            schema_version=data["schema_version"],
            allow_missing_diagrams=allow_missing_diagrams,
            allow_invalid_fill_answers=allow_invalid_fill_answers,
        )
        for number, value in enumerate(raw_questions, 1)
    )
    _check_layout_budget(questions)
    if not allow_missing_diagrams and data["schema_version"] == 2 and sum(bool(q.diagram) for q in questions if q.question_type == "calculation") < 2:
        raise ExamBlueprintError("整卷至少两道计算题须提供与题意一致的diagram题图。")
    if not allow_missing_diagrams and data['schema_version'] == 2 and sum(bool(q.diagram) for q in questions if q.question_type == 'single_choice') < 2:
        raise ExamBlueprintError('至少两道选择题须提供与题意一致的diagram题图。')
    _check_duplicate_questions(questions)
    total_score = _positive_integer(data.get("total_score"), "total_score", maximum=300)
    if total_score != 100 or sum(question.score for question in questions) != total_score:
        raise ExamBlueprintError("标准试卷总分必须为 100 分，且各题分值之和必须等于总分。")
    duration = _positive_integer(
        data.get("duration_minutes", 120), "duration_minutes", maximum=360
    )
    title = _plain_text(data.get("title"), "title", maximum=120)
    course = _plain_text(data.get("course"), "course", maximum=60)
    exam_type = _plain_text(data.get("exam_type"), "exam_type", maximum=40)
    _validate_title_exam_type(title, exam_type)
    _check_course_topic_policy(course, questions)
    return ExamBlueprint(
        kind=kind,
        summary=summary,
        title=title,
        course=course,
        academic_year=_plain_text(data.get("academic_year"), "academic_year", maximum=40),
        term=_plain_text(data.get("term"), "term", maximum=40),
        exam_type=exam_type,
        exam_date=_optional_text(data.get("exam_date"), "exam_date", maximum=40),
        duration_minutes=duration,
        total_score=total_score,
        questions=questions,
        schema_version=data["schema_version"],
    )


def parse_exam_blueprint(text: str) -> ExamBlueprint:
    return _parse_exam_blueprint_data(_parse_json(text))


def _choice_option_repair_specs_from_validated(
    data: dict,
    blueprint: ExamBlueprint,
) -> tuple[ChoiceOptionRepairSpec, ...]:
    raw_questions = data["questions"]
    specs: list[ChoiceOptionRepairSpec] = []
    for question in blueprint.questions:
        if question.question_type != "single_choice":
            continue
        groups = _duplicate_option_groups(question.options)
        if not groups:
            continue
        correct_index = ord(question.answer) - ord("A")
        keeper_indices: list[int] = []
        editable_indices: list[int] = []
        for group in groups:
            keeper = correct_index if correct_index in group else group[0]
            keeper_indices.append(keeper)
            editable_indices.extend(index for index in group if index != keeper)
        editable = frozenset(editable_indices)
        # Keep the validated source spelling byte-for-byte. Repair responses must
        # echo locked options exactly, including otherwise harmless whitespace.
        raw_option_list = raw_questions[question.number - 1]["options"]
        raw_options = (
            raw_option_list[0],
            raw_option_list[1],
            raw_option_list[2],
            raw_option_list[3],
        )
        specs.append(ChoiceOptionRepairSpec(
            number=question.number,
            stem=question.stem,
            options=raw_options,
            answer=question.answer,
            analysis=question.analysis,
            editable_labels=tuple(chr(ord("A") + index) for index in sorted(editable)),
            keeper_labels=tuple(chr(ord("A") + index) for index in keeper_indices),
            locked_labels=tuple(
                chr(ord("A") + index) for index in range(4) if index not in editable
            ),
        ))
    return tuple(specs)


def choice_option_repair_specs(raw: str) -> tuple[ChoiceOptionRepairSpec, ...]:
    """Return repair bounds only after every non-duplicate check succeeds."""
    data = _parse_json(raw)
    blueprint = _parse_exam_blueprint_data(data, allow_duplicate_options=True)
    if blueprint.kind != "exam":
        return ()
    return _choice_option_repair_specs_from_validated(data, blueprint)


def _question_type_repair_specs(data: dict) -> tuple[QuestionTypeRepairSpec, ...]:
    """Admit at most two known, otherwise well-formed schema-2 type errors."""
    if data.get("schema_version") != 2 or data.get("kind") != "exam":
        return ()
    raw_questions = data.get("questions")
    if not isinstance(raw_questions, list) or len(raw_questions) != 20:
        return ()  # The ordinary parser reports the structural error.
    specs = []
    for number, value in enumerate(raw_questions, 1):
        if not isinstance(value, dict):
            continue
        expected_type = "single_choice" if number <= 10 else "fill_blank" if number <= 15 else "calculation"
        actual_type = str(value.get("type") or "").strip().lower()
        if actual_type == expected_type:
            continue
        if actual_type not in QUESTION_TYPES:
            raise ExamBlueprintError(f"第 {number} 题含有未知题型，不可局部替换。")
        if len(specs) >= 2:
            raise ExamBlueprintError("题型错位超过两题，不能进行定点局部修复。")
        parse_options = dict(schema_version=2, allow_duplicate_options=True,
                             allow_invalid_fill_blank_markers=True,
                             allow_invalid_fill_answers=True, allow_missing_diagrams=True)
        try:
            original = _parse_question(value, number, actual_type, **parse_options)
        except ExamBlueprintError:
            # A type tag alone may be wrong while every field already follows
            # its expected slot. Still request the same explicit replacement;
            # never silently relabel a genuine fill question as a calculation.
            candidate = {**value, "type": expected_type}
            original = _parse_question(candidate, number, expected_type, **parse_options)
            original = replace(original, question_type=actual_type)
        expected_title = ""
        if expected_type == "calculation":
            expected_title = original.title or "计算题"
        specs.append(QuestionTypeRepairSpec(
            number=number, original_question=original, expected_type=expected_type,
            expected_score=STANDARD_SCORES[expected_type], expected_title=expected_title,
            course=_plain_text(data.get("course"), "course", maximum=60),
            require_diagram=expected_type in ("single_choice", "calculation") or bool(original.diagram),
        ))
    return tuple(specs)


def targeted_exam_repair_plan(raw: str) -> TargetedExamRepairPlan:
    """Authorize supported local repairs after all unrelated checks pass.

    Duplicate options, blank markers, missing figures and fill-answer format
    may be repaired; all unrelated validation stays strict.
    """
    data = _parse_json(raw)
    type_repairs = _question_type_repair_specs(data)
    if type_repairs:
        _check_course_topic_policy(type_repairs[0].course, tuple(spec.original_question for spec in type_repairs))
    blueprint = _parse_exam_blueprint_data(
        data,
        allow_duplicate_options=True,
        allow_invalid_fill_blank_markers=True,
        allow_missing_diagrams=True,
        allow_invalid_fill_answers=True,
        question_type_repairs=type_repairs,
    )
    if blueprint.kind != "exam":
        raise ExamBlueprintError("当前结构不是可局部修复的整卷试题。")

    replacement_numbers = {spec.number for spec in type_repairs}
    fixed_questions = tuple(q for q in blueprint.questions if q.number not in replacement_numbers)
    fixed_blueprint = replace(blueprint, questions=fixed_questions)
    choice_repairs = _choice_option_repair_specs_from_validated(data, fixed_blueprint)
    fill_stem_repairs = tuple(
        FillBlankStemRepairSpec(
            number=question.number,
            stem=question.stem,
            answer=question.answer,
            analysis=question.analysis,
            chapter=question.chapter,
            difficulty=question.difficulty,
            fill_units=question.fill_units,
        )
        for question in fixed_questions
        if question.question_type == "fill_blank"
        and _fill_stem_needs_repair(question)
    )
    diagrams = []
    if blueprint.schema_version == 2:
        diagrams = [q for q in fixed_questions if not q.diagram and re.search(r"如图|图示|见图", q.stem)]
        calculation_count = sum(bool(q.diagram) or q in diagrams for q in fixed_questions if q.question_type == "calculation") + sum(spec.require_diagram for spec in type_repairs if spec.expected_type == "calculation")
        candidates = sorted((q for q in fixed_questions if q.question_type == "calculation" and not q.diagram and q not in diagrams), key=lambda q: (q.number not in (17, 20), q.number))
        diagrams.extend(candidates[:max(0, 2 - calculation_count)])
        choice_count = sum(bool(q.diagram) or q in diagrams for q in fixed_questions if q.question_type == 'single_choice') + sum(spec.require_diagram for spec in type_repairs if spec.expected_type == 'single_choice')
        geometry = re.compile(r'受力|振子|弹簧|光路|折射|双缝|极板|导线|线圈')
        preferred = re.compile(r'受力|振子|弹簧|波|光路|折射|干涉|双缝|电荷|电场|磁场|导线|线圈|电容|热力|气体|位移')
        choices = [q for q in fixed_questions if q.question_type == 'single_choice' and not q.diagram and q not in diagrams]
        for _ in range(max(0, 2 - choice_count)):
            occupied = {q.number <= 5 for q in blueprint.questions if q.question_type == 'single_choice' and (q.diagram or q in diagrams)}
            choices.sort(key=lambda q: ((q.number <= 5) in occupied, not bool(geometry.search(q.stem)), not bool(preferred.search(q.stem)), q.number))
            if choices:
                diagrams.append(choices.pop(0))
    answer_repairs = []
    for question in fixed_questions:
        if blueprint.schema_version == 2 and question.question_type == 'fill_blank':
            try:
                _normalize_fill_answer(question.answer, question.number)
            except ExamBlueprintError:
                answer_repairs.append(question)
    if not choice_repairs and not fill_stem_repairs and not diagrams and not answer_repairs and not type_repairs:
        raise ExamBlueprintError("原始试卷不存在可局部修复的重复选项或填空题占位符错误。")
    return TargetedExamRepairPlan(
        choice_repairs=choice_repairs,
        fill_stem_repairs=fill_stem_repairs,
        diagram_repairs=tuple(diagrams),
        fill_answer_repairs=tuple(answer_repairs),
        question_type_repairs=type_repairs,
    )


def _fill_stem_needs_repair(question: ExamQuestion) -> bool:
    if question.stem.count('[[BLANK]]') != 2:
        return True
    if question.fill_units:
        try:
            _normalize_blank_units(question.stem, question.fill_units, question.number)
        except ExamBlueprintError:
            return True
    return False


def apply_choice_option_repairs(raw: str, repair_json: str) -> ExamBlueprint:
    """Apply a complete, options-only repair and revalidate the entire exam."""
    original_data = _parse_json(raw)
    specs = choice_option_repair_specs(raw)
    if not specs:
        raise ExamBlueprintError("原始试卷不存在可局部修复的重复选择题选项。")

    payload = _parse_json(repair_json)
    _require_exact_keys(payload, _OPTION_REPAIR_KEYS, "选项修复 JSON")
    repairs = payload.get("repairs")
    if not isinstance(repairs, list):
        raise ExamBlueprintError("选项修复 JSON 的 repairs 必须是数组。")

    expected = {spec.number: spec for spec in specs}
    submitted: dict[int, list[str]] = {}
    for index, item in enumerate(repairs, 1):
        if not isinstance(item, dict):
            raise ExamBlueprintError(f"选项修复 repairs[{index}] 必须是对象。")
        _require_exact_keys(item, _OPTION_REPAIR_ITEM_KEYS, f"选项修复 repairs[{index}]")
        number = _positive_integer(
            item.get("number"), f"选项修复 repairs[{index}].number", maximum=20
        )
        if number in submitted:
            raise ExamBlueprintError(f"选项修复重复提交第 {number} 题。")
        if number not in expected:
            raise ExamBlueprintError(f"选项修复包含未授权的第 {number} 题。")
        options = item.get("options")
        if not isinstance(options, list) or len(options) != 4:
            raise ExamBlueprintError(f"第 {number} 题修复必须恰有 A、B、C、D 四个选项。")
        for option_index, option in enumerate(options):
            _plain_text(
                option,
                f"第 {number} 题修复选项 {chr(ord('A') + option_index)}",
                maximum=OPTION_LENGTH_LIMIT,
            )
        submitted[number] = options

    missing = sorted(set(expected) - set(submitted))
    if missing:
        raise ExamBlueprintError(
            "选项修复未覆盖全部重复题：" + "、".join(f"第 {number} 题" for number in missing)
        )

    repaired_data = copy.deepcopy(original_data)
    for number, options in submitted.items():
        spec = expected[number]
        restored_options = list(spec.options)
        for label in spec.editable_labels:
            option_index = ord(label) - ord("A")
            restored_options[option_index] = options[option_index]
        # The model returns all four options for schema compatibility, but the
        # server authorizes only editable_labels. Ignore any attempted changes
        # to locked/correct options and restore them byte-for-byte from source.
        repaired_data["questions"][number - 1]["options"] = restored_options

    return parse_exam_blueprint(
        json.dumps(repaired_data, ensure_ascii=False, separators=(",", ":"))
    )


def apply_targeted_exam_repairs(raw: str, repair_json: str) -> ExamBlueprint:
    """Apply exactly one authorized batch of option/stem repairs and revalidate."""
    original_data = _parse_json(raw)
    plan = targeted_exam_repair_plan(raw)
    payload = _parse_json(repair_json)
    keys = _TARGETED_REPAIR_KEYS | ({"diagram_repairs"} if plan.diagram_repairs else set())
    if plan.fill_answer_repairs:
        keys = keys | {"fill_answer_repairs"}
    if plan.question_type_repairs:
        keys = keys | {"question_type_repairs"}
    _require_exact_keys(payload, keys, "局部修复 JSON")

    raw_choice_repairs = payload.get("choice_repairs")
    raw_fill_repairs = payload.get("fill_stem_repairs")
    if not isinstance(raw_choice_repairs, list):
        raise ExamBlueprintError("局部修复 JSON 的 choice_repairs 必须是数组。")
    if not isinstance(raw_fill_repairs, list):
        raise ExamBlueprintError("局部修复 JSON 的 fill_stem_repairs 必须是数组。")

    expected_choices = {spec.number: spec for spec in plan.choice_repairs}
    submitted_choices: dict[int, list[str]] = {}
    for index, item in enumerate(raw_choice_repairs, 1):
        if not isinstance(item, dict):
            raise ExamBlueprintError(f"局部修复 choice_repairs[{index}] 必须是对象。")
        _require_exact_keys(
            item,
            _TARGETED_CHOICE_REPAIR_ITEM_KEYS,
            f"局部修复 choice_repairs[{index}]",
        )
        number = _positive_integer(
            item.get("number"),
            f"局部修复 choice_repairs[{index}].number",
            maximum=20,
        )
        if number in submitted_choices:
            raise ExamBlueprintError(f"局部修复重复提交第 {number} 题选项。")
        if number not in expected_choices:
            raise ExamBlueprintError(f"局部修复包含未授权的第 {number} 题选项。")
        options = item.get("options")
        if not isinstance(options, list) or len(options) != 4:
            raise ExamBlueprintError(f"第 {number} 题修复必须恰有 A、B、C、D 四个选项。")
        for option_index, option in enumerate(options):
            _plain_text(
                option,
                f"第 {number} 题修复选项 {chr(ord('A') + option_index)}",
                maximum=OPTION_LENGTH_LIMIT,
            )
        submitted_choices[number] = options

    missing_choices = sorted(set(expected_choices) - set(submitted_choices))
    if missing_choices:
        raise ExamBlueprintError(
            "局部修复未覆盖全部重复选项题："
            + "、".join(f"第 {number} 题" for number in missing_choices)
        )

    expected_fills = {spec.number: spec for spec in plan.fill_stem_repairs}
    submitted_fills: dict[int, str] = {}
    for index, item in enumerate(raw_fill_repairs, 1):
        if not isinstance(item, dict):
            raise ExamBlueprintError(f"局部修复 fill_stem_repairs[{index}] 必须是对象。")
        _require_exact_keys(
            item,
            _TARGETED_FILL_REPAIR_ITEM_KEYS,
            f"局部修复 fill_stem_repairs[{index}]",
        )
        number = _positive_integer(
            item.get("number"),
            f"局部修复 fill_stem_repairs[{index}].number",
            maximum=20,
        )
        if number in submitted_fills:
            raise ExamBlueprintError(f"局部修复重复提交第 {number} 题填空题题干。")
        if number not in expected_fills:
            raise ExamBlueprintError(f"局部修复包含未授权的第 {number} 题填空题题干。")
        stem = _plain_text(
            item.get("stem"),
            f"第 {number} 题修复 stem",
            maximum=STEM_LENGTH_LIMITS["fill_blank"],
        )
        if stem.count("[[BLANK]]") != 2:
            raise ExamBlueprintError(f"第 {number} 题修复 stem 必须且只能包含两个 [[BLANK]]。")
        submitted_fills[number] = stem

    missing_fills = sorted(set(expected_fills) - set(submitted_fills))
    if missing_fills:
        raise ExamBlueprintError(
            "局部修复未覆盖全部填空题题干："
            + "、".join(f"第 {number} 题" for number in missing_fills)
        )

    repaired_data = copy.deepcopy(original_data)
    if plan.question_type_repairs:
        replacements = payload.get("question_type_repairs")
        if not isinstance(replacements, list):
            raise ExamBlueprintError("question_type_repairs 必须是数组。")
        expected_types = {spec.number: spec for spec in plan.question_type_repairs}
        submitted_types = set()
        for item in replacements:
            if not isinstance(item, dict):
                raise ExamBlueprintError("题型修复项必须是完整题目对象。")
            _require_exact_keys(item, _QUESTION_KEYS, "题型修复")
            number = _positive_integer(item.get("number"), "题型修复题号", maximum=20)
            if number not in expected_types or number in submitted_types:
                raise ExamBlueprintError("题型修复包含未授权或重复题号。")
            spec = expected_types[number]
            for key, fixed in (("type", spec.expected_type), ("score", spec.expected_score),
                               ("title", spec.expected_title),
                               ("chapter", spec.original_question.chapter),
                               ("difficulty", spec.original_question.difficulty)):
                if item[key] != fixed:
                    raise ExamBlueprintError(f"第 {number} 题题型修复不得改动固定字段 {key}。")
            parsed = _parse_question(item, number, spec.expected_type, schema_version=2)
            if spec.expected_type == "calculation" and len(parsed.rubric) < 2:
                raise ExamBlueprintError(f"第 {number} 题计算题修复须至少给出两个独立评分步骤。")
            if spec.require_diagram and not parsed.diagram:
                raise ExamBlueprintError(f"第 {number} 题题型修复必须提供与题意一致的diagram。")
            if spec.expected_type != "fill_blank" and item["fill_units"]:
                raise ExamBlueprintError(f"第 {number} 题题型修复的非填空题 fill_units 必须为空。")
            repaired_data["questions"][number - 1] = copy.deepcopy(item)
            submitted_types.add(number)
        if submitted_types != set(expected_types):
            raise ExamBlueprintError("题型修复未覆盖全部指定题号。")
    if plan.fill_answer_repairs:
        raw_answers = payload.get('fill_answer_repairs')
        if not isinstance(raw_answers, list):
            raise ExamBlueprintError('fill_answer_repairs 必须是数组。')
        expected_answers = {q.number for q in plan.fill_answer_repairs}
        submitted_answers = set()
        for item in raw_answers:
            if not isinstance(item, dict):
                raise ExamBlueprintError('填空答案修复项必须是对象。')
            _require_exact_keys(item, frozenset({'number', 'answers'}), '填空答案修复')
            number = _positive_integer(item['number'], '填空答案修复题号', maximum=20)
            if number not in expected_answers or number in submitted_answers:
                raise ExamBlueprintError('填空答案修复包含未授权或重复题号。')
            answers = item['answers']
            if not isinstance(answers, list) or len(answers) != 2:
                raise ExamBlueprintError('填空答案修复必须给出两个答案。')
            joined = '；'.join(_plain_text(a, '填空答案修复', maximum=120) for a in answers)
            repaired_data['questions'][number - 1]['answer'] = _normalize_fill_answer(joined, number)
            submitted_answers.add(number)
        if submitted_answers != expected_answers:
            raise ExamBlueprintError('填空答案修复未覆盖全部题号。')
    if plan.diagram_repairs:
        raw_diagrams = payload.get("diagram_repairs")
        if not isinstance(raw_diagrams, list):
            raise ExamBlueprintError("局部修复 diagram_repairs 必须是数组。")
        expected_diagrams = {q.number for q in plan.diagram_repairs}
        submitted_diagrams = set()
        for item in raw_diagrams:
            if not isinstance(item, dict):
                raise ExamBlueprintError("题图修复项必须是对象。")
            _require_exact_keys(item, frozenset({"number", "diagram"}), "题图修复")
            number = _positive_integer(item['number'], "题图修复题号", maximum=20)
            if number not in expected_diagrams or number in submitted_diagrams:
                raise ExamBlueprintError("题图修复包含未授权或重复题号。")
            diagram = validate_diagram(item['diagram'], _plain_text, ExamBlueprintError)
            if not diagram:
                raise ExamBlueprintError(f"第 {number} 题修复必须提供非空diagram。")
            repaired_data['questions'][number - 1]['diagram'] = list(diagram)
            submitted_diagrams.add(number)
        if submitted_diagrams != expected_diagrams:
            raise ExamBlueprintError("题图修复未覆盖全部缺图题。")
    for number, options in submitted_choices.items():
        spec = expected_choices[number]
        restored_options = list(spec.options)
        for label in spec.editable_labels:
            option_index = ord(label) - ord("A")
            restored_options[option_index] = options[option_index]
        repaired_data["questions"][number - 1]["options"] = restored_options
    for number, stem in submitted_fills.items():
        repaired_data["questions"][number - 1]["stem"] = stem

    return parse_exam_blueprint(
        json.dumps(repaired_data, ensure_ascii=False, separators=(",", ":"))
    )


def blueprint_to_dict(blueprint: ExamBlueprint) -> dict:
    result = {
        "schema_version": blueprint.schema_version,
        "kind": blueprint.kind,
        "summary": blueprint.summary,
        "title": blueprint.title,
        "course": blueprint.course,
        "academic_year": blueprint.academic_year,
        "term": blueprint.term,
        "exam_type": blueprint.exam_type,
        "exam_date": blueprint.exam_date,
        "duration_minutes": blueprint.duration_minutes,
        "total_score": blueprint.total_score,
        "questions": [],
    }
    if blueprint.kind != "exam":
        return result
    result.update({
        "title": blueprint.title,
        "course": blueprint.course,
        "academic_year": blueprint.academic_year,
        "term": blueprint.term,
        "exam_type": blueprint.exam_type,
        "exam_date": blueprint.exam_date,
        "duration_minutes": blueprint.duration_minutes,
        "total_score": blueprint.total_score,
        "questions": [
            {
                "number": item.number,
                "type": item.question_type,
                "score": item.score,
                "title": item.title,
                "stem": item.stem,
                "options": list(item.options),
                "answer": item.answer,
                "analysis": item.analysis,
                "rubric": [
                    {"points": rubric.points, "criterion": rubric.criterion}
                    for rubric in item.rubric
                ],
                "chapter": item.chapter,
                "difficulty": item.difficulty,
                **({"fill_units": list(item.fill_units), "diagram": list(item.diagram)} if blueprint.schema_version == 2 else {}),
            }
            for item in blueprint.questions
        ],
    })
    return result


def canonical_blueprint_json(blueprint: ExamBlueprint) -> str:
    return json.dumps(blueprint_to_dict(blueprint), ensure_ascii=False, separators=(",", ":"))


_TEX_ESCAPE: Final = {
    "\\": r"\textbackslash{}",
    "{": r"\{",
    "}": r"\}",
    "$": r"\$",
    "&": r"\&",
    "#": r"\#",
    "%": r"\%",
    "_": r"\_",
    "^": r"\^{}",
    "~": r"\~{}",
}

_INLINE_PHYSICS_FORMULA_RE: Final = re.compile(
    r"(?<![A-Za-z0-9\\])(?:\\[A-Za-z]+|[A-Za-z0-9α-ωΑ-Ω√∞(+−-])"
    r"[A-Za-z0-9α-ωΑ-Ω₀₁₂₃₄₅₆₇₈₉⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻\\{}\[\]_^+−\-*/().= ×÷±∞√·⋅]{0,239}"
    r"(?=[^A-Za-z0-9α-ωΑ-Ω₀-₉⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻\\{}\[\]_^+−\-*/().= ×÷±∞√·⋅]|$)"
)
_ALLOWED_PHYSICS_COMMANDS: Final = frozenset({
    "mu", "epsilon", "varepsilon", "lambda", "theta", "omega", "alpha",
    "beta", "gamma", "delta", "eta", "zeta", "iota", "kappa", "nu",
    "xi", "pi", "rho", "sigma", "tau", "upsilon", "phi", "varphi",
    "chi", "psi", "Gamma", "Delta", "Theta", "Lambda", "Xi", "Pi",
    "Sigma", "Upsilon", "Phi", "Psi", "Omega",
})
_GREEK_CHAR_TEX: Final = str.maketrans({
    "α": r"\alpha ", "β": r"\beta ", "γ": r"\gamma ", "δ": r"\delta ",
    "ε": r"\epsilon ", "ζ": r"\zeta ", "η": r"\eta ", "θ": r"\theta ",
    "ι": r"\iota ", "κ": r"\kappa ", "λ": r"\lambda ", "μ": r"\mu ",
    "ν": r"\nu ", "ξ": r"\xi ", "ο": "o", "π": r"\pi ",
    "ρ": r"\rho ", "σ": r"\sigma ", "τ": r"\tau ", "υ": r"\upsilon ",
    "φ": r"\phi ", "χ": r"\chi ", "ψ": r"\psi ", "ω": r"\omega ",
    "Γ": r"\Gamma ", "Δ": r"\Delta ", "Θ": r"\Theta ", "Λ": r"\Lambda ",
    "Ξ": r"\Xi ", "Π": r"\Pi ", "Σ": r"\Sigma ", "Υ": r"\Upsilon ",
    "Φ": r"\Phi ", "Ψ": r"\Psi ", "Ω": r"\Omega ",
})
_UNICODE_SUBSCRIPT_DIGITS: Final = str.maketrans("₀₁₂₃₄₅₆₇₈₉", "0123456789")
_UNICODE_SUPERSCRIPT_DIGITS: Final = str.maketrans("⁰¹²³⁴⁵⁶⁷⁸⁹", "0123456789")


def _balanced_formula_groups(value: str) -> bool:
    stack: list[str] = []
    for char in value:
        if char in '([{':
            stack.append(char)
        elif char in ')]}':
            if not stack or stack.pop() != {')': '(', ']': '[', '}': '{'}[char]:
                return False
    return not stack


def _physics_roots_tex(value: str) -> str | None:
    """Convert linear roots without guessing an unbalanced radicand."""
    root = re.compile(r'(?<![A-Za-z\\])sqrt\s*(?=\()|√\s*')
    while matches := list(root.finditer(value)):
        match = matches[-1]
        start = match.end()
        if start >= len(value):
            return None
        if value[start] in '({[':
            closing = {'(': ')', '{': '}', '[': ']'}[value[start]]
            depth, end = 1, start + 1
            while end < len(value) and depth:
                depth += (value[end] == value[start]) - (value[end] == closing)
                end += 1
            if depth or end == start + 2:
                return None
            radicand = value[start + 1:end - 1]
        else:
            atom = re.match(r'(?:\d+(?:\.\d+)?|[A-Za-zα-ωΑ-Ω])(?:[_^](?:\{[^{}]+\}|[+-]?\d+|[A-Za-zα-ωΑ-Ω]))?', value[start:])
            if atom is None:
                return None
            radicand, end = atom[0], start + atom.end()
        value = value[:match.start()] + r'\sqrt{' + radicand + '}' + value[end:]
    return value


_PHYSICS_UNIT_SYMBOLS: Final = frozenset({
    'm', 's', 'kg', 'g', 'A', 'K', 'mol', 'cd', 'rad', 'sr', 'Hz', 'N', 'Pa',
    'J', 'W', 'C', 'V', 'F', 'Ω', 'S', 'Wb', 'T', 'H', 'eV', 'L',
})
_PHYSICS_UNIT_PREFIXES: Final = ('da', 'G', 'M', 'k', 'h', 'd', 'c', 'm', 'u', 'μ', 'n', 'p')
_PHYSICS_QUANTITY_UNIT_RE: Final = re.compile(
    r'(?P<number>(?<![A-Za-z0-9_])(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)'
    r'(?P<gap>\s*)(?P<unit>[A-Za-zμΩ]+(?:\^(?:\{[+-]?\d+\}|[+-]?\d+))?'
    r'(?:[ /*·⋅()]+[A-Za-zμΩ]+(?:\^(?:\{[+-]?\d+\}|[+-]?\d+))?)*[)]*)'
    r'(?=\s*$|[=+\-])'
)


def _physics_quantity_units_tex(value: str) -> str:
    """Upright units only after a number, never in a symbolic ratio k/m."""
    def render(match: re.Match[str]) -> str:
        unit = match['unit'].strip()
        suffix = ''
        while unit.endswith(')') and not _balanced_formula_groups(unit):
            unit, suffix = unit[:-1], ')' + suffix
        symbols = re.findall(r'[A-Za-zμΩ]+', unit)
        if not match['gap'] and len(symbols) == 1 and len(symbols[0]) == 1:
            # A coefficient such as 2T may multiply a variable. Whitespace,
            # a compound unit, or an explicit symbol such as kg removes that ambiguity.
            return match[0]
        if not symbols or not all(
            symbol in _PHYSICS_UNIT_SYMBOLS or any(
                symbol.startswith(prefix) and symbol[len(prefix):] in _PHYSICS_UNIT_SYMBOLS
                for prefix in _PHYSICS_UNIT_PREFIXES
            ) for symbol in symbols
        ) or not _balanced_formula_groups(unit):
            return match[0]
        return match['number'] + r'\,\mathrm{' + unit + '}' + suffix
    return _PHYSICS_QUANTITY_UNIT_RE.sub(render, value)


def _safe_inline_physics_formula(value: str, *, force_math: bool = False) -> str | None:
    """Return a small, server-owned TeX math expression or ``None``.

    Blueprint fields are untrusted.  This deliberately accepts only ASCII
    arithmetic plus a short Greek-letter allow-list. Roots, functions and
    upright units below are generated by this renderer, never raw TeX input.
    """
    normalized = value.strip()
    if (not normalized or re.search(r'[^A-Za-z0-9α-ωΑ-Ω₀-₉⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻\\{}\[\]_^+−\-*/().= ×÷±∞√·⋅]', normalized)
            or not _balanced_formula_groups(normalized)
            or re.search(r'[_^]\s*[_^]|[_^]\s*(?:$|[)}\]])', normalized)):
        return None
    # Validate every backslash before adding any server-owned commands.
    commands = re.findall(r'\\([A-Za-z]+)', normalized)
    if (any(command.lower() != 'miu' and command not in _ALLOWED_PHYSICS_COMMANDS for command in commands)
            or '\\' in re.sub(r'\\[A-Za-z]+', '', normalized)):
        return None
    normalized = normalized.replace('−', '-')
    normalized = re.sub(r'([_^])([+-]\d+|\d{2,})', r'\1{\2}', normalized)
    normalized = re.sub(
        r"(?<![A-Za-z])([A-Za-zαβγδεζηθικλμνξοπρστυφχψωΩ])([₀₁₂₃₄₅₆₇₈₉]+)",
        lambda match: f"{match.group(1)}_{{{match.group(2).translate(_UNICODE_SUBSCRIPT_DIGITS)}}}",
        normalized,
    )
    normalized = re.sub(
        r"([A-Za-z0-9αβγδεζηθικλμνξοπρστυφχψωΩ})])([⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+)",
        lambda match: f"{match.group(1)}^{{{match.group(2).translate(_UNICODE_SUPERSCRIPT_DIGITS).replace('⁺', '+').replace('⁻', '-')}}}",
        normalized,
    )
    normalized = _physics_roots_tex(normalized)
    if normalized is None:
        return None
    if not force_math:
        normalized = _physics_quantity_units_tex(normalized)
    normalized = re.sub(
        r"([αβγδεζηθικλμνξοπρστυφχψωΩ])([0-9])",
        r"\1_{\2}",
        normalized,
    )
    normalized = normalized.translate(_GREEK_CHAR_TEX)
    normalized = normalized.translate(str.maketrans({'ς': r'\varsigma ', 'Α': 'A', 'Β': 'B',
        'Ε': 'E', 'Ζ': 'Z', 'Η': 'H', 'Ι': 'I', 'Κ': 'K', 'Μ': 'M', 'Ν': 'N',
        'Ο': 'O', 'Ρ': 'P', 'Τ': 'T', 'Χ': 'X'}))
    normalized = re.sub(r"\\miu(?![A-Za-z])", r"\\mu", normalized, flags=re.I)
    normalized = re.sub(r"(\\[A-Za-z]+)([0-9])", r"\1_{\2}", normalized)
    normalized = re.sub(
        r"([qQvVxXyYzZrRIUuEeFfpP])([0-9])",
        r"\1_{\2}",
        normalized,
    )
    normalized = re.sub(r"(?<![A-Za-z])E([kp])(?![A-Za-z])", r"E_{\1}", normalized)
    normalized = re.sub(r"\s+(?=[_^])", "", normalized)
    normalized = re.sub(r"\\([A-Za-z]+)\s+(?=[_^])", r"\\\1", normalized)
    for char, replacement in {'×': r'\times ', '÷': r'\div ', '±': r'\pm ',
                              '∞': r'\infty ', '·': r'\cdot ', '⋅': r'\cdot '}.items():
        normalized = normalized.replace(char, replacement)
    normalized = re.sub(r'(?<!\\)(sin|cos|tan|ln|log|exp)(?=\s*\()', lambda m: '\\' + m[0], normalized)
    normalized = re.sub(r'(?<![A-Za-z])([+-]?(?:\d+(?:\.\d*)?|\.\d+))[eE]([+-]?\d+)',
                        lambda m: m[1] + r'\times 10^{' + m[2] + '}', normalized)
    has_math_marker = any(mark in normalized for mark in ("=", "/", "^", "\\"))
    has_simple_subscript = re.search(r"(?<![A-Za-z])[A-Za-z]_[A-Za-z0-9{}]+", normalized)
    has_function_argument = re.fullmatch(r'[A-Za-z]\([^()]+\)', normalized)
    if not (force_math or has_math_marker or has_simple_subscript or has_function_argument):
        return None
    return normalized


def _tex_escape_text_with_physics(value: str) -> str:
    output: list[str] = []
    cursor = 0
    for match in _INLINE_PHYSICS_FORMULA_RE.finditer(value):
        raw_formula = match.group(0)
        formula_text = raw_formula.rstrip().rstrip('.')
        formula = _safe_inline_physics_formula(formula_text)
        if formula is None:
            continue
        output.append("".join(_TEX_ESCAPE.get(char, char) for char in value[cursor:match.start()]))
        output.append(r"\(" + formula + r"\)")
        output.append(raw_formula[len(formula_text):])
        cursor = match.end()
    output.append("".join(_TEX_ESCAPE.get(char, char) for char in value[cursor:]))
    return "".join(output)


def tex_escape(value: str, *, allow_blank: bool = False) -> str:
    if not allow_blank and ('；' in value or ';' in value):
        try:
            normalized = _normalize_fill_answer(value, 0)
        except ExamBlueprintError:
            pass
        else:
            return '；'.join(_fill_expression_tex(part) for part in normalized.split('；'))
    parts = value.split("[[BLANK]]") if allow_blank else [value]
    escaped = [_tex_escape_text_with_physics(part) for part in parts]
    return r"\underline{\hspace{3cm}}".join(escaped)


def _fill_expression_tex(value: str) -> str:
    """Render a validated numeric/symbolic answer entirely in math mode."""
    rendered = _safe_inline_physics_formula(value, force_math=True)
    if rendered is None:
        return ''.join(_TEX_ESCAPE.get(char, char) for char in value)
    rendered = re.sub(r'([_^])([+-]?\d+)', r'\1{\2}', rendered)
    return r'\(' + rendered + r'\)'


def _preamble(*, wide: bool) -> str:
    geometry = (
        r"\usepackage[top=1.2cm,bottom=1.2cm,left=2cm,right=2cm]{geometry}"
        "\n" r"\geometry{paperwidth=380mm,paperheight=265mm}"
        if wide
        else r"\usepackage[top=1.6cm,bottom=1.6cm,left=1.8cm,right=1.8cm]{geometry}"
    )
    return (
        "\\documentclass[12pt,onecolumn]{article}\n"
        f"{geometry}\n"
        "\\usepackage[UTF8]{ctex}\n"
        "\\usepackage{mdframed}\n"
        "\\usepackage{tabularx}\n"
        "\\usepackage{multicol}\n"
        "\\usepackage{enumitem}\n"
        "\\usepackage{tikz}\n"
        "\\usepackage{graphicx}\n"
        "\\newsavebox{\\exampagebox}\n"
        "\\pagestyle{empty}\n"
        "\\setlength{\\parindent}{0pt}\n"
        "\\setlength{\\columnsep}{1.6em}\n"
    )


def _display_exam_title(blueprint: ExamBlueprint) -> str:
    title = _MAKEUP_RE.sub("补考", blueprint.title).strip()
    prefix = []
    for value in (blueprint.academic_year, blueprint.term, blueprint.exam_type):
        value = _MAKEUP_RE.sub("补考", value).strip()
        if not value or value in title:
            continue
        if value == blueprint.exam_type:
            type_core = re.sub(r"(?:考试|试卷)$", "", value).strip()
            if type_core and type_core in title:
                continue
        prefix.append(value)
    return "".join(prefix) + title


def _page_header(blueprint: ExamBlueprint, page: int) -> str:
    return (
        "\\begin{center}\n"
        "{\\fontsize{14}{16}\\selectfont 天津仁爱学院试卷专用纸}\\\\[0.5em]\n"
        "\\begin{tabularx}{\\textwidth}{@{}lX lX lX lX lX lX r@{}}\n"
        "{\\heiti 学院} & \\hrulefill & {\\heiti 专业} & \\hrulefill & "
        "{\\heiti 班级} & \\hrulefill & {\\heiti 年级} & \\hrulefill & "
        "{\\heiti 学号} & \\hrulefill & {\\heiti 姓名} & \\hrulefill & "
        f"共 3 页　第 {page} 页 \\\\\n"
        "\\end{tabularx}\n"
        "\\end{center}\n"
    )


def _exam_title_block(blueprint: ExamBlueprint) -> str:
    title = tex_escape(_display_exam_title(blueprint))
    course = tex_escape(blueprint.course)
    exam_date = tex_escape(blueprint.exam_date) if blueprint.exam_date else "\\hspace{5em}"
    return (
        "\\begin{center}\n"
        f"{{\\heiti\\fontsize{{14}}{{16}}\\selectfont {title}}}\\\\[0.35em]\n"
        f"{{\\heiti\\fontsize{{14}}{{16}}\\selectfont 《{course}》（共 3 页）}}\\\\[0.5em]\n"
        f"{{\\heiti（考试时间：{exam_date}）}}\\\\[0.7em]\n"
        "\\end{center}\n"
    )


def _score_table() -> str:
    return (
        "\\renewcommand{\\arraystretch}{1.35}\n"
        "\\begin{center}\n"
        "\\begin{tabularx}{0.98\\linewidth}{|*{9}{>{\\centering\\arraybackslash}X|}}\n"
        "\\hline 题号 & 一 & 二 & 三 & 四 & 五 & 六 & 七 & 成绩 \\\\ \n"
        "\\hline 得分 & & & & & & & & \\\\ \n"
        "\\hline 评分人 & & & & & & & & \\\\ \n"
        "\\hline\n\\end{tabularx}\n\\end{center}\n"
    )


def _choice_column(
    questions: tuple[ExamQuestion, ...],
    *,
    start: int,
    include_heading: bool,
) -> str:
    lines = []
    if include_heading:
        lines.append(r"\textbf{一、单项选择题（每题 3 分，共 30 分）}")
    lines.append(
        rf"\begin{{enumerate}}[label=\arabic*.,start={start},leftmargin=2em,"
        r"itemsep=0pt,topsep=0.25em,parsep=0pt,partopsep=0pt]"
    )
    for index, question in enumerate(questions):
        if index:
            lines.append(r"\par\vfill")
        lines.append(f"\\item {tex_escape(question.stem)} \\hfill（　　）")
        lines.append(diagram_tikz(question_diagram(question.stem, question.diagram), tex_escape, compact=True))
        options = _option_display_values(question.options)
        lines.append(r"\begin{tabularx}{\linewidth}{@{}X X@{}}")
        lines.append(
            f"(A) {tex_escape(options[0])} & (B) {tex_escape(options[1])} \\\\"
        )
        lines.append(
            f"(C) {tex_escape(options[2])} & (D) {tex_escape(options[3])}"
        )
        lines.append(r"\end{tabularx}")
    lines.append(r"\end{enumerate}")
    return "\n".join(lines) + "\n"


def _choice_panel(content: str) -> str:
    # Stretch short columns and fit unusually long columns within the same page.
    # Measure actual TeX content, including figures and wrapped formulas.
    return (
        "\\begin{minipage}[t][19.2cm][s]{\\linewidth}\n"
        "\\vspace{0pt}\n"
        "\\setbox\\examchoicebox=\\vbox{\n"
        + content
        + "\\par}\n"
        "\\ifdim\\dimexpr\\ht\\examchoicebox+\\dp\\examchoicebox\\relax>19.2cm\n"
        "\\resizebox*{!}{19.2cm}{\\box\\examchoicebox}\n"
        "\\else\\unvbox\\examchoicebox\\fi\n"
        "\\end{minipage}\n"
    )


def _choice_section(
    questions: tuple[ExamQuestion, ...],
    *,
    first_column_prefix: str = "",
) -> str:
    midpoint = len(questions) // 2
    return (
        "{\\small\\setlength{\\tabcolsep}{3pt}\n"
        "\\newsavebox{\\examchoicebox}\n"
        "\\begin{multicols}{2}\n"
        + _choice_panel(
            first_column_prefix
            + "\\renewcommand{\\arraystretch}{1.05}\n"
            + _choice_column(questions[:midpoint], start=1, include_heading=True)
        )
        + "\\columnbreak\n"
        + _choice_panel(
            "\\renewcommand{\\arraystretch}{1.05}\n"
            + _choice_column(questions[midpoint:], start=midpoint + 1, include_heading=False)
        )
        + "\\end{multicols}\n}\n"
    )


def _fill_section(questions: tuple[ExamQuestion, ...]) -> str:
    lines = [
        r"\textbf{二、填空题（每空 2 分，共 20 分）}",
        r"\begin{enumerate}[label=\arabic*.,leftmargin=2em,itemsep=0.6em]",
    ]
    lines.extend(
        f"\\item {_fill_stem_tex(question)}" + diagram_tikz(question_diagram(question.stem, question.diagram), tex_escape)
        for question in questions
    )
    lines.append(r"\end{enumerate}")
    return "\n".join(lines) + "\n"


def _fill_stem_tex(question: ExamQuestion) -> str:
    if not question.fill_units:
        return tex_escape(question.stem, allow_blank=True)
    parts = question.stem.split("[[BLANK]]")
    result = tex_escape(parts[0])
    for unit, part in zip(question.fill_units, parts[1:], strict=True):
        result += r"\mbox{" + tex_escape("[[BLANK]]", allow_blank=True) + r"\," + _unit_tex(unit) + "}" + tex_escape(part)
    return result


def _unit_tex(unit: str) -> str:
    if unit == "无量纲":
        return "（无量纲）"
    unit = re.sub(r"[⁻²³]+", lambda m: '^' + m[0].translate(str.maketrans('⁻²³', '-23')), unit)
    unit = unit.replace("−", "-")
    unit = re.sub(r"\^([+-]?\d+)", r"^{\1}", unit)
    for char, replacement in {"μ": r"\mu ", "µ": r"\mu ", "Ω": r"\Omega ",
                              "°": r"{}^{\circ}", "℃": r"{}^{\circ}C",
                              "·": r"\cdot ", "⋅": r"\cdot ", "*": r"\cdot "}.items():
        unit = unit.replace(char, replacement)
    return r"\(\mathrm{" + unit + r"}\)"


_CALC_SECTION_NUMERALS: Final = ("三", "四", "五", "六", "七")


def _calculation_section(
    question: ExamQuestion,
    index: int,
    *,
    answer_space: str,
) -> str:
    title = tex_escape(question.title)
    return (
        "\\noindent\\begin{minipage}[t]{\\linewidth}\n"
        f"\\textbf{{{_CALC_SECTION_NUMERALS[index]}、{title}（共 10 分）}}\n"
        f"\\par\\vspace*{{0.6em}}\\noindent {tex_escape(question.stem)}\n"
        + diagram_tikz(question_diagram(question.stem, question.diagram), tex_escape)
        +
        "\\end{minipage}\n"
        f"\\par\\vspace*{{{answer_space}}}\n"
    )


def _calculation_answer_space(
    question: ExamQuestion,
    *,
    base: int,
    minimum: int,
) -> str:
    extra = max(0, len(question.stem) - 120)
    reduction = 2 * ((extra + 39) // 40)
    if question.diagram:
        reduction += 7
    return f"{max(minimum, base - reduction)}em"


def _page_frame(content: str, *, extend_to_bottom: bool = True) -> str:
    if extend_to_bottom:
        content = (
            "\\setbox\\exampagebox=\\vbox{\n"
            f"{content}\\par}}\n"
            "\\ifdim\\dimexpr\\ht\\exampagebox+\\dp\\exampagebox\\relax<20cm\n"
            "\\vbox to 20cm{\\unvbox\\exampagebox\\vfil}\n"
            "\\else\\hbox to \\linewidth{\\hfil"
            "\\resizebox*{!}{20cm}{\\box\\exampagebox}\\hfil}\\fi\n"
        )
    return (
        "\\begin{mdframed}[linewidth=2pt, linecolor=black, "
        "innerleftmargin=2pt,innerrightmargin=8pt,\n"
        "innerbottommargin=35pt]\n"
        f"{content}"
        "\\end{mdframed}\n"
    )


def render_main_tex(blueprint: ExamBlueprint) -> str:
    if blueprint.kind != "exam":
        raise ExamBlueprintError("message 类型不能生成试卷 TeX。")
    choice = tuple(item for item in blueprint.questions if item.question_type == "single_choice")
    fill = tuple(item for item in blueprint.questions if item.question_type == "fill_blank")
    calculation = tuple(item for item in blueprint.questions if item.question_type == "calculation")
    pages = [
        _page_header(blueprint, 1)
        + _page_frame(
            _choice_section(
                choice,
                first_column_prefix=_exam_title_block(blueprint) + _score_table(),
            ),
            extend_to_bottom=False,
        ),
        _page_header(blueprint, 2)
        + _page_frame(
            "\\begin{multicols}{2}\n"
            + _fill_section(fill)
            + _calculation_section(
                calculation[0],
                0,
                answer_space=_calculation_answer_space(calculation[0], base=8, minimum=8),
            )
            + "\\columnbreak\n"
            + _calculation_section(
                calculation[1],
                1,
                answer_space=_calculation_answer_space(calculation[1], base=32, minimum=20),
            )
            + "\\end{multicols}\n"
        ),
        _page_header(blueprint, 3)
        + _page_frame(
            "\\begin{multicols}{2}\n"
            + _calculation_section(
                calculation[2],
                2,
                answer_space=_calculation_answer_space(calculation[2], base=11, minimum=8),
            )
            + _calculation_section(
                calculation[3],
                3,
                answer_space=_calculation_answer_space(calculation[3], base=10, minimum=8),
            )
            + "\\columnbreak\n"
            + _calculation_section(
                calculation[4],
                4,
                answer_space=_calculation_answer_space(calculation[4], base=32, minimum=20),
            )
            + "\\end{multicols}\n"
        ),
    ]
    return _preamble(wide=True) + "\\begin{document}\n" + "\\newpage\n".join(pages) + "\\end{document}\n"


def _answer_preamble() -> str:
    """Return the server-owned preamble derived from the standard answer.tex."""
    return (
        "\\documentclass[a4paper]{ctexart}\n"
        "\\usepackage[a4paper,top=2.54cm,bottom=2.54cm]{geometry}\n"
        "\\usepackage{multirow}\n"
        "\\usepackage{diagbox}\n"
        "\\usepackage{array}\n"
        "\\usepackage{tabularx}\n"
    )


def _answer_choice_table(questions: tuple[ExamQuestion, ...]) -> str:
    numbers = " & ".join(str(index) for index in range(1, len(questions) + 1))
    answers = " & ".join(tex_escape(question.answer) for question in questions)
    columns = "|c|" + "c|" * len(questions)
    return (
        "\\begin{table}[htbp]\n"
        "\\centering\n"
        f"\\begin{{tabular}}{{{columns}}}\n"
        "\\hline\n"
        f"题号 & {numbers} \\\\ \\hline\n"
        f"选项 & {answers} \\\\ \\hline\n"
        "\\end{tabular}\n"
        "\\end{table}\n"
    )


def _answer_fill_table(questions: tuple[ExamQuestion, ...]) -> str:
    numbers = " & ".join(str(index) for index in range(1, len(questions) + 1))
    answers = " & ".join(tex_escape(question.answer) for question in questions)
    columns = "|c|" + ">{\\centering\\arraybackslash}X|" * len(questions)
    return (
        "\\begin{table}[htbp]\n"
        "\\centering\\small\n"
        f"\\begin{{tabularx}}{{0.98\\textwidth}}{{{columns}}}\n"
        "\\hline\n"
        f"题号 & {numbers} \\\\ \\hline\n"
        f"答案 & {answers} \\\\ \\hline\n"
        "\\end{tabularx}\n"
        "\\end{table}\n"
    )


def _answer_calculation_section(question: ExamQuestion, index: int) -> str:
    title = tex_escape(question.title)
    scoring_steps = "\n".join(
        f"({step}){tex_escape(item.criterion)}\\hfill({item.points}分)\\\\"
        for step, item in enumerate(question.rubric, 1)
    )
    return (
        f"\\subsection*{{{_CALC_SECTION_NUMERALS[index]}.{title}(本题10分)}}\n"
        f"\\textbf{{答案：}}{tex_escape(question.answer)}\\par\n"
        f"\\textbf{{解析：}}{tex_escape(question.analysis)}\\par\n"
        f"{scoring_steps}\n\\par\n"
    )


def render_answer_tex(blueprint: ExamBlueprint) -> str:
    if blueprint.kind != "exam":
        raise ExamBlueprintError("message 类型不能生成答案 TeX。")
    choice = tuple(
        question for question in blueprint.questions
        if question.question_type == "single_choice"
    )
    fill = tuple(
        question for question in blueprint.questions
        if question.question_type == "fill_blank"
    )
    title = tex_escape(_display_exam_title(blueprint) + "解析")
    body = [
        f"\\section*{{{title}}}\n",
        "\\subsection*{一.单选题(每题3分，共计30分)}\n",
        _answer_choice_table(choice),
        "\\subsection*{二.填空题(每空2分，共计20分)}\n",
        _answer_fill_table(fill),
    ]
    calculations = tuple(
        question for question in blueprint.questions
        if question.question_type == "calculation"
    )
    body.extend(
        _answer_calculation_section(question, index)
        for index, question in enumerate(calculations)
    )
    return (
        _answer_preamble()
        + "\\begin{document}\n"
        + "\\setlength{\\parindent}{0pt}\n"
        + "".join(body)
        + "\\end{document}\n"
    )


def render_exam_tex(blueprint: ExamBlueprint) -> tuple[str, str]:
    return render_main_tex(blueprint), render_answer_tex(blueprint)
