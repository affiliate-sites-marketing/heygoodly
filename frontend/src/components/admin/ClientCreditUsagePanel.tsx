'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BarChart3, Coins, RefreshCw, ExternalLink, Clock } from 'lucide-react';
import { apiClient } from '@/lib/api/axios-client';
import { API_ENDPOINTS } from '@/constants/api-endpoints';
import { useAdminI18n } from '@/context/AdminI18nContext';
import AdminTableShell from '@/components/admin/AdminTableShell';
import AdminSearchableSelect from '@/components/admin/AdminSearchableSelect';
import Pagination from '@/components/admin/Pagination';

interface UsageSummaryRow {
  actionTag: string;
  requestCount: number;
  totalCredits: number;
}

interface UsageLogRow {
  id: number;
  actionTag: string;
  referenceType?: string | null;
  referenceId?: string | null;
  creditsCharged: number;
  httpStatus: number;
  createdAt: string;
}

const ACTION_LABELS_VI: Record<string, string> = {
  post_writer: 'Viết bài SEO / Review',
  news_rewrite: 'Viết lại tin tức',
  social_4_tones: 'Soạn 4 văn phong Social',
  coupon_extract: 'Trích xuất Coupon / Offer',
  brand_research: 'Nghiên cứu thương hiệu',
  image_gen: 'Tạo ảnh AI',
  general: 'Tác vụ AI khác',
};

const ACTION_LABELS_EN: Record<string, string> = {
  post_writer: 'SEO / Review Post Writer',
  news_rewrite: 'News Rewrite',
  social_4_tones: 'Social 4-Tone Captions',
  coupon_extract: 'Coupon / Offer Extraction',
  brand_research: 'Brand Research',
  image_gen: 'AI Image Generation',
  general: 'Other AI Task',
};

interface Props {
  onOpenJob?: (jobId: string) => void;
}

