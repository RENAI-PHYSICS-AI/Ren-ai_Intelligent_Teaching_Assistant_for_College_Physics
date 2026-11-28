#!/usr/bin/env node

import { constants as fsConstants } from "node:fs";
import {
  access,
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, "..");
const THEME_PATH = path.join(SCRIPT_DIR, "physics_theme.css");
const EDGE_EXECUTABLE = String.raw`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`;
const DEFAULT_NODE_MODULES = path.join(
  homedir(),
  ".cache",
  "codex-runtimes",
  "codex-primary-runtime",
  "dependencies",
  "node",
  "node_modules",
);
const EXPECTED_LESSONS_PER_COURSE = 16;
const EXPECTED_SLIDES_PER_LESSON = 24;
const EXPECTED_VISUALS_PER_LESSON = 12;
const EXPECTED_VISUAL_SLIDES = Object.freeze([3, 5, 6, 8, 10, 12, 14, 15, 18, 20, 21, 23]);
const CLASS_DURATION_MINUTES = 90;
const TEACHING_HOURS_PER_LESSON = 2;
const PDF_WIDTH_PT = 960;
const PDF_HEIGHT_PT = 540;
const SLIDE_TYPES = new Set(["cover", "content", "example", "check", "summary"]);

class BuildError extends Error {
  constructor(message, details = undefined) {
    super(message);
    this.name = "BuildError";
    this.details = details;
  }
}

function usage() {
  return `
用法：
  node tools/build_physics_lessons.mjs --out <输出目录> [选项]

必需参数：
  --out <目录>          最终根目录；也可以把第一个位置参数作为输出目录

输入与输出选项：
  --course1 <JSON>      默认 tmp/lesson_data/course1_expanded.json
  --course2 <JSON>      默认 tmp/lesson_data/course2_expanded.json
  --visuals <JSON>      默认 tmp/lesson_data/visuals_original_diagrams_20261003.json
  --question-visuals <JSON> 独立无答案物理图景清单
  --qa-dir <目录>       可选；用本机 pdftoppm 渲染每份 PDF 的全部页面
  --cache-dir <目录>    公式 SVG 缓存；默认 tmp/.physics-equation-cache
  --formula-jobs <N>    并行编译公式数量，默认 2

开发自测选项：
  --allow-partial       允许每门课不是16课（24页基础结构可插入独立题目页）
  --limit <N>           每门课只构建前 N 课；必须与 --allow-partial 一起使用
  --only <课程:课次>    单课修订，例如 大学物理1:1；与 --allow-partial 一起使用
  --help                显示帮助

正式构建示例（请使用 Codex bundled Node）：
  "C:\\Users\\junmo\\.cache\\codex-runtimes\\codex-primary-runtime\\dependencies\\node\\bin\\node.exe" \
    tools/build_physics_lessons.mjs --out "D:\\目标目录" --qa-dir "D:\\目标目录\\_qa"
`;
}

function parseArgs(argv) {
  const options = {
    out: null,
    course1: path.join(REPO_ROOT, "tmp", "lesson_data", "course1_expanded.json"),
    course2: path.join(REPO_ROOT, "tmp", "lesson_data", "course2_expanded.json"),
    visuals: path.join(REPO_ROOT, "tmp", "lesson_data", "visuals_original_diagrams_20261003.json"),
    questionVisuals: null,
    qaDir: null,
    cacheDir: path.join(REPO_ROOT, "tmp", ".physics-equation-cache"),
    formulaJobs: 2,
    allowPartial: false,
    limit: null,
    only: null,
    help: false,
  };

  const takeValue = (name, index) => {
    const value = argv[index + 1];
    if (!value || value.startsWith("--")) {
      throw new BuildError(`${name} 需要一个值`);
    }
    return value;
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      options.help = true;
    } else if (arg === "--allow-partial") {
      options.allowPartial = true;
    } else if (arg === "--out") {
      options.out = takeValue(arg, i);
      i += 1;
    } else if (arg === "--course1") {
      options.course1 = takeValue(arg, i);
      i += 1;
    } else if (arg === "--course2") {
      options.course2 = takeValue(arg, i);
      i += 1;
    } else if (arg === "--visuals") {
      options.visuals = takeValue(arg, i);
      i += 1;
    } else if (arg === "--question-visuals") {
      options.questionVisuals = takeValue(arg, i);
      i += 1;
    } else if (arg === "--qa-dir") {
      options.qaDir = takeValue(arg, i);
      i += 1;
    } else if (arg === "--cache-dir") {
      options.cacheDir = takeValue(arg, i);
      i += 1;
    } else if (arg === "--formula-jobs") {
      options.formulaJobs = Number.parseInt(takeValue(arg, i), 10);
      i += 1;
    } else if (arg === "--limit") {
      options.limit = Number.parseInt(takeValue(arg, i), 10);
      i += 1;
    } else if (arg === "--only") {
      options.only = takeValue(arg, i);
      i += 1;
    } else if (!arg.startsWith("-") && !options.out) {
      options.out = arg;
    } else {
      throw new BuildError(`未知参数：${arg}`);
    }
  }

  if (options.help) return options;
  if (!options.out) throw new BuildError("缺少 --out <输出目录>");
  if (!Number.isInteger(options.formulaJobs) || options.formulaJobs < 1 || options.formulaJobs > 8) {
    throw new BuildError("--formula-jobs 必须是 1 到 8 的整数");
  }
  if (options.limit !== null) {
    if (!options.allowPartial) {
      throw new BuildError("--limit 仅用于开发自测，必须同时指定 --allow-partial");
    }
    if (!Number.isInteger(options.limit) || options.limit < 1) {
      throw new BuildError("--limit 必须是正整数");
    }
  }
  if (options.only !== null && (!options.allowPartial || !/^大学物理[12]:(?:[1-9]|1[0-6])$/.test(options.only))) {
    throw new BuildError("--only 必须与 --allow-partial 使用，格式为 大学物理1:1（课次1-16）");
  }

  options.out = path.resolve(options.out);
  options.course1 = path.resolve(options.course1);
  options.course2 = path.resolve(options.course2);
  options.visuals = path.resolve(options.visuals);
  if (options.questionVisuals) options.questionVisuals = path.resolve(options.questionVisuals);
  options.cacheDir = path.resolve(options.cacheDir);
  if (options.qaDir) options.qaDir = path.resolve(options.qaDir);
  return options;
}

function moduleRoots() {
  const roots = [DEFAULT_NODE_MODULES];
  if (process.env.CODEX_BUNDLED_NODE_MODULES) roots.unshift(process.env.CODEX_BUNDLED_NODE_MODULES);
  if (process.env.NODE_PATH) roots.push(...process.env.NODE_PATH.split(path.delimiter));
  return [...new Set(roots.filter(Boolean).map((item) => path.resolve(item)))];
}

async function importBundled(packageName) {
  const require = createRequire(import.meta.url);
  const failures = [];
  for (const root of moduleRoots()) {
    try {
      const resolved = require.resolve(packageName, { paths: [root] });
      return { module: await import(pathToFileURL(resolved).href), root, resolved };
    } catch (error) {
      failures.push(`${root}: ${error.message}`);
    }
  }
  throw new BuildError(
    `无法从 Codex bundled Node 加载 ${packageName}。请使用帮助中的 bundled Node 路径运行。`,
    failures,
  );
}

async function packageVersion(root, packageName) {
  try {
    const packageJson = JSON.parse(await readFile(path.join(root, packageName, "package.json"), "utf8"));
    return packageJson.version ?? "unknown";
  } catch {
    return "unknown";
  }
}

function sha256(input) {
  return createHash("sha256").update(input).digest("hex");
}

function toPosix(relativePath) {
  return relativePath.split(path.sep).join("/");
}

function relativeForReport(filePath) {
  const relative = path.relative(REPO_ROOT, filePath);
  return relative.startsWith("..") ? filePath : toPosix(relative);
}

function htmlEscape(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function markdownText(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    // Native Markdown/HTML subscripts keep formulas in prose and answers
    // readable without leaking source underscores into the classroom PDF.
    // Escape the input first, then emit only this narrowly controlled markup.
    // In R=N_Ak, only A is the subscript; k is the Boltzmann factor.
    .replace(/\bN_A(?=k\b)/gu, "N<sub>A</sub>")
    .replace(/([A-Za-z\u0370-\u03ff][\u0300-\u036f]*)([⁰¹²³⁴⁵⁶⁷⁸⁹]*)_(?:\{([A-Za-z0-9+−\-,\u0370-\u03ff\u2113]+)\}|([A-Za-z0-9\u0370-\u03ff\u2113]+))/gu,
      (_match, base, power, braced, simple) => `${base}<sub>${braced ?? simple}</sub>${power}`)
    .replace(/\^(?:\{([^{}\n]+)\}|([A-Za-z0-9\u0370-\u03ff]+))/gu,
      (_match, braced, simple) => `<sup>${braced ?? simple}</sup>`)
    .replace(/\r?\n+/g, "  \n");
}

function yamlString(value) {
  return JSON.stringify(String(value));
}

function safeDirectoryPart(value) {
  const cleaned = String(value)
    .normalize("NFKC")
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_")
    .replace(/\s+/g, "_")
    .replace(/[. ]+$/g, "")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64);
  return cleaned || "未命名课次";
}

function assertPlainString(value, label, { allowEmpty = false } = {}) {
  if (typeof value !== "string") throw new BuildError(`${label} 必须是字符串`);
  const trimmed = value.trim();
  if (!allowEmpty && !trimmed) throw new BuildError(`${label} 不能为空`);
  return trimmed;
}

