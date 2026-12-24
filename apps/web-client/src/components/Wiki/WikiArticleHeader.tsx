import { useTranslation } from 'react-i18next';
import ReactMarkdown from 'react-markdown';
import type { WikiArticle } from '../../services/wikiService';
import { formatDate } from '../../utils/date';
import AccentTitle from '../UI/AccentTitle';
import { getWikiCategoryLabel } from './wikiCategories';

interface WikiArticleHeaderProps {
  article: WikiArticle;
  /** Opening paragraph, shown under the title. */
  lead?: string;
}

export default function WikiArticleHeader({ article, lead }: Readonly<WikiArticleHeaderProps>) {
  const { t } = useTranslation();
  const modName = article.boss_mod_name ?? '';
  const threat = article.threat_label ?? article.boss_subtitle ?? '';
  const origin = threat.toLowerCase().includes(modName.toLowerCase())
    ? threat
    : [modName, threat].filter(Boolean).join(' • ');

  return (
    <header className="grid gap-6 pt-8 lg:grid-cols-[17.5rem_minmax(0,1fr)] lg:pt-14">
      <div className="text-xs/relaxed font-semibold uppercase tracking-wider lg:pt-4">
        <p className="text-gray-300">{getWikiCategoryLabel(t, article.category)}</p>
        <p className="text-(--accent) mt-1.5">
          {origin || (article.updated_at && formatDate(article.updated_at))}
        </p>
      </div>
      <div className="min-w-0">
        <h1 className="[&_em]:text-(--accent) text-balance text-4xl/tight font-extrabold tracking-tight text-white sm:text-[56px]/[1.02]">
          <AccentTitle title={article.title} accent={article.title.split('(')[0].trim()} />
        </h1>
        {lead && (
          <div className="mt-7 max-w-3xl text-pretty text-lg/relaxed text-gray-200 sm:text-xl/relaxed [&_strong]:text-white">
            <ReactMarkdown>{lead}</ReactMarkdown>
          </div>
        )}
      </div>
    </header>
  );
}
