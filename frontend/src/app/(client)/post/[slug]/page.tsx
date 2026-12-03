import { notFound } from 'next/navigation';
import { fetchPostDetailServerData } from '@/lib/seo/publicServer';
import PostDetailClientView from './PostDetailClientView';

export const dynamic = 'force-dynamic';

interface PostPageProps {
  params: Promise<{ slug: string }>;
}

export default async function ArticleDetailServerPage({ params }: PostPageProps) {
  const { slug } = await params;
  const { article, matchedStore, storeCoupons, relatedArticles } =
    await fetchPostDetailServerData(slug);

  if (!article) {
    notFound();
  }

  return (
    <PostDetailClientView
      initialArticle={article}
      initialMatchedStore={matchedStore}
      initialStoreCoupons={storeCoupons}
      initialRelatedArticles={relatedArticles}
    />
  );
}
