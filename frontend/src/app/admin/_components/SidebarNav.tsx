'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { ChevronDown, ChevronRight, type LucideIcon } from 'lucide-react';

export interface NavItem {
  label: string;
  icon: LucideIcon;
  href: string;
  count?: string;
  badge?: string;
  permission?: string | string[];
}

export interface NavGroup {
  group: string;
  items: NavItem[];
}

interface SidebarNavProps {
  navGroups: NavGroup[];
  collapsed: boolean;
  /** Filter items based on RBAC permission key */
  hasPermission: (permission?: string) => boolean;
}

const STORAGE_KEY = 'admin_sidebar_open_groups_v1';
const DEFAULT_OPEN_INDICES: Record<number, boolean> = {
  0: true,  // VẬN HÀNH
  1: false, // NỘI DUNG & KÊNH
  2: true,  // TĂNG TRƯỞNG & AI
  3: false, // BẢO MẬT & HỆ THỐNG
};

/** Renders collapsible navigation groups and items in the sidebar. */
export default function SidebarNav({ navGroups, collapsed, hasPermission }: SidebarNavProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeTabParam = searchParams?.get('tab') || '';
  const [openGroups, setOpenGroups] = useState<Record<number, boolean>>(DEFAULT_OPEN_INDICES);

  const isItemActive = (href: string) => {
    const [basePath, queryStr] = href.split('?');
    if (queryStr) {
      if (pathname !== basePath) return false;
      const targetTab = new URLSearchParams(queryStr).get('tab') || '';
      const currentTab = activeTabParam || 'create';
      if (targetTab === 'billing') {
        return currentTab === 'billing' || currentTab === 'settings' || currentTab === 'knowledge';
      }
      return currentTab === targetTab;
    }
    return pathname === basePath || pathname.startsWith(`${basePath}/`);
  };

  // Restore saved accordion state once on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          setOpenGroups((prev) => ({ ...prev, ...parsed }));
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Always auto-expand the group containing the active route
  useEffect(() => {
    const activeIdx = navGroups.findIndex((g) =>
      g.items.some((item) => isItemActive(item.href))
    );
    if (activeIdx >= 0) {
      setOpenGroups((prev) => (prev[activeIdx] ? prev : { ...prev, [activeIdx]: true }));
    }
  }, [pathname, activeTabParam, navGroups]);

  const toggleGroup = (idx: number) => {
    setOpenGroups((prev) => {
      const next = { ...prev, [idx]: !(prev[idx] ?? true) };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const canViewItem = (perm?: string | string[]) => {
    if (!perm) return true;
    if (Array.isArray(perm)) return perm.some((p) => hasPermission(p));
    return hasPermission(perm);
  };

  return (
    <nav className={`flex-1 py-3 space-y-3 overflow-y-auto ${collapsed ? 'px-2' : 'px-3'}`}>
      {navGroups.map((group, gIdx) => {
        const visibleItems = group.items.filter((item) => canViewItem(item.permission));
        if (visibleItems.length === 0) return null;

        const hasActiveChild = visibleItems.some((item) => isItemActive(item.href));
        const isOpen = collapsed || hasActiveChild || (openGroups[gIdx] ?? true);

        return (
          <div key={gIdx} className="space-y-0.5">
            {/* Collapsible group header or icon-mode divider */}
            {!collapsed ? (
              <button
                type="button"
                onClick={() => toggleGroup(gIdx)}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[10px] font-bold text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/80 uppercase tracking-widest transition-colors cursor-pointer"
              >
                <span className="truncate">{group.group}</span>
                <span className="inline-flex items-center gap-1.5 shrink-0">
                  {!isOpen && (
                    <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-zinc-800/90 text-zinc-400">
                      {visibleItems.length}
                    </span>
                  )}
                  {isOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                </span>
              </button>
            ) : gIdx > 0 ? (
              <div className="w-6 mx-auto border-t border-zinc-800/80 my-2" />
            ) : null}

            {isOpen &&
              visibleItems.map((item) => {
                const isActive = isItemActive(item.href);
                const Icon = item.icon;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={true}
                    className={`flex items-center rounded-lg text-xs font-medium transition-colors ${
                      collapsed ? 'justify-center p-2' : 'gap-2.5 px-3 py-1.5'
                    } ${
                      isActive
                        ? 'bg-brand-primary text-white font-semibold shadow-xs'
                        : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
                    }`}
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon size={15} className="shrink-0" />
                    {!collapsed && (
                      <div className="flex-1 flex items-center justify-between gap-1.5 min-w-0">
                        <span className="truncate">{item.label}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {item.badge && (
                            <span className="bg-brand-primary/20 text-brand-primary-light border border-brand-primary/40 text-[9px] px-1.5 py-0.5 rounded font-bold">
                              {item.badge}
                            </span>
                          )}
                          {item.count && (
                            <span
                              className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-semibold ${
                                isActive
                                  ? 'bg-brand-primary-active text-white'
                                  : 'bg-zinc-800 text-zinc-400'
                              }`}
                            >
                              {item.count}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </Link>
                );
              })}
          </div>
        );
      })}
    </nav>
  );
}
