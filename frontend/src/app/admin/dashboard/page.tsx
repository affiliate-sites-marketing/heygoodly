'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { ROUTES } from '@/constants/routes';
import {
  Store,
  Tag,
  FileText,
  MousePointerClick,
  Plus,
  TrendingUp,
  AlertTriangle,
  Sparkles,
  Share2,
  Eye,
  Users,
  Coins,
  FolderTree,
  Globe2,
  Smartphone,
  Monitor,
  Tablet,
  Activity,
  ExternalLink,
  Flame,
  ArrowUpRight,
} from 'lucide-react';
import { useAdminCounts } from '@/lib/admin/useAdminCounts';
import { useAdminI18n } from '@/context/AdminI18nContext';
import { useTheme } from '@/context/ThemeContext';
import { dashboardService, type DashboardStats } from '@/services/dashboardService';
import { apiClient } from '@/lib/api/axios-client';
import { API_ENDPOINTS } from '@/constants/api-endpoints';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

const SOURCE_COLORS = ['#2563eb', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4'];
const DEVICE_COLORS: Record<string, string> = {
  desktop: '#0ea5e9',
  mobile: '#10b981',
  tablet: '#8b5cf6',
};

interface QuotaSummary {
  totalRemainingCredits?: number;
  planCode?: string;
}

export default function AdminDashboardPage() {
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d'>('30d');
  const [perfTab, setPerfTab] = useState<'stores' | 'posts' | 'offers'>('stores');
  const [liveStats, setLiveStats] = useState<DashboardStats | null>(() => dashboardService.getCachedStats());
  const [quota, setQuota] = useState<QuotaSummary | null>(null);
  const { t, locale } = useAdminI18n();
  const isVi = locale === 'vi';
  const { isDark } = useTheme();
  const counts = useAdminCounts();

  useEffect(() => {
    const unsubscribe = dashboardService.subscribe((data) => {
      setLiveStats(data);
    });

    dashboardService.getStats(true).then((data) => {
      if (data) setLiveStats(data);
    });

    apiClient
      .get(API_ENDPOINTS.ADMIN.AI_BILLING_QUOTA)
      .then((res) => {
        if (res.data?.data) setQuota(res.data.data);
      })
      .catch(() => {});

    return () => {
      unsubscribe();
    };
  }, []);

  // Core KPI values (100% Database-Driven)
  const totalStoreClicks = liveStats?.totalClicks ?? 0;
  const totalArticleViews = liveStats?.totalArticleViews ?? 0;
  const activeStoresCount = liveStats?.activeStoresCount ?? 0;
  const activeOffersCount = liveStats?.activeOffersCount ?? 0;
  const couponCodesCount = liveStats?.couponCodesCount ?? 0;
  const dealsCount = liveStats?.dealsCount ?? 0;
  const pendingUserReports = liveStats?.pendingUserReportsCount ?? 0;
  const unreadInquiries = liveStats?.unreadInquiriesCount ?? liveStats?.unreadFeedbackCount ?? 0;
  const subscribersCount = liveStats?.subscribersCount ?? 0;
  const postsCount = liveStats?.postsCount ?? counts.postsCount ?? 0;
  const categoriesCount = liveStats?.categoriesCount ?? counts.categoriesCount ?? 0;
  const remainingCredits = quota?.totalRemainingCredits ?? 0;
  const clicksGrowthRate = liveStats?.clicksGrowthRate ?? 0;

  const chartData = useMemo(() => {
    if (timeRange === '7d' && liveStats?.chart7d?.length) return liveStats.chart7d;
    if (timeRange === '30d' && liveStats?.chart30d?.length) return liveStats.chart30d;
    if (timeRange === '90d' && liveStats?.chart90d?.length) return liveStats.chart90d;
    return [];
  }, [timeRange, liveStats]);

  const peakClicks = useMemo(() => {
    if (!chartData.length) return liveStats?.peakClicks ?? 0;
    return Math.max(...chartData.map((d) => d.clicks || 0));
  }, [chartData, liveStats]);

  const avgDailyClicks = useMemo(() => {
    if (!chartData.length) return liveStats?.avgDailyClicks ?? 0;
    const sum = chartData.reduce((acc, d) => acc + (d.clicks || 0), 0);
    return Math.round(sum / chartData.length);
  }, [chartData, liveStats]);

  const clickSources = liveStats?.clickSources ?? [];
  const deviceBreakdown = liveStats?.deviceBreakdown ?? [];
  const topStores = liveStats?.topStores ?? [];
  const topPosts = liveStats?.topConvertingPosts ?? [];
  const topOffers = liveStats?.topOffers ?? [];
  const recentActivities = liveStats?.recentActivities ?? [];

  const gridStroke = isDark ? '#1e293b' : '#f1f5f9';
  const axisColor = isDark ? '#94a3b8' : '#64748b';
  const tooltipBg = isDark ? '#0f172a' : '#ffffff';
  const tooltipBorder = isDark ? '#334155' : '#e2e8f0';

  const kpiCards = [
    {
      label: isVi ? 'Thương hiệu (Stores)' : 'Active Stores',
      value: activeStoresCount.toLocaleString(),
      sub: isVi ? 'Đối tác đang bật' : 'Live partners',
      href: ROUTES.ADMIN.STORES,
      icon: Store,
      iconBg: 'bg-indigo-600',
    },
    {
      label: isVi ? 'Mã giảm giá & Deals' : 'Offers & Deals',
      value: activeOffersCount.toLocaleString(),
      sub: `${couponCodesCount} ${isVi ? 'mã' : 'codes'} · ${dealsCount} deals`,
      href: ROUTES.ADMIN.OFFERS,
      icon: Tag,
      iconBg: 'bg-sky-600',
    },
    {
      label: isVi ? 'Bài Review / Blog' : 'Editorial Articles',
      value: postsCount.toLocaleString(),
      sub: isVi ? 'Bài viết chuẩn SEO' : 'Published & draft',
      href: ROUTES.ADMIN.POSTS,
      icon: FileText,
      iconBg: 'bg-rose-600',
    },
    {
      label: isVi ? 'Danh mục (Categories)' : 'Categories',
      value: categoriesCount.toLocaleString(),
      sub: isVi ? 'Phân nhóm ngành hàng' : 'Content taxonomy',
      href: ROUTES.ADMIN.CATEGORIES,
      icon: FolderTree,
      iconBg: 'bg-amber-500',
    },
    {
      label: isVi ? 'Lượt Click Affiliate' : 'Affiliate Clicks',
      value: totalStoreClicks.toLocaleString(),
      sub:
        clicksGrowthRate !== 0
          ? `${clicksGrowthRate > 0 ? '+' : ''}${clicksGrowthRate}% (15d)`
          : isVi
          ? 'Tổng clickout'
          : 'Total clickouts',
      href: '/admin/tracking',
      icon: MousePointerClick,
      iconBg: 'bg-blue-600',
    },
    {
      label: isVi ? 'Lượt xem bài viết' : 'Article Views',
      value: totalArticleViews.toLocaleString(),
      sub: isVi ? 'Traffic đọc nội dung' : 'Editorial traffic',
      href: ROUTES.ADMIN.POSTS,
      icon: Eye,
      iconBg: 'bg-violet-600',
    },
    {
      label: isVi ? 'Người đăng ký' : 'Subscribers',
      value: subscribersCount.toLocaleString(),
      sub: isVi ? 'Danh sách Email Deal' : 'Newsletter list',
      href: '/admin/subscribers',
      icon: Users,
      iconBg: 'bg-emerald-600',
    },
    {
      label: isVi ? 'Ví Credit AI còn lại' : 'AI Credits Left',
      value: remainingCredits.toLocaleString(),
      sub: quota?.planCode ? `${isVi ? 'Gói' : 'Plan'}: ${quota.planCode}` : isVi ? 'Bấm để nạp thêm' : 'Manage wallet',
      href: '/admin/ai-automation',
      icon: Coins,
      iconBg: 'bg-teal-600',
    },
  ];

  return (
    <div className="space-y-6 pb-8">
      {/* Header + Prominent Quick Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            {t('System Overview')}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isVi
              ? 'Toàn cảnh nội dung Affiliate, lưu lượng truy cập, nguồn click và hiệu suất vận hành theo thời gian thực.'
              : 'Real-time overview of Affiliate content, traffic sources, device breakdown, and conversion performance.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/ai-automation"
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl text-xs font-black bg-brand-primary text-white hover:opacity-90 shadow-xs transition-all"
          >
            <Sparkles size={16} />
            {isVi ? 'Tạo bài AI' : 'AI Create'}
          </Link>
          <Link
            href="/admin/social"
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl text-xs font-bold bg-white border border-slate-200 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40 shadow-2xs transition-all"
          >
            <Share2 size={16} className="text-indigo-600" />
            {isVi ? 'Đăng MXH' : 'Social Post'}
          </Link>
          <Link
            href={`${ROUTES.ADMIN.STORES}?action=create`}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl text-xs font-bold bg-white border border-slate-200 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/40 shadow-2xs transition-all"
          >
            <Plus size={16} className="text-emerald-600" />
            {isVi ? 'Thêm Brand' : 'Add Store'}
          </Link>
          <Link
            href={`${ROUTES.ADMIN.OFFERS}?action=create`}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl text-xs font-bold bg-white border border-slate-200 text-slate-700 hover:border-amber-300 hover:bg-amber-50/40 shadow-2xs transition-all"
          >
            <Tag size={16} className="text-amber-600" />
            {isVi ? 'Thêm Coupon' : 'Add Offer'}
          </Link>
        </div>
      </div>

      {/* Attention Alert Strip (Only shown if pending reports/inquiries exist) */}
      {(pendingUserReports > 0 || unreadInquiries > 0) && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 font-semibold">
            <AlertTriangle size={16} className="text-amber-600 shrink-0" />
            <span>
              {isVi
                ? `Cần chú ý: Có ${pendingUserReports} báo cáo mã giảm giá lỗi và ${unreadInquiries} phản hồi khách hàng chưa đọc.`
                : `Attention needed: ${pendingUserReports} broken coupon report(s) and ${unreadInquiries} unread inquiry(s).`}
            </span>
          </div>
          <Link
            href={ROUTES.ADMIN.FEEDBACK}
            className="px-3.5 py-1.5 rounded-lg bg-amber-600 text-white font-bold hover:bg-amber-700"
          >
            {isVi ? 'Xử lý ngay →' : 'Review now →'}
          </Link>
        </div>
      )}

      {/* 8 Executive KPI Cards (2 Rows x 4 Columns — Clean, Scannable, Clickable) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link
              key={kpi.label}
              href={kpi.href}
              className="group bg-white border border-slate-200 hover:border-brand-primary/50 rounded-2xl p-4 flex items-center gap-4 shadow-2xs hover:shadow-sm transition-all"
            >
              <div
                className={`w-12 h-12 rounded-xl ${kpi.iconBg} text-white flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform`}
              >
                <Icon size={22} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 truncate">
                  {kpi.label}
                </div>
                <div className="text-2xl font-black text-slate-900 leading-tight mt-0.5">
                  {kpi.value}
                </div>
                <div className="text-[11px] text-slate-500 truncate mt-0.5">{kpi.sub}</div>
              </div>
              <ArrowUpRight
                size={15}
                className="text-slate-300 group-hover:text-brand-primary shrink-0 transition-colors"
              />
            </Link>
          );
        })}
      </div>

      {/* CHART ROW 1 (70% / 30%): Traffic & Clickout Trend (Left) + Top Traffic Sources Donut (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 70%: Multi-series AreaChart */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-2 text-sm font-black text-slate-900">
                <TrendingUp size={16} className="text-blue-600" />
                {isVi ? 'Xu hướng Click Affiliate & Chuyển đổi' : 'Affiliate Clicks & Conversions Trend'}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 mt-1">
                <span>
                  {isVi ? 'Đỉnh ngày:' : 'Peak day:'}{' '}
                  <strong className="text-slate-800">{peakClicks.toLocaleString()}</strong>
                </span>
                <span>·</span>
                <span>
                  {isVi ? 'TB mỗi ngày:' : 'Daily avg:'}{' '}
                  <strong className="text-slate-800">{avgDailyClicks.toLocaleString()}</strong>
                </span>
              </div>
            </div>

            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
              {(['7d', '30d', '90d'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setTimeRange(r)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    timeRange === r
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {r === '7d' ? (isVi ? '7 ngày' : '7D') : r === '30d' ? (isVi ? '30 ngày' : '30D') : isVi ? '90 ngày' : '90D'}
                </button>
              ))}
            </div>
          </div>

          <div className="h-72 w-full mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="dashClicksGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="dashConvGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={22}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '12px',
                    fontSize: '12px',
                    fontWeight: 600,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="clicks"
                  name={isVi ? 'Lượt Click Affiliate' : 'Affiliate Clicks'}
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  fill="url(#dashClicksGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="conversions"
                  name={isVi ? 'Chuyển đổi (Đơn)' : 'Conversions'}
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="url(#dashConvGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right 30%: Top Traffic Sources Donut Chart */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2 text-sm font-black text-slate-900">
              <Globe2 size={16} className="text-emerald-600" />
              {isVi ? 'Nguồn Traffic hàng đầu' : 'Top Traffic Sources'}
            </div>
            <span className="text-[10px] font-bold uppercase text-slate-400">90D</span>
          </div>

          {clickSources.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10 gap-2">
              <Globe2 size={32} className="text-slate-300" />
              <div className="text-xs font-semibold text-slate-500">
                {isVi ? 'Chưa có dữ liệu nguồn click trong 90 ngày qua.' : 'No click source data in the last 90 days.'}
              </div>
              <Link href="/admin/social" className="text-xs font-bold text-brand-primary hover:underline">
                {isVi ? 'Đăng bài kéo traffic MXH →' : 'Share to Social to drive traffic →'}
              </Link>
            </div>
          ) : (
            <>
              <div className="h-48 w-full mt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={clickSources}
                      dataKey="clicks"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={3}
                    >
                      {clickSources.map((entry, idx) => (
                        <Cell key={entry.source} fill={SOURCE_COLORS[idx % SOURCE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        borderColor: tooltipBorder,
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 pt-2 border-t border-slate-100">
                {clickSources.map((src, idx) => (
                  <div key={src.source} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: SOURCE_COLORS[idx % SOURCE_COLORS.length] }}
                      />
                      <span className="font-semibold text-slate-700 truncate">{src.label}</span>
                    </div>
                    <div className="font-mono text-[11px] font-bold text-slate-900 shrink-0">
                      {src.clicks.toLocaleString()}{' '}
                      <span className="text-slate-400 font-normal">({src.sharePercent}%)</span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* CHART & PERFORMANCE ROW 2 (70% / 30%): Top Performing Content (Left) + Device Breakdown Donut (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 70%: Top Stores / Top Articles / Top Offers */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-black text-slate-900">
              <Flame size={16} className="text-orange-500" />
              {isVi ? 'Hiệu suất Nội dung & Thương hiệu' : 'Top Performing Content & Brands'}
            </div>
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 border border-slate-200">
              {(
                [
                  ['stores', isVi ? 'Top Thương hiệu' : 'Top Stores'],
                  ['posts', isVi ? 'Top Bài viết' : 'Top Articles'],
                  ['offers', isVi ? 'Top Mã giảm giá' : 'Top Offers'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setPerfTab(k)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    perfTab === k ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto flex-1">
            {perfTab === 'stores' && (
              topStores.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  {isVi ? 'Chưa có thương hiệu nào.' : 'No stores found yet.'}
                </div>
              ) : (
                <table className="w-full text-xs">
                  <thead className="bg-slate-50/80 border-b border-slate-100 text-[10px] uppercase text-slate-500">
                    <tr>
                      <th className="py-2.5 px-4 text-left">{isVi ? 'Thương hiệu' : 'Brand / Store'}</th>
                      <th className="py-2.5 px-3 text-center">{isVi ? 'Ưu đãi bật' : 'Active Offers'}</th>
                      <th className="py-2.5 px-3 text-right">{isVi ? 'Lượt Click' : 'Clicks'}</th>
                      <th className="py-2.5 px-4 text-right">{isVi ? 'Mở' : 'Open'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {topStores.map((st) => (
                      <tr key={st.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-bold text-slate-900">
                          <div>{st.name}</div>
                          {st.website && <div className="text-[10px] text-slate-400 font-normal truncate max-w-xs">{st.website}</div>}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-black">
                            {st.activeOffersCount ?? 0}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-black text-slate-900">
                          {(st.clicks ?? 0).toLocaleString()}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <Link
                            href={`/store/${st.slug}`}
                            target="_blank"
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-primary hover:underline"
                          >
                            {isVi ? 'Xem' : 'View'} <ExternalLink size={11} />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            )}

            {perfTab === 'posts' && (
              topPosts.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  {isVi ? 'Chưa có bài viết nào.' : 'No articles yet.'}
                </div>
              ) : (
                <table className="w-full text-xs">
                  <thead className="bg-slate-50/80 border-b border-slate-100 text-[10px] uppercase text-slate-500">
                    <tr>
                      <th className="py-2.5 px-4 text-left">{isVi ? 'Tiêu đề bài viết' : 'Article Title'}</th>
                      <th className="py-2.5 px-3 text-right">{isVi ? 'Lượt xem' : 'Views'}</th>
                      <th className="py-2.5 px-4 text-right">{isVi ? 'Thao tác' : 'Action'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {topPosts.map((p) => (
                      <tr key={p.slug || p.title} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-bold text-slate-900 max-w-md truncate">{p.title}</td>
                        <td className="py-2.5 px-3 text-right font-mono font-black text-slate-900">
                          {(p.views ?? 0).toLocaleString()}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2">
                          <Link
                            href={`/posts/${p.slug}`}
                            target="_blank"
                            className="text-[11px] font-bold text-indigo-600 hover:underline"
                          >
                            {isVi ? 'Xem bài' : 'Read'}
                          </Link>
                          {p.postId && (
                            <Link
                              href={`/admin/social?postId=${p.postId}`}
                              className="text-[11px] font-bold text-emerald-600 hover:underline"
                            >
                              MXH
                            </Link>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            )}

            {perfTab === 'offers' && (
              topOffers.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  {isVi ? 'Chưa có mã giảm giá nào.' : 'No offers yet.'}
                </div>
              ) : (
                <table className="w-full text-xs">
                  <thead className="bg-slate-50/80 border-b border-slate-100 text-[10px] uppercase text-slate-500">
                    <tr>
                      <th className="py-2.5 px-4 text-left">{isVi ? 'Ưu đãi / Mã giảm giá' : 'Offer / Coupon'}</th>
                      <th className="py-2.5 px-3 text-left">{isVi ? 'Thương hiệu' : 'Store'}</th>
                      <th className="py-2.5 px-3 text-left">{isVi ? 'Mã' : 'Code'}</th>
                      <th className="py-2.5 px-4 text-right">{isVi ? 'Mức giảm' : 'Discount'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {topOffers.map((o) => (
                      <tr key={o.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-bold text-slate-900 max-w-xs truncate">{o.name}</td>
                        <td className="py-2.5 px-3 text-slate-600">{o.storeName || '—'}</td>
                        <td className="py-2.5 px-3">
                          {o.code ? (
                            <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 font-mono text-[10px] font-black">
                              {o.code}
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400">Deal</span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right font-black text-emerald-700">{o.discountValue || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            )}
          </div>
        </div>

        {/* Right 30%: Sessions / Clicks by Device Donut Chart */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2 text-sm font-black text-slate-900">
              <Smartphone size={16} className="text-sky-600" />
              {isVi ? 'Phiên Click theo Thiết bị' : 'Clicks by Device'}
            </div>
            <span className="text-[10px] font-bold uppercase text-slate-400">90D</span>
          </div>

          {deviceBreakdown.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10 gap-2">
              <Monitor size={32} className="text-slate-300" />
              <div className="text-xs font-semibold text-slate-500">
                {isVi ? 'Chưa ghi nhận phiên click theo thiết bị.' : 'No device telemetry recorded yet.'}
              </div>
            </div>
          ) : (
            <>
              <div className="h-48 w-full mt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={deviceBreakdown}
                      dataKey="clicks"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={3}
                    >
                      {deviceBreakdown.map((d) => (
                        <Cell
                          key={d.device}
                          fill={DEVICE_COLORS[d.device] || '#64748b'}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        borderColor: tooltipBorder,
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 pt-2 border-t border-slate-100">
                {deviceBreakdown.map((d) => {
                  const DevIcon =
                    d.device === 'mobile' ? Smartphone : d.device === 'tablet' ? Tablet : Monitor;
                  return (
                    <div key={d.device} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: DEVICE_COLORS[d.device] || '#64748b' }}
                        />
                        <DevIcon size={13} className="text-slate-500" />
                        <span className="font-semibold text-slate-700">{d.label}</span>
                      </div>
                      <div className="font-mono text-[11px] font-bold text-slate-900">
                        {d.clicks.toLocaleString()}{' '}
                        <span className="text-slate-400 font-normal">({d.sharePercent}%)</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Compact Recent Admin Audit Activity */}
      {recentActivities.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
          <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-black text-slate-800">
              <Activity size={15} className="text-brand-primary" />
              {isVi ? 'Nhật ký vận hành gần đây' : 'Recent System Activity'}
            </div>
            <Link href="/admin/audit-logs" className="text-xs font-bold text-brand-primary hover:underline">
              {isVi ? 'Xem toàn bộ →' : 'View logs →'}
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentActivities.slice(0, 5).map((log) => (
              <div key={log.id} className="px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono text-[10px] font-bold">
                    {log.action}
                  </span>
                  <span className="font-semibold text-slate-800 truncate">
                    {log.resourceName || log.module}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">
                  {log.userEmail} · {log.createdAt ? new Date(log.createdAt).toLocaleString() : ''}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
