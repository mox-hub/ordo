// 本地 affectUI 32459ff，按原屏区域提取。更新快照先审查差异，避免导入演示状态。
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = process.argv[2] || 'D:/workspace/affectui';
const target = fileURLToPath(new URL('../src/shared/layout/affectui/', import.meta.url));
const check = process.argv.includes('--check');
const read = (file) => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const save = (name, from, body) => {
  // 与宿主同名的变量在 Tailwind 中是 HSL 三元组，在上游中是完整颜色。仅隔离名称。
  // 将原屏中彩色的目录与文件插图接到随屏分发的变量。
  if (name === 'collection.tsx' || name === 'dropzone.tsx') {
    const colors = { '#00A1FF':'folder-back','#3CC7FF':'folder-front','#e5484d':'pdf','#1a9a52':'sheet','#0060e2':'doc','#5B5BD6':'image','#e8a20c':'media','#e8590c':'slides','#8f8f8f':'file' };
    body = body.replace(/#[a-fA-F0-9]{6}/g, color => colors[color] ? 'var(--asset-'+colors[color]+')' : color);
  }
  if (name === 'collection.css') body += '\n.ui-as { --asset-folder-back:#00A1FF; --asset-folder-front:#3CC7FF; }\n';
  if (name === 'dropzone.css') body += '\n.ui-dzc { --asset-pdf:#e5484d; --asset-sheet:#1a9a52; --asset-doc:#0060e2; --asset-image:#5B5BD6; --asset-media:#e8a20c; --asset-slides:#e8590c; --asset-file:#8f8f8f; }\n';
  if (name.endsWith('.css')) body = body.replace(/--(card|muted|accent)(?=:|\)|,)/g, '--as-$1');
  const text =
    '/* affectUI screens/' +
    from +
    '.tsx @32459ff · 由 scripts/sync-affectui-screens.mjs 生成 */\n' +
    body.trim().replace(/[ \t]+$/gm, '') +
    '\n';
  if (check) {
    if (read(join(target, name)) !== text) throw new Error(name + ' 与快照不一致');
    return;
  }
  if (existsSync(join(target, name)) && read(join(target, name)) === text) return;
  mkdirSync(target, { recursive: true });
  writeFileSync(join(target, name), text);
};
function source(name, hash) {
  const text = read(join(root, 'screens', name + '.tsx'));
  if (createHash('sha256').update(text).digest('hex') !== hash) {
    throw new Error(name + ' 快照已变更，请先核对所选区段');
  }
  const lines = text.split('\n');
  return (...ranges) =>
    ranges
      .map(([a, b]) =>
        lines
          .slice(a - 1, b)
          .join('\n')
          .trimEnd(),
      )
      .join('\n\n');
}

const shell = source('app-shell', 'ed624482d363025384daadeeb9fed387fd418c3df7457b4f472dccc33a3c3725');
// 保留原屏的网格、侧栏、窄屏抽屉、键盘焦点、拖动、平铺工作区。去掉聊天、引导、示例菜单及文档编辑器。
const base = shell(
  [6413, 6520],
  [6532, 6534],
  [6537, 6645],
  [6655, 6694],
  [6761, 6820],
  [6932, 6965],
  [7214, 7219],
  [7232, 7242],
  [7374, 7482],
  [7565, 7652],
);
const flat = shell([7693, 7713], [7724, 7764]);
save('app-shell.css', 'app-shell', '@layer components {\n' + base + '\n}\n' + flat + '\n}');
save(
  'resizer.tsx',
  'app-shell',
  `import { useRef, useState, type RefObject, type PointerEvent as ReactPointerEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
` +
    shell([236, 236]) +
    '\n\nexport ' +
    shell([1054, 1129]),
);

save(
  'rove.ts',
  'app-shell',
  "import type { KeyboardEvent as ReactKeyboardEvent } from 'react';\n" + shell([1144, 1153]),
);

const tasks = source('agent-tasks', '408c760cf219e52cfd66366b2d7a8bb470914879fe4cca108cc3210fadf21d09');
save(
  'agent-tasks.css',
  'agent-tasks',
  '@layer components {\n' + tasks([1454, 1694]).replace('${GLIDE_MS}', '420') + '\n}',
);
// 进度只用真实步骤。缺少步骤时沿用原屏的空环，完成态单独处理。
save(
  'task-mark.tsx',
  'agent-tasks',
  `type AgentTask = { done?: boolean; status?: string; steps?: { done?: boolean }[] };
` + tasks([523, 526], [1188, 1202]).replace('function TaskMark(', 'export function TaskMark('),
);

