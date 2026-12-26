'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, User, Command, ExternalLink, Sun, Moon, Globe, Search, HelpCircle, Compass, Map as MapIcon } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import type { RoleType } from '@/lib/admin/usePermission';
import { useTheme } from '@/context/ThemeContext';
import { useAdminI18n } from '@/context/AdminI18nContext';
import { useOsShortcut } from '@/lib/utils/useOsShortcut';

interface AdminHeaderBarProps {
  /** Page title derived from the current pathname */
  pageTitle: string;
  /** Currently active role slug */
  currentRoleSlug: string;
  /** List of roles available in the system */
  availableRoles?: { roleSlug: string; roleName: string }[];
  /** Optional role switch callback */
  onRoleSwitch?: (role: RoleType) => void;
  /** Opens the command palette search modal */
  onOpenCommandPalette?: () => void;
}

/** Top sticky header bar — breadcrumb, language switcher (EN/VI), dark mode toggle, role switcher, profile link, live site link. */
export default function AdminHeaderBar({
  pageTitle,
  currentRoleSlug,
  availableRoles,
  onRoleSwitch,
  onOpenCommandPalette,
}: AdminHeaderBarProps) {
  const { isDark, toggleTheme } = useTheme();
  const { locale, setLocale, t } = useAdminI18n();
  const { isMac, shortcutTitle } = useOsShortcut();
  const [tourMenuOpen, setTourMenuOpen] = useState(false);
  const tourMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!tourMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (tourMenuRef.current && !tourMenuRef.current.contains(e.target as Node)) {
        setTourMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [tourMenuOpen]);

  const startTour = (mode: 'page' | 'full') => {
    setTourMenuOpen(false);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('admin:start-tour', { detail: { mode } }));
    }
  };

  return (
    <header className="h-16 bg-white/95 backdrop-blur-md border-b border-zinc-200/80 px-4 sm:px-6 flex items-center justify-between shrink-0 shadow-2xs z-20 sticky top-0">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs min-w-0">
        <span className="text-brand-primary font-bold shrink-0">HeyGoodly CMS</span>
        <span className="text-zinc-300">/</span>
        <span className="font-semibold text-zinc-900 truncate">{pageTitle}</span>
      </div>

      {/* Quick actions */}
      <div className="flex items-center gap-2">
        {/* Language Switcher (EN / VI) */}
        <div
          data-no-i18n="true"
          className="h-8 inline-flex items-center bg-zinc-100 border border-zinc-200/80 p-0.5 rounded-xl text-[11px] font-bold"
          title={locale === 'vi' ? 'Chuyển đổi ngôn ngữ Admin (EN / VI)' : 'Switch Admin Language (EN / VI)'}
        >
          <Globe size={13} className="text-zinc-500 ml-1.5 mr-1 shrink-0 hidden sm:inline" />
          <button
            type="button"
            onClick={() => setLocale('en')}
            className={`px-2 py-1 rounded-lg transition cursor-pointer ${
              locale === 'en'
                ? 'bg-brand-primary text-white shadow-2xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => setLocale('vi')}
            className={`px-2 py-1 rounded-lg transition cursor-pointer ${
              locale === 'vi'
                ? 'bg-brand-primary text-white shadow-2xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            VI
          </button>
        </div>

        {/* Interactive Product Tour Dropdown (Page Guide + Full A->Z Walkthrough) */}
        <div ref={tourMenuRef} className="relative">
          <button
            type="button"
            data-tour="header-tour-btn"
            onClick={() => setTourMenuOpen((v) => !v)}
            className="h-8 px-2.5 inline-flex items-center justify-center gap-1.5 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80 rounded-xl transition cursor-pointer shadow-2xs"
            title={locale === 'vi' ? 'Mở menu Hướng dẫn tương tác' : 'Open interactive product tour menu'}
          >
            <HelpCircle size={14} className="text-indigo-600 shrink-0" />
            <span className="hidden lg:inline">{locale === 'vi' ? 'Hướng dẫn' : 'Tour'}</span>
          </button>

          {tourMenuOpen && (
            <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-1.5 z-50 space-y-1">
              <button
                type="button"
                onClick={() => startTour('full')}
                className="w-full flex items-start gap-2.5 p-2.5 rounded-xl text-left hover:bg-indigo-50 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <span className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0 mt-0.5">
                  <MapIcon size={14} />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                    {locale === 'vi' ? 'Tour toàn hệ thống (Từ A → Z)' : 'Full System Tour (A → Z)'}
                  </div>
                  <div className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                    {locale === 'vi' ? '14 bước giới thiệu trọn quy trình vận hành' : '14-step complete workflow guide'}
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => startTour('page')}
                className="w-full flex items-start gap-2.5 p-2.5 rounded-xl text-left hover:bg-emerald-50 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <span className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                  <Compass size={14} />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                    {locale === 'vi' ? 'Hướng dẫn trang này' : 'Guide for This Page'}
                  </div>
                  <div className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                    {locale === 'vi' ? 'Chỉ tay từng nút & thao tác trên màn hình' : 'Step-by-step highlight of current screen'}
                  </div>
                </div>
              </button>
            </div>
          )}
        </div>

        {/* Dark Mode Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          className="h-8 px-2.5 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-zinc-700 bg-white hover:bg-slate-50 border border-zinc-200/80 rounded-xl transition cursor-pointer shadow-2xs"
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {isDark ? (
            <>
              <Sun size={14} className="text-amber-400 shrink-0" />
              <span className="hidden lg:inline">{locale === 'vi' ? 'Sáng' : 'Light'}</span>
            </>
          ) : (
            <>
              <Moon size={14} className="text-indigo-600 shrink-0" />
              <span className="hidden lg:inline">{locale === 'vi' ? 'Tối' : 'Dark'}</span>
            </>
          )}
        </button>

        {/* User Role Badge */}
        <div
          className="h-8 inline-flex items-center gap-1.5 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700/80 px-2.5 rounded-xl whitespace-nowrap shadow-2xs"
          title={`${t('Role:')} ${currentRoleSlug === 'admin' ? t('Super Administrator') : t('Staff')}`}
        >
          <ShieldCheck size={14} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
          <span className="text-[10px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider hidden xl:inline">
            {t('Role:')}
          </span>
          <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
            {currentRoleSlug === 'admin' ? t('Super Administrator') : t('Staff')}
          </span>
        </div>

        {/* Profile link */}
        <Link
          href={ROUTES.ADMIN.PROFILE}
          className="h-8 inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 hover:text-indigo-600 bg-white hover:bg-slate-50 border border-zinc-200/80 px-3 rounded-xl transition whitespace-nowrap shadow-2xs"
        >
          <User size={13} className="text-indigo-600 shrink-0" />
          <span className="hidden sm:inline">{t('2FA & Profile')}</span>
        </Link>

        {/* OS-Aware Quick Search Button (⌘K / Ctrl K) */}
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="h-8 inline-flex items-center gap-1.5 text-[11px] bg-zinc-100 hover:bg-zinc-200/90 dark:bg-zinc-800 dark:hover:bg-zinc-700/80 text-zinc-600 dark:text-zinc-300 border border-zinc-200/80 dark:border-zinc-700/80 px-2.5 rounded-xl whitespace-nowrap transition cursor-pointer shadow-2xs group"
          title={locale === 'vi' ? `Tìm kiếm nhanh & Điều hướng (${shortcutTitle})` : `Quick Search & Command Palette (${shortcutTitle})`}
          aria-label={`Quick Search (${shortcutTitle})`}
        >
          <Search size={13} className="text-zinc-500 group-hover:text-brand-primary transition-colors shrink-0" />
          <span className="hidden sm:inline-flex items-center gap-0.5 font-mono">
            {isMac ? (
              <>
                <Command size={11} className="group-hover:text-brand-primary transition-colors" />
                <span className="font-bold">K</span>
              </>
            ) : (
              <span className="font-bold tracking-tight">Ctrl K</span>
            )}
          </span>
        </button>

        {/* Live site */}
        <Link
          href="/"
          target="_blank"
          className="h-8 inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 hover:text-brand-primary bg-white hover:bg-brand-primary-soft/50 border border-zinc-200/80 px-3 rounded-xl transition whitespace-nowrap shadow-2xs"
        >
          <span>{t('Live Site')}</span>
          <ExternalLink size={13} className="shrink-0" />
        </Link>
      </div>
    </header>
  );
}
