import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, extname } from "node:path";
import { fileURLToPath } from "node:url";

// 根目录锚定「脚本自身位置」而非 process.cwd()：脚本有两条调用路径——
// `pnpm --filter frontend run lint:*`（cwd = app 根）与 lint-staged 的 pre-commit
// 任务（worker 进程的 cwd 不受控）。依赖 cwd 会在后者下扫空目录或直接报错。
const PKG_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// 设计宪法 §6 图标治理（docs/design/PRINCIPLES.md）：
// 业务侧 UI 图标唯一库 lucide-react。原「@lobehub/icons 仅限 AI 供应商/品牌 logo」的例外随内置 AI
// 与 CLI 服务商退役一并取消（ADR-023，2026-12-22），该依赖已摘除，重新引入会被本规则拦下。
// 其余图标库 import 一律禁止。
//
// 过渡期例外（批 0，2026-12-25）：@hugeicons/react + @hugeicons/core-free-icons 随 affectui
// 组件库（拷贝式，src/components/aui/）引入，组件自带图标配方走 hugeicons；消费 aui 组件
// 传图标同样用该包。故这两个包名**全库放行**（lucide 仍合法，双库过渡；其余 hints 表不变）。
const ROOT = join(PKG_ROOT, "src");
const TARGET_EXT = new Set([".ts", ".tsx"]);

const ALLOWED_ICON_IMPORTS = new Set([
  "lucide-react",
  // affectui 拷贝件及其消费方的图标库（批 0，2026-12-25；收口时机待 aui 迁移完成裁决）
  "@hugeicons/react",
  "@hugeicons/core-free-icons",
]);
const ICON_IMPORT_REGEX = /from\s+["']([^"']+)["']/g;
// 常见图标库包名特征（按需扩充）
const ICON_PACKAGE_HINTS = [
  /^@lobehub\/icons(-react)?(\/|$)/,
  /^@?react-icons(\/|$)/,
  /^@heroicons(\/|$)/,
  /^@phosphor-icons(\/|$)/,
  /^@iconify(\/|$)/,
  /^@radix-ui\/react-icons$/,
  /^@tabler\/icons(-react)?$/,
  /^feather-icons$/,
  /^bootstrap-icons$/,
  /^@mui\/icons-material$/,
];

function walk(dir) {
  const entries = readdirSync(dir);
  const files = [];
  for (const entry of entries) {
    const abs = join(dir, entry);
    const stat = statSync(abs);
    if (stat.isDirectory()) {
      files.push(...walk(abs));
      continue;
    }
    if (TARGET_EXT.has(extname(abs))) {
      files.push(abs);
    }
  }
  return files;
}

const offenders = [];
for (const file of walk(ROOT)) {
  const text = readFileSync(file, "utf8");
  for (const match of text.matchAll(ICON_IMPORT_REGEX)) {
    const pkg = match[1];
    if (ALLOWED_ICON_IMPORTS.has(pkg)) continue;
    const isRelative = pkg.startsWith(".") || pkg.startsWith("@/");
    if (isRelative) continue; // 项目内部组件不走此规则
    if (ICON_PACKAGE_HINTS.some((re) => re.test(pkg))) {
      offenders.push({ file, pkg });
    }
  }
}

if (offenders.length > 0) {
  const lines = offenders.map((o) => `${o.file}: "${o.pkg}"`);
  console.error(
    "Found non-approved icon library imports (宪法 §6：UI 图标唯一 lucide-react):\n" +
      lines.join("\n")
  );
  process.exit(1);
}

console.log("Icon library governance check passed.");
