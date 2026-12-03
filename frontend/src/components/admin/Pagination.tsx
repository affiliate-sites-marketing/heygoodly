'use client';

import Link from 'next/link';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { useAdminI18n } from '@/context/AdminI18nContext';
import AdminSearchableSelect from '@/components/admin/AdminSearchableSelect';

interface PaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize: number;
  totalPages?: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (newPageSize: number) => void;
  pageSizeOptions?: number[];
  itemName?: string;
  showPageSizeSelector?: boolean;
  /** Optional URL builder for crawlable SEO pagination links (`<a href="?page=2">`). */
  getPageHref?: (page: number) => string;
}

export default function Pagination({
  currentPage,
  totalItems,
  pageSize,
  totalPages: propTotalPages,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [5, 10, 20, 50],
  itemName = 'items',
  showPageSizeSelector = true,
  getPageHref,
}: PaginationProps) {
  const { locale, t } = useAdminI18n();
  const totalPages = propTotalPages ?? Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);

  const startItem = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = Math.min(safePage * pageSize, totalItems);

  // Generate page numbers with ellipses
  const pages: (number | string)[] = [];
  if (totalPages <= 5) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    if (safePage > 3) pages.push('...');

    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    for (let i = start; i <= end; i++) pages.push(i);

    if (safePage < totalPages - 2) pages.push('...');
    pages.push(totalPages);
  }

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 px-3 sm:px-4 py-3 border-t border-slate-100 bg-white">
      {/* Left: Summary & Page Size Customizer */}
      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 sm:gap-3 text-center sm:text-left">
        <div>
          {totalItems === 0 ? (
            <span>{locale === 'vi' ? 'Không tìm thấy dữ liệu' : `No ${itemName} found`}</span>
          ) : locale === 'vi' ? (
            <span>
              Hiển thị <strong className="text-slate-900 font-semibold">{startItem}</strong> đến{' '}
              <strong className="text-slate-900 font-semibold">{endItem}</strong> trong tổng số{' '}
              <strong className="text-slate-900 font-semibold">{totalItems}</strong> bản ghi
            </span>
          ) : (
            <span>
              Showing <strong className="text-slate-900 font-semibold">{startItem}</strong> to{' '}
              <strong className="text-slate-900 font-semibold">{endItem}</strong> of{' '}
              <strong className="text-slate-900 font-semibold">{totalItems}</strong> {itemName}
            </span>
          )}
        </div>

        {showPageSizeSelector && onPageSizeChange && (
          <div className="flex items-center gap-2 pl-2.5 sm:border-l sm:border-slate-200 shrink-0">
            <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">{t('Rows per page:')}</span>
            <AdminSearchableSelect
              value={String(pageSize)}
              placement="top"
              searchable={false}
              className="!w-auto min-w-[108px] shrink-0"
              triggerClassName="py-1 px-2.5 text-xs whitespace-nowrap"
              onChange={(val) => {
                const newSize = Number(val);
                onPageSizeChange(newSize);
                onPageChange(1);
              }}
              options={pageSizeOptions.map((opt) => ({
                value: String(opt),
                label: locale === 'vi' ? `${opt} / trang` : `${opt} / page`,
              }))}
            />
          </div>
        )}
      </div>

      {/* Right: Page Navigation Controls - Always Visible */}
      <div className="flex flex-wrap items-center justify-center gap-1 select-none">
        {/* First Page */}
        {getPageHref && safePage > 1 ? (
          <Link
            href={getPageHref(1)}
            onClick={() => onPageChange(1)}
            className="w-7 h-7 inline-flex items-center justify-center shrink-0 border border-slate-200 rounded-lg hover:bg-slate-50 transition cursor-pointer"
            title={t('First Page')}
            aria-label={t('First Page')}
          >
            <ChevronsLeft size={14} />
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => onPageChange(1)}
            disabled={safePage <= 1}
            className="w-7 h-7 inline-flex items-center justify-center shrink-0 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
            title={t('First Page')}
          >
            <ChevronsLeft size={14} />
          </button>
        )}

        {/* Previous Button */}
        {getPageHref && safePage > 1 ? (
          <Link
            href={getPageHref(safePage - 1)}
            rel="prev"
            onClick={() => onPageChange(safePage - 1)}
            className="w-7 h-7 inline-flex items-center justify-center shrink-0 border border-slate-200 rounded-lg hover:bg-slate-50 transition cursor-pointer"
            title={t('Previous Page')}
            aria-label={t('Previous Page')}
          >
            <ChevronLeft size={14} />
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => onPageChange(safePage - 1)}
            disabled={safePage <= 1}
            className="w-7 h-7 inline-flex items-center justify-center shrink-0 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
            title={t('Previous Page')}
          >
            <ChevronLeft size={14} />
          </button>
        )}

        {/* Page Numbers */}
        <div className="flex items-center gap-1">
          {pages.map((p, idx) => {
            if (p === '...') {
              return (
                <span key={`dots-${idx}`} className="px-1.5 py-1 text-slate-400 text-xs">
                  ...
                </span>
              );
            }
            const pageNum = p as number;
            const isCurrent = pageNum === safePage;
            const pageClassName = `min-w-[28px] h-7 px-1.5 flex items-center justify-center rounded-lg text-xs font-bold transition cursor-pointer shrink-0 ${
              isCurrent
                ? 'bg-brand-primary text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200/80'
            }`;
            if (getPageHref && totalPages > 1) {
              return (
                <Link
                  key={pageNum}
                  href={getPageHref(pageNum)}
                  aria-current={isCurrent ? 'page' : undefined}
                  onClick={() => onPageChange(pageNum)}
                  className={pageClassName}
                >
                  {pageNum}
                </Link>
              );
            }
            return (
              <button
                key={pageNum}
                type="button"
                disabled={totalPages <= 1}
                onClick={() => onPageChange(pageNum)}
                className={pageClassName}
              >
                {pageNum}
              </button>
            );
          })}
        </div>

        {/* Next Button */}
        {getPageHref && safePage < totalPages ? (
          <Link
            href={getPageHref(safePage + 1)}
            rel="next"
            onClick={() => onPageChange(safePage + 1)}
            className="w-7 h-7 inline-flex items-center justify-center shrink-0 border border-slate-200 rounded-lg hover:bg-slate-50 transition cursor-pointer"
            title={t('Next Page')}
            aria-label={t('Next Page')}
          >
            <ChevronRight size={14} />
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => onPageChange(safePage + 1)}
            disabled={safePage >= totalPages}
            className="w-7 h-7 inline-flex items-center justify-center shrink-0 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
            title={t('Next Page')}
          >
            <ChevronRight size={14} />
          </button>
        )}

        {/* Last Page */}
        {getPageHref && safePage < totalPages ? (
          <Link
            href={getPageHref(totalPages)}
            onClick={() => onPageChange(totalPages)}
            className="w-7 h-7 inline-flex items-center justify-center shrink-0 border border-slate-200 rounded-lg hover:bg-slate-50 transition cursor-pointer"
            title={t('Last Page')}
            aria-label={t('Last Page')}
          >
            <ChevronsRight size={14} />
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => onPageChange(totalPages)}
            disabled={safePage >= totalPages}
            className="w-7 h-7 inline-flex items-center justify-center shrink-0 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
            title={t('Last Page')}
          >
            <ChevronsRight size={14} />
          </button>
        )}
      </div>
    </div>
  );
}
