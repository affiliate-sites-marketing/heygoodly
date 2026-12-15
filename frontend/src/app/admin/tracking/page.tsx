'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  SlidersHorizontal,
  Code2,
  AlertTriangle,
  Plus,
  Zap,
  Trash2,
  RotateCcw,
  RefreshCw,
  HelpCircle,
  Copy,
} from 'lucide-react';
import { apiClient } from '@/lib/api/axios-client';
import { SITE_URL } from '@/constants/site';
import { useAdminI18n } from '@/context/AdminI18nContext';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import AdminTableShell from '@/components/admin/AdminTableShell';
import AdminSearchableSelect from '@/components/admin/AdminSearchableSelect';

interface TrackingOverview {
  clicksLast24h: number; totalClicks: number; totalConversions: number;
  approvedPayoutUsd: number; capiSentCount: number; capiFailedCount: number;
  lpTotalLast24h: number; lpBrokenLast24h: number; brokenTrackingAlert: boolean;
}
interface PixelRow { id: number; platform: string; name: string; pixelId: string; testEventCode?: string; clickEventName: string; conversionEventName: string; }
interface ConversionRow { id: number; network: string; orderId: string; orderStatus: string; payout: number; currency: string; capiStatus: string; capiResponse?: string; socialPostId?: number; }

