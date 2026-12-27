/**
 * HelpPage - 帮助中心页面（批 10 affectui screens 化重写）
 *
 * 版式参考：D:/workspace/affectui/screens/files.tsx（低贴合拼装：安静头部 + 左目录右
 * 内容双栏，各自独立滚动）。内容原则不变（help 不说谎，P2-26）：
 * - 章节与文章只描述真实存在的功能，入口路径与 router.tsx / 侧边导航 /
 *   命令面板注册表（shared/command-palette/commands.ts）对齐；
 * - 快捷键全部来自 hotkeys 注册表（CAP-A-17 单一真相源）；
 * - 全部文案走 help.* i18n（zh-CN 完整、en 同步），组件只持 id 不持文案。
 *
 * 骨架清偿：PageShell / PageHeader（nodeToText）/ IconStack / ui/card 全部退役——
 * 布局 = screens 版式 flex 链自绘（h-12 安静头部 + 双栏自滚动），文章卡 = 安静卡壳
 * 自绘，搜索空态图标直入 EmptyState icon 槽。data-ai 协议：aiPage="help" 保留。
 */

import { useState } from 'react';
import {

  Search,
  Book,
  Keyboard,
  MessageCircle,
  ExternalLink,
  ChevronRight,
  ListTodo,
  Bot,
  ShieldCheck,
  Plug,
} from 'lucide-react';
import { SectionHead } from '@/shared/layout/affectui/collection';
import '@/shared/layout/affectui/account.css';
import './help.css';
import { TextField } from '@/components/aui/text-field';
import { Button } from '@/components/aui/button';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/aui/o-table';
import { EmptyState } from '@/shared/components/empty-state';
import { Kbd } from '@/components/aui/kbd';
import { useTranslation } from '@/hooks/useTranslation';
import { HOTKEY_DEFINITIONS } from '@/shared/hotkeys/hotkey-definitions';
import { getEffectiveCombo } from '@/shared/hotkeys/hotkey-store';
import { formatComboForDisplay } from '@/shared/hotkeys/hotkey-utils';

const AI_PAGE = 'help';

interface HelpArticleRef {
  id: string;
}

interface HelpSectionDef {
  id: string;
  icon: React.ReactNode;
  articles: HelpArticleRef[];
}

/** 文案键约定：help.articles.<sectionId>.<articleId>.<title|summary|content> */
const articleKey = (sectionId: string, articleId: string, field: 'title' | 'summary' | 'content') =>
  `help.articles.${sectionId}.${articleId}.${field}`;

/**
 * 快捷键表（CAP-A-17 注册表驱动）：全部组（含只读的场景键）从 hotkey 注册表
 * 取当前生效键（含用户自定义），另补真实存在的 Esc 关闭行为。
 */
function getKeyboardShortcuts(t: ReturnType<typeof useTranslation>['t']) {
  const registryRows = HOTKEY_DEFINITIONS.map((def) => ({
    keys: formatComboForDisplay(getEffectiveCombo(def.id) ?? def.defaultKeys),
    action: t(def.labelKey),
  }));
  return [...registryRows, { keys: ['Esc'], action: t('help.shortcuts.closeDialog') }];
}

/**
 * 章节注册表：只持 id 与图标，全部文案经 i18n 解析。
 * 章节按真实功能域组织：入门 → 项目与任务 → AI 同事 → 质量与治理 →
 * 集成与工具 → 快捷键 → FAQ。
 */
const HELP_SECTIONS: HelpSectionDef[] = [
  {
    id: 'getting-started',
    icon: <Book className="size-4" />,
    articles: [{ id: 'what-is-ordo' }, { id: 'quick-start' }, { id: 'navigation' }],
  },
  {
    id: 'projects-issues',
    icon: <ListTodo className="size-4" />,
    articles: [{ id: 'projects' }, { id: 'issues' }, { id: 'batch' }, { id: 'iterations' }],
  },
  {
    id: 'ai',
    icon: <Bot className="size-4" />,
    articles: [{ id: 'what-ai-can-do' }, { id: 'configure-ai' }, { id: 'executions' }],
  },
  {
    id: 'governance',
    icon: <ShieldCheck className="size-4" />,
    articles: [
      { id: 'acceptance' },
      { id: 'decisions' },
      { id: 'documents-contracts' },
      { id: 'releases' },
    ],
  },
  {
    id: 'tools',
    icon: <Plug className="size-4" />,
    articles: [
      { id: 'integrations' },
      { id: 'search' },
      { id: 'notifications' },
      { id: 'members-teams' },
    ],
  },
  {
    id: 'keyboard-shortcuts',
    icon: <Keyboard className="size-4" />,
    articles: [{ id: 'overview' }, { id: 'customize' }],
  },
  {
    id: 'faq',
    icon: <MessageCircle className="size-4" />,
    articles: [{ id: 'where-is-data' }, { id: 'ai-not-responding' }, { id: 'web-vs-desktop' }],
  },
];

