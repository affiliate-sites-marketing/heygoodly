'use client';

import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileText,
  Plus,
  Share2,
  Store as StoreIcon,
  Tag,
  Trash2,
} from 'lucide-react';
import type { BatchBrandRow, ManualOfferInput } from '@/lib/excelParser';

export interface BatchCheckSummary {
  items: Array<{
    storeName: string;
    storeSlug: string;
    storeExists: boolean;
    existingStoreId?: number | null;
    hasExistingReview?: boolean;
    duplicateOfferCodes: string[];
    newOfferCount: number;
    estimatedCredits: number;
  }>;
  existingStoresCount: number;
  existingReviewsCount?: number;
  duplicateOffersCount: number;
  estimatedTotalCredits: number;
}

interface BatchImportReviewTableProps {
  rows: BatchBrandRow[];
  batchCheck: BatchCheckSummary | null;
  quotaRemaining?: number | null;
  autoCreateSocial: boolean;
  socialPostCount: number;
  fileName?: string;
  isVi: boolean;
  onChangeRows: (next: BatchBrandRow[]) => void;
  onClear: () => void;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}

export function BatchImportReviewTable({
  rows,
  batchCheck,
  quotaRemaining,
  autoCreateSocial,
  socialPostCount,
  fileName,
  isVi,
  onChangeRows,
  onClear,
  onNotify,
}: BatchImportReviewTableProps) {
  const [expandedMap, setExpandedMap] = useState<Record<number, boolean>>({});

  if (rows.length === 0) return null;

  const totalStores = rows.length;
  const existingStores = batchCheck?.existingStoresCount ?? 0;
  const newStores = Math.max(0, totalStores - existingStores);
  const totalReviews = rows.reduce((sum, r) => sum + (r.reviewCount ?? 1), 0);
  const totalManualOffers = rows.reduce((sum, r) => sum + r.manualOffers.length, 0);
  const totalAutoOffers = rows.reduce(
    (sum, r) => sum + (r.manualOffers.length === 0 ? Math.max(1, r.couponCount || 2) : 0),
    0
  );
  const totalOffers = totalManualOffers + totalAutoOffers;
  const totalSocialPosts = autoCreateSocial ? totalReviews * socialPostCount : 0;

  const updateRow = (idx: number, patch: Partial<BatchBrandRow>) => {
    const next = rows.map((r, i) => (i === idx ? { ...r, ...patch } : r));
    onChangeRows(next);
  };

  const updateOffer = (rowIdx: number, offerIdx: number, patch: Partial<ManualOfferInput>) => {
    const next = rows.map((r, i) => {
      if (i !== rowIdx) return r;
      const nextOffers = r.manualOffers.map((o, oi) => (oi === offerIdx ? { ...o, ...patch } : o));
      return { ...r, manualOffers: nextOffers };
    });
    onChangeRows(next);
  };

  const addOffer = (rowIdx: number) => {
    const row = rows[rowIdx];
    const suffixes = ['Promo Code', 'Discount Code', 'Coupon Code'];
    const suffix = suffixes[row.manualOffers.length % suffixes.length];
    const newOffer: ManualOfferInput = {
      name: `20% Off ${row.storeName || 'Brand'} ${suffix}`,
      discountValue: '20% OFF',
      code: '',
      urlRef: row.affiliateUrl || '',
      description: `Save 20% at ${row.storeName || 'this store'} — no coupon code required.`,
    };
    updateRow(rowIdx, { manualOffers: [...row.manualOffers, newOffer] });
    setExpandedMap((prev) => ({ ...prev, [rowIdx]: true }));
  };

  const prefillDefaultNoCodeOffers = (rowIdx: number) => {
    const row = rows[rowIdx];
    const brand = row.storeName.trim() || 'Brand';
    const defaults: ManualOfferInput[] = [
      {
        name: `20% Off ${brand} Storewide Deal — No Coupon Code Needed`,
        discountValue: '20% OFF',
        code: '',
        urlRef: row.affiliateUrl || '',
        description: `Activate this ${brand} deal to save up to 20% — no coupon code required.`,
      },
      {
        name: `Up to 20% Off ${brand} Featured Deals — No Coupon Code Needed`,
        discountValue: '20% OFF',
        code: '',
        urlRef: row.affiliateUrl || '',
        description: `Shop featured ${brand} collections and save up to 20% automatically at checkout.`,
      },
    ];
    updateRow(rowIdx, { manualOffers: defaults, couponCount: 2 });
    setExpandedMap((prev) => ({ ...prev, [rowIdx]: true }));
  };

  const removeOffer = (rowIdx: number, offerIdx: number) => {
    const row = rows[rowIdx];
    updateRow(rowIdx, {
      manualOffers: row.manualOffers.filter((_, oi) => oi !== offerIdx),
    });
  };

  const allExpanded = rows.length > 0 && rows.every((_, i) => Boolean(expandedMap[i]));
  const toggleExpandAll = () => {
    const nextState: Record<number, boolean> = {};
    rows.forEach((_, i) => {
      nextState[i] = !allExpanded;
    });
    setExpandedMap(nextState);
  };

  return (
    <div className="border border-indigo-200 rounded-2xl overflow-hidden bg-white shadow-xs">
      {/* Summary Header Bar */}
      <div className="px-4 py-3 bg-gradient-to-r from-indigo-50/90 via-slate-50 to-emerald-50/70 border-b border-slate-200 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-black text-slate-900">
              {isVi
                ? `Xem trước & Chỉnh sửa trước khi chạy${fileName ? ` · ${fileName}` : ''}`
                : `Import Staging & Inline Editor${fileName ? ` · ${fileName}` : ''}`}
            </span>
            {batchCheck && (
              <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-black">
                ~{batchCheck.estimatedTotalCredits} Credits
              </span>
            )}
            {batchCheck && batchCheck.duplicateOffersCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">
                {isVi
                  ? `${batchCheck.duplicateOffersCount} mã trùng (tự bỏ qua)`
                  : `${batchCheck.duplicateOffersCount} duplicate codes (auto-skip)`}
              </span>
            )}
            {typeof quotaRemaining === 'number' &&
              batchCheck &&
              quotaRemaining < batchCheck.estimatedTotalCredits && (
                <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">
                  {isVi ? 'Ví Credit có thể không đủ!' : 'Insufficient Credits!'}
                </span>
              )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleExpandAll}
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 text-[10.5px] font-bold hover:border-indigo-300 cursor-pointer"
            >
              {allExpanded
                ? isVi ? 'Thu gọn Offer' : 'Collapse Offers'
                : isVi ? 'Mở chi tiết tất cả Offer' : 'Expand All Offers'}
            </button>
            {batchCheck && (batchCheck.existingReviewsCount ?? 0) > 0 && (
              <button
                type="button"
                onClick={() => {
                  const kept = rows.filter((_, i) => !batchCheck.items?.[i]?.hasExistingReview);
                  onChangeRows(kept);
                  onNotify(
                    isVi
                      ? `Đã lọc bỏ ${rows.length - kept.length} Brand đã có bài Review để tránh trùng từ khóa SEO!`
                      : `Filtered out ${rows.length - kept.length} Brand(s) that already have a Review!`
                  );
                }}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10.5px] font-black hover:bg-emerald-700 cursor-pointer"
              >
                {isVi ? 'Chỉ giữ Brand chưa có Review' : 'Only Without Review'}
              </button>
            )}
            <button
              type="button"
              onClick={onClear}
              className="text-rose-600 text-[11px] font-bold hover:underline cursor-pointer"
            >
              {isVi ? 'Xóa file' : 'Clear'}
            </button>
          </div>
        </div>

        {/* 4 Summary Metric Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200/90">
            <StoreIcon size={14} className="text-indigo-600 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] font-bold text-slate-500 uppercase">Store</div>
              <div className="text-xs font-black text-slate-900">
                {totalStores} Store{' '}
                <span className="text-[10px] font-semibold text-slate-500">
                  ({newStores} {isVi ? 'mới' : 'new'} · {existingStores} {isVi ? 'đã có' : 'exist'})
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200/90">
            <Tag size={14} className="text-emerald-600 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] font-bold text-slate-500 uppercase">Offer / Coupon</div>
              <div className="text-xs font-black text-slate-900">
                {totalOffers} Offer{' '}
                <span className="text-[10px] font-semibold text-slate-500">
                  ({totalManualOffers} {isVi ? 'từ file' : 'manual'} · {totalAutoOffers} auto)
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200/90">
            <FileText size={14} className="text-blue-600 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] font-bold text-slate-500 uppercase">
                {isVi ? 'Bài Review Web' : 'Web Reviews'}
              </div>
              <div className="text-xs font-black text-slate-900">
                {totalReviews} {isVi ? 'bài Review' : 'Reviews'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200/90">
            <Share2 size={14} className="text-purple-600 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] font-bold text-slate-500 uppercase">
                {isVi ? 'Bài MXH đi kèm' : 'Social Posts'}
              </div>
              <div className="text-xs font-black text-slate-900">
                {totalSocialPosts > 0
                  ? `${totalSocialPosts} ${isVi ? 'bài MXH' : 'posts'}`
                  : isVi ? 'Tắt (Chỉ Web)' : 'Off (Web only)'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Editable Store & Offer Rows */}
      <div className="divide-y divide-slate-200 max-h-[540px] overflow-y-auto">
        {rows.map((row, idx) => {
          const checkItem = batchCheck?.items?.[idx];
          const dupSet = new Set((checkItem?.duplicateOfferCodes || []).map((c) => c.toLowerCase()));
          const isExpanded = Boolean(expandedMap[idx]);
          const revCount = row.reviewCount ?? 1;

          return (
            <div key={idx} className="p-3.5 hover:bg-slate-50/50 transition">
              <div className="flex flex-wrap items-start gap-2.5">
                {/* Expand toggle */}
                <button
                  type="button"
                  onClick={() => setExpandedMap((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                  className="mt-1.5 p-1 rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-indigo-400 hover:text-indigo-600 cursor-pointer shrink-0"
                  title={isVi ? 'Mở / Đóng danh sách Offer của Store này' : 'Toggle Offers'}
                >
                  {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                </button>

                {/* Store Core Editable Fields */}
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
                    {/* Store Name + Status Badges */}
                    <div className="md:col-span-3 space-y-1">
                      <label className="block text-[9.5px] font-bold text-slate-400 uppercase">
                        #{idx + 1} {isVi ? 'Tên Store' : 'Store Name'}
                      </label>
                      <input
                        type="text"
                        value={row.storeName}
                        onChange={(e) => updateRow(idx, { storeName: e.target.value })}
                        className="w-full h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-900 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>

                    {/* Affiliate URL */}
                    <div className="md:col-span-4 space-y-1">
                      <label className="block text-[9.5px] font-bold text-slate-400 uppercase">
                        {isVi ? 'Link Affiliate (Ref)' : 'Affiliate URL'}
                      </label>
                      <input
                        type="text"
                        value={row.affiliateUrl}
                        onChange={(e) => updateRow(idx, { affiliateUrl: e.target.value })}
                        placeholder="https://..."
                        className="w-full h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-[11px] font-mono text-slate-700 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>

                    {/* Target Keyword */}
                    <div className="md:col-span-3 space-y-1">
                      <label className="block text-[9.5px] font-bold text-slate-400 uppercase">
                        {isVi ? 'Từ khóa SEO' : 'SEO Keyword'}
                      </label>
                      <input
                        type="text"
                        value={row.targetKeyword}
                        onChange={(e) => updateRow(idx, { targetKeyword: e.target.value })}
                        placeholder={isVi ? 'Tự động (Auto)' : 'Auto'}
                        className="w-full h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>

                    {/* Review Count */}
                    <div className="md:col-span-2 space-y-1">
                      <label className="block text-[9.5px] font-bold text-slate-400 uppercase">
                        {isVi ? 'Số bài Review' : 'Reviews'}
                      </label>
                      <div className="flex items-center gap-1">
                        {[0, 1, 2].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => updateRow(idx, { reviewCount: n })}
                            className={`flex-1 h-8 rounded-lg text-[11px] font-black border cursor-pointer transition ${
                              revCount === n
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
                            }`}
                            title={
                              n === 0
                                ? isVi ? 'Chỉ tạo Store & Offer, không viết bài Review' : 'Store & Offers only'
                                : `${n} ${isVi ? 'bài Review' : 'Review(s)'}`
                            }
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Status Pills + Quick Expand Offer Button */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {checkItem?.storeExists ? (
                        <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                          {isVi ? 'Store đã có (Cập nhật)' : 'Existing Store'}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                          {isVi ? '+ Tạo Store mới' : '+ New Store'}
                        </span>
                      )}
                      {checkItem?.hasExistingReview && (
                        <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">
                          {isVi ? 'Đã có bài Review' : 'Has Review'}
                        </span>
                      )}
                      {row.categoryName && (
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-semibold">
                          {row.categoryName}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setExpandedMap((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                        className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-black hover:bg-indigo-100 cursor-pointer"
                      >
                        {row.manualOffers.length > 0
                          ? isVi
                            ? `Xem & Sửa ${row.manualOffers.length} Offer`
                            : `Edit ${row.manualOffers.length} Offer(s)`
                          : isVi
                          ? `Auto ${row.couponCount || 2} Offer (20% No code nếu web trống) · Bấm sửa`
                          : `Auto ${row.couponCount || 2} Offers (20% fallback) · Edit`}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onChangeRows(rows.filter((_, i) => i !== idx))}
                      className="inline-flex items-center gap-1 text-[10.5px] font-bold text-rose-500 hover:text-rose-700 cursor-pointer"
                      title={isVi ? 'Xóa Store này khỏi danh sách chạy' : 'Remove Store'}
                    >
                      <Trash2 size={12} />
                      <span>{isVi ? 'Xóa' : 'Remove'}</span>
                    </button>
                  </div>

                  {/* Warnings if any */}
                  {row.warnings && row.warnings.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {row.warnings.map((w, wi) => (
                        <span
                          key={wi}
                          className="text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md"
                        >
                          ⚠️ {w}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Expandable Per-Store Offer Editor */}
                  {isExpanded && (
                    <div className="mt-2 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pb-2 border-b border-slate-200/80">
                        <div>
                          <label className="block text-[9.5px] font-bold text-slate-500 uppercase mb-0.5">
                            {isVi ? 'Link Website Brand (để AI soi nội dung, tùy chọn)' : 'Brand Website URL (Optional)'}
                          </label>
                          <input
                            type="text"
                            value={row.brandWebsiteUrl || ''}
                            onChange={(e) => updateRow(idx, { brandWebsiteUrl: e.target.value })}
                            placeholder="https://brand-official-site.com"
                            className="w-full h-7 px-2 rounded-lg border border-slate-200 bg-white text-[11px] font-mono text-slate-700"
                          />
                        </div>
                        <div>
                          <label className="block text-[9.5px] font-bold text-slate-500 uppercase mb-0.5">
                            {isVi ? 'Chuyên mục (Category)' : 'Category'}
                          </label>
                          <input
                            type="text"
                            value={row.categoryName || ''}
                            onChange={(e) => updateRow(idx, { categoryName: e.target.value })}
                            placeholder={isVi ? 'Để trống = AI tự phân loại' : 'Blank = Auto'}
                            className="w-full h-7 px-2 rounded-lg border border-slate-200 bg-white text-[11px] text-slate-700"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-black text-slate-700">
                          {isVi
                            ? `Danh sách Offer / Coupon sẽ tạo cho "${row.storeName}" (${row.manualOffers.length})`
                            : `Offers for "${row.storeName}" (${row.manualOffers.length})`}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {row.manualOffers.length === 0 && (
                            <button
                              type="button"
                              onClick={() => prefillDefaultNoCodeOffers(idx)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold hover:bg-amber-200 cursor-pointer"
                            >
                              <Plus size={11} />
                              {isVi ? 'Điền sẵn 2 Offer 20% (No code)' : 'Prefill 2× 20% No-Code'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => addOffer(idx)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-600 text-white text-[10px] font-bold hover:bg-indigo-700 cursor-pointer"
                          >
                            <Plus size={11} />
                            {isVi ? 'Thêm Offer' : 'Add Offer'}
                          </button>
                        </div>
                      </div>

                      {row.manualOffers.length === 0 ? (
                        <div className="text-[11px] text-slate-600 bg-white border border-dashed border-slate-300 rounded-lg p-2.5">
                          {isVi
                            ? 'Cột C & D đang trống: AI sẽ ưu tiên lấy ưu đãi thật trên web Brand; nếu web không có ưu đãi nào sẽ tự tạo 2 Offer dạng "No coupon code" với mức giảm mặc định 20% OFF.'
                            : 'Columns C & D are empty: AI will extract live deals from the brand website, or auto-create 2 default "No coupon code" offers at 20% OFF if none are found.'}
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {row.manualOffers.map((mo, oi) => {
                            const isDup = Boolean(mo.code && dupSet.has(mo.code.toLowerCase()));
                            return (
                              <div
                                key={oi}
                                className={`grid grid-cols-1 md:grid-cols-12 gap-1.5 items-center p-2 rounded-lg border ${
                                  isDup
                                    ? 'bg-rose-50/70 border-rose-200'
                                    : 'bg-white border-slate-200'
                                }`}
                              >
                                <div className="md:col-span-5">
                                  <input
                                    type="text"
                                    value={mo.name}
                                    onChange={(e) => updateOffer(idx, oi, { name: e.target.value })}
                                    placeholder={isVi ? 'Tên Offer (vd: 12% Off Brand Promo Code)' : 'Offer Title'}
                                    className="w-full h-7 px-2 rounded border border-slate-200 text-[11px] font-semibold text-slate-800"
                                  />
                                </div>
                                <div className="md:col-span-2">
                                  <input
                                    type="text"
                                    value={mo.code}
                                    onChange={(e) => updateOffer(idx, oi, { code: e.target.value })}
                                    placeholder={isVi ? 'No coupon code' : 'No code'}
                                    className="w-full h-7 px-2 rounded border border-slate-200 text-[11px] font-mono font-bold text-indigo-700"
                                  />
                                </div>
                                <div className="md:col-span-2">
                                  <input
                                    type="text"
                                    value={mo.discountValue}
                                    onChange={(e) => updateOffer(idx, oi, { discountValue: e.target.value })}
                                    placeholder="20% OFF"
                                    className="w-full h-7 px-2 rounded border border-slate-200 text-[11px] font-bold text-emerald-700"
                                  />
                                </div>
                                <div className="md:col-span-2">
                                  <input
                                    type="text"
                                    value={mo.expireAt || ''}
                                    onChange={(e) => updateOffer(idx, oi, { expireAt: e.target.value || undefined })}
                                    placeholder="YYYY-MM-DD"
                                    className="w-full h-7 px-2 rounded border border-slate-200 text-[10.5px] font-mono text-slate-600"
                                  />
                                </div>
                                <div className="md:col-span-1 flex items-center justify-end gap-1">
                                  {isDup && (
                                    <span className="text-[9px] font-black text-rose-600" title="Mã đã tồn tại trên web">
                                      TRÙNG
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => removeOffer(idx, oi)}
                                    className="p-1 text-rose-500 hover:text-rose-700 cursor-pointer"
                                    title={isVi ? 'Xóa Offer này' : 'Delete Offer'}
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
