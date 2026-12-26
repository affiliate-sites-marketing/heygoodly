'use client';

import { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Tag,
  Plus,
  Search,
  CheckCircle2,
  Copy,
  Edit2,
  Trash2,
  Eye,
  SlidersHorizontal,
  RotateCcw,
  LayoutGrid,
  AlertTriangle,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { OFFER_TYPE_FILTER_OPTIONS } from '@/constants/social';
import { OfferTypeFilter } from '@/constants/enums';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import Pagination from '@/components/admin/Pagination';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import AdminActionButton from '@/components/admin/AdminActionButton';
import AdminSearchableSelect from '@/components/admin/AdminSearchableSelect';
import OfferOrderMatrixModal from './_components/OfferOrderMatrixModal';
import { adminSelectClass } from '@/components/admin/adminStyles';
import { ROUTES } from '@/constants/routes';
import { API_ENDPOINTS } from '@/constants/api-endpoints';
import { apiClient } from '@/lib/api/axios-client';
import { type OfferItem } from './_lib/data';
import { offerService } from '@/services/offerService';
import { usePermission } from '@/lib/admin/usePermission';
import { useServerPagination } from '@/lib/admin/useServerPagination';
import { useToast } from '@/context/ToastContext';
import UnauthorizedAccess from '@/components/admin/UnauthorizedAccess';
import { normalizePromoCode } from '@/lib/deals/affiliateAction';
import {
  checkAffiliateUrlsBatch,
  hasValidExternalAffiliateUrl,
  type LinkHealthResult,
} from '@/lib/admin/affiliateLinkGuard';

type TypeFilter = 'ALL' | 'COUPONS' | 'DEALS';
type StatusFilter = 'ALL' | 'EXCLUSIVE' | 'ACTIVE';
type SortBy = 'order-asc' | 'newest' | 'uses-desc' | 'discount-desc' | 'title-asc';

interface CachedStoreOption {
  id: number;
  name: string;
  afWebsite: string;
}

// Global memory cache to prevent duplicate store list API calls across tab switches
let cachedStoreOptions: CachedStoreOption[] | null = null;
let storeOptionsPromise: Promise<CachedStoreOption[]> | null = null;

async function fetchStoreOptionsCached(): Promise<CachedStoreOption[]> {
  if (cachedStoreOptions && cachedStoreOptions.length > 0) {
    return cachedStoreOptions;
  }
  if (storeOptionsPromise) {
    return storeOptionsPromise;
  }
  storeOptionsPromise = apiClient
    .get(API_ENDPOINTS.ADMIN.STORES, { params: { size: 100 } })
    .then((res) => {
      const list = res.data?.data?.content || res.data?.data;
      if (Array.isArray(list)) {
        cachedStoreOptions = list.map((s: any) => ({
          id: Number(s.id),
          name: String(s.name),
          afWebsite: s.afWebsite ? String(s.afWebsite).trim() : '',
        }));
        return cachedStoreOptions;
      }
      return [];
    })
    .catch(() => [])
    .finally(() => {
      storeOptionsPromise = null;
    });
  return storeOptionsPromise;
}

export default function AdminOffersPage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-slate-400">Loading offers...</div>}>
      <AdminOffersPageContent />
    </Suspense>
  );
}