// KanbanScreen 的列头、卡片、列表行、详情网格与响应式样式。
// 结构直接提取。拖动、实际状态、写入、翻译及子内容由宿主提供。
const board = source('kanban', '3abfc4b455bcb20ece2489cd657e1dfbb7cee4f61986f008ab28484eba77030a');
save('kanban.css', 'kanban', '@layer components {\n' + board([1199, 1348], [1386, 1478]) + '\n}');
save(
  'kanban.tsx',
  'kanban',
  `
import type { KeyboardEvent, ReactNode } from 'react';
import { HugeiconsIcon as Icon } from '@hugeicons/react';
import { BubbleChatIcon, Attachment01Icon } from '@hugeicons/core-free-icons';

` +
    board([68, 69], [112, 145], [147, 157], [160, 161])
      .replace('const arrowPick', 'export const arrowPick')
      .replace('const Priority', 'export const Priority')
      .replace('const StatusMark', 'export const StatusMark') +
    `

type Card = {
  id: string; title: string; description?: string; comments?: number; attachments?: number;
};
export function KanbanFooter({card, state, commentLabel, fileLabel}: {
  card: Card; state: ReactNode; commentLabel: string; fileLabel: string;
}) {
  return (
` +
    board([326, 326]) +
    '\n        {state}\n' +
    board([333, 348])
      .replace(/title=\{\x60.*comment.*\x60\}/, 'title={commentLabel}')
      .replace(/title=\{\x60.*attachment.*\x60\}/, 'title={fileLabel}') +
    `
}

export function KanbanCardBody({card, column, empty, children}: {
  card: Card; column: Pick<KanbanColumn,'tone'>; empty: string; children: ReactNode;
}) {
  return <article className="ui-kbn-card" data-card={card.id}>
` +
    board([373, 380]).replace('"No description"', 'empty') +
    `
    {children}
  </article>;
}

export function KanbanColumnHead({column, mark, size}: {
  column: Pick<KanbanColumn,'label'>; mark: ReactNode; size: number;
}) {
  return (
` +
    board([554, 560])
      .replace('<Priority tone={column.tone} />', '{mark}')
      .replace('!loading && ', '')
      .replace('list.length', 'size')
      .replace('<span className="ui-kbn-col__label"', '<h3 className="ui-kbn-col__label"')
      .replace('</span>', '</h3>') +
    `
  );
}

export function KanbanListRow({card, number, children}: {
  card: Card; number: ReactNode; children: ReactNode;
}) {
  return <>
` +
    board([628, 637]).replace('issueNumber(card)', 'number').replace('footer(card)', 'children') +
    `
  </>;
}

export function KanbanIssue({label, children, sidebar}: {
  label: string; children: ReactNode; sidebar?: ReactNode;
}) {
  return (
` +
    board([934, 935]).replace(/aria-label=.*/, 'aria-label={label} data-wide={!sidebar || undefined}>') +
    `
        {children}
      </div>
      {sidebar}
    </div>
  );
}

export function KanbanProperties({label, heading, children, meta}: {
  label: string; heading: ReactNode; children: ReactNode; meta?: ReactNode;
}) {
  return (
` +
    board([1075, 1077])
      .replace(' style={{ "--i": 1 } as CSSProperties}', '')
      .replace('aria-label="Details"', 'aria-label={label}')
      .replace('>Details<', '>{heading}<') +
    `
          {children}
        </dl>
        {meta && <span className="ui-kbn-props__meta">{meta}</span>}
      </aside>
  );
}`,
);

