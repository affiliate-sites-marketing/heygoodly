import { notFound } from 'next/navigation';
import { fetchPostHubServerData } from '@/lib/seo/postServer';
import PostDetailClientView from './PostDetailClientView';

export const dynamic = 'force-dynamic';

interface PostPageProps {
  params: Promise<{ slug: string }>;
}

export default async function ArticleDetailPage({ params }: PostPageProps) {
  const { slug } = await params;
  const { article, matchedStore, storeCoupons, relatedArticles } =
    await fetchPostHubServerData(slug);

  if (!article) {
    notFound();
  }

  return (
    <PostDetailClientView
      article={article}
      matchedStore={matchedStore}
      storeCoupons={storeCoupons}
      relatedArticles={relatedArticles}
    />
  );
}
