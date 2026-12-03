import { fetchHomeServerData } from '@/lib/seo/publicServer';
import HomeClientView from './HomeClientView';

export const dynamic = 'force-dynamic';

export default async function EditorialArticlesOnlyHomePage() {
  const {
    leadArticle,
    editorPicks,
    spotlightArticles,
    streamArticles,
    categories,
  } = await fetchHomeServerData();

  return (
    <HomeClientView
      initialLeadArticle={leadArticle}
      initialEditorPicks={editorPicks}
      initialSpotlightArticles={spotlightArticles}
      initialStreamArticles={streamArticles.slice(0, 6)}
      initialCategories={categories}
    />
  );
}