// 第三批：只取真实数据能控制的界面。严禁带入自动批准、示例时钟和乐观结案。
const inbox = source('inbox','f7ec76285909560bc8b5ad5696f61671ea9eae95f4a6ec77d0ac71936620bcdf');
const executions = source('agent-executions','0c7ef136324cf1e67d82e2f91654c3755b23a5a8150b79dfd2c8fca2dea67fc5');
const run = source('agent-run-detail','9d0b711da5567ee6ba5d4064a1abc782c5f4ba257f8f1c16146f1d6a7c78020a');
save('inbox.css','inbox','@layer components {\n'+inbox([1818,2037],[2077,2129]).replace('${FOLD_MS}', '280')+'\n}');
save('agent-executions.css','agent-executions','@layer components {\n'+executions([1051,1278])+'\n}');
save('agent-run-detail.css','agent-run-detail','@layer components {\n'+run([654,840])+'\n}');
save('inbox.tsx','inbox',`import type { ReactNode } from 'react';
import { rove } from './rove';

export interface InboxOption { id: string; title: string; summary?: string; recommended?: boolean; pros?: string[]; cons?: string[] }
type InboxFact = { label: string; value: string };

export function InboxRow({item, time, icon, selected, tabStop, onPick}: {
 item: { id: string; question: string; task: string; unread?:boolean; kind:string };
 time: string; icon: ReactNode; selected: boolean; tabStop: boolean; onPick:()=>void;
}){
  return (
` + inbox([1366,1371]).replace(' data-gone={gone || undefined}', '') +
`        aria-label={[item.question,item.task,time].filter(Boolean).join(' · ')}
        tabIndex={tabStop ? 0 : -1}
        title={item.question}
        onClick={onPick}
        onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onPick()}}}
      >
        <span className="ui-ib-row__glyph" data-kind={item.kind} aria-hidden="true">{icon}</span>
` + inbox([1381,1397])+'\nexport '+inbox([1402,1459]).replace('options, value, recommended,', 'options, value, label, recommended,').replace('recommended: string;', 'label: string; recommended: string;').replace('aria-label="Options"', 'aria-label={label}').replace('aria-keyshortcuts={i < 9 ? String(i + 1) : undefined}', '')+'\nexport '+inbox([1495,1508]));

save('execution-row.tsx','agent-executions',`
import type { ReactNode, CSSProperties } from 'react';
export function ExecutionRow({index, run, agent, mark, tag, open, onPick, from, to, detail, ...rowProps}:{
  index:number;run:{id:string;title:string;status:string;start?:number;end?:number};
  agent:{name:string;color:string};mark:ReactNode;tag:string;open:boolean;onPick:(id:string)=>void;
  from:number;to:number;detail?:ReactNode;
} & React.ComponentPropsWithRef<"li">){
  const W=100;
  const x=(at:number)=>Math.max(0,Math.min(100,100*(at-from)/Math.max(1,to-from)));
  const l=run.start==null ? 0 : x(run.start);
  const r=run.end==null ? l : Math.max(l,x(run.end));
  const shown=run.start!=null && run.end!=null;
  const before=r>70;
  return (
` + executions([836,843]).replace('<li ', '<li {...rowProps} data-ai-component="executions.list.run-row" ').replace('data-row=""','data-row="" data-ai-action="executions.list.run-row.detail"').replace(' style={{ top: index * ROW }}','').replace('tabIndex={tab ? 0 : -1}','')+
'        aria-label={[run.title,agent.name,tag].join(" · ")}\n' +
executions([845,863]).replace('onFocus={() => onFocusRow(run.id)}','').replace(/<AgentMark .*?\/>/,'{mark}').replace('left: l, width: r - l','left: l+"%", width: "max(3px,"+(r-l)+"%)"')+
'\n'+executions([865,874]).replace('right: W - l + 4','right: "min(calc(100% - 110px), calc("+(W-l)+"% + 4px))"').replace('left: r + 4','left: "min(calc(100% - 110px), calc("+r+"% + 4px))"')+
'\n{!shown && <span className="ui-aex-tag ui-aex-num" data-edge="">{tag}</span>}\n'+executions([881,884]).replace('</button>', '{detail}</button>')+'\n}');

