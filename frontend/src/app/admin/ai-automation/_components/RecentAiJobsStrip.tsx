'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Clock } from 'lucide-react';
import { apiClient } from '@/lib/api/axios-client';
import { API_ENDPOINTS } from '@/constants/api-endpoints';
import { AiJobStatus } from '@/constants/enums';
import Pagination from '@/components/admin/Pagination';

export interface RecentJobStripItem {
  id: number;
  storeName?: string | null;
  sourceUrl?: string | null;
  postSlug?: string | null;
  status: string;
  creditsUsed?: number | null;
  createdAt?: string | null;
  resultSummary?: {
    title?: string;
    slug?: string;
    postId?: number;
    createdPostId?: number;
  } | null;
}

interface RecentAiJobsStripProps {
  refreshTrigger?: number;
  onViewAll: () => void;
  isVi: boolean;
}

export function RecentAiJobsStrip({ refreshTrigger = 0, onViewAll, isVi }: RecentAiJobsStripProps) {
  const [rows, setRows] = useState<RecentJobStripItem[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiClient
      .get(`${API_ENDPOINTS.ADMIN.AI_AUTOMATION_JOBS}?page=${Math.max(0, page - 1)}&size=${pageSize}`)
      .then((res) => {
        if (cancelled) return;
        const d = res.data?.data ?? {};
        const items: RecentJobStripItem[] = Array.isArray(d.content)
          ? d.content
          : Array.isArray(d)
            ? d
            : [];
        setRows(items);
        setTotalItems(Number(d.totalElements ?? items.length ?? 0));
        setTotalPages(Math.max(1, Number(d.totalPages ?? 1)));
      })
      .catch(() => {
        if (!cancelled) setRows([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, pageSize, refreshTrigger]);

  if (!loading && totalItems === 0 && rows.length === 0) return null;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
      <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-black text-slate-800">
          <Clock size={14} className="text-brand-primary" />
          {isVi ? 'Lịch sử các bài AI tạo gần đây' : 'Recently Created AI Articles'}
          {totalItems > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
              {totalItems}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onViewAll}
          className="inline-flex items-center gap-1 text-xs font-bold text-brand-primary hover:underline cursor-pointer"
        >
          {isVi ? 'Xem toàn bộ hàng đợi' : 'View full queue'} <ArrowRight size={12} />
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <tbody className="divide-y divide-slate-100">
            {loading && rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-6 text-center text-slate-400">
                  {isVi ? 'Đang tải lịch sử...' : 'Loading history...'}
                </td>
              </tr>
            ) : (
              rows.map((j) => {
                const postId = j.resultSummary?.postId || j.resultSummary?.createdPostId;
                const slug = j.postSlug || j.resultSummary?.slug;
                const subTitle = j.resultSummary?.title || (slug ? `/${slug}` : '');
                const statusLabel =
                  j.status === AiJobStatus.COMPLETED
                    ? isVi ? 'Hoàn tất' : 'Completed'
                    : j.status === AiJobStatus.FAILED
                      ? isVi ? 'Thất bại' : 'Failed'
                      : j.status === AiJobStatus.RUNNING
                        ? isVi ? 'Đang chạy' : 'Running'
                        : isVi ? 'Đang chờ' : 'Pending';
                return (
                  <tr key={j.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 max-w-md">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-mono text-slate-400">#{j.id}</span>
                        <span className="font-bold text-slate-900 truncate">
                          {j.storeName || j.sourceUrl || `Job #${j.id}`}
                        </span>
                      </div>
                      {subTitle && subTitle !== j.storeName && (
                        <div className="text-[11px] text-slate-500 truncate mt-0.5" title={subTitle}>
                          {subTitle}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                          j.status === AiJobStatus.COMPLETED
                            ? 'bg-emerald-50 text-emerald-700'
                            : j.status === AiJobStatus.FAILED
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-[11px] font-mono text-slate-400">
                      {j.createdAt
                        ? new Date(j.createdAt).toLocaleString(isVi ? 'vi-VN' : 'en-US', {
                            hour: '2-digit',
                            minute: '2-digit',
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                            hour12: false,
                          })
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-500 whitespace-nowrap">
                      {j.creditsUsed ?? 0} cr
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2">
                      {postId && (
                        <>
                          <Link
                            href={`/admin/posts/${postId}/edit`}
                            className="text-[11px] font-bold text-indigo-600 hover:underline"
                          >
                            {isVi ? 'Mở bài' : 'Open'}
                          </Link>
                          <Link
                            href={`/admin/social?postId=${postId}`}
                            className="text-[11px] font-bold text-emerald-600 hover:underline"
                          >
                            {isVi ? 'Đăng MXH' : 'Share'}
                          </Link>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      {totalItems > 0 && (
        <div className="px-4 py-2.5 border-t border-slate-100">
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(sz) => {
              setPageSize(sz);
              setPage(1);
            }}
            itemName={isVi ? 'bài AI' : 'AI jobs'}
          />
        </div>
      )}
    </div>
  );
}