function parseSuggestedMinutes(speaker, label) {
  const matches = [...speaker.matchAll(/建议用时\s*(\d+)\s*分钟[；;]/g)];
  if (matches.length !== 1) {
    throw new BuildError(`${label} 必须且只能包含一次“建议用时N分钟；”`);
  }
  const minutes = Number.parseInt(matches[0][1], 10);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > CLASS_DURATION_MINUTES) {
    throw new BuildError(`${label} 的建议用时无效：${matches[0][1]}`);
  }
  return minutes;
}

function validateCourse(raw, expectedCourse, sourcePath, allowPartial) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new BuildError(`${sourcePath} 顶层必须是对象`);
  }
  const course = assertPlainString(raw.course, `${sourcePath}: course`);
  if (course !== expectedCourse) {
    throw new BuildError(`${sourcePath}: course 应为“${expectedCourse}”，实际为“${course}”`);
  }
  if (!Array.isArray(raw.lessons)) throw new BuildError(`${sourcePath}: lessons 必须是数组`);
  if (!allowPartial && raw.lessons.length !== EXPECTED_LESSONS_PER_COURSE) {
    throw new BuildError(
      `${sourcePath}: 正式构建要求恰好 ${EXPECTED_LESSONS_PER_COURSE} 课，实际 ${raw.lessons.length} 课`,
    );
  }
  if (raw.lessons.length < 1) throw new BuildError(`${sourcePath}: lessons 不能为空`);

  const seenNumbers = new Set();
  const lessons = raw.lessons.map((lesson, lessonIndex) => {
    const where = `${sourcePath}: lessons[${lessonIndex}]`;
    if (!lesson || typeof lesson !== "object" || Array.isArray(lesson)) {
      throw new BuildError(`${where} 必须是对象`);
    }
    if (!Number.isInteger(lesson.no) || lesson.no < 1 || lesson.no > EXPECTED_LESSONS_PER_COURSE) {
      throw new BuildError(`${where}.no 必须是 1-${EXPECTED_LESSONS_PER_COURSE} 的整数`);
    }
    if (seenNumbers.has(lesson.no)) throw new BuildError(`${sourcePath}: 课次 ${lesson.no} 重复`);
    seenNumbers.add(lesson.no);
    if (!Array.isArray(lesson.objectives) || lesson.objectives.length < 1) {
      throw new BuildError(`${where}.objectives 必须是非空字符串数组`);
    }
    const objectives = lesson.objectives.map((item, index) =>
      assertPlainString(item, `${where}.objectives[${index}]`),
    );
    if (!Array.isArray(lesson.slides) || lesson.slides.length !== EXPECTED_SLIDES_PER_LESSON) {
      throw new BuildError(
        `${where}.slides 必须恰好 ${EXPECTED_SLIDES_PER_LESSON} 页，实际 ${lesson.slides?.length ?? "非数组"}`,
      );
    }
    const slides = lesson.slides.map((slide, slideIndex) => {
      const slideWhere = `${where}.slides[${slideIndex}]`;
      if (!slide || typeof slide !== "object" || Array.isArray(slide)) {
        throw new BuildError(`${slideWhere} 必须是对象`);
      }
      const type = assertPlainString(slide.type, `${slideWhere}.type`);
      if (!SLIDE_TYPES.has(type)) {
        throw new BuildError(`${slideWhere}.type 无效：${type}`);
      }
      if (slideIndex === 0 && type !== "cover") {
        throw new BuildError(`${slideWhere}.type 应为 cover，实际为 ${type}`);
      }
      if (slideIndex === EXPECTED_SLIDES_PER_LESSON - 1 && type !== "summary") {
        throw new BuildError(`${slideWhere}.type 应为 summary，实际为 ${type}`);
      }
      if (slideIndex > 0 && slideIndex < EXPECTED_SLIDES_PER_LESSON - 1 && (type === "cover" || type === "summary")) {
        throw new BuildError(`${slideWhere}.type 只能在第1页使用 cover 或第${EXPECTED_SLIDES_PER_LESSON}页使用 summary`);
      }
      if (!Array.isArray(slide.bullets) || slide.bullets.length > 4) {
        throw new BuildError(`${slideWhere}.bullets 必须是最多4项的数组`);
      }
      const speaker = assertPlainString(slide.speaker ?? "", `${slideWhere}.speaker`);
      return {
        type,
        title: assertPlainString(slide.title, `${slideWhere}.title`),
        bullets: slide.bullets.map((item, index) =>
          assertPlainString(item, `${slideWhere}.bullets[${index}]`),
        ),
        equation: slide.questionScene ? "" : assertPlainString(slide.equation ?? "", `${slideWhere}.equation`, { allowEmpty: true }),
        answer: assertPlainString(slide.answer ?? "", `${slideWhere}.answer`, { allowEmpty: true }),
        speaker: slide.questionScene
          ? `建议用时${parseSuggestedMinutes(speaker, `${slideWhere}.speaker`)}分钟；阅读题干与图示条件，独立建模；此页不展示解题结论。`
          : speaker,
        minutes: parseSuggestedMinutes(speaker, `${slideWhere}.speaker`),
        sourceSlide: slideIndex + 1,
        questionScene: slide.questionScene === true,
        questionBullets: (lesson.questionBlocksFor?.[String(slideIndex + 1)] ?? []).map((item, index) =>
          assertPlainString(item, `${slideWhere}.questionBullets[${index}]`)),
      };
    });
    const durationMinutes = slides.reduce((sum, slide) => sum + slide.minutes, 0);
    if (durationMinutes !== CLASS_DURATION_MINUTES) {
      throw new BuildError(
        `${where}.slides 建议用时合计必须为 ${CLASS_DURATION_MINUTES} 分钟，实际 ${durationMinutes} 分钟`,
      );
    }

    const questionPages = lesson.questionOnlyBefore ?? [];
    if (!Array.isArray(questionPages) || new Set(questionPages).size !== questionPages.length
        || questionPages.some(page => !Number.isInteger(page) || page < 2 || page >= EXPECTED_SLIDES_PER_LESSON)) {
      throw new BuildError(`${where}.questionOnlyBefore 必须是无重复的基础页码数组`);
    }
    const answerOnlyPages = lesson.answerOnlyFor ?? [];
    if (!Array.isArray(answerOnlyPages) || new Set(answerOnlyPages).size !== answerOnlyPages.length
        || answerOnlyPages.some(page => !questionPages.includes(page))) {
      throw new BuildError(`${where}.answerOnlyFor 必须是已增补题目页的无重复基础页码数组`);
    }
    const expandedSlides = slides.flatMap(slide => {
      if (!questionPages.includes(slide.sourceSlide)) return [slide];
      // Diagram-bearing exercises need an explicitly authored question diagram;
      // do not silently duplicate a figure that may already contain the solution.
      if (!new Set(["check", "example"]).has(slide.type) || !slide.answer || slide.minutes < 2) {
        throw new BuildError(`${where}: 第${slide.sourceSlide}页需要单独设计无答案题目版`);
      }
      const questionMinutes = slide.minutes - 1;
      return [
        { ...slide, answer: "", equation: "", questionOnly: true, questionScene: true, minutes: questionMinutes,
          speaker: `建议用时${questionMinutes}分钟；先独立判断，再与同伴说明判断依据。` },
        { ...slide, minutes: 1,
          ...(answerOnlyPages.includes(slide.sourceSlide) ? {
            bullets: [], answerOnly: true,
          } : {}),
          speaker: "建议用时1分钟；展示参考答案并请学生说明判断依据。" },
      ];
    });
    if (expandedSlides.reduce((sum, slide) => sum + slide.minutes, 0) !== CLASS_DURATION_MINUTES) {
      throw new BuildError(`${where}: 增补题目页后总时长发生变化`);
    }

    return {
      no: lesson.no,
      week: assertPlainString(lesson.week, `${where}.week`),
      title: assertPlainString(lesson.title, `${where}.title`),
      chapter: assertPlainString(lesson.chapter, `${where}.chapter`),
      objectives,
      slides: expandedSlides,
      durationMinutes,
      homework: lesson.homework ?? null,
    };
  });

  lessons.sort((a, b) => a.no - b.no);
  if (!allowPartial) {
    for (let i = 0; i < EXPECTED_LESSONS_PER_COURSE; i += 1) {
      if (lessons[i]?.no !== i + 1) {
        throw new BuildError(`${sourcePath}: 正式构建的课次必须连续为 1-${EXPECTED_LESSONS_PER_COURSE}`);
      }
    }
  }
  return { course, lessons, sourcePath };
}

async function loadCourse(filePath, expectedCourse, allowPartial) {
  let text;
  try {
    text = await readFile(filePath, "utf8");
  } catch (error) {
    throw new BuildError(`无法读取 ${filePath}: ${error.message}`);
  }
  try {
    const raw = JSON.parse(text.replace(/^\uFEFF/, ""));
    return validateCourse(raw, expectedCourse, filePath, allowPartial);
  } catch (error) {
    if (error instanceof BuildError) throw error;
    throw new BuildError(`${filePath} 不是有效 JSON: ${error.message}`);
  }
}

function pathIsInside(parent, child) {
  const relative = path.relative(parent, child);
  return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
}