save('run-detail.tsx','agent-run-detail',`import type { ReactNode } from 'react';
export function RunStats({stats}:{stats:[string, ReactNode][]}){
 return <dl className="ui-ard-stats">{stats.map(([k,v])=>(
`+run([428,433]).replace(' data-failed={k === "Steps" && failed ? "" : undefined}','').replace('v ?? <Skeleton width={56} height={12} />','v ?? "—"')+`
}
export function RunStep({s,opened,show,mark,range,time}: {
  s:{id:string;label:string;start:number;end:number;failed:boolean;running:boolean;kind:string;timed:boolean};
  opened:string|null;show:(id:string)=>void;mark:ReactNode;range:number;time:string;
}){
  const running=s.running, end=s.end, len=Math.max(0,end-s.start);
  const pct=(x:number)=>100*x/range+'%';
  const side=end/range>.78?'before':'after';
  return (
` + run([492,514]).replace(' data-depth={s.depth || undefined}', '').replace(/aria-label=.*/,'aria-label={s.label+" · "+time}').replace('<StepMark step={s} running={running} />','{mark}').replace(/(<span className="ui-ard-bar"[^\n]+\/>)/,'{s.timed && $1}').replace('{s.failed ? "failed" : secs(len)}','{time}') + '\n);\n}');

// ADR-025 第四批。只提取视图区与展示组件，由业务层提供数据、权限和事件。
const analytics = source('analytics','686d0941052d61c28cb71704c7eafa7b0e1f36a9518c76c7c8ed7292a5b1bafb');
const files = source('files','64a480b0d59f24ec1878221d2f4d3df7f77589d1e27276361cd06026060b8ec5');
const folder = source('folder','75f50b8f3cd7642f02328233f0c6b6d2a89d48c9144da1dd89a9d6d05891eb98');
const settings = source('settings-general','30654bfc64ad0d4eebdb7398f2626699bf630ce9109fa3cfc21c042836cb7545');
const members = source('settings-members','aa82a317b8f0d8feeb26d6de8f14726460907b1671f378854c437e02f1a59759');
const project = source('../components/project-card-clean','af0a6a9c7766a5c857b1070874df2c490099b9ad0007f62fd6ba90abf372c39d');

save('collection.css','files','@layer components {\n' +
  shell([6970,7015],[7289,7290],[7295,7372]) + '\n' +
  files([328,367],[375,389]) + '\n' + folder([191,248],[254,257],[265,273]) + '\n}');
save('collection.tsx','files',`import type { CSSProperties, ReactNode } from 'react';
import './collection.css';

` + shell([1580,1595]) + '\nexport ' + files([317,323]) + '\nexport ' +
folder([180,186]).replace('FolderMark','FolderHeadingMark') + `
export function FolderHeading({title, actions, mark}: {title: ReactNode; actions?: ReactNode; mark?: ReactNode}) {
  return (
` + folder([106,109]).replace('<FolderMark />','{mark ?? <FolderHeadingMark />}').replace('{folder.name}','{title}') +
'\n{actions}\n</span></header>);\n}\n' +
`export function FolderButton({name,meta,mark,onOpen,selected,index=0}:{
 name:string;meta:ReactNode;mark?:ReactNode;onOpen:()=>void;selected?:boolean;index?:number;
}){return (
`+files([208,208],[210,218]).replace('onClick={() => props.onNavigate?.(f.name)}','onClick={onOpen} aria-pressed={selected}').replace('i } as CSSProperties','index } as CSSProperties').replace('<FolderMark />','{mark ?? <FolderMark />}').replaceAll('f.name','name')+
'\n{meta}\n'+files([221,223])+'\n);}\n'+shell([2231,2232],[2235,2235],[2239,2282])
.replace('edited?: string', 'extension?: string')
.replace('type={file.type}', 'type={file.type} extension={file.extension}')
.replace('DocPreview({ type, color }: { type:', 'DocPreview({ type, color, extension }: { extension?:string; type:')
.replace('ui-as-doc__type">{type}', 'ui-as-doc__type">{extension || type}'));

save('overview.css','analytics','@layer components {\n'+analytics([441,516],[532,544])+'\n}');
save('overview.tsx','analytics',`import type { ReactNode } from 'react';
import './overview.css';

export function AnalyticsContent({stats, main, side, children}: {stats:ReactNode;main:ReactNode;side:ReactNode;children?:ReactNode}) {
  return (
` + analytics([247,247],[266,266],[287,287]).replace(' key={period}', '') +
'\n{stats}\n</div>\n'+analytics([320,320])+
'\n{main}{side}\n</div>\n{children}\n</div>\n</div>);\n}\n'+
`export function Distribution({title, rows}: {title:string;rows:Array<{id:string;label:string;value:string|number;share:number}>}){
 const share=(s:number)=>Math.min(100,Math.max(0,s));
 return (
`+analytics([391,392],[394,399]).replace('Top products','{title}').replace('productList.map','rows.map').replace('key={p.label}', 'key={p.id}')+
'\n<b>{p.value}</b>\n'+analytics([401,405])+'\n);}\n');

