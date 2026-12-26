'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Store as StoreIcon,
  Plus,
  Search,
  Star,
  ExternalLink,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  Copy,
  Tag,
  Globe,
  SlidersHorizontal,
  Eye,
  LayoutGrid,
  Sparkles,
  AlertTriangle,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import Pagination from '@/components/admin/Pagination';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import AdminFilterBar from '@/components/admin/AdminFilterBar';
import AdminTableShell from '@/components/admin/AdminTableShell';
import AdminActionButton from '@/components/admin/AdminActionButton';
import CopyPublicLinkButton from '@/components/admin/CopyPublicLinkButton';
import AdminSearchableSelect from '@/components/admin/AdminSearchableSelect';
import { adminSearchInputClass } from '@/components/admin/adminStyles';
import { ROUTES } from '@/constants/routes';
import { API_ENDPOINTS } from '@/constants/api-endpoints';
import { apiClient } from '@/lib/api/axios-client';
import storeService from '@/services/storeService';
import { type AdminStore } from './_lib/data';
import StoreOffersModal from './_components/StoreOffersModal';
import StoreOrderMatrixModal from './_components/StoreOrderMatrixModal';
import AiFeatureShowcaseModal from '@/components/admin/AiFeatureShowcaseModal';
import { usePermission } from '@/lib/admin/usePermission';
import { useServerPagination } from '@/lib/admin/useServerPagination';
import { useToast } from '@/context/ToastContext';
import UnauthorizedAccess from '@/components/admin/UnauthorizedAccess';
import {
  checkAffiliateUrlsBatch,
  hasValidExternalAffiliateUrl,
  type LinkHealthResult,
} from '@/lib/admin/affiliateLinkGuard';

type StatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE' | 'FEATURED';
type SortBy = 'order-asc' | 'newest' | 'name-asc' | 'rating-desc' | 'coupons-desc' | 'clicks-desc';

interface CategoryOption {
  id: number;
  name: string;
}

// Global memory cache to prevent duplicate category list API calls across tab switches
let cachedCategories: CategoryOption[] | null = null;
let categoriesPromise: Promise<CategoryOption[]> | null = null;

async function fetchCategoriesCached(): Promise<CategoryOption[]> {
  if (cachedCategories && cachedCategories.length > 0) {
    return cachedCategories;
  }
  if (categoriesPromise) {
    return categoriesPromise;
  }
  categoriesPromise = apiClient
    .get(API_ENDPOINTS.ADMIN.CATEGORIES, { params: { size: 100 } })
    .then((res) => {
      const list = res.data?.data?.content || res.data?.data;
      if (Array.isArray(list)) {
        cachedCategories = list.map((c: any) => ({
          id: Number(c.id),
          name: String(c.name),
        }));
        return cachedCategories;
      }
      return [];
    })
    .catch(() => [])
    .finally(() => {
      categoriesPromise = null;
    });
  return categoriesPromise;
}

const TABLE_COLUMNS = [
  { label: 'Merchant Brand' },
  { label: 'Category' },
  { label: 'Coupons & Deals' },
  { label: 'Rating' },
  { label: 'Status' },
  { label: 'Actions', className: 'text-right w-48 min-w-[192px]' },
];