async function loadVisuals(filePath, courses, allowPartial, questionFilePath = null) {
  let raw;
  try {
    raw = JSON.parse((await readFile(filePath, "utf8")).replace(/^\uFEFF/, ""));
  } catch (error) {
    throw new BuildError(`无法读取视觉素材清单 ${filePath}: ${error.message}`);
  }
  if (!raw || !Array.isArray(raw.visuals)) {
    throw new BuildError(`${filePath}: visuals 必须是数组`);
  }
  const validCourses = new Set(courses.map((course) => course.course));
  const seenTargets = new Set();
  const seenHashes = new Set();
  const visuals = new Map();
  const lessonCounts = new Map();
  for (const [index, item] of raw.visuals.entries()) {
    const where = `${filePath}: visuals[${index}]`;
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new BuildError(`${where} 必须是对象`);
    }
    const course = assertPlainString(item.course, `${where}.course`);
    if (!validCourses.has(course)) throw new BuildError(`${where}.course 无效：${course}`);
    if (!Number.isInteger(item.lessonNo) || item.lessonNo < 1 || item.lessonNo > 16) {
      throw new BuildError(`${where}.lessonNo 必须是1-16整数`);
    }
    if (!Number.isInteger(item.slide) || item.slide < 1 || item.slide > EXPECTED_SLIDES_PER_LESSON) {
      throw new BuildError(`${where}.slide 必须是1-${EXPECTED_SLIDES_PER_LESSON}整数`);
    }
    if (!EXPECTED_VISUAL_SLIDES.includes(item.slide)) {
      throw new BuildError(
        `${where}.slide 必须是预设视觉页 ${EXPECTED_VISUAL_SLIDES.join("/")} 之一，实际为 ${item.slide}`,
      );
    }
    const key = `${course}|${item.lessonNo}|${item.slide}`;
    if (seenTargets.has(key)) throw new BuildError(`${where}: 目标页重复 ${key}`);
    seenTargets.add(key);
    const assetFile = assertPlainString(item.assetFile, `${where}.assetFile`);
    const assetPath = path.resolve(REPO_ROOT, assetFile);
    if (!pathIsInside(REPO_ROOT, assetPath)) throw new BuildError(`${where}.assetFile 必须位于仓库内`);
    const extension = path.extname(assetPath).toLowerCase();
    if (!new Set([".png", ".jpg", ".jpeg", ".webp", ".svg"]).has(extension)) {
      throw new BuildError(`${where}.assetFile 仅支持 PNG/JPEG/WebP/SVG`);
    }
    if (!(await fileExists(assetPath))) throw new BuildError(`${where}.assetFile 不存在：${assetPath}`);
    if (!Number.isInteger(item.width) || !Number.isInteger(item.height) || item.width < 900 || item.height < 520) {
      throw new BuildError(`${where}: 图片尺寸不足（${item.width}×${item.height}）`);
    }
    const hash = assertPlainString(item.sha256, `${where}.sha256`);
    if (seenHashes.has(hash)) throw new BuildError(`${where}: 图片内容重复 ${hash}`);
    seenHashes.add(hash);
    const visual = {
      course,
      lessonNo: item.lessonNo,
      slide: item.slide,
      assetFile: toPosix(path.relative(REPO_ROOT, assetPath)),
      assetPath,
      width: item.width,
      height: item.height,
      sha256: hash,
      alt: assertPlainString(item.alt, `${where}.alt`),
      caption: assertPlainString(item.caption, `${where}.caption`),
      credit: assertPlainString(item.credit, `${where}.credit`),
      sourcePdf: assertPlainString(item.sourcePdf, `${where}.sourcePdf`),
      sourcePage: item.sourcePage,
      cropHint: assertPlainString(item.cropHint ?? "center", `${where}.cropHint`),
      layout: EXPECTED_VISUAL_SLIDES.indexOf(item.slide) % 2 === 1 ? "split-left" : "split-right",
      extension,
    };
    if (!Number.isInteger(visual.sourcePage) || visual.sourcePage < 1) {
      throw new BuildError(`${where}.sourcePage 必须为正整数`);
    }
    visuals.set(key, visual);
    const lessonKey = `${course}|${item.lessonNo}`;
    lessonCounts.set(lessonKey, (lessonCounts.get(lessonKey) ?? 0) + 1);
  }
  if (!allowPartial) {
    const expectedVisualCount = courses.reduce(
      (sum, course) => sum + course.lessons.length * EXPECTED_VISUALS_PER_LESSON,
      0,
    );
    if (visuals.size !== expectedVisualCount) {
      throw new BuildError(`${filePath}: 正式构建要求${expectedVisualCount}张视觉素材，实际 ${visuals.size}`);
    }
    for (const course of courses) {
      for (const lesson of course.lessons) {
        const count = lessonCounts.get(`${course.course}|${lesson.no}`) ?? 0;
        if (count !== EXPECTED_VISUALS_PER_LESSON) {
          throw new BuildError(
            `${course.course} 第${lesson.no}课应有${EXPECTED_VISUALS_PER_LESSON}张视觉素材，实际 ${count}`,
          );
        }
        for (const slide of EXPECTED_VISUAL_SLIDES) {
          if (!visuals.has(`${course.course}|${lesson.no}|${slide}`)) {
            throw new BuildError(`${course.course} 第${lesson.no}课缺少第${slide}页视觉素材`);
          }
        }
      }
    }
  }
  const questionVisuals = new Map();
  if (questionFilePath) {
    const questionRaw = JSON.parse((await readFile(questionFilePath, "utf8")).replace(/^\uFEFF/, ""));
    for (const item of (questionRaw.items ?? questionRaw.visuals ?? [])) {
      const key = `${item.course}|${item.lessonNo}|${item.slide}`;
      const original = visuals.get(key);
      const assetPath = path.resolve(REPO_ROOT, item.assetFile);
      if (!original || questionVisuals.has(key) || !pathIsInside(REPO_ROOT, assetPath)
          || path.extname(assetPath).toLowerCase() !== ".svg"
          || sha256(await readFile(assetPath)) !== item.sha256) {
        throw new BuildError(`无答案图景清单无效：${key}`);
      }
      questionVisuals.set(key, { ...original, ...item, assetPath, extension: ".svg" });
    }
  }
  return { filePath, visuals, questionVisuals, uniqueHashes: seenHashes.size };
}

function visualMimeType(extension) {
  if (extension === ".svg") return "image/svg+xml";
  if (extension === ".png") return "image/png";
  if (extension === ".webp") return "image/webp";
  return "image/jpeg";
}

function removeDiagramHeading(svg, pageTitle) {
  // Remove only the common figure heading, never scientific labels or glyphs.
  // Keep the original coordinate system and every physical scene element.
  const heading = /<text\b(?=[^>]*\bx="72")(?=[^>]*\by="87")(?=[^>]*\bfont-weight="700")[^>]*>[\s\S]*?<\/text>\s*/g;
  const rule = /<line\b(?=[^>]*\bx1="72")(?=[^>]*\by1="126")(?=[^>]*\bx2="1528")(?=[^>]*\by2="126")[^>]*\/?>\s*/g;
  const headings = [...svg.matchAll(heading)];
  const rules = [...svg.matchAll(rule)];
  if (headings.length !== 1 || rules.length !== 1) {
    throw new BuildError("物理图景的公共标题结构不一致，停止自动去重");
  }
  const figureTitle = headings[0][0].replace(/<[^>]+>/g, "").trim();
  if (figureTitle !== htmlEscape(pageTitle)) return svg;
  return svg.replace(heading, "").replace(rule, "");
}

function adjustDiagramLabels(svg, source) {
  if (source.course !== "大学物理2" || source.lessonNo !== 10 || source.slide !== 5) return svg;
  // Keep every wavelength, order, glyph and ray unchanged; space the two
  // negative-order wavelength legends away from one another horizontally.
  const replacements = [
    ['<text x="526.75" y="965"', '<text x="426.75" y="965"'],
    ['<tspan x="526.75" dy="0">蓝：</tspan>', '<tspan x="426.75" dy="0">蓝：</tspan>'],
    ['<svg x="619.91" y="937.3009895"', '<svg x="519.91" y="937.3009895"'],
    ['<text x="956.75" y="965"', '<text x="1036.75" y="965"'],
    ['<tspan x="956.75" dy="0">红：</tspan>', '<tspan x="1036.75" dy="0">红：</tspan>'],
    ['<svg x="1049.91" y="937.3009895"', '<svg x="1129.91" y="937.3009895"'],
  ];
  for (const [before, after] of replacements) {
    if (svg.split(before).length !== 2) throw new BuildError("光栅图波长标注结构不一致，停止自动调整");
    svg = svg.replace(before, after);
  }
  return svg;
}

function slideRole(slide) {
  if (slide.answer) return "题目与参考答案";
  if (slide.questionOnly || slide.questionScene) return "题目";
  return "";
}

function slideHeadingHtml(slide) {
  const role = slideRole(slide);
  return `<h2><span class="slide__title">${htmlEscape(slide.title)}</span>${role
    ? `<span class="slide__page-role${slide.answer ? " slide__page-role--answer" : ""}">${role}</span>`
    : ""}</h2>`;
}

