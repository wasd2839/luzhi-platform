import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { stacks } from "./stacks.js";
export const sections = [
  [
    "ui",
    "组件样式库",
    "grid",
    "COMPONENT LIBRARY",
    "按用途查找原生组件、预览效果并获取源码。",
  ],
  [
    "design",
    "设计规范",
    "palette",
    "DESIGN FOUNDATIONS",
    "统一界面的颜色、间距与无障碍标准。",
  ],
  [
    "frontend",
    "前端开发",
    "code",
    "FRONTEND LIBRARY",
    "可复用的浏览器端交互与数据处理实现。",
  ],
  [
    "backend",
    "后端开发",
    "server",
    "BACKEND LIBRARY",
    "服务端接口、校验与运行状态的基础实现。",
  ],
  [
    "prompts",
    "开发提示词",
    "prompt",
    "PROMPT LIBRARY",
    "为 Agent 提供可执行的开发任务说明。",
  ],
  [
    "ops",
    "运维指令",
    "terminal",
    "OPERATIONS LIBRARY",
    "面向小型服务器的检查和运维流程。",
  ],
];
export function loadResources(root) {
  const ids = new Set(),
    names = new Set(sections.map((s) => s[0]));
  const owned = readdirSync(root)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => JSON.parse(readFileSync(join(root, f), "utf8")));
  return owned.map((raw) => {
    const r = { version: "1.0.0", ...raw };
    if (r.section === "ui") {
      r.stack ??= "unspecified";
      if (!stacks.some(s => s.id === r.stack)) throw Error("未知技术栈：" + r.stack);
    }
    if (
      typeof r.id !== "string" ||
      !/^[a-z][a-z0-9.-]{1,99}$/.test(r.id) ||
      ids.has(r.id) ||
      !names.has(r.section) ||
      !["name", "group", "summary", "usage", "version"].every(
        (k) => typeof r[k] === "string" && r[k].trim(),
      ) ||
      !Array.isArray(r.tags) ||
      !r.tags.every((t) => typeof t === "string") ||
      !Array.isArray(r.files) ||
      !r.files.length ||
      !r.files.every(
        (f) =>
          f &&
          typeof f.content === "string" &&
          typeof f.language === "string" &&
          typeof f.path === "string" &&
          /^[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(f.path),
      )
    )
      throw Error("资源格式错误或 ID 重复：" + r.id);
    ids.add(r.id);
    return r;
  });
}
export function metadata(r) {
  const { id, name, section, group, summary, tags, version } = r;
  return {
    id,
    name,
    section,
    group,
    summary,
    tags,
    version,
    ...(r.thumbnail ? {icon_preview:"/native/"+r.id.slice("ui.animate.".length)+"/thumbnail.svg"} : {}),
    ...(r.section === "ui" ? {stack:r.stack} : {}),
    ...(r.id === "ui.studio-sidebar" ? {reference:r.reference, dependencies:r.dependencies} : {}),
    ...(r.live_preview ? {reference:r.reference, dependencies:r.dependencies, live_preview:r.live_preview} : {}),
    ...(existsSync(new URL("../public/previews/" + id + ".dark.png", import.meta.url)) ? {preview_dark:"/previews/"+id+".dark.png"} : {}),
    preview: existsSync(
      new URL("../public/previews/" + id + ".png", import.meta.url),
    )
      ? "/previews/" + id + ".png"
      : null,
  };
}