export default function AdminTrackingHubPage() {
  const { t } = useAdminI18n();
  const [tab, setTab] = useState<'overview' | 'pixels' | 'guide'>('overview');
  const [overview, setOverview] = useState<TrackingOverview | null>(null);
  const [pixels, setPixels] = useState<PixelRow[]>([]);
  const [conversions, setConversions] = useState<ConversionRow[]>([]);
  const [postbackCfg, setPostbackCfg] = useState<{ trackJsUrl?: string; postbackTemplates?: Record<string, string> }>({});
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [testingId, setTestingId] = useState<number | null>(null);
  const [lastTestResult, setLastTestResult] = useState<{ pixelName: string; ok: boolean; httpStatus: number; detail?: string } | null>(null);

  const [form, setForm] = useState({
    platform: 'META', name: '', pixelId: '', accessToken: '', testEventCode: '',
    scope: 'GLOBAL', filterMode: 'ALL_CLICK_ID', clickEventName: 'ViewContent', conversionEventName: 'Purchase', active: true,
  });

  function notify(text: string, type: 'ok' | 'err' = 'ok') {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  }

  async function loadAll() {
    const [oRes, pRes, cvRes, cfgRes] = await Promise.all([
      apiClient.get('/api/v1/admin/tracking/overview').catch(() => ({ data: { data: null } })),
      apiClient.get('/api/v1/admin/tracking/pixels').catch(() => ({ data: { data: [] } })),
      apiClient.get('/api/v1/admin/tracking/conversions?size=40').catch(() => ({ data: { data: [] } })),
      apiClient.get('/api/v1/admin/tracking/postback-config').catch(() => ({ data: { data: {} } })),
    ]);
    setOverview(oRes.data?.data ?? null);
    setPixels(pRes.data?.data ?? []);
    setConversions(cvRes.data?.data ?? []);
    setPostbackCfg(cfgRes.data?.data ?? {});
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function savePixel(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiClient.post('/api/v1/admin/tracking/pixels', form);
      setForm({ ...form, name: '', pixelId: '', accessToken: '', testEventCode: '' });
      notify(t('Pixel added successfully!'));
      await loadAll();
    } catch {
      notify(t('Failed to save Pixel. Please check your inputs.'), 'err');
    } finally {
      setBusy(false);
    }
  }

  async function testPixel(p: PixelRow) {
    setTestingId(p.id);
    try {
      const res = await apiClient.post(`/api/v1/admin/tracking/test-flow/${p.id}`);
      const d = res.data?.data;
      setLastTestResult({
        pixelName: `${p.name} (${p.platform})`,
        ok: Boolean(d?.ok),
        httpStatus: Number(d?.httpStatus ?? 0),
        detail: d?.body || d?.message || '',
      });
      notify(`Test CAPI: ${d?.ok ? 'OK' : 'FAILED'} (HTTP ${d?.httpStatus})`, d?.ok ? 'ok' : 'err');
    } catch {
      setLastTestResult({ pixelName: `${p.name} (${p.platform})`, ok: false, httpStatus: 0, detail: 'Network or server error' });
      notify(t('Test CAPI request failed.'), 'err');
    } finally {
      setTestingId(null);
    }
  }

  function copyText(text: string) {
    navigator.clipboard.writeText(text);
    notify(t('Copied to clipboard!'));
  }

  const trackSnippet = `<script src="${postbackCfg.trackJsUrl || `${SITE_URL}/track.js`}" defer></script>`;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        icon={Activity}
        title="Ads & S2S Affiliate Tracking"
        description="Connect Meta CAPI / TikTok EAPI, receive S2S affiliate postbacks, and detect broken landing-page tracking."
      >
        <button type="button" onClick={loadAll} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 cursor-pointer">
          <RefreshCw size={13} /> Refresh
        </button>
      </AdminPageHeader>

      {overview?.brokenTrackingAlert && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertTriangle size={16} /> Alert: {overview.lpBrokenLast24h}/{overview.lpTotalLast24h} LP visits in last 24h are missing fbclid/ttclid!
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2.5">
        {(
          [
            ['overview', `${t('1. Overview & Conversions')} (${conversions.length})`, Activity],
            ['pixels', `${t('2. Pixel Setup')} (${pixels.length})`, SlidersHorizontal],
            ['guide', t('3. Connection Guide & Postback'), Code2],
          ] as const
        ).map(([k, label, Icon]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === k ? 'bg-brand-primary text-white' : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {/* Readiness Status Strip */}
      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
        <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
          ✓ Main Site Tracking: Active
        </span>
        <button
          type="button"
          onClick={() => setTab('pixels')}
          className={`px-2.5 py-1 rounded-full border cursor-pointer ${
            pixels.length > 0 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'
          }`}
        >
          {pixels.length > 0 ? `✓ ${pixels.length} Pixel(s) Configured` : `! No Pixel Yet — Click to Add`}
        </button>
        <button
          type="button"
          onClick={() => setTab('guide')}
          className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 cursor-pointer"
        >
          ? Postback &amp; Webcake Setup
        </button>
      </div>

      {toast && (
        <div className={`p-3 rounded-xl border text-xs font-bold ${
          toast.type === 'err' ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
        }`}>
          {toast.text}
        </div>
      )}

      {/* TAB 1: OVERVIEW + CONVERSIONS */}
      {tab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-[10px] font-bold text-slate-500 uppercase">Clicks 24h / Total</div>
              <div className="text-xl font-black text-slate-900 mt-1">{overview?.clicksLast24h ?? 0} / {overview?.totalClicks ?? 0}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-[10px] font-bold text-slate-500 uppercase">Approved Payout</div>
              <div className="text-xl font-black text-emerald-700 mt-1">${Number(overview?.approvedPayoutUsd ?? 0).toFixed(2)}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-[10px] font-bold text-slate-500 uppercase">CAPI Sent</div>
              <div className="text-xl font-black text-sky-700 mt-1">{overview?.capiSentCount ?? 0}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-[10px] font-bold text-slate-500 uppercase">CAPI Failed</div>
              <div className="text-xl font-black text-rose-600 mt-1">{overview?.capiFailedCount ?? 0}</div>
            </div>
          </div>

          <AdminTableShell
            columns={[
              { label: 'Network / Order' },
              { label: 'Order Status' },
              { label: 'Payout' },
              { label: 'CAPI' },
              { label: 'Retry', className: 'text-right' },
            ]}
            isEmpty={conversions.length === 0}
            emptyMessage="No postback conversions recorded yet."
          >
            {conversions.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50/70">
                <td className="py-2.5 px-4 font-mono font-bold">{c.network.toUpperCase()} · {c.orderId}</td>
                <td className="py-2.5 px-4 font-bold">{c.orderStatus}</td>
                <td className="py-2.5 px-4 font-bold text-emerald-700">${Number(c.payout).toFixed(2)}</td>
                <td className="py-2.5 px-4 font-bold">{c.capiStatus}</td>
                <td className="py-2.5 px-4 text-right">
                  {c.capiStatus !== 'SENT' && (
                    <button type="button" onClick={async () => { await apiClient.post(`/api/v1/admin/tracking/conversions/${c.id}/retry`); await loadAll(); }} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 cursor-pointer">
                      <RotateCcw size={12} /> Retry
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </AdminTableShell>
        </div>
      )}

      {/* TAB 2: PIXELS */}
      {tab === 'pixels' && (
        <div className="space-y-4">
          <details className="bg-indigo-50/70 border border-indigo-200/80 rounded-2xl p-4 text-xs text-indigo-950">
            <summary className="font-black cursor-pointer flex items-center gap-1.5">
              <HelpCircle size={15} className="text-indigo-600" />
              Need help finding Pixel ID, Access Token &amp; Test Code? Click for step-by-step guide
            </summary>
            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] leading-relaxed">
              <div className="bg-white/90 rounded-xl p-3 border border-indigo-100 space-y-1">
                <div className="font-black text-indigo-900">A. Meta Pixel &amp; CAPI (Facebook / Instagram / Threads)</div>
                <div>1. Open <strong>Meta Events Manager</strong> → <strong>Data Sources</strong> → select your Pixel.</div>
                <div>2. Copy <strong>Dataset ID / Pixel ID</strong> into the <em>Pixel ID</em> field.</div>
                <div>3. Open <strong>Settings</strong> → scroll to <strong>Conversions API</strong> → click <strong>Generate access token</strong> → paste into <em>Access Token</em>.</div>
                <div>4. (Optional) Open <strong>Test Events</strong>, copy <code>TESTxxxxx</code> into <em>Test Code</em>, then click <strong>1-Click Test</strong>.</div>
              </div>
              <div className="bg-white/90 rounded-xl p-3 border border-indigo-100 space-y-1">
                <div className="font-black text-indigo-900">B. TikTok Events API (EAPI v1.3)</div>
                <div>1. Open <strong>TikTok Ads Manager</strong> → <strong>Tools → Events → Web Events</strong>.</div>
                <div>2. Select your Pixel → copy <strong>Pixel ID</strong>.</div>
                <div>3. Open <strong>Settings → Events API</strong> → click <strong>Generate Access Token</strong> → paste into <em>Access Token</em>.</div>
                <div>4. Remove <em>Test Code</em> after verifying so live ad conversions are recorded.</div>
              </div>
            </div>
          </details>

          <form onSubmit={savePixel} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <AdminSearchableSelect
                value={form.platform}
                onChange={(val) => setForm({ ...form, platform: val })}
                searchable={false}
                options={[
                  { value: 'META', label: 'META (FB / IG)' },
                  { value: 'TIKTOK', label: 'TIKTOK EAPI' },
                ]}
              />
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t('Pixel Name')} className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" />
              <input required value={form.pixelId} onChange={(e) => setForm({ ...form, pixelId: e.target.value })} placeholder="Pixel ID" className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" />
              <input value={form.testEventCode} onChange={(e) => setForm({ ...form, testEventCode: e.target.value })} placeholder={t('Test Code (optional)')} className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" />
            </div>
            <div className="flex gap-3">
              <input required type="password" value={form.accessToken} onChange={(e) => setForm({ ...form, accessToken: e.target.value })} placeholder={t('Access Token (Meta CAPI / TikTok)')} className="flex-1 text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" />
              <button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-brand-primary text-white cursor-pointer disabled:opacity-50">
                <Plus size={14} /> {busy ? t('Saving...') : t('Add Pixel')}
              </button>
            </div>
          </form>

          {lastTestResult && (
            <div className={`p-4 rounded-2xl border text-xs space-y-1 ${
              lastTestResult.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}>
              <div className="font-black">
                {lastTestResult.ok ? '✓' : '✕'} {lastTestResult.pixelName} — HTTP {lastTestResult.httpStatus}
              </div>
              {lastTestResult.detail && <div className="font-mono text-[11px] opacity-80 break-all">{lastTestResult.detail}</div>}
            </div>
          )}

          <AdminTableShell columns={[{ label: 'Pixel' }, { label: 'ID' }, { label: 'Actions', className: 'text-right' }]} isEmpty={pixels.length === 0}>
            {pixels.map((p) => (
              <tr key={p.id}>
                <td className="py-2.5 px-4 font-bold">{p.name} <span className="text-[10px] text-brand-primary">({p.platform})</span></td>
                <td className="py-2.5 px-4 font-mono">{p.pixelId}</td>
                <td className="py-2.5 px-4 text-right space-x-1.5">
                  <button type="button" disabled={testingId === p.id} onClick={() => testPixel(p)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-50 text-sky-700 cursor-pointer disabled:opacity-50">
                    <Zap size={12} /> {testingId === p.id ? t('Testing...') : t('1-Click Test')}
                  </button>
                  <button type="button" onClick={async () => { await apiClient.delete(`/api/v1/admin/tracking/pixels/${p.id}`); await loadAll(); }} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-50 text-rose-700 cursor-pointer">
                    <Trash2 size={12} /> Delete
                  </button>
                </td>
              </tr>
            ))}
          </AdminTableShell>
        </div>
      )}

      {/* TAB 3: GUIDE & SNIPPETS */}
      {tab === 'guide' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5 text-xs max-w-4xl">
          <div className="bg-indigo-50/70 border border-indigo-200/80 rounded-xl p-4 text-indigo-950 space-y-1.5">
            <div className="font-black flex items-center gap-1.5"><HelpCircle size={15} className="text-indigo-600" /> 3-Step Tracking Setup (Beginner-Friendly):</div>
            <div>• <strong>Main Website:</strong> Built-in <code>AdAttributionTracker</code> already captures ad IDs &amp; appends <code>subId1=clk_...</code> on <code>/go/...</code> — <strong>no extra script required</strong>.</div>
            <div>• <strong>External Landing Pages (Webcake / LadiPage):</strong> Copy the 1-line <code>track.js</code> snippet below into the page <code>&lt;head&gt;</code>.</div>
            <div>• <strong>Affiliate Networks (Impact / PartnerBoost / CJ):</strong> Paste the Postback URL below into your network <em>Event Notifications / Postback</em> settings. Lifecycle: <code>PENDING</code> (stored) → <code>APPROVED</code> (fires Meta/TikTok Purchase + credits Social revenue) → <code>REJECTED</code> (reverts refund).</div>
          </div>

          <div className="space-y-1.5">
            <div className="font-bold text-slate-800">Step 1: External Landing Page Script (Webcake / LadiPage)</div>
            <div className="p-3 rounded-xl bg-slate-900 text-emerald-300 font-mono text-[11px] flex items-center justify-between gap-2">
              <span className="truncate">{trackSnippet}</span>
              <button type="button" onClick={() => copyText(trackSnippet)} className="p-1.5 rounded-lg bg-slate-800 text-white cursor-pointer shrink-0"><Copy size={13} /></button>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="font-bold text-slate-800">Step 2: Paste S2S Postback URLs into Affiliate Networks</div>
            {postbackCfg.postbackTemplates && Object.entries(postbackCfg.postbackTemplates).map(([net, url]) => (
              <div key={net}>
                <div className="font-bold uppercase text-[10px] text-slate-500 mb-1">Postback {net}</div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-[11px] flex items-center justify-between gap-2">
                  <span className="break-all">{url}</span>
                  <button type="button" onClick={() => copyText(url)} className="p-1.5 rounded-lg bg-white border border-slate-200 cursor-pointer shrink-0"><Copy size={13} /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
