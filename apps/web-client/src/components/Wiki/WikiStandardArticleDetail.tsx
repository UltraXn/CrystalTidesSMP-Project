import ReactMarkdown from 'react-markdown';
import type { WikiArticle } from '../../services/wikiService';

interface WikiStandardArticleDetailProps {
  article: WikiArticle;
}

export function WikiStandardArticleDetail({ article }: Readonly<WikiStandardArticleDetailProps>) {
  return (
    <div className="article-content prose prose-invert max-w-3xl text-base/relaxed text-gray-200">
      <ReactMarkdown>{article.content}</ReactMarkdown>
    </div>
  );
}