save('preferences.css','settings-general','@layer components {\n'+settings([283,306],[333,340])+'\n'+members([699,715],[737,744])+'\n}');
save('preferences.tsx','settings-general',`import type { ReactNode } from 'react';
import './preferences.css';
export function SettingsGroup({title, hint, children}:{title: ReactNode; hint?: ReactNode; children: ReactNode}) {
 return <section>
` + settings([187,188]).replace('Company context','{title}') +
'\n{hint && <p>{hint}</p>}\n</header><div className="ui-sg-card">{children}</div></section>\n}\n'+
`export function Setting({title, hint, children}:{title:ReactNode;hint?:ReactNode;children: ReactNode}) {
 return (
` + settings([160,162]).replace('<label','<div').replace('Workspace name','{title}')+
'\n{hint && <small>{hint}</small>}</span><div className="ui-sg-control">{children}</div></div>);}\n'+
`export function MemberIdentity({name, secondary, avatar}: {name:string;secondary?: string;avatar: ReactNode}) {
 return (
`+members([472,472])+'\n{avatar}\n'+members([476,476],[478,479],[482,485]).replaceAll('label(m)','name').replace('m.name &&','secondary &&').replaceAll('m.email','secondary')+'\n);}\n');

save('project-card.css','../components/project-card-clean', '@layer components {\n'+project([588,621],[645,645],[650,654],[658,662])+'\n}');
save('project-card.tsx','../components/project-card-clean',`import type { ReactNode } from 'react';
import './project-card.css';
`+project([102,109])+`
export function ProjectCardHead({title, subtitle, mark, children}: {title:string; subtitle:ReactNode; mark:ReactNode; children?:ReactNode}){
 return <div className="ui-pcc">
`+project([356,356])+'\n{mark}\n'+project([415,419])+'\n{subtitle}</span></span>{children}</div></div>\n}\n'+
`export function ProjectRing({list}:{list:{key:string;done:boolean}[]}) {
 const doneCount=list.filter(t=>t.done).length;
`+project([336,340])+'\nreturn (\n'+project([367,413])
.replace(/^.*(?:data-live=|onPointer|data-hot=|data-dim=|onClick=).*$/gm,'')+'\n);}\n');

const drop = source('../components/dropzone-clean','2c2e792c6175e16d6a83a40cbd49fe16631582c5229ca6e25363b05ee209ae6c');
save('dropzone.css','../components/dropzone-clean','@layer components {\n'+drop([538,644])+'\n}');
save('dropzone.tsx','../components/dropzone-clean',"import './dropzone.css';\n"+drop([53,53],[86,94],[104,121],[135,166]).replace('function Stack()', 'export function UploadStack()'));

// ORD-141：版本历史与详情摘要取自 agent-releases。没有模型灰度、模拟时钟或本地发布流程。
const releases = source('agent-releases','02bf59a480e9d9f37381c42faf0aa9fedb8e0eda4b0bea85fe908a5cc4254539');
save('releases.css','agent-releases','@layer components {\n'+releases([890,947],[1005,1043],[1103,1105])+'\n}');
save('releases.tsx','agent-releases',`import type { ReactNode } from 'react';
import './releases.css';
export function ReleaseScreen({title,actions,children}:{title:string;actions:ReactNode;children:ReactNode}){
  return (
`+releases([518,523]).replace(' ref={rootRef}','')+'\n{actions}\n'+releases([527,531])+
'\n{children}</div></div></div>);}\n'+
`export function ReleaseRow({version,summary,meta,status,date,mark,onOpen}:{
 version:string;summary:string;meta:ReactNode;status:ReactNode;date:ReactNode;mark:ReactNode;onOpen:()=>void;
}) {
 return (<li className="ui-arl-row">
`+releases([704,707])+' onClick={onOpen}\n'+releases([712,720]).replaceAll('r.version','version').replaceAll('r.summary','summary').replace('{summary || "No summary"}','{summary || "—"}').replace('className="ui-arl-row__label">','className="ui-arl-row__label">{mark}')+
'\n<span className="ui-arl-c-author ui-arl-row__author">{meta}</span><span>{status}</span>\n'+releases([729,731]).replace('{ago(nowMs - r.at)}','{date}')+'\n);}\n'+
`export function ReleaseHeading({title,children}:{title:string;children:ReactNode}){
  return (
`+releases([759,763]).replace(' data-none={!r.summary || undefined}','').replace('{r.summary || "No summary"}','{title}')+'\n{children}</p></div>);}\n');