export default function ClientCreditUsagePanel({ onOpenJob }: Props) {
  const { locale } = useAdminI18n();
  const isVi = locale === 'vi';
  const [summary, setSummary] = useState<UsageSummaryRow[]>([]);
  const [logs, setLogs] = useState<UsageLogRow[]>([]);
  const [actionFilter, setActionFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  const labelFor = (tag?: string) => {
    const key = (tag || 'general').toLowerCase();
    const map = isVi ? ACTION_LABELS_VI : ACTION_LABELS_EN;
    return map[key] || tag || (isVi ? 'Tác vụ AI' : 'AI Task');
  };

  function renderTargetCell(row: UsageLogRow) {
    const refType = (row.referenceType || '').toUpperCase();
    const refId = (row.referenceId || '').trim();
    if (!refType && !refId) {
      return <span className="text-slate-400">—</span>;
    }
    if (refType === 'POST' && refId) {
      return (
        <Link
          href={`/admin/posts/${refId}/edit`}
          className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-bold"
        >
          {isVi ? `Bài viết #${refId}` : `Post #${refId}`} <ExternalLink size={11} />
        </Link>
      );
    }
    if (refType === 'STORE' && refId) {
      return (
        <Link
          href={`/admin/stores/${refId}/edit`}
          className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-bold"
        >
          {isVi ? `Thương hiệu (Store) #${refId}` : `Store #${refId}`} <ExternalLink size={11} />
        </Link>
      );
    }
    if (refType === 'OFFER' && refId) {
      return (
        <Link
          href={`/admin/offers/${refId}/edit`}
          className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-bold"
        >
          {isVi ? `Ưu đãi (Offer) #${refId}` : `Offer #${refId}`} <ExternalLink size={11} />
        </Link>
      );
    }
    if (refType === 'JOB' && refId) {
      if (onOpenJob) {
        return (
          <button
            type="button"
            onClick={() => onOpenJob(refId)}
            className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-bold cursor-pointer"
          >
            {isVi ? `Tác vụ AI #${refId}` : `AI Job #${refId}`} <ExternalLink size={11} />
          </button>
        );
      }
      return (
        <span className="font-semibold text-slate-700">
          {isVi ? `Tác vụ AI #${refId}` : `AI Job #${refId}`}
        </span>
      );
    }
    return (
      <span className="font-medium text-slate-600">
        {refType} {refId ? `#${refId}` : ''}
      </span>
    );
  }

  async function loadUsage(filterTag = actionFilter, targetPage = page, targetSize = pageSize) {
    setLoading(true);
    try {
      const apiPage = Math.max(0, targetPage - 1);
      const qs = filterTag
        ? `?page=${apiPage}&size=${targetSize}&actionTag=${encodeURIComponent(filterTag)}`
        : `?page=${apiPage}&size=${targetSize}`;
      const [sumRes, logRes] = await Promise.all([
        apiClient.get(API_ENDPOINTS.ADMIN.AI_BILLING_USAGE_SUMMARY).catch(() => ({ data: { data: [] } })),
        apiClient
          .get(`${API_ENDPOINTS.ADMIN.AI_BILLING_USAGE}${qs}`)
          .catch(() => ({ data: { data: { items: [], totalElements: 0, totalPages: 1 } } })),
      ]);
      const sumData = sumRes.data?.data;
      setSummary(Array.isArray(sumData) ? sumData : []);
      const pageData = logRes.data?.data ?? {};
      const logItems = pageData.items ?? [];
      setLogs(Array.isArray(logItems) ? logItems : []);
      setTotalItems(Number(pageData.totalElements ?? logItems.length ?? 0));
      setTotalPages(Math.max(1, Number(pageData.totalPages ?? 1)));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsage(actionFilter, page, pageSize);
  }, [actionFilter, page, pageSize]);

  const totalCreditsAll = summary.reduce((acc, s) => acc + Number(s.totalCredits || 0), 0);
  const totalCallsAll = summary.reduce((acc, s) => acc + Number(s.requestCount || 0), 0);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <BarChart3 size={18} />
          </div>
          <div>
            <div className="text-sm font-black text-slate-900">
              {isVi ? 'Chi tiết tiêu thụ AI Credit theo bài viết, Store & Offer' : 'AI Credit Consumption by Post, Store & Offer'}
            </div>
            <div className="text-[11px] text-slate-500">
              {isVi
                ? `Tổng đã dùng: ${totalCreditsAll.toLocaleString()} Credits (${totalCallsAll.toLocaleString()} lượt chạy AI)`
                : `Total consumed: ${totalCreditsAll.toLocaleString()} Credits (${totalCallsAll.toLocaleString()} AI runs)`}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-52">
            <AdminSearchableSelect
              value={actionFilter}
              onChange={(val) => {
                setActionFilter(val);
                setPage(1);
              }}
              searchable={false}
              options={[
                { value: '', label: isVi ? 'Tất cả loại tác vụ' : 'All AI Tasks' },
                ...summary.map((s) => ({
                  value: s.actionTag,
                  label: `${labelFor(s.actionTag)} (${s.totalCredits} cr)`,
                })),
              ]}
            />
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => loadUsage(actionFilter, page, pageSize)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            {isVi ? 'Làm mới' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Summary Cards by Action Tag (Zero technical model/token clutter) */}
      {summary.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {summary.map((item) => {
            const share = totalCreditsAll > 0 ? Math.round((item.totalCredits * 100) / totalCreditsAll) : 0;
            const active = actionFilter === item.actionTag;
            return (
              <button
                key={item.actionTag}
                type="button"
                onClick={() => {
                  setActionFilter(active ? '' : item.actionTag);
                  setPage(1);
                }}
                className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer space-y-2 ${
                  active
                    ? 'bg-indigo-50/70 border-indigo-500 shadow-xs'
                    : 'bg-slate-50/70 border-slate-200 hover:border-indigo-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black text-slate-800 truncate">{labelFor(item.actionTag)}</span>
                  <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded-md">
                    {share}%
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-lg font-black text-slate-900 inline-flex items-center gap-1">
                    <Coins size={14} className="text-amber-500" />
                    {Number(item.totalCredits || 0).toLocaleString()}
                    <span className="text-[11px] font-bold text-slate-500">cr</span>
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">
                    {Number(item.requestCount || 0).toLocaleString()} {isVi ? 'lượt' : 'runs'}
                  </span>
                </div>
                <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div className="h-full bg-indigo-600 rounded-full transition-all" style={{ width: `${Math.max(4, share)}%` }} />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Detailed Usage History Table (BE-paginated, user-facing columns only) */}
      <AdminTableShell
        columns={[
          { label: isVi ? 'Thời gian' : 'Time' },
          { label: isVi ? 'Tác vụ AI' : 'AI Task' },
          { label: isVi ? 'Bài viết / Store / Offer' : 'Post / Store / Offer' },
          { label: 'Credits', className: 'text-right' },
          { label: isVi ? 'Trạng thái' : 'Status', className: 'text-right' },
        ]}
        isEmpty={logs.length === 0}
        emptyMessage={
          isVi
            ? 'Chưa có lịch sử tiêu thụ AI Credit nào.'
            : 'No AI credit usage records yet.'
        }
        footer={
          <Pagination
            currentPage={page}
            totalItems={totalItems}
            pageSize={pageSize}
            totalPages={totalPages}
            onPageChange={setPage}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize);
              setPage(1);
            }}
            itemName="records"
          />
        }
      >
        {logs.map((row) => {
          const isOk = row.httpStatus >= 200 && row.httpStatus < 300;
          return (
            <tr key={row.id} className="hover:bg-slate-50/70 text-xs">
              <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                <span className="inline-flex items-center gap-1">
                  <Clock size={11} />
                  {row.createdAt ? new Date(row.createdAt).toLocaleString(isVi ? 'vi-VN' : 'en-US') : '—'}
                </span>
              </td>
              <td className="py-2.5 px-4">
                <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-bold text-[11px]">
                  {labelFor(row.actionTag)}
                </span>
              </td>
              <td className="py-2.5 px-4 text-xs">{renderTargetCell(row)}</td>
              <td className="py-2.5 px-4 text-right font-black text-rose-600 whitespace-nowrap">
                -{row.creditsCharged} cr
              </td>
              <td className="py-2.5 px-4 text-right whitespace-nowrap">
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                    isOk ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {isOk ? (isVi ? 'Thành công' : 'Success') : isVi ? 'Thất bại' : 'Failed'}
                </span>
              </td>
            </tr>
          );
        })}
      </AdminTableShell>
    </div>
  );
}
