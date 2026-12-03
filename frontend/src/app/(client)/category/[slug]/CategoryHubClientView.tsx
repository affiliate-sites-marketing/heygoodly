'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  ChevronRight,
  Store as StoreIcon,
  Tag,
  BookOpen,
  Newspaper,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  ChevronDown,
  Flame,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { SITE_NAME } from '@/constants/site';
import type { CategoryItem } from '@/services/categoryService';
import type { Article, Coupon, Store } from '@/types/deals';
import ArticleCard from '@/components/deals/ArticleCard';
import GetCodeButton from '@/components/deals/GetCodeButton';
import CouponModal from '@/components/deals/CouponModal';
import { triggerDualActionCoupon } from '@/lib/deals/affiliateAction';

interface CategoryFaqItem {
  question: string;
  answer: string;
}

interface CategoryHubClientViewProps {
  category: CategoryItem;
  stores: Store[];
  coupons: Coupon[];
  articles: Article[];
  totalArticles: number;
  siblingCategories: CategoryItem[];
  faqs: CategoryFaqItem[];
}

export default function CategoryHubClientView({
  category,
  stores,
  coupons,
  articles,
  totalArticles,
  siblingCategories,
  faqs,
}: CategoryHubClientViewProps) {
  const [articleFilter, setArticleFilter] = useState<'all' | 'review' | 'news'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'popular'>('newest');
  const [selectedCoupon, setSelectedCoupon] = useState<Coupon | null>(null);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const isReviewArticle = (a: Article) => Boolean(a.storeSlug || a.storeId);

  const reviewCount = useMemo(
    () => articles.filter((a) => isReviewArticle(a)).length,
    [articles]
  );
  const newsCount = useMemo(
    () => articles.filter((a) => !isReviewArticle(a)).length,
    [articles]
  );

  const visibleArticles = useMemo(() => {
    const filtered = articles.filter((a) => {
      if (articleFilter === 'all') return true;
      if (articleFilter === 'news') return !isReviewArticle(a);
      return isReviewArticle(a);
    });

    if (sortBy === 'popular') {
      return [...filtered].sort((a, b) => Number(b.viewCount ?? 0) - Number(a.viewCount ?? 0));
    }
    return filtered;
  }, [articles, articleFilter, sortBy]);

  const handleOpenCoupon = (coupon: Coupon) => {
    triggerDualActionCoupon({
      code: coupon.code,
      storeSlug: coupon.storeSlug,
      offerId: coupon.id,
      customUrl: coupon.affiliateUrl,
      onOpenModal: () => setSelectedCoupon(coupon),
    });
  };

  return (
    <div className="min-h-screen bg-[#f4f5f7] pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-10">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-xs font-medium text-slate-500">
          <Link href={ROUTES.PUBLIC.HOME} className="hover:text-brand-primary transition">
            Home
          </Link>
          <ChevronRight size={13} className="text-slate-400" />
          <Link href={ROUTES.PUBLIC.CATEGORIES} className="hover:text-brand-primary transition">
            Categories
          </Link>
          <ChevronRight size={13} className="text-slate-400" />
          <span className="text-slate-900 font-bold">{category.name}</span>
        </nav>

        {/* Category SEO Hub Hero */}
        <section className="bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-8 shadow-xs">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-4 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-primary text-white text-[11px] font-black uppercase tracking-wider">
                  <Layers size={12} />
                  <span>Category Hub</span>
                </span>
                {stores.length > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">
                    <StoreIcon size={12} className="text-brand-primary" />
                    <span>{stores.length} Verified Stores</span>
                  </span>
                )}
                {coupons.length > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[11px] font-bold">
                    <Tag size={12} />
                    <span>{coupons.length} Active Offers</span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">
                  <BookOpen size={12} className="text-brand-primary" />
                  <span>{totalArticles} Articles & Reviews</span>
                </span>
              </div>

              <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 leading-tight">
                {category.name}
              </h1>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {category.description ||
                  `Discover verified ${category.name} coupon codes, trusted partner stores, hands-on product reviews, and shopping guides curated by ${SITE_NAME} editors.`}
              </p>

              {/* Quick Section Jump Anchors (Silo Navigation — no global tag leakage) */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {stores.length > 0 && (
                  <a
                    href="#category-stores"
                    className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-slate-100 hover:bg-brand-primary hover:text-white text-slate-700 transition"
                  >
                    Top Stores ({stores.length})
                  </a>
                )}
                {coupons.length > 0 && (
                  <a
                    href="#category-coupons"
                    className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-slate-100 hover:bg-brand-primary hover:text-white text-slate-700 transition"
                  >
                    Verified Coupons ({coupons.length})
                  </a>
                )}
                <a
                  href="#category-articles"
                  className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-slate-100 hover:bg-brand-primary hover:text-white text-slate-700 transition"
                >
                  Reviews & News ({totalArticles})
                </a>
                <a
                  href="#category-faq"
                  className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-slate-100 hover:bg-brand-primary hover:text-white text-slate-700 transition"
                >
                  Buying Guide & FAQ
                </a>
              </div>
            </div>

            {category.image && (
              <div className="w-full lg:w-80 h-44 sm:h-48 rounded-2xl overflow-hidden border border-slate-200/80 shrink-0 bg-slate-100">
                <img
                  src={category.image}
                  alt={`${category.name} — ${SITE_NAME}`}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>
        </section>

        {/* PILLAR 1: FEATURED STORES IN THIS CATEGORY */}
        {stores.length > 0 && (
          <section id="category-stores" className="scroll-mt-24 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2">
                  <StoreIcon size={20} className="text-brand-primary" />
                  <span>Top {category.name} Stores & Brands</span>
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Hand-vetted merchants with active promo codes and verified discounts in {category.name}.
                </p>
              </div>
              <Link
                href={ROUTES.PUBLIC.STORES}
                className="inline-flex items-center gap-1 text-xs font-bold text-brand-primary hover:underline shrink-0"
              >
                <span>View All Stores</span>
                <ArrowRight size={13} />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {stores.map((store) => (
                <Link
                  key={store.id}
                  href={ROUTES.PUBLIC.STORE_DETAIL(store.slug)}
                  className="group bg-white border border-slate-200/90 hover:border-brand-primary/50 rounded-2xl p-4 shadow-2xs hover:shadow-md transition flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-12 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
                      {store.logoUrl ? (
                        <img
                          src={store.logoUrl}
                          alt={`${store.name} logo`}
                          className="w-full h-full object-contain p-1.5"
                          loading="lazy"
                        />
                      ) : (
                        <span className="text-sm font-black text-slate-700">
                          {store.logoText || store.name.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-black text-slate-900 group-hover:text-brand-primary transition truncate">
                        {store.name}
                      </h3>
                      <p className="text-[11px] font-semibold text-emerald-700 mt-0.5">
                        {store.maxDiscount || 'Verified Offers'}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                        {store.shortDescription || store.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2.5 border-t border-slate-100 text-[11px] font-bold">
                    <span className="text-slate-600 flex items-center gap-1">
                      <CheckCircle2 size={12} className="text-emerald-600" />
                      <span>
                        {store.couponsCount > 0
                          ? `${store.couponsCount} Active ${store.couponsCount === 1 ? 'Offer' : 'Offers'}`
                          : 'Verified Store'}
                      </span>
                    </span>
                    <span className="text-brand-primary inline-flex items-center gap-1 group-hover:translate-x-0.5 transition">
                      <span>Get Codes</span>
                      <ArrowRight size={12} />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* PILLAR 2: VERIFIED COUPONS & PROMO CODES IN THIS CATEGORY */}
        {coupons.length > 0 && (
          <section id="category-coupons" className="scroll-mt-24 space-y-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2">
                <Tag size={20} className="text-brand-primary" />
                <span>Verified {category.name} Coupons & Deals</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Tested promo codes and direct savings from leading {category.name} brands.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {coupons.map((coupon) => (
                <div
                  key={coupon.id}
                  className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-16 h-16 rounded-xl bg-brand-primary-soft border border-brand-primary-border text-brand-primary flex flex-col items-center justify-center text-center px-1.5 shrink-0">
                      <span className="text-xs font-black leading-tight line-clamp-2">
                        {coupon.discount || 'DEAL'}
                      </span>
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {coupon.storeSlug && (
                          <Link
                            href={ROUTES.PUBLIC.STORE_DETAIL(coupon.storeSlug)}
                            className="text-[11px] font-black text-brand-primary hover:underline"
                          >
                            {coupon.storeName || coupon.storeSlug}
                          </Link>
                        )}
                        {coupon.isVerified && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-full">
                            <ShieldCheck size={10} />
                            <span>Verified</span>
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 line-clamp-2">
                        {coupon.title}
                      </h3>
                      {coupon.description && (
                        <p className="text-xs text-slate-500 line-clamp-1">{coupon.description}</p>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 sm:w-44">
                    <GetCodeButton
                      code={coupon.code}
                      isCode={coupon.isCode}
                      fullWidth
                      onClick={() => handleOpenCoupon(coupon)}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* PILLAR 3: EDITORIAL REVIEWS & NEWS IN THIS CATEGORY */}
        <section id="category-articles" className="scroll-mt-24 space-y-5">
          <div className="bg-white border border-slate-200/90 rounded-2xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-black text-slate-900 mr-1">
                <Flame size={16} className="text-brand-primary" />
                <span>Reviews & News</span>
              </span>

              <button
                type="button"
                onClick={() => setArticleFilter('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  articleFilter === 'all'
                    ? 'bg-brand-primary text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                All ({articles.length})
              </button>
              {reviewCount > 0 && (
                <button
                  type="button"
                  onClick={() => setArticleFilter('review')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer inline-flex items-center gap-1 ${
                    articleFilter === 'review'
                      ? 'bg-brand-primary text-white'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Sparkles size={12} />
                  <span>Reviews ({reviewCount})</span>
                </button>
              )}
              {newsCount > 0 && (
                <button
                  type="button"
                  onClick={() => setArticleFilter('news')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer inline-flex items-center gap-1 ${
                    articleFilter === 'news'
                      ? 'bg-brand-primary text-white'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Newspaper size={12} />
                  <span>News & Guides ({newsCount})</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setSortBy('newest')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  sortBy === 'newest'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                Latest
              </button>
              <button
                type="button"
                onClick={() => setSortBy('popular')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  sortBy === 'popular'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                Popular
              </button>
            </div>
          </div>

          {visibleArticles.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleArticles.map((article) => (
                <ArticleCard key={article.id} article={article} />
              ))}
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
              <p className="text-sm font-bold text-slate-700">
                No published articles in this filter yet.
              </p>
              <p className="text-xs text-slate-500">
                Check out our verified {category.name} stores above or browse all editorial reviews.
              </p>
            </div>
          )}
        </section>

        {/* PILLAR 4: SEO BUYING GUIDE, FAQ & RELATED CATEGORIES SILO */}
        <section id="category-faq" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="text-xl font-black text-slate-900">
                About {category.name} Deals & Reviews on {SITE_NAME}
              </h2>
              {category.descriptionHtml && category.descriptionHtml.length > 180 ? (
                <div
                  className="prose prose-sm prose-slate max-w-none mt-3 text-slate-600"
                  dangerouslySetInnerHTML={{ __html: category.descriptionHtml }}
                />
              ) : (
                <p className="text-sm text-slate-600 leading-relaxed mt-2">
                  Our editorial desk continuously tests promo codes, tracks seasonal markdowns, and publishes independent hands-on reviews across {category.name}. Every store and coupon listed in this hub is vetted for active validity so you can compare top brands and save with confidence.
                </p>
              )}
            </div>

            {faqs.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <h3 className="text-base font-black text-slate-900">
                  Frequently Asked Questions
                </h3>
                <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-2xl overflow-hidden">
                  {faqs.map((faq, idx) => {
                    const isOpen = openFaqIndex === idx;
                    return (
                      <div key={faq.question} className="bg-white">
                        <button
                          type="button"
                          onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                          className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 hover:bg-slate-50 transition cursor-pointer"
                        >
                          <span className="text-sm font-bold text-slate-900">{faq.question}</span>
                          <ChevronDown
                            size={16}
                            className={`text-slate-400 shrink-0 transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <div className="px-4 pb-4 text-xs sm:text-sm text-slate-600 leading-relaxed">
                            {faq.answer}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Related Categories Silo Rail */}
          <aside className="bg-white border border-slate-200/90 rounded-3xl p-6 space-y-4 h-fit">
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Layers size={16} className="text-brand-primary" />
              <span>Explore Other Categories</span>
            </h3>
            <div className="space-y-2">
              {siblingCategories.map((sib) => (
                <Link
                  key={sib.id}
                  href={ROUTES.PUBLIC.CATEGORY_DETAIL(sib.slug)}
                  className="group flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-slate-200/80 hover:border-brand-primary/50 hover:bg-brand-primary-soft/40 transition"
                >
                  <span className="text-xs font-bold text-slate-800 group-hover:text-brand-primary transition truncate">
                    {sib.name}
                  </span>
                  <ChevronRight
                    size={14}
                    className="text-slate-400 group-hover:text-brand-primary shrink-0"
                  />
                </Link>
              ))}
            </div>
            <Link
              href={ROUTES.PUBLIC.CATEGORIES}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-primary hover:underline pt-1"
            >
              <span>Browse All Categories</span>
              <ArrowRight size={13} />
            </Link>
          </aside>
        </section>
      </div>

      {/* Coupon Modal */}
      <CouponModal
        isOpen={Boolean(selectedCoupon)}
        onClose={() => setSelectedCoupon(null)}
        offer={
          selectedCoupon
            ? {
                id: selectedCoupon.id,
                title: selectedCoupon.title,
                code: selectedCoupon.code,
                discount: selectedCoupon.discount,
                storeName: selectedCoupon.storeName,
                storeSlug: selectedCoupon.storeSlug,
                affiliateUrl: selectedCoupon.affiliateUrl || `/out/${selectedCoupon.id}`,
                terms: selectedCoupon.terms,
                imageUrl: selectedCoupon.imageUrl,
              }
            : null
        }
      />
    </div>
  );
}