// 第五批独立设置：复用 Profile 资料行与 Integrations 目录，保留 Ordo 的验证及保存行为。
const profile=source('settings-profile','60cf932e2cba575e52d745eea646ab899a743a18234476c75d9bb0fffd12752c');
const directory=source('integrations','a8a59dc7d5665dc4d1825f3f0414736dd82cae74e8416cd21ae036032414274f');
save('account.css','settings-profile','@layer components {\n'+profile([540,541],[559,577],[592,597])+'\n'+directory([395,421],[439,444],[512,514])+'\n}');
save('account.tsx','settings-profile',`import type {ReactNode} from 'react';
import './account.css';
export function ProfileRow({label,children}:{label:string;children:ReactNode}){
 return (
`+profile([238,241]).replace('<label','<div').replace('First name','{label}')+
'\n<span className="ui-sp-control">{children}</span></div>);}\n'+
`export function IntegrationRow({name,description,logo,status,actions}:{name:string;description:string;logo:ReactNode;status:ReactNode;actions:ReactNode}) {
 return (<div className="ui-as-int-row">{logo}
`+directory([330,334]).replaceAll('app.name','name')+'\n{status}\n'+directory([340,346]).replaceAll('app.description','description')+'\n{actions}</div>);}\n');

// 独立入口：只提取 onboarding-website 的页框、步骤与 onboarding-ready 的复核行。
const welcome=source('onboarding-website','3dbc2e3b8a3cdef3f382d84b93b850a43b9bd657fbf07ba8205de212a0538336');
const ready=source('onboarding-ready','9e14f97ebedee9193870df39a18e5224a8652fc2778580e21502c95086f72f74');
save('entry.css','onboarding-website','@layer components {\n'+welcome([830,882],[887,890],[898,905],[916,921])+'\n'+ready([169,176])+'\n}');
save('entry.tsx','onboarding-website',`import type { ReactNode } from 'react';
import './entry.css';
`+welcome([320,328]).replace('step, steps','step, steps, label').replace('steps: number','steps: number;label:string').replace(/aria-label=\{.*\}/,'aria-label={label}')+
`
export function ReviewList({rows}:{rows:{label:string;value:ReactNode}[]}){
  return (
`+ready([144,148]).replace('rows.map','rows.map')+'\n</div>))}</dl>);}\n');

// 表格共用 accounts-database 原屏的表头按钮和方向键。域数据、批量与列定义由 TanStack 提供。
const database = source('accounts-database', '5fa337e88be1b0e485932b66fa3ce43062a1e78ccefa69f3dcd26271c8d8ea3f');
save('database.css', 'accounts-database', '@layer components {\n'+
  database([1044,1050],[1062,1062]).replaceAll('var(--ink)', 'var(--aui-ink)')+
  '\n@media (prefers-reduced-motion: reduce) { .ui-adb-sort, .ui-adb-sort svg { transition:none; } }\n}');
save('database.tsx', 'accounts-database', `import type { ReactNode, KeyboardEvent, MouseEventHandler } from 'react';
import { HugeiconsIcon as Icon } from '@hugeicons/react';
import { ArrowUp01Icon, ArrowDown01Icon } from '@hugeicons/core-free-icons';
import './database.css';

export function DatabaseSort({label, dir, onHead}: {
  label: ReactNode; dir: false | 'asc' | 'desc'; onHead?: MouseEventHandler<HTMLButtonElement>;
}) {
  return (
` + database([507,510])
  .replace('sort === key || undefined', 'dir || undefined')
  .replace('() => onHead(key)', 'onHead')
  .replace('sort === key && ', '')
  .replace('<Icon icon=', '<Icon aria-hidden="true" icon=') +
`
  );
}

export function moveDatabaseRow(e: KeyboardEvent<HTMLTableRowElement>, i:number, shown: readonly unknown[], setCursor:(index:number)=>void) {
` + database([534,539]) + '\n}');
