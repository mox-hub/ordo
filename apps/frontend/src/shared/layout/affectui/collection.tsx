/* affectUI screens/files.tsx @32459ff · 由 scripts/sync-affectui-screens.mjs 生成 */
import type { CSSProperties, ReactNode } from 'react';
import './collection.css';

export function SectionHead({ title, count, left, right }: { title: string; count?: number; left?: ReactNode; right?: ReactNode }) {
  return (
    <div className="ui-as-section-head" data-inline={!left || undefined}>
      <h2 className="ui-as-section-head__title">
        {title}
        {count != null && <span className="ui-as-section-head__count">{count}</span>}
      </h2>
      {(left || right) && (
        <div className="ui-as-toolbar">
          <div className="ui-as-toolbar__left">{left}</div>
          <div className="ui-as-toolbar__right">{right}</div>
        </div>
      )}
    </div>
  );
}
export const FolderMark = () => (
  <svg className="ui-as-folder-card__mark" viewBox="0 0 67 67" fill="none" aria-hidden="true">
    <path d="M11.17 15.35v15.36h44.67v-6.98c0-3.86-3.13-6.98-6.98-6.98H33.5l-3.93-5.89a5.58 5.58 0 0 0-4.64-2.49h-6.78c-3.86 0-6.98 3.13-6.98 6.98Z" fill="var(--asset-folder-back)" />
    <path d="M33.5 16.75l-3.93-5.89a5.58 5.58 0 0 0-4.64-2.49h-6.78c-3.86 0-6.98 3.13-6.98 6.98v15.36h44.67v-6.98c0-3.86-3.13-6.98-6.98-6.98H33.5Zm0 0h-9.77" stroke="var(--asset-folder-back)" strokeWidth="4.19" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M6.59 42.38c-1.05-5.26-1.57-7.89-.08-9.67l.31-.34c1.66-1.66 4.59-1.66 10.45-1.66h32.46c5.86 0 8.79 0 10.45 1.66l.31.34c1.49 1.78.97 4.41-.08 9.67-1.51 7.56-2.26 11.34-5.1 13.66l-.6.46c-3.01 2.13-7.23 2.13-15.66 2.13h-11.1c-8.43 0-12.64 0-15.66-2.13l-.6-.46c-2.84-2.32-3.6-6.1-5.1-13.66Z" fill="var(--asset-folder-front)" stroke="var(--asset-folder-front)" strokeWidth="4.19" />
  </svg>
);
export const FolderHeadingMark = () => (
  <svg className="ui-as-folder-head__mark" viewBox="0 0 67 67" fill="none" aria-hidden="true">
    <path d="M11.17 15.35v15.36h44.67v-6.98c0-3.86-3.13-6.98-6.98-6.98H33.5l-3.93-5.89a5.58 5.58 0 0 0-4.64-2.49h-6.78c-3.86 0-6.98 3.13-6.98 6.98Z" fill="var(--asset-folder-back)" />
    <path d="M33.5 16.75l-3.93-5.89a5.58 5.58 0 0 0-4.64-2.49h-6.78c-3.86 0-6.98 3.13-6.98 6.98v15.36h44.67v-6.98c0-3.86-3.13-6.98-6.98-6.98H33.5Zm0 0h-9.77" stroke="var(--asset-folder-back)" strokeWidth="4.19" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M6.59 42.38c-1.05-5.26-1.57-7.89-.08-9.67l.31-.34c1.66-1.66 4.59-1.66 10.45-1.66h32.46c5.86 0 8.79 0 10.45 1.66l.31.34c1.49 1.78.97 4.41-.08 9.67-1.51 7.56-2.26 11.34-5.1 13.66l-.6.46c-3.01 2.13-7.23 2.13-15.66 2.13h-11.1c-8.43 0-12.64 0-15.66-2.13l-.6-.46c-2.84-2.32-3.6-6.1-5.1-13.66Z" fill="var(--asset-folder-front)" stroke="var(--asset-folder-front)" strokeWidth="4.19" />
  </svg>
);
export function FolderHeading({title, actions, mark}: {title: ReactNode; actions?: ReactNode; mark?: ReactNode}) {
  return (
        <header className="ui-as-folder-head">
          {mark ?? <FolderHeadingMark />}
          <h1 className="ui-as-page-title">{title}</h1>
          <span className="ui-as-folder-head__actions">
{actions}
</span></header>);
}
export function FolderButton({name,meta,mark,onOpen,selected,index=0}:{
 name:string;meta:ReactNode;mark?:ReactNode;onOpen:()=>void;selected?:boolean;index?:number;
}){return (
              <button

                type="button"
                className="ui-as-folder-card ui-as-rise"
                style={{ "--i": index } as CSSProperties}
                onClick={onOpen} aria-pressed={selected}
              >
                {mark ?? <FolderMark />}
                <span className="ui-as-folder-card__text">
                  <b title={name}>{name}</b>
                  <span className="ui-as-meta">
{meta}
                  </span>
                </span>
              </button>
);}
export type FileType = "DOC" | "PDF" | "XLS";
export type FileItem = { name: string; type: FileType; extension?: string };

const colors: Record<FileType, "blue" | "rose" | "emerald"> = { DOC: "blue", PDF: "rose", XLS: "emerald" };

export function FileCard({ file, meta, onOpen }: { file: FileItem; meta: ReactNode; /** Called when the card is clicked or pressed */ onOpen?: (file: FileItem) => void }) {
  return (
    <button type="button" className="ui-as-template" title={file.name} onClick={onOpen && (() => onOpen(file))}>
      <span className="ui-as-template__preview">
        <DocPreview type={file.type} extension={file.extension} color={colors[file.type]} />
      </span>
      <b className="ui-as-template__name">{file.name}</b>
      <span className="ui-as-meta">{meta}</span>
    </button>
  );
}

/** The lines on each kind of page: one row per array, widths in % */
const docRows: Record<FileType, number[][]> = {
  DOC: [[100], [31, 31, 31], [48, 48], [31, 31, 31], [24, 48, 24], [31, 31]],
  PDF: [[100], [48, 48], [31, 62]],
  XLS: [[31, 31, 31], [31, 31, 31], [31, 31, 31], [31, 31, 31], [31, 31, 31]],
};

/**
 * File illustration: a small white page with hairline rows of content, its top right corner cut off,
 * and a colored tag with the type overlapping its lower left corner. On hover the page lifts a little.
 */
function DocPreview({ type, color, extension }: { extension?:string; type: FileType; color: "blue" | "rose" | "emerald" }) {
  return (
    <span className="ui-as-doc" data-color={color} aria-hidden="true">
      <span className="ui-as-doc__art">
        <span className="ui-as-doc__page" data-type={type}>
          {type === "PDF" && <span className="ui-as-doc__image" />}
          <span className="ui-as-doc__rows">
            {docRows[type].map((row, r) => (
              <span key={r} className="ui-as-doc__row">
                {row.map((w, k) => (
                  <i key={k} style={{ width: `${w}%` }} />
                ))}
              </span>
            ))}
          </span>
        </span>
        <span className="ui-as-doc__type">{extension || type}</span>
      </span>
    </span>
  );
}