async function prepareLessonVisuals(course, lesson, lessonDir, visualCatalog) {
  const visualMap = new Map();
  const outputDir = path.join(lessonDir, "assets");
  // Keep the existing original assets recoverable, including main-example
  // solution diagrams that are replaced only on their question pages.
  for (const source of visualCatalog.visuals.values()) {
    if (source.course !== course.course || source.lessonNo !== lesson.no) continue;
    await mkdir(outputDir, { recursive: true });
    const sourceBytes = await readFile(source.assetPath);
    if (sha256(sourceBytes) !== source.sha256) throw new BuildError("物理图景源文件已发生变化");
    await writeFile(path.join(outputDir,
      `slide-${String(source.slide).padStart(2, "0")}${source.extension}`),
    adjustDiagramLabels(removeDiagramHeading(sourceBytes.toString("utf8"),
      lesson.slides.find(slide => slide.sourceSlide === source.slide).title), source), "utf8");
  }
  for (let pageNumber = 1; pageNumber <= lesson.slides.length; pageNumber += 1) {
    const slide = lesson.slides[pageNumber - 1];
    const key = `${course.course}|${lesson.no}|${slide.sourceSlide}`;
    const original = visualCatalog.visuals.get(key);
    if (slide.questionScene && original && !visualCatalog.questionVisuals.has(key)) {
      throw new BuildError(`${course.course} 第${lesson.no}课第${slide.sourceSlide}页缺少无答案图景`);
    }
    const source = slide.questionScene ? visualCatalog.questionVisuals.get(key) : original;
    if (!source) continue;
    await mkdir(outputDir, { recursive: true });
    const outputName = `slide-${String(slide.sourceSlide).padStart(2, "0")}${slide.questionScene ? "-question" : ""}${source.extension}`;
    const outputPath = path.join(outputDir, outputName);
    const sourceBytes = await readFile(source.assetPath);
    if (sha256(sourceBytes) !== source.sha256) throw new BuildError("物理图景源文件已发生变化");
    const sourceSvg = sourceBytes.toString("utf8");
    const headingSvg = removeDiagramHeading(sourceSvg, slide.title);
    const cleanedSvg = adjustDiagramLabels(headingSvg, source);
    await writeFile(outputPath, cleanedSvg, "utf8");
    const bytes = await readFile(outputPath);
    const actualHash = sha256(bytes);
    // Captions should describe a figure, not repeat the page heading.
    // Remove the complete repeated title, including any colon inside the title.
    // For example “例题：弹簧振子：图示…” must retain only “图示…”.
    const fullCaptionPrefix = new RegExp(`^${slide.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[：:]\\s*`);
    const caption = fullCaptionPrefix.test(source.caption)
      ? source.caption.replace(fullCaptionPrefix, "")
      : source.caption.replace(/^.*?[：:]\s*/, "");
    visualMap.set(pageNumber, {
      ...source,
      sha256: actualHash,
      sourceSha256: source.sha256,
      removedDuplicateHeading: headingSvg !== sourceSvg,
      caption,
      outputPath,
      outputRelative: `assets/${outputName}`,
      dataUri: `data:${visualMimeType(source.extension)};base64,${bytes.toString("base64")}`,
      bytes: bytes.length,
    });
  }
  return visualMap;
}

function normalizeEquationForLatex(source) {
  let value = String(source).trim();
  const wrappers = [
    [/^\$\$([\s\S]*)\$\$$/, 1],
    [/^\\\[([\s\S]*)\\\]$/, 1],
    [/^\\\(([\s\S]*)\\\)$/, 1],
  ];
  for (const [pattern, group] of wrappers) {
    const match = value.match(pattern);
    if (match) {
      value = match[group].trim();
      break;
    }
  }
  return value;
}

function equationSafetyIssue(source) {
  if (source.length > 8000) return "公式超过8000字符";
  if (source.includes("\0")) return "公式含空字符";
  const forbidden = /\\(?:input|include|includegraphics|openin|openout|read|write|immediate|special|usepackage|documentclass|catcode|csname|newread|newwrite|loop|repeat|def)\b/i;
  const match = source.match(forbidden);
  return match ? `公式含禁用命令 ${match[0]}` : null;
}

async function fileExists(filePath) {
  try {
    await access(filePath, fsConstants.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function locateExecutable(name) {
  const candidates = [];
  const hasExtension = Boolean(path.extname(name));
  const extensions = process.platform === "win32"
    ? hasExtension
      ? [""]
      : (process.env.PATHEXT ?? ".EXE;.CMD;.BAT;.COM").split(";")
    : [""];
  for (const directory of (process.env.PATH ?? "").split(path.delimiter).filter(Boolean)) {
    for (const extension of extensions) candidates.push(path.join(directory, `${name}${extension}`));
  }
  if (process.platform === "win32" && !hasExtension) {
    candidates.unshift(path.join(String.raw`C:\texlive\2026\bin\windows`, `${name}.exe`));
  }
  for (const candidate of candidates) {
    try {
      const info = await stat(candidate);
      if (info.isFile()) return candidate;
    } catch {
      // Continue searching.
    }
  }
  return null;
}

function runCommand(command, args, { cwd = REPO_ROOT, timeoutMs = 30000, env = undefined } = {}) {
  return new Promise((resolve) => {
    let stdout = "";
    let stderr = "";
    let settled = false;
    let timedOut = false;
    const child = spawn(command, args, {
      cwd,
      env: env ? { ...process.env, ...env } : process.env,
      shell: false,
      windowsHide: true,
    });
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, timeoutMs);
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    child.stdout?.setEncoding("utf8");
    child.stderr?.setEncoding("utf8");
    child.stdout?.on("data", (chunk) => { stdout += chunk; });
    child.stderr?.on("data", (chunk) => { stderr += chunk; });
    child.on("error", (error) => finish({ code: null, stdout, stderr, timedOut, error }));
    child.on("close", (code, signal) => finish({ code, signal, stdout, stderr, timedOut, error: null }));
  });
}

function conciseCommandFailure(result) {
  if (result.timedOut) return "命令超时";
  if (result.error) return result.error.message;
  const combined = `${result.stderr}\n${result.stdout}`
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(-8)
    .join(" | ");
  return combined || `退出码 ${result.code}`;
}

function sanitizeSvg(svg) {
  const cleaned = svg
    .replace(/<\?xml[\s\S]*?\?>/gi, "")
    .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
    .replace(/<!--([\s\S]*?)-->/g, "")
    .trim();
  if (!cleaned.startsWith("<svg") || !cleaned.endsWith("</svg>")) {
    throw new BuildError("dvisvgm 输出不是完整 SVG");
  }
  if (/<(?:script|foreignObject|image)\b/i.test(cleaned)) {
    throw new BuildError("dvisvgm SVG 含不允许的元素");
  }
  if (/\bon\w+\s*=|(?:href|src)\s*=\s*["'](?:https?:|file:|data:)/i.test(cleaned)) {
    throw new BuildError("dvisvgm SVG 含外部资源或事件属性");
  }
  return cleaned;
}

class EquationRenderer {
  constructor(cacheDir) {
    this.cacheDir = cacheDir;
    this.latex = null;
    this.dvisvgm = null;
    this.available = false;
    this.stats = {
      references: 0,
      unique: 0,
      cacheHits: 0,
      compiled: 0,
      fallbacks: 0,
    };
    this.failures = [];
  }

  async initialize() {
    await mkdir(this.cacheDir, { recursive: true });
    [this.latex, this.dvisvgm] = await Promise.all([
      locateExecutable("latex"),
      locateExecutable("dvisvgm"),
    ]);
    this.available = Boolean(this.latex && this.dvisvgm);
    return {
      available: this.available,
      latex: this.latex,
      dvisvgm: this.dvisvgm,
      fallbackReason: this.available ? null : "未同时探测到 TeX Live latex 与 dvisvgm",
    };
  }

  fallback(source, reason) {
    this.stats.fallbacks += 1;
    this.failures.push({ equationHash: sha256(source).slice(0, 12), reason });
    return { status: "fallback", source, reason, svg: null, cacheHit: false };
  }

  async render(source) {
    const original = String(source).trim();
    const normalized = normalizeEquationForLatex(original);
    const safetyIssue = equationSafetyIssue(normalized);
    if (safetyIssue) return this.fallback(original, safetyIssue);
    if (!this.available) return this.fallback(original, "TeX Live 工具不可用");

    const digest = sha256(`physics-equation-svg-v2\0${normalized}`);
    const cachePath = path.join(this.cacheDir, `${digest}.svg`);
    try {
      if (await fileExists(cachePath)) {
        const cached = sanitizeSvg(await readFile(cachePath, "utf8"));
        this.stats.cacheHits += 1;
        return { status: "svg", source: original, svg: cached, cacheHit: true, reason: null };
      }
    } catch {
      // Ignore a corrupt cache entry and rebuild it.
    }

    const workDir = await mkdtemp(path.join(tmpdir(), "physics-equation-"));
    try {
      const texPath = path.join(workDir, "formula.tex");
      const texDocument = String.raw`\documentclass{article}
\usepackage[utf8]{inputenc}
\usepackage{amsmath,amssymb,bm}
\pagestyle{empty}
\setlength{\mathsurround}{0pt}
\begin{document}
\thispagestyle{empty}
\huge
\begin{displaymath}
${normalized}
\end{displaymath}
\end{document}
`;
      await writeFile(texPath, texDocument, "utf8");
      const latexResult = await runCommand(
        this.latex,
        ["-interaction=nonstopmode", "-halt-on-error", "-no-shell-escape", "formula.tex"],
        { cwd: workDir, timeoutMs: 25000, env: { openout_any: "p", openin_any: "p" } },
      );
      if (latexResult.code !== 0) {
        return this.fallback(original, `latex 失败：${conciseCommandFailure(latexResult)}`);
      }
      const dviPath = path.join(workDir, "formula.dvi");
      const svgPath = path.join(workDir, "equation.svg");
      if (!(await fileExists(dviPath))) return this.fallback(original, "latex 未生成 DVI");
      const svgResult = await runCommand(
        this.dvisvgm,
        ["--no-fonts", "--exact-bbox", "--page=1", `--output=${svgPath}`, dviPath],
        { cwd: workDir, timeoutMs: 25000 },
      );
      if (svgResult.code !== 0 || !(await fileExists(svgPath))) {
        return this.fallback(original, `dvisvgm 失败：${conciseCommandFailure(svgResult)}`);
      }
      const svg = sanitizeSvg(await readFile(svgPath, "utf8"));
      await writeFile(cachePath, `${svg}\n`, "utf8");
      this.stats.compiled += 1;
      return { status: "svg", source: original, svg, cacheHit: false, reason: null };
    } catch (error) {
      return this.fallback(original, error.message);
    } finally {
      await rm(workDir, { recursive: true, force: true });
    }
  }
}

async function mapLimit(items, concurrency, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  async function runWorker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => runWorker()));
  return results;
}

function frontMatter(course, lesson, generatedAt, visualCount = EXPECTED_VISUALS_PER_LESSON) {
  const lines = [
    "---",
    `title: ${yamlString(lesson.title)}`,
    `course: ${yamlString(course.course)}`,
    `lesson_no: ${lesson.no}`,
    `week: ${yamlString(lesson.week)}`,
    `chapter: ${yamlString(lesson.chapter)}`,
    `slide_count: ${lesson.slides.length}`,
    `teaching_hours: ${TEACHING_HOURS_PER_LESSON}`,
    `duration_minutes: ${CLASS_DURATION_MINUTES}`,
    `visual_count: ${visualCount}`,
    `generated_at: ${yamlString(generatedAt)}`,
    "objectives:",
    ...lesson.objectives.map((item) => `  - ${yamlString(item)}`),
    "---",
  ];
  return lines.join("\n");
}

function answerMarkdown(answer) {
  const lines = markdownText(answer).split("\n");
  return ["### 参考答案", ...lines.map((line) => `> ${line}`)].join("\n");
}

function equationHtml(result) {
  if (!result) return "";
  if (result.status !== "svg") {
    return `<pre class="equation-fallback" data-equation-status="fallback" title="${htmlEscape(result.reason)}"><code>${htmlEscape(result.source)}</code></pre>`;
  }
  const label = `公式：${result.source}`;
  const svg = result.svg.replace(
    /^<svg\b/,
    '<svg fill="#f7fbff"',
  );
  const dataUri = `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
  const multilineClass = /\\begin\{(?:cases|aligned|array)\}/u.test(result.source) ? " equation--multiline" : "";
  return `<div class="equation-block${multilineClass}" data-equation-status="svg"><img class="equation-svg" src="${dataUri}" alt="${htmlEscape(label)}"><span class="sr-only">${htmlEscape(label)}</span></div>`;
}

function visualHtml(visual) {
  return `<figure class="slide__visual slide__visual--${visual.layout}">
  <div class="slide__visual-frame"><img src="${visual.dataUri}" alt="${htmlEscape(visual.alt)}"></div>
  <figcaption><span>${htmlEscape(visual.caption)}</span></figcaption>
</figure>`;
}

function slideMarkdown(course, lesson, slide, pageNumber, formulaResult, {
  sourceMode,
  includeHeading = true,
  visual = null,
  includeQuestion = true,
}) {
  const lines = [];
  if (sourceMode) {
    lines.push(`<!-- slide: ${pageNumber}; type: ${slide.type} -->`);
    if (slideRole(slide)) lines.push(`<!-- page-role: ${slideRole(slide)} -->`);
  }
  if (includeHeading) {
    if (slide.type === "cover") {
      lines.push(`# ${markdownText(slide.title)}`);
      lines.push(`### ${markdownText(course.course)} · 第${String(lesson.no).padStart(2, "0")}课`);
      lines.push(`*${markdownText(lesson.week)} · ${markdownText(lesson.chapter)}*`);
    } else {
      lines.push(`## ${markdownText(slide.title)}`);
    }
  }

  if (includeQuestion && slide.questionBullets.length) {
    lines.push("### 题目", ...slide.questionBullets.map(bullet => `- ${markdownText(bullet)}`), "### 解题过程");
  }
  if (slide.bullets.length) {
    lines.push(...slide.bullets.map((bullet) => `- ${markdownText(bullet)}`));
  }
  if (slide.equation) {
    if (sourceMode) {
      lines.push(`$$\n${slide.equation}\n$$`);
    } else {
      lines.push(equationHtml(formulaResult));
    }
  }
  if (slide.answer) lines.push(answerMarkdown(slide.answer));
  if (sourceMode && visual) {
    lines.push(`![${markdownText(visual.alt)}](${visual.outputRelative})`);
    lines.push(`*${markdownText(visual.caption)}*`);
  }
  if (sourceMode && slide.speaker) {
    const safeComment = slide.speaker.replaceAll("--", "- -").replace(/\r?\n/g, " ");
    lines.push(`<!-- speaker: ${safeComment} -->`);
  }
  return lines.filter(Boolean).join("\n\n");
}