export default function AdminStoresPage() {
  const { hasPermission } = usePermission();
  const { toast, confirm: confirmModal } = useToast();

  const [selectedStoreForOffers, setSelectedStoreForOffers] = useState<AdminStore | null>(null);
  const [orderMatrixOpen, setOrderMatrixOpen] = useState(false);
  const [aiBrandScanOpen, setAiBrandScanOpen] = useState(false);
  const [checkingLinks, setCheckingLinks] = useState(false);
  const [linkHealthMap, setLinkHealthMap] = useState<Record<string, LinkHealthResult>>({});
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [sortBy, setSortBy] = useState<SortBy>('newest');
  const [availableCategories, setAvailableCategories] = useState<CategoryOption[]>(() => cachedCategories || []);

  const loadCategories = useCallback(async () => {
    if (availableCategories.length > 0) return;
    const cats = await fetchCategoriesCached();
    if (cats && cats.length > 0) {
      setAvailableCategories(cats);
    }
  }, [availableCategories.length]);

  const {
    items: pagedItems,
    loading: isLoading,
    currentPage,
    pageSize,
    totalItems,
    totalPages,
    setCurrentPage,
    setPageSize,
    setParam,
    setItems,
    refresh: refreshStores,
  } = useServerPagination<AdminStore>({
    endpoint: API_ENDPOINTS.ADMIN.STORES,
    defaultPageSize: 10,
    initialParams: {
      search: '',
      status: undefined,
      sortBy: 'createdAt',
      direction: 'desc',
    },
    mapItem: (s: any): AdminStore => ({
      id: String(s.id),
      name: String(s.name),
      slug: String(s.slug),
      domain: s.displayDomain
        ? String(s.displayDomain)
        : s.afWebsite
          ? s.afWebsite.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').replace(/^www\./i, '')
          : (s.domain || `${s.slug}.com`),
      logoUrl: s.logo || s.logoUrl,
      categoryId: s.categoryId ? Number(s.categoryId) : undefined,
      category: s.categoryName || s.category || 'General',
      rating: Number(s.ratingScore ?? 4.8),
      reviewsCount: Number(s.ratingCount ?? 0),
      activeCoupons: Number(s.activeOffersCount ?? 0),
      maxDiscount: s.maxOffer ? `Up to ${s.maxOffer}% OFF` : '20%',
      affiliateUrl: s.afWebsite || `/go/${s.slug}`,
      rawAffiliateUrl: s.afWebsite ? String(s.afWebsite).trim() : '',
      description: (() => {
        const raw = s.description || s.aboutStore || `${s.name} promo codes`;
        const clean = raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        return clean.length > 160 ? `${clean.slice(0, 157).trim()}...` : clean;
      })(),
      isFeatured: Boolean(s.isFeatured || s.featured),
      isActive: s.isActive !== false,
      clicks: Number(s.afVisitCount ?? 0),
      sortOrder: Number(s.sortOrder ?? 9999),
    }),
    fallbackItems: [],
  });

  const handleSearchChange = (val: string) => {
    setSearch(val);
    setParam('search', val.trim() || undefined);
  };

  const handleCategoryChange = (val: string) => {
    setCategoryFilter(val);
    if (val === 'ALL') {
      setParam('categoryId', undefined);
      setParam('category', undefined);
    } else {
      setParam('categoryId', Number(val));
    }
  };

  const handleStatusChange = (val: StatusFilter) => {
    setStatusFilter(val);
    setParam('status', val !== 'ALL' ? val : undefined);
  };

  const handleSortChange = (val: SortBy) => {
    setSortBy(val);
    if (val === 'order-asc') {
      setParam('sortBy', 'sortOrder');
      setParam('direction', 'asc');
    } else if (val === 'rating-desc') {
      setParam('sortBy', 'ratingScore');
      setParam('direction', 'desc');
    } else if (val === 'newest') {
      setParam('sortBy', 'createdAt');
      setParam('direction', 'desc');
    } else if (val === 'coupons-desc') {
      setParam('sortBy', 'sortOrder');
      setParam('direction', 'asc');
    } else if (val === 'clicks-desc') {
      setParam('sortBy', 'afVisitCount');
      setParam('direction', 'desc');
    } else {
      setParam('sortBy', 'name');
      setParam('direction', 'asc');
    }
  };

  const isFiltered = search !== '' || categoryFilter !== 'ALL' || statusFilter !== 'ALL' || sortBy !== 'newest';

  const handleResetFilters = () => {
    setSearch('');
    setCategoryFilter('ALL');
    setStatusFilter('ALL');
    setSortBy('newest');
    setParam('search', undefined);
    setParam('categoryId', undefined);
    setParam('category', undefined);
    setParam('status', undefined);
    setParam('sortBy', 'createdAt');
    setParam('direction', 'desc');
  };

  const handleClone = async (store: AdminStore) => {
    const confirmed = await confirmModal({
      title: 'Clone store',
      message: `Duplicate "${store.name}" as a draft copy?`,
      confirmText: 'Clone',
      cancelText: 'Cancel',
      variant: 'info',
    });
    if (!confirmed) return;
    try {
      await storeService.cloneStore(store.id);
      await refreshStores();
      toast.success(`Cloned store "${store.name}" successfully!`);
    } catch {
      toast.error('Failed to clone store.');
    }
  };

  const handleToggleStatus = async (store: AdminStore) => {
    try {
      await storeService.toggleStoreStatus(store.id);
      await refreshStores();
      toast.success(`Store "${store.name}" status updated.`);
    } catch {
      toast.error('Failed to toggle store status.');
    }
  };

  const handleDelete = async (store: AdminStore) => {
    const confirmed = await confirmModal({
      title: 'Delete store permanently',
      message: (
        <div className="space-y-2">
          <p>
            Are you sure you want to delete{' '}
            <strong className="text-rose-600 font-bold">{store.name}</strong>?
          </p>
          <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
            Warning: All offers &amp; promo codes belonging to{' '}
            <strong>{store.name}</strong>
            {store.activeCoupons > 0 ? ` (${store.activeCoupons} active offer${store.activeCoupons > 1 ? 's' : ''})` : ''}{' '}
            will also be permanently removed.
          </p>
        </div>
      ),
      confirmText: 'Delete Store & Offers',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await storeService.deleteStore(store.id);
      await refreshStores();
      toast.success(`Store "${store.name}" and its offers deleted successfully`);
    } catch {
      toast.error('Failed to delete store.');
    }
  };

  if (!hasPermission('store.view')) {
    return <UnauthorizedAccess requiredPermission="store.view" moduleName="Stores & Merchants" />;
  }

  const missingLinkStores = pagedItems.filter(
    (s) => s.isActive && !hasValidExternalAffiliateUrl(s.rawAffiliateUrl)
  );
  const brokenLinkStores = pagedItems.filter(
    (s) =>
      s.isActive &&
      s.rawAffiliateUrl &&
      linkHealthMap[s.rawAffiliateUrl]?.status === 'broken'
  );

  const handleCheckPartnerLinks = async () => {
    const urls = pagedItems
      .map((s) => s.rawAffiliateUrl || '')
      .filter((u) => hasValidExternalAffiliateUrl(u));
    if (urls.length === 0) {
      toast.warning('No external affiliate URLs found on this page to check.');
      return;
    }
    setCheckingLinks(true);
    try {
      const results = await checkAffiliateUrlsBatch(urls);
      setLinkHealthMap((prev) => ({ ...prev, ...results }));
      const brokenCount = Object.values(results).filter((r) => r.status === 'broken').length;
      if (brokenCount > 0) {
        toast.error(`Found ${brokenCount} broken/unreachable affiliate link(s)!`);
      } else {
        toast.success(`Checked ${Object.keys(results).length} partner link(s) — all reachable!`);
      }
    } catch {
      toast.error('Failed to check partner links.');
    } finally {
      setCheckingLinks(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <AdminPageHeader
        icon={StoreIcon}
        title="Merchant Stores Directory"
        badge={`${totalItems} Stores Total`}
        description="Manage merchant brand profiles, logos, and verified discount coupons."
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCheckPartnerLinks}
            disabled={checkingLinks}
            className="h-9 px-3.5 inline-flex items-center justify-center gap-1.5 bg-white hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 border border-slate-200 hover:border-emerald-300 text-xs font-bold rounded-xl shadow-2xs transition cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            title="Verify that active merchant affiliate links are reachable and not 404"
          >
            {checkingLinks ? (
              <Loader2 size={14} className="animate-spin text-emerald-600" />
            ) : (
              <ShieldCheck size={15} className="text-emerald-600" />
            )}
            <span>{checkingLinks ? 'Checking Links...' : 'Check Partner Links'}</span>
          </button>
          <button
            type="button"
            onClick={() => setAiBrandScanOpen(true)}
            className="h-9 px-3.5 inline-flex items-center justify-center gap-1.5 bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 hover:opacity-95 text-white text-xs font-bold rounded-xl shadow-xs transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <Sparkles size={14} />
            <span>AI Auto-Scan Brand</span>
          </button>
          {hasPermission('store.update') && (
            <button
              type="button"
              onClick={() => setOrderMatrixOpen(true)}
              className="h-9 px-3.5 inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 hover:border-brand-primary/40 text-xs font-bold rounded-xl shadow-2xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <LayoutGrid size={15} className="text-brand-primary" />
              <span>Arrange Order</span>
            </button>
          )}
          {hasPermission('store.create') && (
            <Link
              href={ROUTES.ADMIN.STORE_CREATE}
              className="h-9 px-4 inline-flex items-center justify-center gap-2 bg-brand-primary hover:bg-brand-primary-hover text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus size={16} /> Add New Store
            </Link>
          )}
        </div>
      </AdminPageHeader>

      {/* Ads Spend Risk Banner if any active store lacks or has a dead affiliate link */}
      {(missingLinkStores.length > 0 || brokenLinkStores.length > 0) && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/90 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-900 shadow-2xs">
          <div className="flex items-start sm:items-center gap-2.5">
            <AlertTriangle size={17} className="text-rose-600 shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <span className="font-black">Ads Traffic Risk Alert: </span>
              {missingLinkStores.length > 0 && (
                <span>
                  <strong>{missingLinkStores.length}</strong> active store(s) ({missingLinkStores.map((s) => s.name).join(', ')}) have no external Affiliate URL and will bounce visitors to the homepage.{' '}
                </span>
              )}
              {brokenLinkStores.length > 0 && (
                <span>
                  <strong>{brokenLinkStores.length}</strong> active store(s) ({brokenLinkStores.map((s) => s.name).join(', ')}) returned a broken/unreachable URL!
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <AdminFilterBar totalItems={totalItems} itemName="stores" isFiltered={isFiltered} onReset={handleResetFilters}>
        {/* Top row: search + selects */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 text-slate-400" size={15} />
            <input
              type="text"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search store name, slug, domain..."
              className={adminSearchInputClass}
            />
          </div>

          <AdminSearchableSelect
            value={categoryFilter}
            onOpen={loadCategories}
            onChange={handleCategoryChange}
            placeholder="All Categories"
            searchPlaceholder="Search category..."
            options={[
              { value: 'ALL', label: 'All Categories' },
              ...availableCategories.map((c) => ({ value: String(c.id), label: c.name })),
            ]}
          />

          <AdminSearchableSelect
            value={statusFilter}
            onChange={(val) => handleStatusChange(val as StatusFilter)}
            options={[
              { value: 'ALL', label: 'All Statuses' },
              { value: 'ACTIVE', label: 'Active Only' },
              { value: 'INACTIVE', label: 'Inactive Only' },
              { value: 'FEATURED', label: 'Featured Directory Only' },
            ]}
          />

          <AdminSearchableSelect
            value={sortBy}
            onChange={(val) => handleSortChange(val as SortBy)}
            options={[
              { value: 'newest', label: 'Sort: Newly Created' },
              { value: 'order-asc', label: 'Sort: Display Position (#1, #2...)' },
              { value: 'name-asc', label: 'Sort: Name (A to Z)' },
              { value: 'rating-desc', label: 'Sort: Highest Rating' },
              { value: 'coupons-desc', label: 'Sort: Most Coupons' },
              { value: 'clicks-desc', label: 'Sort: Highest Traffic / Clicks' },
            ]}
          />
        </div>
      </AdminFilterBar>

      {/* Table */}
      <AdminTableShell
        columns={TABLE_COLUMNS}
        rowCount={pagedItems.length}
        emptyMessage="No merchant stores match your current filters."
      >
        {pagedItems.map((store) => {
          const liveOffersCount = store.activeCoupons ?? 0;
          return (
            <tr key={store.id} className="hover:bg-slate-50/60 transition-colors group">
              {/* Brand */}
              <td className="py-3.5 px-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl border border-slate-200 bg-white p-1 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
                    {store.logoUrl ? (
                      <Image src={store.logoUrl} alt={store.name} width={40} height={40} className="object-contain w-full h-full" />
                    ) : (
                      <div className="w-full h-full bg-slate-100 text-slate-400 font-black flex items-center justify-center text-xs">
                        {store.name.charAt(0)}
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-slate-900 text-sm group-hover:text-brand-primary transition-colors">
                        {store.name}
                      </span>
                      {store.isFeatured && (
                        <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-1.5 py-0.2 rounded">Featured</span>
                      )}
                      {store.isActive && !hasValidExternalAffiliateUrl(store.rawAffiliateUrl) && (
                        <Link
                          href={ROUTES.ADMIN.STORE_EDIT(store.id)}
                          className="inline-flex items-center gap-1 bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-200 text-[10px] font-extrabold px-2 py-0.5 rounded-full transition"
                          title="Active store has no external Affiliate Website URL — paid traffic will redirect to homepage!"
                        >
                          <AlertTriangle size={10} />
                          <span>Missing Affiliate Link</span>
                        </Link>
                      )}
                      {store.rawAffiliateUrl && linkHealthMap[store.rawAffiliateUrl]?.status === 'healthy' && (
                        <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-full">
                          <CheckCircle2 size={10} /> Live ({linkHealthMap[store.rawAffiliateUrl].httpCode})
                        </span>
                      )}
                      {store.rawAffiliateUrl && linkHealthMap[store.rawAffiliateUrl]?.status === 'protected' && (
                        <span
                          className="inline-flex items-center gap-1 bg-sky-50 text-sky-700 border border-sky-200 text-[10px] font-bold px-2 py-0.5 rounded-full"
                          title="Reachable (Cloudflare / WAF protected against bots)"
                        >
                          <ShieldCheck size={10} /> Reachable ({linkHealthMap[store.rawAffiliateUrl].httpCode})
                        </span>
                      )}
                      {store.rawAffiliateUrl && linkHealthMap[store.rawAffiliateUrl]?.status === 'broken' && (
                        <Link
                          href={ROUTES.ADMIN.STORE_EDIT(store.id)}
                          className="inline-flex items-center gap-1 bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-extrabold px-2 py-0.5 rounded-full"
                          title={linkHealthMap[store.rawAffiliateUrl].error || 'Partner URL returned an error'}
                        >
                          <AlertTriangle size={10} /> Broken ({linkHealthMap[store.rawAffiliateUrl].error})
                        </Link>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                      <span className="font-mono text-slate-400">/{store.slug}</span>
                      <span>•</span>
                      <a href={`https://${store.domain}`} target="_blank" rel="noreferrer" className="hover:underline flex items-center gap-0.5 text-slate-500 hover:text-slate-800">
                        <span>{store.domain}</span>
                        <ExternalLink size={10} />
                      </a>
                    </div>
                  </div>
                </div>
              </td>

              {/* Category */}
              <td className="py-3.5 px-4">
                <span className="inline-block bg-slate-100 text-slate-700 font-bold px-2.5 py-1 rounded-lg text-[11px]">
                  {store.category}
                </span>
              </td>

              {/* Coupons & Deals Popup Trigger Button */}
              <td className="py-3.5 px-4 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => setSelectedStoreForOffers(store)}
                  className="w-40 h-8 inline-flex items-center justify-between bg-slate-100 hover:bg-brand-primary hover:text-white text-slate-700 font-bold px-3 py-1.5 rounded-xl transition-all cursor-pointer group/btn shadow-2xs whitespace-nowrap border border-slate-200/80 shrink-0"
                  title="Click to view all coupons, promo codes & deals in this store"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Tag size={13} className="text-brand-primary group-hover/btn:text-white transition-colors shrink-0" />
                    <span className="font-bold text-xs">{liveOffersCount}</span>
                    <span className="text-slate-500 group-hover/btn:text-white/90 text-xs font-medium">offers</span>
                  </div>
                  <span className="text-[10px] font-semibold bg-white group-hover/btn:bg-white/20 text-slate-600 group-hover/btn:text-white px-1.5 py-0.5 rounded-md border border-slate-200/60 group-hover/btn:border-transparent transition-colors shrink-0">
                    View
                  </span>
                </button>
              </td>

              {/* Rating */}
              <td className="py-3.5 px-4">
                <div className="flex items-center gap-1 text-slate-800 font-bold">
                  <Star size={13} className="text-amber-500 fill-amber-500" />
                  <span>{store.rating.toFixed(1)}</span>
                  <span className="text-[11px] text-slate-400 font-normal">({store.reviewsCount})</span>
                </div>
              </td>

              {/* Status */}
              <td className="py-3.5 px-4">
                <button
                  type="button"
                  onClick={() => handleToggleStatus(store)}
                  title="Click to toggle active status"
                  className="cursor-pointer hover:opacity-80 transition inline-block"
                >
                  {store.isActive ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 text-[10px]">
                      <CheckCircle2 size={12} /> Active
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-slate-500 font-bold bg-slate-100 px-2 py-0.5 rounded-full text-[10px]">
                      <XCircle size={12} /> Inactive
                    </span>
                  )}
                </button>
              </td>

              {/* Actions */}
              <td className="py-3.5 px-4 text-right whitespace-nowrap w-56 min-w-[224px]">
                <div className="flex items-center justify-end gap-1.5">
                  <AdminActionButton
                    icon={Eye}
                    onClick={() => setSelectedStoreForOffers(store)}
                    title="View Coupons, Promo Codes & Deals in this store"
                    variant="default"
                  />
                  <AdminActionButton icon={Globe} href={`/store/${store.slug}`} target="_blank" title="View Live Store Page" variant="default" />
                  <CopyPublicLinkButton path={`/store/${store.slug}`} compact />
                  {hasPermission('store.clone') && (
                    <AdminActionButton icon={Copy} onClick={() => handleClone(store)} title="Clone Store" variant="indigo" />
                  )}
                  {hasPermission('store.update') && (
                    <AdminActionButton icon={Edit2} href={ROUTES.ADMIN.STORE_EDIT(store.id)} title="Edit Store & Logo" variant="primary" />
                  )}
                  {hasPermission('store.delete') && (
                    <AdminActionButton icon={Trash2} onClick={() => handleDelete(store)} title="Delete Store" variant="danger" />
                  )}
                </div>
              </td>
            </tr>
          );
        })}
      </AdminTableShell>

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        totalItems={totalItems}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
        onPageSizeChange={setPageSize}
        pageSizeOptions={[5, 10, 20, 50]}
        itemName="stores"
      />

      {/* Store Offers Popup Modal */}
      <StoreOffersModal
        isOpen={selectedStoreForOffers !== null}
        onClose={() => setSelectedStoreForOffers(null)}
        store={selectedStoreForOffers}
      />

      {/* Store Matrix Drag & Drop Order Modal */}
      <StoreOrderMatrixModal
        isOpen={orderMatrixOpen}
        onClose={() => setOrderMatrixOpen(false)}
        onSaved={refreshStores}
      />

      {/* AI Brand Auto-Scanner Modal */}
      <AiFeatureShowcaseModal
        isOpen={aiBrandScanOpen}
        mode="brand_scanner"
        onClose={() => setAiBrandScanOpen(false)}
        onCompleted={refreshStores}
      />
    </div>
  );
}
