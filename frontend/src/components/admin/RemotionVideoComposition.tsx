'use client';

import React from 'react';
import {
  AbsoluteFill,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

export interface RemotionScene {
  headline: string;
  subtext?: string;
  narration?: string;
  badge?: string;
  durationSec?: number;
  imageUrl?: string;
  /** Optional Screen Studio tutorial fields */
  urlBar?: string;
  uiMockup?: 'CHANNELS_ADD_APP' | 'META_DEV_OAUTH' | 'TRACKING_POSTBACK' | 'AI_CREATE_POST' | 'GENERIC_BROWSER' | string;
  clickLabel?: string;
  cursorX?: number; // 10..90 (%)
  cursorY?: number; // 15..85 (%)
}

export interface RemotionVideoSpec {
  videoType?: 'PROMO' | 'TUTORIAL' | 'LONG_FORM' | string;
  title?: string;
  brandName?: string;
  aspectRatio?: '9:16' | '1:1' | '16:9' | string;
  accentColor?: string;
  ctaText?: string;
  scenes: RemotionScene[];
}

function safeProxyUrl(url?: string): string | null {
  if (!url || !url.trim()) return null;
  const u = url.trim();
  if (u.startsWith('/') || u.startsWith('data:image/')) return u;
  if (u.startsWith('http://') || u.startsWith('https://')) {
    return `/api/v1/admin/ai/image-proxy?url=${encodeURIComponent(u)}`;
  }
  return null;
}

/** Realistic CMS / Meta UI mockup rendered inside the macOS browser window for TUTORIAL videos */
function TutorialScreenMockup({
  scene,
  brandName,
  accent,
  clicked,
}: {
  scene: RemotionScene;
  brandName: string;
  accent: string;
  clicked: boolean;
}) {
  const imgSrc = safeProxyUrl(scene.imageUrl);
  if (imgSrc) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={imgSrc}
        alt={scene.headline}
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
      />
    );
  }

  const kind = (scene.uiMockup || 'GENERIC_BROWSER').toUpperCase();

  if (kind === 'META_DEV_OAUTH') {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          background: '#0f172a',
          color: '#e2e8f0',
          display: 'flex',
          fontFamily: 'Inter, system-ui, sans-serif',
        }}
      >
        <div style={{ width: 170, background: '#111827', borderRight: '1px solid #1e293b', padding: 14 }}>
          <div style={{ fontSize: 12, fontWeight: 900, color: '#60a5fa', marginBottom: 14 }}>Meta for Developers</div>
          {['Bảng điều khiển', 'Trường hợp sử dụng', 'Cài đặt ứng dụng', 'Đăng nhập Facebook', 'Vai trò ứng dụng'].map(
            (item, idx) => (
              <div
                key={item}
                style={{
                  fontSize: 10.5,
                  padding: '6px 8px',
                  borderRadius: 6,
                  marginBottom: 4,
                  background: idx === 2 ? '#1d4ed8' : 'transparent',
                  color: idx === 2 ? '#fff' : '#94a3b8',
                  fontWeight: idx === 2 ? 700 : 500,
                }}
              >
                {item}
              </div>
            )
          )}
        </div>
        <div style={{ flex: 1, padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: '#fff' }}>Cài đặt ứng dụng · Thông tin cơ bản &amp; OAuth</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 10, padding: 10 }}>
              <div style={{ fontSize: 9.5, color: '#94a3b8', fontWeight: 700 }}>APP ID</div>
              <div style={{ fontSize: 12, fontFamily: 'monospace', color: '#38bdf8', marginTop: 4 }}>2880451468922477</div>
            </div>
            <div style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 10, padding: 10 }}>
              <div style={{ fontSize: 9.5, color: '#94a3b8', fontWeight: 700 }}>APP SECRET</div>
              <div style={{ fontSize: 12, fontFamily: 'monospace', color: '#a78bfa', marginTop: 4 }}>••••••••••••••••••</div>
            </div>
          </div>
          <div style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 10, padding: 12 }}>
            <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 700 }}>URI chuyển hướng OAuth hợp lệ (Redirect URI)</div>
            <div
              style={{
                marginTop: 6,
                background: '#0f172a',
                border: clicked ? `2px solid ${accent}` : '1px solid #475569',
                borderRadius: 8,
                padding: '7px 10px',
                fontSize: 11,
                fontFamily: 'monospace',
                color: '#34d399',
              }}
            >
              https://{brandName.toLowerCase()}.com/api/v1/social/oauth/callback/facebook
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <div
              style={{
                padding: '7px 16px',
                borderRadius: 8,
                background: clicked ? '#16a34a' : '#2563eb',
                color: '#fff',
                fontSize: 11,
                fontWeight: 800,
              }}
            >
              {clicked ? '✓ Đã lưu thay đổi' : scene.clickLabel || 'Lưu thay đổi'}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Default: Authentic CMS Admin Screen (Channels / AI Create / Tracking)
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: '#0b1120',
        color: '#e2e8f0',
        display: 'flex',
        fontFamily: 'Inter, system-ui, sans-serif',
      }}
    >
      {/* Left Admin Sidebar */}
      <div style={{ width: 165, background: '#090d16', borderRight: '1px solid #1e293b', padding: 14 }}>
        <div style={{ fontSize: 13, fontWeight: 900, color: '#fff', marginBottom: 14 }}>
          {brandName} <span style={{ color: accent }}>CMS</span>
        </div>
        {[
          { label: 'Tạo & Đăng bài', active: kind === 'AI_CREATE_POST' },
          { label: 'Hàng Đợi & Timeline', active: false },
          { label: 'Kênh MXH & Auto', active: kind === 'CHANNELS_ADD_APP' || kind === 'GENERIC_BROWSER' },
          { label: 'Credit & Kho AI', active: false },
          { label: 'Quảng Cáo & Tracking', active: kind === 'TRACKING_POSTBACK' },
        ].map((nav) => (
          <div
            key={nav.label}
            style={{
              fontSize: 10.5,
              padding: '6px 9px',
              borderRadius: 8,
              marginBottom: 4,
              background: nav.active ? '#4f46e5' : 'transparent',
              color: nav.active ? '#fff' : '#94a3b8',
              fontWeight: nav.active ? 800 : 500,
            }}
          >
            {nav.label}
          </div>
        ))}
      </div>

      {/* Main CMS Panel */}
      <div style={{ flex: 1, padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 13.5, fontWeight: 900, color: '#fff' }}>
              {kind === 'TRACKING_POSTBACK'
                ? 'Quảng Cáo & S2S Postback Tracking'
                : kind === 'AI_CREATE_POST'
                  ? 'Tạo & Đăng bài (Web · MXH)'
                  : 'Kết nối Trực tiếp Multi-App (FB · IG · Threads)'}
            </div>
            <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>
              Mã hóa AES-256 · Hỗ trợ 2 luồng Không BM &amp; Có BM
            </div>
          </div>
          <div
            style={{
              padding: '6px 12px',
              borderRadius: 9,
              background: clicked ? '#10b981' : accent,
              color: '#fff',
              fontSize: 10.5,
              fontWeight: 900,
              boxShadow: clicked ? '0 0 0 4px rgba(16,185,129,0.3)' : 'none',
            }}
          >
            {scene.clickLabel || '+ Thêm App MXH'}
          </div>
        </div>

        {/* Interactive Mode Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div
            style={{
              background: '#111827',
              border: '1px solid #10b981',
              borderRadius: 10,
              padding: 10,
            }}
          >
            <div style={{ fontSize: 10.5, fontWeight: 800, color: '#34d399' }}>🛡️ Không dùng BM (Khuyên dùng)</div>
            <div style={{ fontSize: 9.5, color: '#94a3b8', marginTop: 4 }}>
              Đăng nhập OAuth trực tiếp, Page Token vĩnh viễn, không lo khóa BM Ads.
            </div>
          </div>
          <div
            style={{
              background: '#111827',
              border: '1px solid #334155',
              borderRadius: 10,
              padding: 10,
            }}
          >
            <div style={{ fontSize: 10.5, fontWeight: 800, color: '#818cf8' }}>🏢 Có BM (System User Token)</div>
            <div style={{ fontSize: 9.5, color: '#94a3b8', marginTop: 4 }}>
              Dán System User Token từ Business Settings để quét toàn bộ Fanpage &amp; IG.
            </div>
          </div>
        </div>

        {/* Form preview */}
        <div style={{ background: '#111827', border: '1px solid #1e293b', borderRadius: 10, padding: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div>
            <div style={{ fontSize: 9, color: '#64748b', fontWeight: 800 }}>APP ID *</div>
            <div style={{ marginTop: 4, background: '#0f172a', border: '1px solid #334155', borderRadius: 7, padding: '6px 8px', fontSize: 10.5, fontFamily: 'monospace', color: '#e2e8f0' }}>
              2880451468922477
            </div>
          </div>
          <div>
            <div style={{ fontSize: 9, color: '#64748b', fontWeight: 800 }}>APP SECRET *</div>
            <div style={{ marginTop: 4, background: '#0f172a', border: '1px solid #334155', borderRadius: 7, padding: '6px 8px', fontSize: 10.5, fontFamily: 'monospace', color: '#e2e8f0' }}>
              ••••••••••••••••
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Screen Studio-style Tutorial Scene with animated cursor, click ripple, and spring camera zoom */
function TutorialSceneView({
  scene,
  sceneIdx,
  totalScenes,
  brandName,
  accent,
  ctaText,
  durationInFrames,
}: {
  scene: RemotionScene;
  sceneIdx: number;
  totalScenes: number;
  brandName: string;
  accent: string;
  ctaText: string;
  durationInFrames: number;
}) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const enter = spring({ frame, fps, config: { damping: 16, stiffness: 120 } });
  const targetX = Math.max(12, Math.min(88, scene.cursorX ?? 76));
  const targetY = Math.max(18, Math.min(82, scene.cursorY ?? 34));

  // Cursor glides smoothly from (20%, 75%) -> (targetX%, targetY%)
  const moveSpring = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 18, stiffness: 85 } });
  const curX = interpolate(moveSpring, [0, 1], [22, targetX]);
  const curY = interpolate(moveSpring, [0, 1], [76, targetY]);

  const clickFrame = Math.min(Math.round(durationInFrames * 0.45), 34);
  const clicked = frame >= clickFrame;
  const rippleProgress = interpolate(frame, [clickFrame, clickFrame + 18], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Screen Studio smooth zoom-in right around the click target!
  const zoomIn = spring({
    frame: Math.max(0, frame - (clickFrame - 6)),
    fps,
    config: { damping: 20, stiffness: 70 },
  });
  const zoomScale = interpolate(zoomIn, [0, 1], [1, 1.24]);
  const panX = interpolate(zoomIn, [0, 1], [0, (50 - targetX) * 0.35]);
  const panY = interpolate(zoomIn, [0, 1], [0, (50 - targetY) * 0.35]);

  const isPortrait = height > width;

  return (
    <AbsoluteFill
      style={{
        background: 'linear-gradient(135deg, #090d1a 0%, #1e1b4b 55%, #0f172a 100%)',
        padding: isPortrait ? '36px 24px 128px' : '28px 42px 98px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        fontFamily: 'Inter, system-ui, sans-serif',
      }}
    >
      {/* Top Step Pill */}
      <div
        style={{
          position: 'absolute',
          top: 16,
          left: 24,
          right: 24,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          zIndex: 20,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '5px 12px',
            borderRadius: 999,
            background: 'rgba(15,23,42,0.85)',
            border: '1px solid rgba(148,163,184,0.28)',
            color: '#fff',
            fontSize: 12,
            fontWeight: 800,
          }}
        >
          <span
            style={{
              padding: '2px 8px',
              borderRadius: 999,
              background: accent,
              fontSize: 10.5,
              fontWeight: 900,
            }}
          >
            {scene.badge || `BƯỚC ${sceneIdx + 1}/${totalScenes}`}
          </span>
          <span>{brandName.toUpperCase()}</span>
        </div>
        <div
          style={{
            padding: '4px 10px',
            borderRadius: 999,
            background: 'rgba(99,102,241,0.22)',
            border: '1px solid rgba(129,140,248,0.45)',
            color: '#c7d2fe',
            fontSize: 11,
            fontWeight: 800,
          }}
        >
          REMOTION STUDIO · TUTORIAL
        </div>
      </div>

      {/* macOS Browser Frame with Screen Studio Zoom */}
      <div
        style={{
          width: '100%',
          height: isPortrait ? '64%' : '86%',
          borderRadius: 18,
          overflow: 'hidden',
          border: '1.5px solid rgba(148,163,184,0.35)',
          boxShadow: '0 28px 70px rgba(0,0,0,0.65)',
          background: '#0b1120',
          transform: `scale(${interpolate(enter, [0, 1], [0.94, 1])})`,
          opacity: enter,
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
        }}
      >
        {/* macOS Window Titlebar */}
        <div
          style={{
            height: 32,
            background: '#1e293b',
            borderBottom: '1px solid #334155',
            display: 'flex',
            alignItems: 'center',
            padding: '0 12px',
            gap: 8,
            flexShrink: 0,
            zIndex: 10,
          }}
        >
          <div style={{ display: 'flex', gap: 6 }}>
            <span style={{ width: 10, height: 10, borderRadius: 999, background: '#ef4444' }} />
            <span style={{ width: 10, height: 10, borderRadius: 999, background: '#f59e0b' }} />
            <span style={{ width: 10, height: 10, borderRadius: 999, background: '#22c55e' }} />
          </div>
          <div
            style={{
              flex: 1,
              maxWidth: 420,
              margin: '0 auto',
              background: '#0f172a',
              borderRadius: 6,
              padding: '3px 10px',
              fontSize: 10.5,
              fontFamily: 'monospace',
              color: '#94a3b8',
              textAlign: 'center',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            🔒 {scene.urlBar || `https://${brandName.toLowerCase()}.com/admin/channels`}
          </div>
        </div>

        {/* Zoomable Viewport + Animated Cursor */}
        <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
          <div
            style={{
              width: '100%',
              height: '100%',
              transform: `scale(${zoomScale}) translate(${panX}%, ${panY}%)`,
              transformOrigin: '50% 50%',
              position: 'relative',
            }}
          >
            <TutorialScreenMockup scene={scene} brandName={brandName} accent={accent} clicked={clicked} />

            {/* Click Ripple Ring */}
            {rippleProgress > 0 && rippleProgress < 1 && (
              <div
                style={{
                  position: 'absolute',
                  left: `${targetX}%`,
                  top: `${targetY}%`,
                  width: 18 + rippleProgress * 56,
                  height: 18 + rippleProgress * 56,
                  marginLeft: -(9 + rippleProgress * 28),
                  marginTop: -(9 + rippleProgress * 28),
                  borderRadius: 999,
                  border: `3px solid ${accent}`,
                  opacity: 1 - rippleProgress,
                  pointerEvents: 'none',
                }}
              />
            )}

            {/* Animated Screen Studio Cursor + Action Label */}
            <div
              style={{
                position: 'absolute',
                left: `${curX}%`,
                top: `${curY}%`,
                transform: `scale(${clicked && frame < clickFrame + 6 ? 0.85 : 1})`,
                pointerEvents: 'none',
                zIndex: 30,
              }}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path
                  d="M4 3L19 11.5L12.5 13.5L9.5 20.5L4 3Z"
                  fill="#FFFFFF"
                  stroke="#0F172A"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </svg>
              {scene.clickLabel && (
                <div
                  style={{
                    marginTop: 2,
                    marginLeft: 14,
                    padding: '3px 8px',
                    borderRadius: 6,
                    background: accent,
                    color: '#fff',
                    fontSize: 10,
                    fontWeight: 900,
                    whiteSpace: 'nowrap',
                    boxShadow: '0 6px 16px rgba(0,0,0,0.45)',
                  }}
                >
                  {scene.clickLabel}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Subtitle & CTA Bar */}
      <div
        style={{
          position: 'absolute',
          left: 24,
          right: 24,
          bottom: 16,
          background: 'rgba(15,23,42,0.92)',
          border: '1px solid rgba(148,163,184,0.28)',
          borderRadius: 14,
          padding: '10px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
          zIndex: 25,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 900, color: '#fff', lineHeight: 1.25 }}>
            {scene.headline}
          </div>
          {scene.subtext && (
            <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 3, lineHeight: 1.35 }}>
              {scene.subtext}
            </div>
          )}
        </div>
        {sceneIdx === totalScenes - 1 && (
          <div
            style={{
              padding: '7px 14px',
              borderRadius: 10,
              background: accent,
              color: '#fff',
              fontSize: 11.5,
              fontWeight: 900,
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            {ctaText}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
}

/** High-converting Affiliate Promo / Reels Scene powered by Remotion spring physics */
function PromoSceneView({
  scene,
  sceneIdx,
  totalScenes,
  brandName,
  accent,
  ctaText,
  durationInFrames,
}: {
  scene: RemotionScene;
  sceneIdx: number;
  totalScenes: number;
  brandName: string;
  accent: string;
  ctaText: string;
  durationInFrames: number;
}) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 110 } });
  const imgSrc = safeProxyUrl(scene.imageUrl);
  const kbScale = interpolate(frame, [0, durationInFrames], [1.03, 1.13]);
  const isLandscape = width > height;

  const palettes = [
    'linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)',
    'linear-gradient(135deg, #111827 0%, #1e293b 100%)',
    'linear-gradient(135deg, #090d1a 0%, #172554 100%)',
    'linear-gradient(135deg, #18181b 0%, #27272a 100%)',
  ];

  return (
    <AbsoluteFill
      style={{
        background: palettes[sceneIdx % palettes.length],
        fontFamily: 'Inter, system-ui, sans-serif',
        padding: isLandscape ? '36px 56px' : '44px 36px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      {imgSrc && (
        <AbsoluteFill style={{ opacity: 0.42, overflow: 'hidden' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imgSrc}
            alt=""
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: `scale(${kbScale})`,
            }}
          />
          <AbsoluteFill
            style={{
              background: 'linear-gradient(180deg, rgba(15,23,42,0.72) 0%, rgba(15,23,42,0.5) 50%, rgba(15,23,42,0.9) 100%)',
            }}
          />
        </AbsoluteFill>
      )}

      {/* Top Brand Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 10 }}>
        <div
          style={{
            padding: '6px 14px',
            borderRadius: 999,
            background: 'rgba(255,255,255,0.14)',
            color: '#fff',
            fontSize: 13,
            fontWeight: 900,
          }}
        >
          {brandName.toUpperCase()}
        </div>
        <div style={{ color: 'rgba(255,255,255,0.78)', fontSize: 13, fontWeight: 800 }}>
          {sceneIdx + 1} / {totalScenes}
        </div>
      </div>

      {/* Center Kinetic Copy */}
      <div
        style={{
          zIndex: 10,
          transform: `translateY(${interpolate(enter, [0, 1], [32, 0])}px)`,
          opacity: enter,
        }}
      >
        <div
          style={{
            display: 'inline-block',
            padding: '5px 14px',
            borderRadius: 999,
            background: accent,
            color: '#fff',
            fontSize: 12,
            fontWeight: 900,
            marginBottom: 14,
          }}
        >
          {(scene.badge || (sceneIdx === totalScenes - 1 ? 'LIMITED OFFER' : `POINT #${sceneIdx + 1}`)).toUpperCase()}
        </div>
        <div
          style={{
            fontSize: isLandscape ? 40 : 38,
            fontWeight: 900,
            color: '#fff',
            lineHeight: 1.15,
            letterSpacing: '-0.02em',
          }}
        >
          {scene.headline}
        </div>
        {scene.subtext && (
          <div
            style={{
              fontSize: isLandscape ? 20 : 21,
              color: 'rgba(226,232,240,0.92)',
              marginTop: 14,
              lineHeight: 1.4,
              fontWeight: 500,
            }}
          >
            {scene.subtext}
          </div>
        )}
      </div>

      {/* Bottom CTA */}
      <div style={{ zIndex: 10, display: 'flex', justifyContent: 'center' }}>
        <div
          style={{
            width: '100%',
            maxWidth: 420,
            textAlign: 'center',
            padding: '13px 20px',
            borderRadius: 14,
            background: sceneIdx === totalScenes - 1 ? accent : 'rgba(255,255,255,0.14)',
            color: '#fff',
            fontSize: 15,
            fontWeight: 900,
          }}
        >
          {ctaText}
        </div>
      </div>
    </AbsoluteFill>
  );
}

export const RemotionVideoComposition: React.FC<{ spec: RemotionVideoSpec }> = ({ spec }) => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const scenes: RemotionScene[] =
    Array.isArray(spec.scenes) && spec.scenes.length > 0
      ? spec.scenes
      : [{ badge: 'HIGHLIGHT', headline: spec.title || 'AI Video', durationSec: 3 }];

  const accent =
    spec.accentColor && /^#[0-9a-fA-F]{6}$/.test(spec.accentColor) ? spec.accentColor : '#EA580C';
  const brandName = (spec.brandName || 'HeyGoodly').trim();
  const ctaText = (spec.ctaText || 'CHECK VERIFIED DEAL →').trim();
  const isTutorial = (spec.videoType || '').toUpperCase() === 'TUTORIAL';

  const durations = scenes.map((s) => Math.max(45, Math.min(900, Math.round((s.durationSec || 3.5) * fps))));
  const totalFrames = durations.reduce((a, b) => a + b, 0);
  const progressPct = totalFrames > 0 ? Math.min(100, (frame / totalFrames) * 100) : 0;

  let offset = 0;

  return (
    <AbsoluteFill style={{ background: '#090d1a' }}>
      {scenes.map((sc, idx) => {
        const dur = durations[idx];
        const from = offset;
        offset += dur;
        return (
          <Sequence key={idx} from={from} durationInFrames={dur}>
            {isTutorial ? (
              <TutorialSceneView
                scene={sc}
                sceneIdx={idx}
                totalScenes={scenes.length}
                brandName={brandName}
                accent={accent}
                ctaText={ctaText}
                durationInFrames={dur}
              />
            ) : (
              <PromoSceneView
                scene={sc}
                sceneIdx={idx}
                totalScenes={scenes.length}
                brandName={brandName}
                accent={accent}
                ctaText={ctaText}
                durationInFrames={dur}
              />
            )}
          </Sequence>
        );
      })}

      {/* Global Top Progress Bar */}
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 5, background: 'rgba(255,255,255,0.16)', zIndex: 40 }}>
        <div style={{ width: `${progressPct}%`, height: '100%', background: accent }} />
      </div>
    </AbsoluteFill>
  );
};