function lessonMarkdown(course, lesson, formulaMap, visualMap, generatedAt) {
  const slides = lesson.slides.map((slide, index) =>
    slideMarkdown(course, lesson, slide, index + 1, formulaMap.get(slide.equation), {
      sourceMode: true,
      visual: visualMap.get(index + 1),
    }),
  );
  return `${frontMatter(course, lesson, generatedAt, visualMap.size)}\n\n${slides.join("\n\n---\n\n")}\n`;
}

function lessonHtml(course, lesson, formulaMap, visualMap, css, marked) {
  const sections = lesson.slides.map((slide, index) => {
    const pageNumber = index + 1;
    const visual = visualMap.get(pageNumber);
    let content;
    if (slide.questionBullets.length) {
      const questionMarkdown = `### 题目\n\n${slide.questionBullets.map(b => `- ${markdownText(b)}`).join("\n")}`;
      const answerMarkdownBody = slideMarkdown(course, lesson, slide, pageNumber,
        formulaMap.get(slide.equation), {sourceMode: false, includeHeading: false, includeQuestion: false});
      content = `${slideHeadingHtml(slide)}<div class="answer-columns"><div class="answer-question">${marked.parse(questionMarkdown)}</div><div class="answer-solution">${marked.parse("### 解题过程\n\n" + answerMarkdownBody)}</div></div>`;
    } else if (visual) {
      const bodyMarkdown = slideMarkdown(
        course,
        lesson,
        slide,
        pageNumber,
        formulaMap.get(slide.equation),
        { sourceMode: false, includeHeading: false },
      );
      const bodyContent = marked.parse(bodyMarkdown, { gfm: true, breaks: false });
      content = `${slideHeadingHtml(slide)}
<div class="slide__body slide__body--${visual.layout}">
  <div class="slide__text">${bodyContent}</div>
  ${visualHtml(visual)}
</div>`;
    } else {
      const markdown = slideMarkdown(
        course,
        lesson,
        slide,
        pageNumber,
        formulaMap.get(slide.equation),
        { sourceMode: false },
      );
      content = marked.parse(markdown, { gfm: true, breaks: false });
      if (slide.type !== "cover") content = content.replace(/<h2>[\s\S]*?<\/h2>/, slideHeadingHtml(slide));
    }
    const visualClass = visual ? " slide--has-visual" : "";
    const durationBadge = slide.type === "cover"
      ? `<div class="slide__duration-badge">${TEACHING_HOURS_PER_LESSON}课时 · ${CLASS_DURATION_MINUTES}分钟</div>`
      : "";
    return `<section class="slide slide--${slide.type}${visualClass}" data-slide="${pageNumber}" data-slide-type="${slide.type}">
  <div class="slide__content">${content}</div>
  ${durationBadge}
  <footer class="slide__footer" aria-label="页脚">
    <span class="slide__footer-course">${htmlEscape(course.course)}</span>
    <span class="slide__footer-lesson">第${String(lesson.no).padStart(2, "0")}课 · ${htmlEscape(lesson.title)}</span>
    <span class="slide__footer-page">${pageNumber}/${lesson.slides.length}</span>
  </footer>
</section>`;
  });
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${htmlEscape(course.course)} 第${lesson.no}课 ${htmlEscape(lesson.title)}</title>
  <style>${css}</style>
</head>
<body>
<main class="deck">${sections.join("\n")}</main>
</body>
</html>`;
}

async function inspectDom(page) {
  return page.evaluate(async () => {
    await document.fonts.ready;
    const tolerance = 1.5;
    const slides = [...document.querySelectorAll(".slide")];
    const overflow = [];
    const outOfBounds = [];
    const badSvg = [];
    const badVisuals = [];
    const pageGeometry = [];
    let minBodyFontPx = Number.POSITIVE_INFINITY;

    for (const slide of slides) {
      const slideNumber = Number(slide.dataset.slide);
      const slideRect = slide.getBoundingClientRect();
      pageGeometry.push({ slide: slideNumber, width: slideRect.width, height: slideRect.height });
      const content = slide.querySelector(".slide__content");
      if (content.scrollWidth > content.clientWidth + tolerance || content.scrollHeight > content.clientHeight + tolerance) {
        overflow.push({
          slide: slideNumber,
          scope: "slide__content",
          clientWidth: content.clientWidth,
          scrollWidth: content.scrollWidth,
          clientHeight: content.clientHeight,
          scrollHeight: content.scrollHeight,
        });
      }
      for (const container of content.querySelectorAll(".slide__text,.slide__visual,.slide__visual-frame,.answer-question,.answer-solution")) {
        if (
          container.scrollWidth > container.clientWidth + tolerance
          || container.scrollHeight > container.clientHeight + tolerance
        ) {
          overflow.push({
            slide: slideNumber,
            scope: container.className || container.tagName.toLowerCase(),
            clientWidth: container.clientWidth,
            scrollWidth: container.scrollWidth,
            clientHeight: container.clientHeight,
            scrollHeight: container.scrollHeight,
          });
        }
      }
      const contentRect = content.getBoundingClientRect();
      for (const node of content.querySelectorAll("h1,h2,h3,p,li,blockquote,pre,.equation-block,.slide__body,.slide__visual,.slide__visual-frame,.slide__visual img,.slide__visual figcaption")) {
        const rect = node.getBoundingClientRect();
        if (
          rect.left < contentRect.left - tolerance
          || rect.top < contentRect.top - tolerance
          || rect.right > contentRect.right + tolerance
          || rect.bottom > contentRect.bottom + tolerance
        ) {
          outOfBounds.push({
            slide: slideNumber,
            tag: node.tagName.toLowerCase(),
            className: node.className || "",
            left: rect.left,
            top: rect.top,
            right: rect.right,
            bottom: rect.bottom,
            contentLeft: contentRect.left,
            contentTop: contentRect.top,
            contentRight: contentRect.right,
            contentBottom: contentRect.bottom,
          });
        }
      }
      for (const node of content.querySelectorAll("p,li,blockquote")) {
        const size = Number.parseFloat(getComputedStyle(node).fontSize);
        if (Number.isFinite(size)) minBodyFontPx = Math.min(minBodyFontPx, size);
      }
      for (const image of content.querySelectorAll("img.equation-svg")) {
        const rect = image.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 2 || !image.complete || image.naturalWidth < 2 || image.naturalHeight < 2) {
          badSvg.push({
            slide: slideNumber,
            width: rect.width,
            height: rect.height,
            naturalWidth: image.naturalWidth,
            naturalHeight: image.naturalHeight,
          });
        }
      }
      for (const image of content.querySelectorAll(".slide__visual img")) {
        const rect = image.getBoundingClientRect();
        if (rect.width < 260 || rect.height < 170 || !image.complete || image.naturalWidth < 900 || image.naturalHeight < 520) {
          badVisuals.push({
            slide: slideNumber,
            width: rect.width,
            height: rect.height,
            naturalWidth: image.naturalWidth,
            naturalHeight: image.naturalHeight,
          });
        }
      }
    }

    const brokenImages = [...document.images]
      .filter((image) => !image.complete || image.naturalWidth === 0 || image.naturalHeight === 0)
      .map((image) => image.currentSrc || image.src || "未命名图片");
    const cjkSample = "大学物理电磁振动";
    const fontChecks = {
      notoSansSC: document.fonts.check('22px "Noto Sans SC"', cjkSample),
      microsoftYaHei: document.fonts.check('22px "Microsoft YaHei"', cjkSample),
      bodyFamily: getComputedStyle(document.body).fontFamily,
      status: document.fonts.status,
    };
    return {
      slideCount: slides.length,
      visualCount: document.querySelectorAll(".slide__visual img").length,
      pageGeometry,
      overflow,
      outOfBounds,
      brokenImages,
      badSvg,
      badVisuals,
      minBodyFontPx: Number.isFinite(minBodyFontPx) ? minBodyFontPx : null,
      fontChecks,
    };
  });
}

async function fitDenseText(page) {
  return page.evaluate(async () => {
    await document.fonts.ready;
    const adjustments = [];
    const minFontPx = 17 * 4 / 3;
    for (const container of document.querySelectorAll('.slide__text,.answer-question,.answer-solution')) {
      if (container.scrollHeight <= container.clientHeight + 1.5) continue;
      const nodes = [...container.querySelectorAll('li,blockquote p')];
      const initial = nodes.map(node => parseFloat(getComputedStyle(node).fontSize));
      for (const node of container.querySelectorAll('li')) node.style.margin = '4pt 0';
      for (const node of container.querySelectorAll('h3')) node.style.margin = '8pt 0 6pt';
      for (const node of container.querySelectorAll('.equation-block')) {
        node.style.margin = '8pt 0';
        node.style.padding = '7pt 10pt';
        node.style.minHeight = '48pt';
      }
      for (let reduction = 1; reduction <= 4; reduction += 1) {
        nodes.forEach((node, index) => {
          node.style.fontSize = `${Math.max(minFontPx, initial[index] - reduction)}px`;
          node.style.lineHeight = '1.42';
        });
        if (container.scrollHeight <= container.clientHeight + 1.5) break;
      }
      adjustments.push({page: Number(container.closest('.slide').dataset.slide),
        scope: container.className, fontSizesPx: nodes.map(node => parseFloat(getComputedStyle(node).fontSize))});
    }
    return adjustments;
  });
}

function validateDomReport(report, label, expectedPages, expectedVisualCount = EXPECTED_VISUALS_PER_LESSON) {
  const failures = [];
  if (report.slideCount !== expectedPages) {
    failures.push(`HTML 页数 ${report.slideCount}，应为 ${expectedPages}`);
  }
  if (report.visualCount !== expectedVisualCount) {
    failures.push(`HTML 教学图片数 ${report.visualCount}，应为 ${expectedVisualCount}`);
  }
  for (const geometry of report.pageGeometry) {
    if (Math.abs(geometry.width - 1280) > 2 || Math.abs(geometry.height - 720) > 2) {
      failures.push(`第${geometry.slide}页 HTML 尺寸 ${geometry.width}×${geometry.height}px，不是 1280×720px`);
    }
  }
  if (report.overflow.length) failures.push(`发现 ${report.overflow.length} 处容器溢出`);
  if (report.outOfBounds.length) failures.push(`发现 ${report.outOfBounds.length} 处元素越界`);
  if (report.brokenImages.length) failures.push(`发现 ${report.brokenImages.length} 张破图`);
  if (report.badSvg.length) failures.push(`发现 ${report.badSvg.length} 个无效公式 SVG`);
  if (report.badVisuals.length) failures.push(`发现 ${report.badVisuals.length} 张尺寸不足或无效的教学图片`);
  if (report.fontChecks.status !== "loaded") failures.push(`字体状态为 ${report.fontChecks.status}`);
  if (report.minBodyFontPx !== null && report.minBodyFontPx < 21.5) {
    failures.push(`最小正文字号仅 ${report.minBodyFontPx.toFixed(2)}px`);
  }
  if (failures.length) throw new BuildError(`${label} DOM 检查失败：${failures.join("；")}`, report);
}

async function validatePdf(pdfPath, PDFDocument, expectedPages) {
  const bytes = await readFile(pdfPath);
  const document = await PDFDocument.load(bytes, { updateMetadata: false });
  const pages = document.getPages();
  const pageSizes = pages.map((page, index) => {
    const { width, height } = page.getSize();
    return { page: index + 1, width, height };
  });
  const sizeFailures = pageSizes.filter(
    ({ width, height }) => Math.abs(width - PDF_WIDTH_PT) > 0.5 || Math.abs(height - PDF_HEIGHT_PT) > 0.5,
  );
  if (pages.length !== expectedPages || sizeFailures.length) {
    throw new BuildError(
      `${pdfPath} PDF 校验失败：页数 ${pages.length}；尺寸异常 ${sizeFailures.length} 页`,
      { pageCount: pages.length, pageSizes },
    );
  }
  return { pageCount: pages.length, pageSizes, sha256: sha256(bytes), bytes: bytes.length };
}

async function renderQaPages(pdfPath, qaLessonDir, pdftoppmPath, expectedPages) {
  await mkdir(qaLessonDir, { recursive: true });
  const renderTemp = await mkdtemp(path.join(qaLessonDir, ".render-"));
  if (!pathIsInside(qaLessonDir, renderTemp)) throw new BuildError("Unsafe QA render directory");
  const renders = Array.from({ length: expectedPages }, (_, index) => ({
    page: index + 1,
    prefix: path.join(qaLessonDir, `p${String(index + 1).padStart(2, "0")}`),
  }));
  const result = await runCommand(pdftoppmPath,
    ["-png", "-r", "96", "-f", "1", "-l", String(expectedPages), pdfPath, path.join(renderTemp, "p")],
    { timeoutMs: 120000 });
  if (result.code !== 0) throw new BuildError(`QA 渲染失败：${pdfPath}：${conciseCommandFailure(result)}`);
  for (const item of renders) {
    const rendered = path.join(renderTemp, `p-${String(item.page).padStart(String(expectedPages).length, "0")}.png`);
    if (!(await fileExists(rendered))) throw new BuildError(`QA 缺页：${pdfPath} 第${item.page}页`);
    await rename(rendered, `${item.prefix}.png`);
  }
  // The validated task-owned directory is now empty; no source/user files live here.
  await rm(renderTemp, { recursive: true });
  return renders.map((item) => `${item.prefix}.png`);
}

async function writeUtf8(filePath, content) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, content, "utf8");
}

async function writeJson(filePath, value) {
  await writeUtf8(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

export function makeReadme(manifest) {
  const totalVisuals = manifest.artifacts.reduce((sum, artifact) => sum + artifact.visuals.length, 0);
  const lines = [
    "# 大学物理1 / 大学物理2 课堂课件",
    "",
    `本目录包含 ${manifest.artifactCount} 次课课堂课件，共 ${manifest.artifacts.reduce((sum, item) => sum + item.slideCount, 0)} 页。每次课按 ${TEACHING_HOURS_PER_LESSON} 课时、${CLASS_DURATION_MINUTES} 分钟设计，同时提供 UTF-8 Markdown 源文件和 16:9 PDF（960×540 pt）；全套课件包含 ${totalVisuals} 幅统一配色的原创物理示意图。`,
    "",
    "## 使用说明",
    "",
    "- Markdown 保留 YAML front matter、分页标记与 LaTeX 公式源，便于后续维护。",
    "- PDF 使用本地字体与本地公式渲染，不需要联网。",
    `- 每次课保留 ${EXPECTED_VISUALS_PER_LESSON} 幅基础情景图，另按题答分离要求加入无答案题目版图景；实际图示页码见 \`manifest.json\`。SVG 源图保存在该课 \`assets\` 子目录，可单独修改。`,
    "- 问题页仅保留题干、已知条件和问题图；答案页重复完整题目并显示参考答案。主例题答案页采用题目与解题过程分栏布局，标题不额外加括号‘解答’。",
    "- 图示统一使用深蓝、青色与金黄色，不使用参考课件页面截图。课堂页面保留物理说明图注，不显示来源行。",
    "- 图中公式使用本地 TeX 编译后的矢量路径，正确保留上下标、分式和矢量箭头；相应 TeX 源记录在 SVG 的 `data-math-tex` 属性中。",
    "- 24页基础结构覆盖导入、概念建构、关键推导、分步例题、课堂互动、即时练习、易错辨析、小结与作业；另按需加入独立题目页，总时长仍为90分钟。",
    "- 每份课件的页脚给出课程、课次和页码。",
    "- `manifest.json` 记录文件路径与 SHA-256；`build-report.json` 记录版面及 PDF 校验结果。",
    "- `视觉素材来源.json` 仅供维护，记录图示内容的参考材料与 SVG 哈希，不参与课堂显示。",
    "",
  ];
  for (const course of manifest.courses) {
    lines.push(`## ${course.course}`, "");
    for (const artifact of manifest.artifacts.filter((item) => item.course === course.course)) {
      lines.push(
        `- 第${String(artifact.lessonNo).padStart(2, "0")}课 ${artifact.title}（${artifact.slideCount}页）：[PDF](<${artifact.pdf}>) · [Markdown](<${artifact.markdown}>)`,
      );
    }
    lines.push("");
  }
  const homeworkArtifacts = manifest.artifacts.filter((item) => item.homework);
  if (homeworkArtifacts.length) {
    lines.push("## 教材作业安排", "", "作业以祝之光《物理学》（第五版）教材各节末的习题为准，已逐题核对教材本体。下表页码均为教材印刷页；知识库PDF对应页码比印刷页大8。必做为提交任务，选做为拓展练习；题号后括号中的子问限定做题范围。", "",
      "| 课程 | 课次 | 教材复习 | 必做（印刷页） | 选做（印刷页） |", "| --- | --- | --- | --- | --- |");
    for (const artifact of homeworkArtifacts) {
      const h = artifact.homework;
      lines.push(`| ${artifact.course} | ${String(artifact.lessonNo).padStart(2, "0")} | ${h.review} | ${h.required.join("；")}（${h.requiredPages}） | ${h.optional.join("；")}（${h.optionalPages}） |`);
    }
    lines.push("");
  }
  return `${lines.join("\n")}\n`;
}

