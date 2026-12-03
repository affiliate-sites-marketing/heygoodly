import { notFound } from 'next/navigation';
import { fetchStoreHubServerData } from '@/lib/seo/storeServer';
import StoreDetailClientView from './StoreDetailClientView';

export const dynamic = 'force-dynamic';

interface StorePageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ offer?: string }>;
}

export default async function StoreAffiliatePage({
  params,
  searchParams,
}: StorePageProps) {
  const [{ slug }, resolvedSearch] = await Promise.all([params, searchParams]);
  const { store, coupons, reviewPosts, categoryHub } = await fetchStoreHubServerData(slug);

  if (!store) {
    notFound();
  }

  return (
    <StoreDetailClientView
      store={store}
      coupons={coupons}
      storeReviewPosts={reviewPosts}
      categoryHub={categoryHub}
      initialOfferId={resolvedSearch?.offer}
    />
  );
}