export function HelpPage() {
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSection, setSelectedSection] = useState<string>('getting-started');
  const [selectedArticle, setSelectedArticle] = useState<string | null>(null);

  const KEYBOARD_SHORTCUTS = getKeyboardShortcuts(t);

  const query=searchQuery.trim().toLowerCase();
  const matches=HELP_SECTIONS.flatMap(section=>{
    const all=t('help.sections.'+section.id).toLowerCase().includes(query);
    return section.articles.filter(article=>all || (['title','summary','content'] as const).some(field=>t(articleKey(section.id,article.id,field)).toLowerCase().includes(query))).map(article=>({section,article}));
  });
  const currentSection=HELP_SECTIONS.find(s=>s.id===selectedSection);
  const currentArticle=currentSection?.articles.find(a=>a.id===selectedArticle);
  const entries=query?matches:matches.filter(row=>row.section===currentSection);


  return (
    <div
      className="ui-as-page p4-main help-screen"
      data-ai-page={AI_PAGE}
      data-ai-component={`${AI_PAGE}.shell`}
      data-ai-role="page"
    >
      <header className="p4-title"><h1 className="ui-as-page-title">{t('help.title')}</h1><FavoriteToggle label={t('help.title')} aiId={AI_PAGE}/></header>
      <div className="help-columns">
        <aside>
          <TextField placeholder={t('help.searchPlaceholder')} prefix={<Search size={15}/>} value={searchQuery}
            onChange={e=>{setSearchQuery(e.target.value);setSelectedArticle(null)}}
            onKeyDown={e=>{if(e.key==='Escape')setSearchQuery('')}}/>
          <nav aria-label={t('flat.helpSections')}>
            {HELP_SECTIONS.map(section=><Button key={section.id} variant="ghost" size="sm" icon={section.icon}
              aria-pressed={!query&&selectedSection===section.id}
              onClick={()=>{setSelectedSection(section.id);setSelectedArticle(null);setSearchQuery('')}}>{t('help.sections.'+section.id)}</Button>)}
          </nav>
        </aside>
        <div className="min-w-0">

          {currentArticle ? (
            <div>
              <button
                onClick={() => setSelectedArticle(null)}
                className="mb-4 text-sm text-muted-foreground hover:text-foreground"
              >
                ← {t('help.backTo', { section: currentSection ? t(`help.sections.${currentSection.id}`) : '' })}
              </button>
              <h2 className="mb-2 text-2xl font-semibold leading-tight">
                {t(articleKey(currentSection?.id ?? '', currentArticle.id, 'title'))}
              </h2>
              <p className="mb-6 text-muted-foreground">
                {t(articleKey(currentSection?.id ?? '', currentArticle.id, 'summary'))}
              </p>
              <div className="prose prose-sm max-w-none">
                <p className="whitespace-pre-line text-muted-foreground">
                  {t(articleKey(currentSection?.id ?? '', currentArticle.id, 'content'))}
                </p>
              </div>
            </div>
          ):(<>
              <SectionHead title={query?t('flat.helpResults'):t('help.sections.'+currentSection?.id)} count={entries.length}/>
              {!query && <p className="ui-as-page-sub">{t('help.sectionDescriptions.'+currentSection?.id)}</p>}
              <div className="help-articles">
              {entries.map(({section,article})=><button type="button" className="ui-as-int-row" key={section.id+article.id} onClick={()=>{
                setSelectedSection(section.id);setSelectedArticle(article.id)
              }}>
                <span className="ui-as-int-row__text">
                 <span className="ui-as-int-row__name">{t(articleKey(section.id,article.id,'title'))}</span>
                 <span className="ui-as-int-row__desc">{t(articleKey(section.id,article.id,'summary'))}</span>
                </span><ChevronRight size={15}/>
              </button>)}
              {!entries.length && query && <EmptyState icon={Book} title={t('flat.helpNothing')} action={<Button variant="secondary" onClick={()=>setSearchQuery('')}>{t('flat.p4Clear')}</Button>}/>}
              </div>
            </>)}

          {!query && selectedSection==='keyboard-shortcuts' && !selectedArticle && (
            <div className="mt-8">
              <h3 className="mb-4 text-lg font-semibold leading-tight">{t('help.shortcuts.title')}</h3>
              <div className="overflow-hidden rounded-lg border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('help.shortcuts.shortcut')}</TableHead>
                      <TableHead>{t('help.shortcuts.action')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {KEYBOARD_SHORTCUTS.map((shortcut, index) => (
                      <TableRow key={index}>
                        <TableCell>
                          <span className="inline-flex items-center gap-1">
                            {shortcut.keys.map((key, i) => (
                              <Kbd key={i}>{key}</Kbd>
                            ))}
                          </span>
                        </TableCell>
                        <TableCell className="text-sm">{shortcut.action}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {/* 反馈入口（交付出口切片 2026-10-11）：内测反馈渠道常驻——issue 模板直达 */}
          <div className="mt-8 rounded-lg border border-border bg-muted/20 p-4">
            <h3 className="text-sm font-semibold">{t('help.feedback.title')}</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {t('help.feedback.description')}
            </p>
            <a
              href="https://github.com/mox-hub/ordo/issues/new/choose"
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs text-foreground transition-colors hover:bg-muted/50"
            >
              <ExternalLink className="size-3" />
              {t('help.feedback.action')}
            </a>
          </div>

        </div>
      </div>
    </div>
  );
}
