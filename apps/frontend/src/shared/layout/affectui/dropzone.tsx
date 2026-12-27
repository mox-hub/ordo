/* affectUI screens/../components/dropzone-clean.tsx @32459ff · 由 scripts/sync-affectui-screens.mjs 生成 */
import './dropzone.css';
const ext = (name: string) => (name.includes(".") ? name.split(".").pop()!.toLowerCase() : "");

const KINDS: { exts: string[]; color: string }[] = [
  { exts: ["pdf"], color: "var(--asset-pdf)" },
  { exts: ["xls", "xlsx", "csv", "numbers"], color: "var(--asset-sheet)" },
  { exts: ["doc", "docx", "txt", "md", "pages", "rtf"], color: "var(--asset-doc)" },
  { exts: ["png", "jpg", "jpeg", "gif", "webp", "svg", "heic", "avif"], color: "var(--asset-image)" },
  { exts: ["mp4", "mov", "webm", "mp3", "wav"], color: "var(--asset-media)" },
  { exts: ["ppt", "pptx", "key"], color: "var(--asset-slides)" },
];
const kindColor = (name: string) => KINDS.find((k) => k.exts.includes(ext(name)))?.color ?? "var(--asset-file)";

const Glyph = ({ d, solid, className }: { d: string; solid?: boolean; className?: string }) => (
  <svg
    viewBox={solid ? "0 0 16 16" : "0 0 24 24"}
    className={["ui-dzc__glyph", className].filter(Boolean).join(" ")}
    data-solid={solid || undefined}
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);
const icons = {
  upload: "M12 15V4M7.5 8.5 12 4l4.5 4.5M5 15v3.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V15",
  close: "M7 7l10 10M17 7 7 17",
  retry: "M20 12a8 8 0 1 1-2.34-5.66L20 8.5M20 4v4.5h-4.5",
  /* Solid, 16 grid */
  checkCircle: "M1.5 8a6.5 6.5 0 1 1 13 0 6.5 6.5 0 0 1-13 0Zm8.9-1.2a.5.5 0 0 0-.8-.6L7.44 9.23 6.35 8.15a.5.5 0 1 0-.7.7l1.5 1.5a.5.5 0 0 0 .76-.06l2.5-3.5Z",
  alertCircle: "M1.5 8a6.5 6.5 0 1 1 13 0 6.5 6.5 0 0 1-13 0ZM8 4.6a.6.6 0 0 0-.6.6v3.2a.6.6 0 0 0 1.2 0V5.2a.6.6 0 0 0-.6-.6Zm0 6.9a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Z",
};

function FileBadge({ name, end }: { name: string; end?: boolean }) {
  const label = (ext(name) || "file").slice(0, 4).toUpperCase();
  const width = Math.max(18, label.length * 5.2 + 8);
  const x = end ? 30 - width : 0;
  return (
    <svg viewBox="0 0 30 36" className="ui-dzc__badge" aria-hidden="true">
      <path d="M5 1h14l10 10v20a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4V5a4 4 0 0 1 4-4z" className="ui-dzc__badge-sheet" />
      <path d="M19 1v6a4 4 0 0 0 4 4h6" className="ui-dzc__badge-fold" />
      <rect x={x} y="19" width={width} height="11" rx="3" fill={kindColor(name)} fillOpacity="0.12" />
      <text x={x + 4} y="27.2" className="ui-dzc__badge-text" fill={kindColor(name)}>
        {label}
      </text>
    </svg>
  );
}

/** A PDF and a PNG behind the upload sheet – they fan out while files are dragged over */
export function UploadStack() {
  return (
    <span className="ui-dzc__stack" aria-hidden="true">
      <span className="ui-dzc__sheet ui-dzc__sheet-l">
        <FileBadge name="file.pdf" />
      </span>
      <span className="ui-dzc__sheet ui-dzc__sheet-r">
        <FileBadge name="file.png" end />
      </span>
      <span className="ui-dzc__sheet ui-dzc__sheet-m">
        <Glyph d={icons.upload} />
      </span>
    </span>
  );
}