async function build(options) {
  const generatedAt = new Date().toISOString();
  await mkdir(options.out, { recursive: true });
  const reportPath = path.join(options.out, "build-report.json");
  const report = {
    schemaVersion: 1,
    status: "running",
    startedAt: generatedAt,
    finishedAt: null,
    inputs: {
      course1: relativeForReport(options.course1),
      course2: relativeForReport(options.course2),
      visuals: relativeForReport(options.visuals),
      questionVisuals: options.questionVisuals ? relativeForReport(options.questionVisuals) : null,
    },
    output: options.out,
    qaDir: options.qaDir,
    runtime: {
      node: process.version,
      nodeExecutable: process.execPath,
      edgeExecutable: EDGE_EXECUTABLE,
      networkPolicy: "offline; http/https requests aborted",
    },
    teachingPlan: {
      slidesPerLesson: EXPECTED_SLIDES_PER_LESSON,
      teachingHoursPerLesson: TEACHING_HOURS_PER_LESSON,
      durationMinutes: CLASS_DURATION_MINUTES,
      visualsPerLesson: EXPECTED_VISUALS_PER_LESSON,
      visualSlides: [...EXPECTED_VISUAL_SLIDES],
    },
    formulas: null,
    summary: null,
    lessons: [],
    warnings: [],
    errors: [],
  };

  let browser;
  try {
    const [course1, course2, css, markedImport, playwrightImport, pdfLibImport] = await Promise.all([
      loadCourse(options.course1, "大学物理1", options.allowPartial),
      loadCourse(options.course2, "大学物理2", options.allowPartial),
      readFile(THEME_PATH, "utf8"),
      importBundled("marked"),
      importBundled("playwright"),
      importBundled("pdf-lib"),
    ]);
    const marked = markedImport.module.marked ?? markedImport.module.default?.marked ?? markedImport.module.default;
    const chromium = playwrightImport.module.chromium ?? playwrightImport.module.default?.chromium;
    const PDFDocument = pdfLibImport.module.PDFDocument ?? pdfLibImport.module.default?.PDFDocument;
    if (!marked?.parse || !chromium || !PDFDocument) {
      throw new BuildError("bundled Node 模块接口不符合预期（marked/playwright/pdf-lib）");
    }
    report.runtime.packages = {
      marked: await packageVersion(markedImport.root, "marked"),
      playwright: await packageVersion(playwrightImport.root, "playwright"),
      pdfLib: await packageVersion(pdfLibImport.root, "pdf-lib"),
      moduleRoot: markedImport.root,
    };

    let courses = [course1, course2];
    const visualCatalog = await loadVisuals(options.visuals, courses, options.allowPartial, options.questionVisuals);
    if (options.limit !== null) {
      courses = courses.map((course) => ({ ...course, lessons: course.lessons.slice(0, options.limit) }));
    }
    if (options.only !== null) {
      const [selectedCourse, selectedLesson] = options.only.split(":");
      courses = courses.filter(course => course.course === selectedCourse)
        .map(course => ({ ...course, lessons: course.lessons.filter(lesson => lesson.no === Number(selectedLesson)) }));
      if (courses[0]?.lessons.length !== 1) throw new BuildError("--only 找不到指定课次");
    }
    const expectedArtifacts = courses.reduce((sum, course) => sum + course.lessons.length, 0);
    if (!options.allowPartial && expectedArtifacts !== 32) {
      throw new BuildError(`正式构建必须产生32课，当前输入会产生 ${expectedArtifacts} 课`);
    }

    const equations = [];
    for (const course of courses) {
      for (const lesson of course.lessons) {
        for (const slide of lesson.slides) if (slide.equation) equations.push(slide.equation);
      }
    }
    const uniqueEquations = [...new Set(equations)];
    const equationRenderer = new EquationRenderer(options.cacheDir);
    const equationTools = await equationRenderer.initialize();
    equationRenderer.stats.references = equations.length;
    equationRenderer.stats.unique = uniqueEquations.length;
    if (!equationTools.available) report.warnings.push(equationTools.fallbackReason);
    const formulaResults = await mapLimit(uniqueEquations, options.formulaJobs, (equation) =>
      equationRenderer.render(equation),
    );
    const formulaMap = new Map(uniqueEquations.map((equation, index) => [equation, formulaResults[index]]));
    report.formulas = {
      ...equationTools,
      ...equationRenderer.stats,
      cacheDir: options.cacheDir,
      failures: equationRenderer.failures,
    };

    if (!(await fileExists(EDGE_EXECUTABLE))) {
      throw new BuildError(`找不到显式指定的 Microsoft Edge：${EDGE_EXECUTABLE}`);
    }
    let pdftoppmPath = null;
    if (options.qaDir) {
      pdftoppmPath = await locateExecutable("pdftoppm");
      if (!pdftoppmPath) throw new BuildError("指定了 --qa-dir，但本机未探测到 pdftoppm");
      await mkdir(options.qaDir, { recursive: true });
    }

    browser = await chromium.launch({
      executablePath: EDGE_EXECUTABLE,
      headless: true,
      args: [
        "--disable-background-networking",
        "--disable-component-update",
        "--disable-default-apps",
        "--disable-sync",
        "--no-first-run",
        "--no-default-browser-check",
      ],
    });
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1,
      offline: true,
    });
    const page = await context.newPage();
    const blockedRequests = [];
    await page.route("**/*", async (route) => {
      const url = route.request().url();
      if (/^https?:/i.test(url)) {
        blockedRequests.push(url);
        await route.abort("blockedbyclient");
      } else {
        await route.continue();
      }
    });
    await page.emulateMedia({ media: "print" });

    const artifacts = [];
    for (const course of courses) {
      for (const lesson of course.lessons) {
        const lessonLabel = `${course.course} 第${String(lesson.no).padStart(2, "0")}课《${lesson.title}》`;
        process.stdout.write(`[build] ${lessonLabel}\n`);
        const lessonDirectoryName = `${String(lesson.no).padStart(2, "0")}_${safeDirectoryPart(lesson.title)}`;
        const lessonDir = path.join(options.out, course.course, lessonDirectoryName);
        const markdownPath = path.join(lessonDir, "lesson.md");
        const pdfPath = path.join(lessonDir, "lesson.pdf");
        await mkdir(lessonDir, { recursive: true });

        const visualMap = await prepareLessonVisuals(course, lesson, lessonDir, visualCatalog);
        const markdown = lessonMarkdown(course, lesson, formulaMap, visualMap, generatedAt);
        await writeUtf8(markdownPath, markdown);
        const html = lessonHtml(course, lesson, formulaMap, visualMap, css, marked);
        await page.setContent(html, { waitUntil: "load" });
        await page.evaluate(() => document.fonts.ready);
        const fittedText = await fitDenseText(page);
        const dom = await inspectDom(page);
        validateDomReport(dom, lessonLabel, lesson.slides.length, visualMap.size);

        await page.pdf({
          path: pdfPath,
          printBackground: true,
          preferCSSPageSize: true,
          displayHeaderFooter: false,
          margin: { top: 0, right: 0, bottom: 0, left: 0 },
        });
        const pdf = await validatePdf(pdfPath, PDFDocument, lesson.slides.length);
        const qaFiles = options.qaDir
          ? await renderQaPages(
            pdfPath,
            path.join(options.qaDir, course.course, lessonDirectoryName),
            pdftoppmPath,
            lesson.slides.length,
          )
          : [];
        const markdownBytes = await readFile(markdownPath);
        const artifact = {
          course: course.course,
          lessonNo: lesson.no,
          week: lesson.week,
          chapter: lesson.chapter,
          title: lesson.title,
          teachingHours: TEACHING_HOURS_PER_LESSON,
          durationMinutes: lesson.durationMinutes,
          questionOnlyPages: lesson.slides.flatMap((slide, index) => slide.questionOnly ? [index + 1] : []),
          questionScenePages: lesson.slides.flatMap((slide, index) => slide.questionScene ? [index + 1] : []),
          pageRoles: lesson.slides.map((slide, index) => ({
            page: index + 1, sourceSlide: slide.sourceSlide, questionOnly: !!slide.questionOnly,
            questionScene: !!slide.questionScene, hasAnswer: !!slide.answer,
            repeatedQuestion: slide.questionBullets.length > 0,
            label: slideRole(slide),
          })),
          answerOnlyPages: lesson.slides.flatMap((slide, index) => slide.answerOnly ? [index + 1] : []),
          homework: lesson.homework,
          slideTimings: lesson.slides.map((slide, index) => ({
            slide: index + 1,
            minutes: slide.minutes,
          })),
          directory: toPosix(path.relative(options.out, lessonDir)),
          markdown: toPosix(path.relative(options.out, markdownPath)),
          pdf: toPosix(path.relative(options.out, pdfPath)),
          slideCount: pdf.pageCount,
          pageSizePt: { width: PDF_WIDTH_PT, height: PDF_HEIGHT_PT },
          sha256: { markdown: sha256(markdownBytes), pdf: pdf.sha256 },
          bytes: { markdown: markdownBytes.length, pdf: pdf.bytes },
          formulas: lesson.slides.filter((slide) => slide.equation).map((slide) => ({
            hash: sha256(slide.equation).slice(0, 12),
            status: formulaMap.get(slide.equation)?.status ?? "none",
          })),
          visuals: [...visualMap.entries()].map(([slide, visual]) => ({
            slide,
            file: toPosix(path.relative(options.out, visual.outputPath)),
            sha256: visual.sha256,
            sourceSha256: visual.sourceSha256,
            removedDuplicateHeading: visual.removedDuplicateHeading,
            bytes: visual.bytes,
            width: visual.width,
            height: visual.height,
            alt: visual.alt,
            caption: visual.caption,
            credit: visual.credit,
            sourcePdf: visual.sourcePdf,
            sourcePage: visual.sourcePage,
            cropHint: visual.cropHint,
            layout: visual.layout,
            questionScene: lesson.slides[slide - 1].questionScene,
          })),
          qaFiles: qaFiles.map((file) => toPosix(path.relative(options.qaDir, file))),
        };
        artifacts.push(artifact);
        report.lessons.push({
          course: course.course,
          lessonNo: lesson.no,
          title: lesson.title,
          status: "ok",
          durationMinutes: lesson.durationMinutes,
          slideTimings: lesson.slides.map((slide, index) => ({
            slide: index + 1,
            minutes: slide.minutes,
          })),
          dom: {
            slideCount: dom.slideCount,
            visualCount: dom.visualCount,
            overflowCount: dom.overflow.length,
            outOfBoundsCount: dom.outOfBounds.length,
            brokenImageCount: dom.brokenImages.length,
            badSvgCount: dom.badSvg.length,
            badVisualCount: dom.badVisuals.length,
            minBodyFontPx: dom.minBodyFontPx,
            fonts: dom.fontChecks,
            fittedText,
          },
          pdf: { pageCount: pdf.pageCount, pageSizePt: { width: PDF_WIDTH_PT, height: PDF_HEIGHT_PT } },
        });
      }
    }
    if (blockedRequests.length) {
      throw new BuildError("页面尝试访问网络资源，已阻止", blockedRequests);
    }

    const manifest = {
      schemaVersion: 1,
      generatedAt,
      artifactCount: artifacts.length,
      pairCount: artifacts.length,
      courses: courses.map((course) => ({
        course: course.course,
        lessonCount: course.lessons.length,
        source: relativeForReport(course.sourcePath),
      })),
      format: {
        markdownEncoding: "UTF-8",
        slidesPerLesson: new Set(artifacts.map(item => item.slideCount)).size === 1 ? artifacts[0].slideCount : null,
        baseSlidesPerLesson: EXPECTED_SLIDES_PER_LESSON,
        teachingHoursPerLesson: TEACHING_HOURS_PER_LESSON,
        classDurationMinutes: CLASS_DURATION_MINUTES,
        visualsPerLesson: EXPECTED_VISUALS_PER_LESSON,
        visualSlides: [...EXPECTED_VISUAL_SLIDES],
        pdfPageSizePt: { width: PDF_WIDTH_PT, height: PDF_HEIGHT_PT },
        aspectRatio: "16:9",
      },
      artifacts,
    };
    await writeJson(path.join(options.out, "manifest.json"), manifest);
    const visualSourceIndex = {
      schemaVersion: 1,
      generatedAt,
      visualCount: artifacts.reduce((sum, artifact) => sum + artifact.visuals.length, 0),
      uniqueCount: new Set(artifacts.flatMap(artifact => artifact.visuals.map(visual => visual.sha256))).size,
      visuals: artifacts.flatMap((artifact) => artifact.visuals.map((visual) => ({
        course: artifact.course,
        lessonNo: artifact.lessonNo,
        lessonTitle: artifact.title,
        ...visual,
      }))),
    };
    await writeJson(path.join(options.out, "视觉素材来源.json"), visualSourceIndex);
    await writeUtf8(path.join(options.out, "README.md"), makeReadme(manifest));

    report.status = "success";
    report.finishedAt = new Date().toISOString();
    report.summary = {
      courses: courses.length,
      lessons: artifacts.length,
      markdownFiles: artifacts.length,
      pdfFiles: artifacts.length,
      pdfPages: artifacts.reduce((sum, item) => sum + item.slideCount, 0),
      slidesPerLesson: new Set(artifacts.map(item => item.slideCount)).size === 1 ? artifacts[0].slideCount : null,
      slideCountRange: { min: Math.min(...artifacts.map(item => item.slideCount)), max: Math.max(...artifacts.map(item => item.slideCount)) },
      teachingHoursPerLesson: TEACHING_HOURS_PER_LESSON,
      classDurationMinutes: CLASS_DURATION_MINUTES,
      visualsPerLesson: EXPECTED_VISUALS_PER_LESSON,
      visualSlides: [...EXPECTED_VISUAL_SLIDES],
      visualFiles: artifacts.reduce((sum, artifact) => sum + artifact.visuals.length, 0),
      uniqueVisuals: new Set(artifacts.flatMap(artifact => artifact.visuals.map(visual => visual.sha256))).size,
      questionPages: artifacts.reduce((sum, artifact) => sum + artifact.questionScenePages.length, 0),
      insertedQuestionPages: artifacts.reduce((sum, artifact) => sum + artifact.questionOnlyPages.length, 0),
      qaPngFiles: artifacts.reduce((sum, artifact) => sum + artifact.qaFiles.length, 0),
    };
    report.teachingPlan.slidesPerLesson = report.summary.slidesPerLesson;
    report.teachingPlan.baseSlidesPerLesson = EXPECTED_SLIDES_PER_LESSON;
    await writeJson(reportPath, report);
    process.stdout.write(`[done] 已生成 ${artifacts.length} 对 Markdown + PDF：${options.out}\n`);
    return { manifest, report };
  } catch (error) {
    report.status = "failed";
    report.finishedAt = new Date().toISOString();
    report.errors.push({
      name: error.name,
      message: error.message,
      details: error.details,
      stack: error.stack,
    });
    try {
      await writeJson(reportPath, report);
    } catch {
      // Preserve the original build error.
    }
    throw error;
  } finally {
    await browser?.close();
  }
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
    if (options.help) {
      process.stdout.write(usage());
      return;
    }
    await build(options);
  } catch (error) {
    process.stderr.write(`[error] ${error.message}\n`);
    if (error.details) process.stderr.write(`${JSON.stringify(error.details, null, 2)}\n`);
    process.stderr.write("使用 --help 查看参数说明。\n");
    process.exitCode = 1;
  }
}

// Conversion adapters reuse the tested renderer without rebuilding or changing
// the published Markdown/PDF lessons.
export { lessonHtml, lessonMarkdown, EquationRenderer, fitDenseText, inspectDom,
  validateDomReport, loadCourse, loadVisuals, prepareLessonVisuals };

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
