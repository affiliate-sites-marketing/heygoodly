import { notFound } from 'next/navigation';
import {
  fetchCategoryHubServerData,
  normalizeCategorySlug,
} from '@/lib/seo/categoryServer';
import {
  fetchPublicSettings,
  resolveSiteName,
  resolveSiteOrigin,
} from '@/lib/seo/ogServer';
import CategoryHubClientView from './CategoryHubClientView';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export default async function CategoryDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const cleanSlug = normalizeCategorySlug(slug);

  const [hub, settings] = await Promise.all([
    fetchCategoryHubServerData(cleanSlug),
    fetchPublicSettings(),
  ]);

  if (!hub.category) {
    notFound();
  }

  const origin = resolveSiteOrigin(settings);
  const siteName = resolveSiteName(settings);
  const cat = hub.category;
  const categoryUrl = `${origin}/category/${encodeURIComponent(cat.slug || cleanSlug)}`;

  const faqs = [
    {
      question: `How does ${siteName} verify ${cat.name} coupon codes?`,
      answer: `Every ${cat.name} promo code and direct deal listed on ${siteName} is tested against the merchant checkout before publishing and audited regularly to remove expired offers.`,
    },
    {
      question: `Which ${cat.name} stores offer the biggest discounts right now?`,
      answer:
        hub.stores.length > 0
          ? `Top verified ${cat.name} brands currently featured include ${hub.stores
              .slice(0, 4)
              .map((s) => s.name)
              .join(', ')}. Open any store page above to reveal active promo codes and stackable deals.`
          : `Browse our curated ${cat.name} reviews and partner store directory to compare active seasonal deals and exclusive promo codes.`,
    },
    {
      question: `Are ${cat.name} reviews on ${siteName} independent?`,
      answer: `Yes. Our editors evaluate real product value, pricing, warranty terms, and verified buyer feedback independently before recommending any brand or discount.`,
    },
  ];

  const itemListElements = [
    ...hub.stores.slice(0, 12).map((store, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: `${store.name} Coupons & Deals`,
      url: `${origin}/store/${encodeURIComponent(store.slug)}`,
    })),
    ...hub.articles.slice(0, 12).map((article, idx) => ({
      '@type': 'ListItem',
      position: hub.stores.slice(0, 12).length + idx + 1,
      name: article.title,
      url: `${origin}/post/${encodeURIComponent(article.slug)}`,
    })),
  ];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${categoryUrl}#webpage`,
        url: categoryUrl,
        name: `${cat.name} — Verified Stores, Coupons & Reviews | ${siteName}`,
        description:
          cat.metaDescription ||
          cat.description ||
          `Verified stores, active promo codes, and editorial reviews for ${cat.name} on ${siteName}.`,
        isPartOf: { '@id': `${origin}/#website` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: origin },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Categories',
            item: `${origin}/categories`,
          },
          { '@type': 'ListItem', position: 3, name: cat.name, item: categoryUrl },
        ],
      },
      ...(itemListElements.length > 0
        ? [
            {
              '@type': 'ItemList',
              name: `${cat.name} Stores & Editorial Reviews`,
              numberOfItems: itemListElements.length,
              itemListElement: itemListElements,
            },
          ]
        : []),
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: f.answer,
          },
        })),
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <CategoryHubClientView
        category={hub.category}
        stores={hub.stores}
        coupons={hub.coupons}
        articles={hub.articles}
        totalArticles={hub.totalArticles}
        siblingCategories={hub.siblingCategories}
        faqs={faqs}
      />
    </>
  );
}