function AdminOffersPageContent() {
  const searchParams = useSearchParams();
  const initialStore = searchParams.get('store') || 'ALL';
  const initialNumericStoreId =
    initialStore !== 'ALL' && !Number.isNaN(Number(initialStore))
      ? Number(initialStore)
      : undefined;
  const { hasPermission } = usePermission();
  const { toast, confirm: confirmModal } = useToast();

  const [search, setSearch] = useState('');
  const [storeFilter, setStoreFilter] = useState(initialStore);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [sortBy, setSortBy] = useState<SortBy>(initialStore !== 'ALL' ? 'order-asc' : 'newest');
  const [orderMatrixOpen, setOrderMatrixOpen] = useState(false);
  const [storeOptions, setStoreOptions] = useState<CachedStoreOption[]>(() => cachedStoreOptions || []);
  const [checkingLinks, setCheckingLinks] = useState(false);
  const [linkHealthMap, setLinkHealthMap] = useState<Record<string, LinkHealthResult>>({});

  const loadStoreOptions = useCallback(async () => {
    if (storeOptions.length > 0) return;
    const opts = await fetchStoreOptionsCached();
    if (opts && opts.length > 0) {
      setStoreOptions(opts);
    }
  }, [storeOptions.length]);

  const {
    items: paginatedOffers,
    loading: isLoading,
    currentPage,
    pageSize,
    totalItems,
    totalPages,
    setCurrentPage,
    setPageSize,
    setParam,
    setItems,
    refresh: refreshOffers,
  } = useServerPagination<OfferItem>({
    endpoint: API_ENDPOINTS.ADMIN.OFFERS,
    defaultPageSize: 10,
    initialParams: {
      search: '',
      storeId: initialNumericStoreId,
      sortBy: initialStore !== 'ALL' ? 'sortOrder' : 'id',
      direction: initialStore !== 'ALL' ? 'asc' : 'desc',
    },
    mapItem: (o: any): OfferItem => {
      const storeLogo = o.storeLogo || '';
      const offerImage = o.image || o.imageUrl || storeLogo;
      const cleanCode = normalizePromoCode(o.code);
      return {
        id: Number(o.id),
        storeId: Number(o.storeId),
        storeName: o.storeName || 'Merchant Partner',
        storeSlug: o.storeSlug || '',
        storeLogo,
        imageUrl: offerImage,
        title: o.name || 'Verified Offer',
        discount: o.discountValue || 'Special Discount',
        couponCode: cleanCode || null,
        offerType: cleanCode ? 'coupon' : 'deal',
        isExclusive: Boolean(o.isVerified),
        isActive: o.isActive !== false,
        isVerified: Boolean(o.isVerified),
        usesCount: Number(o.usesCount || 0),
        destinationUrl: o.urlRef || `/out/${o.id}`,
        rawOfferUrl: o.urlRef ? String(o.urlRef).trim() : '',
        terms: o.description || 'Verified offer',
        sortOrder: Number(o.sortOrder ?? 9999),
      };
    },
    fallbackItems: [],
  });

  // Preload store affiliate URLs so missing-link guard knows whether an offer safely inherits its store URL
  useEffect(() => {
    fetchStoreOptionsCached().then((opts) => {
      setStoreOptions(opts);
      if (initialStore !== 'ALL' && !initialNumericStoreId) {
        const matched = opts.find((s) => s.name.toLowerCase() === initialStore.toLowerCase());
        if (matched) {
          setParam('storeId', matched.id);
        }
      }
    });
  }, [initialStore, initialNumericStoreId, setParam]);

  const handleSearchChange = (val: string) => {
    setSearch(val);
    setParam('search', val.trim() || undefined);
  };

  const handleStoreChange = (val: string) => {
    setStoreFilter(val);
    if (val === 'ALL') {
      setParam('storeId', undefined);
      setSortBy('newest');
      setParam('sortBy', 'id');
      setParam('direction', 'desc');
    } else {
      const storeObj = storeOptions.find((s) => String(s.id) === val || s.name === val);
      setParam('storeId', storeObj ? storeObj.id : undefined);
      setSortBy('order-asc');
      setParam('sortBy', 'sortOrder');
      setParam('direction', 'asc');
    }
    setCurrentPage(1);
  };

  const handleTypeChange = (val: TypeFilter) => {
    setTypeFilter(val);
    setParam('type', val === 'ALL' ? undefined : val === 'COUPONS' ? 'coupon' : 'deal');
    setCurrentPage(1);
  };

  const handleStatusChange = (val: StatusFilter) => {
    setStatusFilter(val);
    setParam('verified', val === 'EXCLUSIVE' ? true : undefined);
    setCurrentPage(1);
  };

  const handleSortChange = (val: SortBy) => {
    setSortBy(val);
    if (val === 'order-asc') {
      setParam('sortBy', 'sortOrder');
      setParam('direction', 'asc');
    } else if (val === 'title-asc') {
      setParam('sortBy', 'name');
      setParam('direction', 'asc');
    } else {
      setParam('sortBy', 'id');
      setParam('direction', 'desc');
    }
    setCurrentPage(1);
  };

  const isSingleStore = storeFilter !== 'ALL';
  const activeNumericStoreId = (() => {
    if (storeFilter === 'ALL') return undefined;
    if (!Number.isNaN(Number(storeFilter))) return Number(storeFilter);
    const found = storeOptions.find((s) => s.name.toLowerCase() === storeFilter.toLowerCase());
    return found?.id;
  })();

  const isFiltered = search !== '' || storeFilter !== 'ALL' || typeFilter !== 'ALL' || statusFilter !== 'ALL' || sortBy !== 'newest';

  const handleResetFilters = () => {
    setSearch('');
    setStoreFilter('ALL');
    setTypeFilter('ALL');
    setStatusFilter('ALL');
    setSortBy('newest');
    setParam('search', undefined);
    setParam('storeId', undefined);
    setParam('type', undefined);
    setParam('verified', undefined);
    setParam('sortBy', 'id');
    setParam('direction', 'desc');
    setCurrentPage(1);
  };

  const handleClone = async (o: OfferItem) => {
    const confirmed = await confirmModal({
      title: 'Clone Offer',
      message: `Duplicate "${o.title}" as a new offer?`,
      confirmText: 'Clone',
      cancelText: 'Cancel',
      variant: 'info',
    });
    if (!confirmed) return;
    try {
      await offerService.cloneOffer(o.id);
      await refreshOffers();
      toast.success(`Cloned offer "${o.title}" successfully!`);
    } catch {
      toast.error('Failed to clone offer.');
    }
  };

  const handleToggleStatus = async (o: OfferItem) => {
    try {
      await offerService.toggleOfferStatus(o.id);
      await refreshOffers();
      toast.success(`Offer "${o.title}" status updated.`);
    } catch {
      toast.error('Failed to toggle offer status.');
    }
  };

  const handleToggleVerify = async (o: OfferItem) => {
    try {
      await offerService.toggleOfferVerify(o.id);
      await refreshOffers();
      toast.success(`Offer "${o.title}" verification updated.`);
    } catch {
      toast.error('Failed to update verification status.');
    }
  };

  const handleDelete = async (o: OfferItem) => {
    const confirmed = await confirmModal({
      title: 'Delete Offer',
      message: (
        <span>
          Permanently delete{' '}
          <strong className="text-rose-600 font-bold">{o.title}</strong>?
        </span>
      ),
      confirmText: 'Delete',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await offerService.deleteOffer(o.id);
      await refreshOffers();
      toast.success('Offer deleted successfully');
    } catch {
      toast.error('Failed to delete offer.');
    }
  };

  if (!hasPermission('offer.view')) {
    return <UnauthorizedAccess requiredPermission="offer.view" moduleName="Coupons & Deals" />;
  }

  const resolveEffectivePartnerUrl = (offer: OfferItem): string => {
    if (hasValidExternalAffiliateUrl(offer.rawOfferUrl)) {
      return offer.rawOfferUrl!;
    }
    const parent = storeOptions.find((s) => s.id === offer.storeId);
    if (parent && hasValidExternalAffiliateUrl(parent.afWebsite)) {
      return parent.afWebsite;
    }
    return '';
  };

  const missingLinkOffers =
    storeOptions.length > 0
      ? paginatedOffers.filter((o) => o.isActive && !resolveEffectivePartnerUrl(o))
      : [];
  const brokenLinkOffers = paginatedOffers.filter((o) => {
    const eff = resolveEffectivePartnerUrl(o);
    return o.isActive && eff && linkHealthMap[eff]?.status === 'broken';
  });

  const handleCheckOfferLinks = async () => {
    const urls = paginatedOffers
      .map((o) => resolveEffectivePartnerUrl(o))
      .filter(Boolean);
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
        toast.error(`Found ${brokenCount} broken/unreachable offer link(s)!`);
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200/80 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 tracking-tight flex items-center gap-2">
              <Tag className="text-brand-primary" size={24} /> Coupons, Promo Codes &amp; Deals
            </h1>
            <span className="bg-brand-primary/10 text-brand-primary text-xs font-bold px-2.5 py-0.5 rounded-full">
              {`${totalItems} Offers Total`}
            </span>
          </div>
          <p className="text-xs text-zinc-500 mt-1">
            Manage discount vouchers, promo codes, and merchant affiliate offers.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCheckOfferLinks}
            disabled={checkingLinks}
            className="h-9 px-3.5 inline-flex items-center justify-center gap-1.5 bg-white hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 border border-slate-200 hover:border-emerald-300 text-xs font-bold rounded-xl shadow-2xs transition cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            title="Check HTTP status of all offer & fallback store affiliate links on this page"
          >
            {checkingLinks ? (
              <Loader2 size={14} className="animate-spin text-emerald-600" />
            ) : (
              <ShieldCheck size={15} className="text-emerald-600" />
            )}
            <span>{checkingLinks ? 'Checking Links...' : 'Check Partner Links'}</span>
          </button>
          {hasPermission('offer.update') && (
            <button
              type="button"
              onClick={() => setOrderMatrixOpen(true)}
              className="h-9 px-3.5 inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 hover:border-brand-primary/40 text-xs font-bold rounded-xl shadow-2xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <LayoutGrid size={15} className="text-brand-primary" />
              <span>Arrange Order</span>
            </button>
          )}
          {hasPermission('offer.create') && (
            <Link href={ROUTES.ADMIN.OFFER_CREATE}>
              <Button size="sm"><Plus size={14} /> Create Offer</Button>
            </Link>
          )}
        </div>
      </div>

      {/* Ads Spend Risk Banner for active offers lacking any valid destination URL */}
      {(missingLinkOffers.length > 0 || brokenLinkOffers.length > 0) && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/90 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-900 shadow-2xs">
          <div className="flex items-start sm:items-center gap-2.5">
            <AlertTriangle size={17} className="text-rose-600 shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <span className="font-black">Ads Traffic Risk Alert: </span>
              {missingLinkOffers.length > 0 && (
                <span>
                  <strong>{missingLinkOffers.length}</strong> active offer(s) have neither an Offer URL nor a parent Store Affiliate URL — clicks will redirect back to the homepage!{' '}
                </span>
              )}
              {brokenLinkOffers.length > 0 && (
                <span>
                  <strong>{brokenLinkOffers.length}</strong> active offer(s) have a broken/unreachable destination URL!
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <Card className="p-4 space-y-3.5 shadow-2xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Input icon={<Search size={15} />} value={search} onChange={(e) => handleSearchChange(e.target.value)} placeholder="Search title, voucher code, store..." />
          </div>

          <AdminSearchableSelect
            value={storeFilter}
            onOpen={loadStoreOptions}
            onChange={handleStoreChange}
            placeholder="All Merchant Stores"
            searchPlaceholder="Search store..."
            options={[
              { value: 'ALL', label: 'All Merchant Stores' },
              ...storeOptions.map((st) => ({ value: String(st.id), label: st.name })),
            ]}
          />

          <AdminSearchableSelect
            value={sortBy}
            onChange={(val) => handleSortChange(val as SortBy)}
            searchPlaceholder="Search sort..."
            options={[
              { value: 'newest', label: 'Sort: Newly Created' },
              ...(isSingleStore
                ? [{ value: 'order-asc', label: 'Sort: Store Display Position (#1, #2...)' }]
                : []),
              { value: 'uses-desc', label: 'Sort: Most Used & Redeemed' },
              { value: 'discount-desc', label: 'Sort: Highest Discount' },
              { value: 'title-asc', label: 'Sort: Title (A to Z)' },
            ]}
          />
        </div>

        {/* Bottom filter row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100 text-xs">
          <div className="flex flex-wrap items-center gap-1.5 font-bold">
            <span className="text-[11px] text-zinc-400 mr-1 flex items-center gap-1"><SlidersHorizontal size={12} /> Type:</span>
            {OFFER_TYPE_FILTER_OPTIONS.map((t) => (
              <button key={t} onClick={() => handleTypeChange(t as TypeFilter)} className={`px-3 py-1 rounded-lg font-semibold transition cursor-pointer text-[11px] ${typeFilter === t ? 'bg-zinc-900 text-white shadow-2xs' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/80'}`}>
                {t === OfferTypeFilter.ALL ? 'All Offers' : t === OfferTypeFilter.COUPONS ? 'Coupons (Code)' : 'Deals (Direct Link)'}
              </button>
            ))}
            <div className="w-px h-4 bg-zinc-200 mx-1" />
            <button onClick={() => handleStatusChange(statusFilter === 'EXCLUSIVE' ? 'ALL' : 'EXCLUSIVE')} className={`px-2.5 py-1 rounded-lg transition font-semibold text-[11px] cursor-pointer ${statusFilter === 'EXCLUSIVE' ? 'bg-amber-500 text-white shadow-2xs' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/80'}`}>
              ★ Exclusive Only
            </button>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[11px] text-zinc-500">Found <strong className="text-zinc-900">{totalItems}</strong> matching offers</span>
            {isFiltered && (
              <button type="button" onClick={handleResetFilters} className="text-[11px] font-bold text-brand-primary hover:underline cursor-pointer flex items-center gap-1">
                <RotateCcw size={11} /> Reset filters
              </button>
            )}
          </div>
        </div>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden shadow-2xs">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">Image</TableHead>
              <TableHead>Store &amp; Offer</TableHead>
              <TableHead>Voucher Code</TableHead>
              <TableHead>Discount</TableHead>
              <TableHead>Uses</TableHead>
              <TableHead className="text-right w-44 min-w-[176px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedOffers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-12 text-zinc-400">
                  No promotional offers or coupons match your current filters.
                </TableCell>
              </TableRow>
            ) : (
              paginatedOffers.map((offer) => (
                <TableRow key={offer.id}>
                  <TableCell className="w-16">
                    <div className="w-12 h-12 rounded-lg overflow-hidden border border-zinc-200 bg-white shrink-0 relative flex items-center justify-center p-1 shadow-2xs">
                      {offer.imageUrl ? (
                        <img src={offer.imageUrl} alt={offer.storeName} className="w-full h-full object-contain" loading="lazy" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-zinc-800 text-white font-bold text-xs rounded">
                          {offer.storeName.substring(0, 2).toUpperCase()}
                        </div>
                      )}
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] font-bold text-indigo-600 uppercase tracking-wide">{offer.storeName}</span>
                        {(() => {
                          const effUrl = resolveEffectivePartnerUrl(offer);
                          const health = effUrl ? linkHealthMap[effUrl] : undefined;
                          if (storeOptions.length > 0 && offer.isActive && !effUrl) {
                            return (
                              <Link
                                href={ROUTES.ADMIN.OFFER_EDIT(offer.id)}
                                className="inline-flex items-center gap-1 bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-200 text-[10px] font-extrabold px-2 py-0.5 rounded-full transition"
                                title="Neither this offer nor its parent store has an external Affiliate URL!"
                              >
                                <AlertTriangle size={10} /> Missing Partner Link
                              </Link>
                            );
                          }
                          if (health?.status === 'broken') {
                            return (
                              <Link
                                href={ROUTES.ADMIN.OFFER_EDIT(offer.id)}
                                className="inline-flex items-center gap-1 bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-extrabold px-2 py-0.5 rounded-full"
                              >
                                <AlertTriangle size={10} /> Broken ({health.error})
                              </Link>
                            );
                          }
                          if (health?.status === 'healthy') {
                            return (
                              <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                <CheckCircle2 size={10} /> Live ({health.httpCode})
                              </span>
                            );
                          }
                          if (health?.status === 'protected') {
                            return (
                              <span className="inline-flex items-center gap-1 bg-sky-50 text-sky-700 border border-sky-200 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                <ShieldCheck size={10} /> Reachable ({health.httpCode})
                              </span>
                            );
                          }
                          return null;
                        })()}
                      </div>
                      <p className="font-semibold text-zinc-900 line-clamp-1">{offer.title}</p>
                    </div>
                  </TableCell>

                  <TableCell>
                    {offer.couponCode ? (
                      <span className="font-mono text-xs font-bold text-zinc-800 bg-zinc-100 px-2 py-1 rounded border border-zinc-200">{offer.couponCode}</span>
                    ) : (
                      <span className="text-xs text-zinc-400 italic">No code (Auto-apply)</span>
                    )}
                  </TableCell>

                  <TableCell>
                    <span className="font-bold text-zinc-900 text-xs">{offer.discount}</span>
                  </TableCell>

                  <TableCell>
                    <span className="font-mono text-xs font-semibold text-zinc-700">{offer.usesCount.toLocaleString()}</span>
                  </TableCell>

                  <TableCell className="text-right whitespace-nowrap w-44 min-w-[176px]">
                    <div className="flex items-center justify-end gap-1.5">
                      <AdminActionButton icon={Eye} href={`/store/${offer.storeSlug}?offer=${offer.id}`} target="_blank" title="View on public store coupon page" variant="success" />
                      {hasPermission('offer.clone') && (
                        <AdminActionButton icon={Copy} onClick={() => handleClone(offer)} title="Clone Coupon" variant="indigo" />
                      )}
                      {hasPermission('offer.update') && (
                        <AdminActionButton icon={Edit2} href={ROUTES.ADMIN.OFFER_EDIT(offer.id)} title="Edit Coupon" variant="primary" />
                      )}
                      {hasPermission('offer.delete') && (
                        <AdminActionButton icon={Trash2} onClick={() => handleDelete(offer)} title="Delete Coupon" variant="danger" />
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        <Pagination currentPage={currentPage} totalPages={totalPages} totalItems={totalItems} pageSize={pageSize} onPageChange={setCurrentPage} onPageSizeChange={setPageSize} pageSizeOptions={[5, 10, 20, 50]} itemName="offers" />
      </Card>

      {/* Offer Matrix Drag & Drop Order Modal (by Store) */}
      <OfferOrderMatrixModal
        isOpen={orderMatrixOpen}
        onClose={() => setOrderMatrixOpen(false)}
        initialStoreId={activeNumericStoreId}
        onSaved={refreshOffers}
      />
    </div>
  );
}
