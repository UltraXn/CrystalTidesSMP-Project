import type { WikiArticle } from '../../services/wikiService';
import { WikiMobArticleDetail } from './WikiMobArticleDetail';
import { WikiStandardArticleDetail } from './WikiStandardArticleDetail';

interface WikiArticleDetailProps {
  article: WikiArticle;
  isMobArticle: boolean;
  /** Text left after the opening paragraph, which the page header shows. */
  body: string;
}

export default function WikiArticleDetail({
  article,
  isMobArticle,
  body,
}: Readonly<WikiArticleDetailProps>) {
  if (isMobArticle) {
    return <WikiMobArticleDetail article={article} body={body} />;
  }

  return <WikiStandardArticleDetail article={article} />;
}
