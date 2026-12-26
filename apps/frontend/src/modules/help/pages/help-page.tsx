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
  HelpCircle,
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
import { cn } from '@/lib/utils';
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

  const currentSection = HELP_SECTIONS.find((s) => s.id === selectedSection);
  const currentArticle = currentSection?.articles.find((a) => a.id === selectedArticle);

  // 搜索匹配译文（标题/摘要），而非 id
  const query = searchQuery.trim().toLowerCase();
  const filteredSections = HELP_SECTIONS.filter((section) => {
    if (!query) return true;
    const sectionMatched =
      t(`help.sections.${section.id}`).toLowerCase().includes(query) ||
      t(`help.sectionDescriptions.${section.id}`).toLowerCase().includes(query);
    const articleMatched = section.articles.some((article) =>
      (['title', 'summary'] as const).some((field) =>
        t(articleKey(section.id, article.id, field)).toLowerCase().includes(query),
      ),
    );
    return sectionMatched || articleMatched;
  });

  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text"
      data-ai-page={AI_PAGE}
      data-ai-component={`${AI_PAGE}.shell`}
      data-ai-role="page"
    >
      {/* Header（screens 安静头部：实体图标 + 标题 + 收藏） */}
      <header className="flex h-12 shrink-0 items-center gap-3 px-5 [box-shadow:inset_0_-0.5px_0_var(--border)]">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-md text-accent-blue">
          <HelpCircle className="size-4" />
        </span>
        <h1 className="truncate text-[13px] font-medium leading-normal text-foreground">
          {t('help.title')}
        </h1>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('help.title').toString().trim()} aiId={AI_PAGE} />
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar（目录自滚动） */}
        <div className="w-80 shrink-0 flex-col border-r border-border/60 bg-background flex">
          {/* Search */}
          <div className="border-b border-border/60 p-4">
            {/* 搜索图标走 aui TextField 的 prefix 槽 */}
            <TextField
              placeholder={t('help.searchPlaceholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              prefix={<Search className="size-4 text-muted-foreground" />}
            />
          </div>

          {/* Sections */}
          <div className="flex-1 overflow-y-auto p-4">
            {filteredSections.map((section) => (
              <div key={section.id} className="mb-4">
                <button
                  onClick={() => {
                    setSelectedSection(section.id);
                    setSelectedArticle(null);
                  }}
                  className={cn(
                    'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors',
                    selectedSection === section.id
                      ? 'bg-primary/10 text-primary'
                      : 'hover:bg-muted',
                  )}
                >
                  {section.icon}
                  {t(`help.sections.${section.id}`)}
                </button>
                {selectedSection === section.id && (
                  <div className="ml-8 mt-1 space-y-1">
                    {section.articles.map((article) => (
                      <button
                        key={article.id}
                        onClick={() => setSelectedArticle(article.id)}
                        className={cn(
                          'flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-left text-xs transition-colors',
                          selectedArticle === article.id
                            ? 'bg-primary/5 text-primary'
                            : 'text-muted-foreground hover:text-foreground',
                        )}
                      >
                        <ChevronRight className="size-3" />
                        {t(articleKey(section.id, article.id, 'title'))}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Content（自滚动 + 居中宽档） */}
        <div className="w-full flex-1 overflow-y-auto px-6 py-6 sm:px-8 sm:py-8">
          <div className="mx-auto w-full max-w-4xl space-y-6">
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
          ) : currentSection ? (
            <div>
              <h2 className="mb-2 text-xl font-semibold leading-tight">{t(`help.sections.${currentSection.id}`)}</h2>
              <p className="mb-6 text-muted-foreground">
                {t(`help.sectionDescriptions.${currentSection.id}`)}
              </p>
              <div className="grid gap-4">
                {currentSection.articles.map((article) => (
                  <article
                    key={article.id}
                    className="cursor-pointer rounded-lg border border-border bg-card transition-colors hover:border-primary/50"
                    onClick={() => setSelectedArticle(article.id)}
                  >
                    <div className="px-4 pt-3">
                      <h3 className="text-base font-medium leading-snug">
                        {t(articleKey(currentSection.id, article.id, 'title'))}
                      </h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t(articleKey(currentSection.id, article.id, 'summary'))}
                      </p>
                    </div>
                    <div className="px-4 pb-3 pt-1">
                      <p className="text-sm text-muted-foreground">
                        {t(articleKey(currentSection.id, article.id, 'content'))}
                      </p>
                      <Button variant="ghost" size="sm" className="mt-2 p-0">
                        {t('help.readMore')} <ExternalLink className="ml-1 size-3" />
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ) : (
            <EmptyState
              variant="page"
              icon={Book}
              title={t('help.searchTitle')}
              description={t('help.searchHint')}
            />
          )}

          {/* Keyboard Shortcuts Section */}
          {selectedSection === 'keyboard-shortcuts' && !selectedArticle && (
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
    </div>
  );
}
