'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bot,
  Send,
  Plus,
  Trash2,
  Copy,
  Check,
  RotateCcw,
  Settings,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
  MessageSquare,
  Loader2,
  AlertTriangle,
  User,
  Pin,
  PinOff,
  Pencil,
  Square,
  FilePlus2,
  Store as StoreIcon,
  Link2,
  Paperclip,
  Search,
  X,
  Slash,
  Wrench,
  BookOpen,
  BarChart3,
  FileSearch,
  Inbox,
  ArrowUpRight,
  Lightbulb,
  ShieldCheck,
  Coins,
  CheckCircle2,
  Layers,
  ExternalLink,
  PanelRightClose,
  PanelRightOpen,
  Globe,
  Share2,
  ChevronDown,
} from 'lucide-react';
import { apiClient } from '@/lib/api/axios-client';
import { API_ENDPOINTS } from '@/constants/api-endpoints';
import {
  aiService,
  type AiAgentArtifact,
  type AiAgentStep,
  type AiChatSessionSummary,
  type AiEngineStatus,
  type AiModelOption,
  type AiProviderConfigItem,
} from '@/services/aiService';
import storeService from '@/services/storeService';
import AdminSearchableSelect, { type SelectOption } from '@/components/admin/AdminSearchableSelect';
import { VisualCodeCanvas, VisualArtifactExtra } from '@/components/admin/ChatArtifactPreview';
import { useToast } from '@/context/ToastContext';
import { useAdminI18n } from '@/context/AdminI18nContext';
import { ROUTES } from '@/constants/routes';
import { SITE_NAME } from '@/constants/site';
import {
  AI_CHAT_PERSONAS,
  AI_CHAT_STARTER_PROMPTS,
  AI_SLASH_PROMPTS,
  type AiSlashPromptTemplate,
  AI_STORAGE_KEYS,
  AI_USAGE_GUIDE_CAPABILITIES,
  AI_USAGE_GUIDE_STEPS,
  AI_USAGE_GUIDE_TIPS,
} from '@/constants/ai';

interface ChatMsg {
  id: string;
  dbId?: number;
  role: 'user' | 'assistant';
  content: string;
  imageDataUrl?: string;
  model?: string;
  provider?: string;
  latencyMs?: number;
  totalTokens?: number;
  steps?: AiAgentStep[];
  artifacts?: AiAgentArtifact[];
}

interface StoreLite {
  id: number;
  slug: string;
  name: string;
}

/** Convert Markdown reply into clean semantic HTML for 1-click Save as Draft Post */
function markdownToDraftHtml(markdown: string): { title: string; excerpt: string; contentHtml: string } {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  let title = '';
  const bodyLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!title && /^#{1,3}\s+/.test(trimmed)) {
      title = trimmed.replace(/^#{1,3}\s+/, '').replace(/\*\*/g, '').trim();
      continue;
    }
    bodyLines.push(lines[i]);
  }
  if (!title) {
    const firstNonEmpty = lines.find((l) => l.trim().length > 0)?.trim() || 'AI Draft Article';
    title = firstNonEmpty.replace(/\*\*/g, '').slice(0, 110);
  }

  const inlineFmt = (str: string) =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');

  const htmlParts: string[] = [];
  let inList: 'ul' | 'ol' | null = null;
  const closeList = () => {
    if (inList) {
      htmlParts.push(`</${inList}>`);
      inList = null;
    }
  };

  for (let i = 0; i < bodyLines.length; i++) {
    const t = bodyLines[i].trim();
    const next = i + 1 < bodyLines.length ? bodyLines[i + 1].trim() : '';

    // Markdown table -> semantic HTML table
    if (t.startsWith('|') && t.endsWith('|') && /^\|[\s:|-]+\|$/.test(next)) {
      closeList();
      const parseCells = (row: string) => row.slice(1, -1).split('|').map((c) => inlineFmt(c.trim()));
      const headers = parseCells(t);
      const rows: string[][] = [];
      i += 2;
      while (i < bodyLines.length && bodyLines[i].trim().startsWith('|') && bodyLines[i].trim().endsWith('|')) {
        rows.push(parseCells(bodyLines[i].trim()));
        i++;
      }
      i--;
      const thead = `<thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>`;
      htmlParts.push(`<table>${thead}${tbody}</table>`);
      continue;
    }

    if (!t) {
      closeList();
      continue;
    }
    if (/^###\s+/.test(t)) {
      closeList();
      htmlParts.push(`<h3>${inlineFmt(t.replace(/^###\s+/, ''))}</h3>`);
    } else if (/^##\s+/.test(t) || /^#\s+/.test(t)) {
      closeList();
      htmlParts.push(`<h2>${inlineFmt(t.replace(/^#{1,2}\s+/, ''))}</h2>`);
    } else if (/^[-*•]\s+/.test(t)) {
      if (inList !== 'ul') {
        closeList();
        htmlParts.push('<ul>');
        inList = 'ul';
      }
      htmlParts.push(`<li>${inlineFmt(t.replace(/^[-*•]\s+/, ''))}</li>`);
    } else if (/^\d+\.\s+/.test(t)) {
      if (inList !== 'ol') {
        closeList();
        htmlParts.push('<ol>');
        inList = 'ol';
      }
      htmlParts.push(`<li>${inlineFmt(t.replace(/^\d+\.\s+/, ''))}</li>`);
    } else {
      closeList();
      htmlParts.push(`<p>${inlineFmt(t)}</p>`);
    }
  }
  closeList();

  const contentHtml = htmlParts.join('\n');
  const plainText = contentHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const excerpt = plainText.length > 200 ? `${plainText.slice(0, 197)}...` : plainText;
  return { title, excerpt, contentHtml };
}

/** Lightweight safe Markdown block renderer */
function MarkdownMessage({ content }: { content: string }) {
  const [copiedCodeIdx, setCopiedCodeIdx] = useState<number | null>(null);

  const segments = useMemo(() => {
    const parts: Array<{ type: 'text' | 'code'; lang?: string; body: string }> = [];
    const regex = /```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(content)) !== null) {
      if (match.index > lastIndex) {
        parts.push({ type: 'text', body: content.slice(lastIndex, match.index) });
      }
      parts.push({ type: 'code', lang: match[1] || 'text', body: match[2].replace(/\n$/, '') });
      lastIndex = regex.lastIndex;
    }
    if (lastIndex < content.length) {
      parts.push({ type: 'text', body: content.slice(lastIndex) });
    }
    return parts;
  }, [content]);

  const isImageUrl = (url: string) =>
    /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(url) || url.startsWith('/media/') || url.startsWith('data:image/');

  const isClickableInternalPath = (str: string) =>
    /^\/(admin|stores|posts|r|go|out)(\/[A-Za-z0-9._~:/?#[\]@!$&'()*+,;=%-]*)?$/.test(str);

  const renderInline = (line: string) => {
    const tokens = line.split(
      /(!\[[^\]]*\]\([^)]+\)|\[[^\]]+\]\([^)]+\)|`[^`]+`|\*\*[^*]+\*\*|https?:\/\/[^\s)<>]+|(?<![A-Za-z0-9_])\/(?:admin|stores|posts|r|go|out)(?:\/[A-Za-z0-9._~/?#=&%-]*)?)/g
    );
    return tokens.map((tok, i) => {
      if (!tok) return null;

      // 1. Markdown image: ![alt](src)
      const imgMatch = tok.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
      if (imgMatch) {
        const [, alt, src] = imgMatch;
        return (
          <a
            key={i}
            href={src}
            target="_blank"
            rel="noopener noreferrer"
            className="block my-2 max-w-md rounded-xl overflow-hidden border border-slate-200 bg-white shadow-2xs hover:border-indigo-300 transition"
          >
            <img src={src} alt={alt || 'Preview'} className="w-full max-h-72 object-contain bg-slate-50" />
            {alt && <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-500 border-t border-slate-100">{alt}</div>}
          </a>
        );
      }

      // 2. Markdown link: [label](href)
      const linkMatch = tok.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch) {
        const [, label, href] = linkMatch;
        if (isImageUrl(href)) {
          return (
            <a
              key={i}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="block my-2 max-w-md rounded-xl overflow-hidden border border-slate-200 bg-white shadow-2xs hover:border-indigo-300 transition"
            >
              <img src={href} alt={label} className="w-full max-h-72 object-contain bg-slate-50" />
              <div className="px-3 py-1.5 text-[11px] font-bold text-indigo-600 border-t border-slate-100 flex items-center justify-between gap-2">
                <span className="truncate">{label}</span>
                <ArrowUpRight size={11} className="shrink-0" />
              </div>
            </a>
          );
        }
        const isInternal = href.startsWith('/');
        if (isInternal) {
          return (
            <Link
              key={i}
              href={href}
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 mx-0.5 rounded-md bg-indigo-50 border border-indigo-200 font-bold text-indigo-700 hover:bg-indigo-100 transition text-[12px]"
            >
              <span>{label}</span>
              <ArrowUpRight size={11} />
            </Link>
          );
        }
        return (
          <a
            key={i}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 font-bold text-indigo-600 underline hover:text-indigo-800 transition"
          >
            <span>{label}</span>
            <ArrowUpRight size={11} />
          </a>
        );
      }

      // 3. Inline code — auto-turn `/admin/...`, `/stores/...`, `https://...` into clickable links!
      if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
        const inner = tok.slice(1, -1).trim();
        if (isClickableInternalPath(inner)) {
          return (
            <Link
              key={i}
              href={inner}
              className="inline-flex items-center gap-1 px-2 py-0.5 mx-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 font-mono text-[11.5px] font-bold transition"
            >
              <span>{inner}</span>
              <ArrowUpRight size={11} />
            </Link>
          );
        }
        if (/^https?:\/\/\S+$/.test(inner)) {
          return (
            <a
              key={i}
              href={inner}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2 py-0.5 mx-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 font-mono text-[11.5px] font-bold transition break-all"
            >
              <span>{inner}</span>
              <ArrowUpRight size={11} className="shrink-0" />
            </a>
          );
        }
        return (
          <code
            key={i}
            className="px-1.5 py-0.5 mx-0.5 rounded-md bg-slate-100 text-indigo-700 font-mono text-[12px]"
          >
            {inner}
          </code>
        );
      }

      // 4. Bare external URL (auto-render image if image URL, else clickable link)
      if (/^https?:\/\//.test(tok)) {
        const cleanUrl = tok.replace(/[.,;:!?]+$/, '');
        const trailing = tok.slice(cleanUrl.length);
        if (isImageUrl(cleanUrl)) {
          return (
            <span key={i}>
              <a
                href={cleanUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block my-2 max-w-md rounded-xl overflow-hidden border border-slate-200 bg-white shadow-2xs hover:border-indigo-300 transition"
              >
                <img src={cleanUrl} alt="Image" className="w-full max-h-72 object-contain bg-slate-50" />
              </a>
              {trailing}
            </span>
          );
        }
        return (
          <span key={i}>
            <a
              href={cleanUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-semibold text-indigo-600 underline hover:text-indigo-800 break-all transition"
            >
              <span>{cleanUrl}</span>
              <ArrowUpRight size={11} className="shrink-0" />
            </a>
            {trailing}
          </span>
        );
      }

      // 5. Bare internal CMS path (/admin/..., /stores/..., /r/...)
      if (isClickableInternalPath(tok)) {
        const cleanPath = tok.replace(/[.,;:!?]+$/, '');
        const trailing = tok.slice(cleanPath.length);
        return (
          <span key={i}>
            <Link
              href={cleanPath}
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 mx-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 font-mono text-[11.5px] font-bold transition"
            >
              <span>{cleanPath}</span>
              <ArrowUpRight size={11} />
            </Link>
            {trailing}
          </span>
        );
      }

      // 6. Bold text
      if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
        return (
          <strong key={i} className="font-bold text-slate-900">
            {tok.slice(2, -2)}
          </strong>
        );
      }
      return <span key={i}>{tok}</span>;
    });
  };

  return (
    <div className="space-y-2 text-[13.5px] leading-relaxed text-slate-800 break-words">
      {segments.map((seg, idx) => {
        if (seg.type === 'code') {
          const lowerLang = (seg.lang || '').toLowerCase();
          const trimmedBody = (seg.body || '').trim();
          if (
            lowerLang === 'video-canvas' ||
            lowerLang === 'videocanvas' ||
            lowerLang === 'svg' ||
            trimmedBody.startsWith('<svg') ||
            lowerLang === 'html' ||
            trimmedBody.startsWith('<!doctype html') ||
            trimmedBody.startsWith('<html')
          ) {
            return <VisualCodeCanvas key={idx} lang={seg.lang || 'svg'} body={seg.body} />;
          }
          return (
            <div key={idx} className="rounded-xl overflow-hidden border border-slate-200 bg-slate-950 text-slate-100 my-2">
              <div className="flex items-center justify-between px-3 py-1.5 bg-slate-900 border-b border-slate-800 text-[11px] font-mono text-slate-400">
                <span>{seg.lang}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(seg.body);
                    setCopiedCodeIdx(idx);
                    setTimeout(() => setCopiedCodeIdx(null), 1500);
                  }}
                  className="inline-flex items-center gap-1 hover:text-white transition cursor-pointer"
                >
                  {copiedCodeIdx === idx ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                  <span>{copiedCodeIdx === idx ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="p-3.5 overflow-x-auto text-xs font-mono leading-relaxed">
                <code>{seg.body}</code>
              </pre>
            </div>
          );
        }

        const lines = seg.body.split('\n');
        const blocks: Array<{ type: 'table'; rows: string[][] } | { type: 'line'; text: string }> = [];
        let i = 0;
        while (i < lines.length) {
          const cur = lines[i].trim();
          const next = i + 1 < lines.length ? lines[i + 1].trim() : '';
          if (cur.startsWith('|') && cur.endsWith('|') && /^\|[\s:|-]+\|$/.test(next)) {
            const rows: string[][] = [];
            const parseRow = (r: string) =>
              r
                .slice(1, -1)
                .split('|')
                .map((c) => c.trim());
            rows.push(parseRow(cur));
            i += 2; // skip separator
            while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
              rows.push(parseRow(lines[i].trim()));
              i++;
            }
            blocks.push({ type: 'table', rows });
          } else {
            blocks.push({ type: 'line', text: lines[i] });
            i++;
          }
        }

        return (
          <div key={idx} className="space-y-1.5">
            {blocks.map((block, lineIdx) => {
              if (block.type === 'table') {
                const [header, ...bodyRows] = block.rows;
                return (
                  <div key={lineIdx} className="my-2 overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100/80 border-b border-slate-200">
                          {header.map((cell, ci) => (
                            <th key={ci} className="px-3 py-2 font-black text-slate-700 whitespace-nowrap">
                              {renderInline(cell)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {bodyRows.map((row, ri) => (
                          <tr key={ri} className="hover:bg-slate-50/70">
                            {row.map((cell, ci) => (
                              <td key={ci} className="px-3 py-2 text-slate-700 align-top">
                                {renderInline(cell)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              }
              const line = block.text;
              const trimmed = line.trim();
              if (!trimmed) return <div key={lineIdx} className="h-1" />;
              if (trimmed.startsWith('### ')) {
                return (
                  <h4 key={lineIdx} className="text-sm font-black text-slate-900 pt-2">
                    {renderInline(trimmed.slice(4))}
                  </h4>
                );
              }
              if (trimmed.startsWith('## ')) {
                return (
                  <h3 key={lineIdx} className="text-[15px] font-black text-slate-900 pt-2.5">
                    {renderInline(trimmed.slice(3))}
                  </h3>
                );
              }
              if (trimmed.startsWith('# ')) {
                return (
                  <h2 key={lineIdx} className="text-base font-black text-slate-900 pt-2.5">
                    {renderInline(trimmed.slice(2))}
                  </h2>
                );
              }
              if (/^[-*•]\s+/.test(trimmed)) {
                return (
                  <div key={lineIdx} className="flex items-start gap-2 pl-1">
                    <span className="text-brand-primary font-black mt-0.5">•</span>
                    <div className="flex-1">{renderInline(trimmed.replace(/^[-*•]\s+/, ''))}</div>
                  </div>
                );
              }
              if (/^\d+\.\s+/.test(trimmed)) {
                const numMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
                if (numMatch) {
                  return (
                    <div key={lineIdx} className="flex items-start gap-2 pl-1">
                      <span className="text-slate-500 font-bold text-xs mt-0.5 min-w-[18px]">{numMatch[1]}</span>
                      <div className="flex-1">{renderInline(numMatch[2])}</div>
                    </div>
                  );
                }
              }
              return <p key={lineIdx}>{renderInline(line)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}

export default function AdminAiChatPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { t, locale } = useAdminI18n();
  const isVi = locale === 'vi';

  // Sessions & messages
  const [sessions, setSessions] = useState<AiChatSessionSummary[]>([]);
  const [sessionSearch, setSessionSearch] = useState<string>('');
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [renamingSessionId, setRenamingSessionId] = useState<number | null>(null);
  const [renameText, setRenameText] = useState<string>('');
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [loadingMessages, setLoadingMessages] = useState<boolean>(false);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);

  // Composer & streaming
  const [input, setInput] = useState<string>('');
  const [selectedSlashCmd, setSelectedSlashCmd] = useState<AiSlashPromptTemplate | null>(null);
  const [slashPopupOpen, setSlashPopupOpen] = useState<boolean>(false);
  const [slashSearch, setSlashSearch] = useState<string>('');
  const [sending, setSending] = useState<boolean>(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editDraftText, setEditDraftText] = useState<string>('');
  const abortControllerRef = useRef<AbortController | null>(null);

  // Model / Config / Persona (Managed centrally by Core Hub Credit Wallet)
  const [status, setStatus] = useState<AiEngineStatus | null>(null);
  const [quota, setQuota] = useState<{ totalRemainingCredits?: number; planCode?: string } | null>(null);
  const [savedConfigs, setSavedConfigs] = useState<AiProviderConfigItem[]>([]);
  const [selectedConfigId, setSelectedConfigId] = useState<string>('');
  const [liveModels, setLiveModels] = useState<AiModelOption[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>('auto');
  const [selectedPersona, setSelectedPersona] = useState<string>('general');
  const [personaMenuOpen, setPersonaMenuOpen] = useState<boolean>(false);
  const [workspaceTab, setWorkspaceTab] = useState<'chat' | 'cowork'>('chat');
  const [replyLanguage, setReplyLanguage] = useState<'auto' | 'vi' | 'en'>('auto');
  const [webSearchEnabled, setWebSearchEnabled] = useState<boolean>(false);
  const [enableTools, setEnableTools] = useState<boolean>(false);
  const [contextMenuOpen, setContextMenuOpen] = useState<boolean>(false);
  const [carriedContextPrompt, setCarriedContextPrompt] = useState<string>('');
  const [carriedContextTitle, setCarriedContextTitle] = useState<string>('');
  const [coworkArtifacts, setCoworkArtifacts] = useState<AiAgentArtifact[]>([]);
  const [artifactsPanelOpen, setArtifactsPanelOpen] = useState<boolean>(false);
  const [showGuideModal, setShowGuideModal] = useState<boolean>(false);
  const [showCreatePostModal, setShowCreatePostModal] = useState<boolean>(false);
  const [createMode, setCreateMode] = useState<'review' | 'news'>('review');
  const [createStoreSlug, setCreateStoreSlug] = useState<string>('');
  const [createTopic, setCreateTopic] = useState<string>('');
  const [createSourceUrl, setCreateSourceUrl] = useState<string>('');
  const [createLanguage, setCreateLanguage] = useState<string>('Vietnamese');
  const [createWordCount, setCreateWordCount] = useState<number>(1100);
  const [creatingPost, setCreatingPost] = useState<boolean>(false);
  const [loadingModels, setLoadingModels] = useState<boolean>(false);

  // Context attachments (@Store, URL, File / Image)
  const [stores, setStores] = useState<StoreLite[]>([]);
  const [showStorePicker, setShowStorePicker] = useState<boolean>(false);
  const [attachedStoreSlug, setAttachedStoreSlug] = useState<string>('');
  const [showUrlInput, setShowUrlInput] = useState<boolean>(false);
  const [attachedUrl, setAttachedUrl] = useState<string>('');
  const [attachedFileName, setAttachedFileName] = useState<string>('');
  const [attachedFileText, setAttachedFileText] = useState<string>('');
  const [attachedImageDataUrl, setAttachedImageDataUrl] = useState<string>('');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchModelsForConfig = async (configIdStr: string) => {
    setLoadingModels(true);
    try {
      const list = await aiService.listModels({
        configId: configIdStr ? Number(configIdStr) : undefined,
      });
      setLiveModels(list);
    } catch {
      setLiveModels([]);
    } finally {
      setLoadingModels(false);
    }
  };

  const refreshQuota = () => {
    apiClient
      .get(API_ENDPOINTS.ADMIN.AI_BILLING_QUOTA)
      .then((res) => {
        if (res.data?.data) setQuota(res.data.data);
      })
      .catch(() => {});
  };

  useEffect(() => {
    aiService.getStatus().then((st) => setStatus(st)).catch(() => {});
    refreshQuota();
    if (false) {
      aiService.listConfigs().then((list) => {
        setSavedConfigs(list);
        fetchModelsForConfig('');
      });
    }
    aiService.listChatSessions().then((list) => {
      setSessions(list);
      if (typeof window !== 'undefined' && list.length > 0) {
        const lastId = Number(window.sessionStorage.getItem(AI_STORAGE_KEYS.ACTIVE_SESSION_ID) || '0');
        const target = list.find((s) => s.id === lastId);
        if (target) handleOpenSession(target);
      }
    }).catch(() => {});
    storeService.getAdminStores({ page: 0, size: 100 }).then((res: any) => {
      const items = res?.content || res?.data?.content || [];
      setStores(items.map((s: any) => ({ id: Number(s.id), slug: s.slug, name: s.name })));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  const filteredSessions = useMemo(() => {
    const q = sessionSearch.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        (s.model || '').toLowerCase().includes(q)
    );
  }, [sessions, sessionSearch]);

  const normalizeSearchText = (str: string) =>
    str
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  const slashMatches = useMemo(() => {
    const typingSlash = input.startsWith('/') && !input.includes(' ');
    if (!typingSlash && !slashPopupOpen) return [];
    const rawQuery = typingSlash ? input.slice(1).trim() : slashSearch.trim();
    if (!rawQuery) return AI_SLASH_PROMPTS;
    const q = normalizeSearchText(rawQuery);
    return AI_SLASH_PROMPTS.filter((p) => {
      const haystack = normalizeSearchText(
        `${p.command} ${p.label} ${t(p.label)} ${p.desc} ${t(p.desc)}`
      );
      return haystack.includes(q);
    });
  }, [input, slashPopupOpen, slashSearch, t]);

  const isCmsSlashCommand = (cmd: string) =>
    [
      '/image',
      '/health-score',
      '/revenue-gaps',
      '/store-audit',
      '/create-review',
      '/audit-seo',
      '/clean-coupons',
      '/social-post',
      '/analytics',
      '/inquiries',
      '/auto-drafts',
      '/add-offer',
    ].includes(cmd);

  const sessionTotalTokens = useMemo(
    () => messages.reduce((sum, m) => sum + (m.totalTokens || 0), 0),
    [messages]
  );

  const handleSelectConfig = (nextConfigId: string) => {
    setSelectedConfigId(nextConfigId);
    const matched = savedConfigs.find((c) => String(c.id) === nextConfigId);
    setSelectedModel(matched?.model || '');
    fetchModelsForConfig(nextConfigId);
  };

  const handleSelectPersona = async (nextPersona: string) => {
    setSelectedPersona(nextPersona);
    if (activeSessionId) {
      try {
        await aiService.updateChatSession(activeSessionId, { persona: nextPersona });
        setSessions((prev) =>
          prev.map((s) => (s.id === activeSessionId ? { ...s, persona: nextPersona } : s))
        );
      } catch {
        // non-blocking
      }
    }
  };

  const handleOpenSession = async (session: AiChatSessionSummary) => {
    setActiveSessionId(session.id);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(AI_STORAGE_KEYS.ACTIVE_SESSION_ID, String(session.id));
    }
    if (session.configId) {
      setSelectedConfigId(String(session.configId));
      fetchModelsForConfig(String(session.configId));
    }
    if (session.model) setSelectedModel(session.model);
    setSelectedPersona(session.persona || 'general');
    setLoadingMessages(true);
    try {
      const rows = await aiService.getChatSessionMessages(session.id);
      setMessages(
        rows.map((r) => ({
          id: `db-${r.id}`,
          dbId: r.id,
          role: r.role,
          content: r.content,
          provider: r.provider,
          model: r.model,
          latencyMs: r.latencyMs,
          totalTokens: r.totalTokens,
        }))
      );
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleNewChat = () => {
    abortControllerRef.current?.abort();
    setActiveSessionId(null);
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(AI_STORAGE_KEYS.ACTIVE_SESSION_ID);
    }
    setMessages([]);
    setInput('');
    setAttachedStoreSlug('');
    setAttachedUrl('');
    setAttachedFileName('');
    setAttachedFileText('');
    setAttachedImageDataUrl('');
    setCarriedContextPrompt('');
    setCarriedContextTitle('');
    setContextMenuOpen(false);
    textareaRef.current?.focus();
  };

  const handleContinueWithContext = () => {
    if (messages.length === 0) {
      handleNewChat();
      return;
    }
    abortControllerRef.current?.abort();
    const currentSession = sessions.find((s) => s.id === activeSessionId);
    const prevTitle = currentSession?.title || (activeSessionId ? `Session #${activeSessionId}` : 'Previous Chat');
    const recentSlice = messages.slice(-6);
    const summaryLines = recentSlice.map((m) => {
      const clean = m.content.replace(/!\[[^\]]*\]\([^)]+\)/g, '[image]').replace(/\s+/g, ' ').trim();
      const short = clean.length > 260 ? `${clean.slice(0, 257)}...` : clean;
      return `${m.role === 'user' ? 'User' : 'Assistant'}: ${short}`;
    });
    const handoff =
      `[NGỮ CẢNH KẾ THỪA TỪ PHIÊN TRƯỚC "${prevTitle}"]\n` +
      `Hãy tiếp tục hỗ trợ người dùng liền mạch dựa trên tóm tắt trao đổi gần nhất sau:\n` +
      summaryLines.join('\n');

    setActiveSessionId(null);
    setMessages([]);
    setCarriedContextPrompt(handoff);
    setCarriedContextTitle(prevTitle);
    setContextMenuOpen(false);
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(AI_STORAGE_KEYS.ACTIVE_SESSION_ID);
    }
    toast.success(
      isVi
        ? `Đã mở phiên mới và giữ nguyên ngữ cảnh từ "${prevTitle}"!`
        : `Started new chat carrying context from "${prevTitle}"!`
    );
    textareaRef.current?.focus();
  };

  const handleTogglePin = async (session: AiChatSessionSummary, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await aiService.updateChatSession(session.id, { isPinned: !session.isPinned });
      const updated = await aiService.listChatSessions();
      setSessions(updated);
    } catch {
      toast.error('Failed to update pin status.');
    }
  };

  const handleStartRename = (session: AiChatSessionSummary, e: React.MouseEvent) => {
    e.stopPropagation();
    setRenamingSessionId(session.id);
    setRenameText(session.title);
  };

  const handleSaveRename = async (sessionId: number) => {
    const clean = renameText.trim();
    setRenamingSessionId(null);
    if (!clean) return;
    try {
      await aiService.updateChatSession(sessionId, { title: clean });
      setSessions((prev) => prev.map((s) => (s.id === sessionId ? { ...s, title: clean } : s)));
    } catch {
      toast.error('Failed to rename chat.');
    }
  };

  const handleDeleteSession = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await aiService.deleteChatSession(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (activeSessionId === id) handleNewChat();
      toast.success(t('Chat deleted.'));
    } catch {
      toast.error(t('Failed to delete chat.'));
    }
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      toast.error('File must be smaller than 4MB.');
      return;
    }
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => {
        setAttachedImageDataUrl(String(reader.result || ''));
        setAttachedFileName(file.name);
        setAttachedFileText('');
      };
      reader.readAsDataURL(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        setAttachedFileText(String(reader.result || ''));
        setAttachedFileName(file.name);
        setAttachedImageDataUrl('');
      };
      reader.readAsText(file);
    }
  };

  const handleStopStreaming = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setSending(false);
      toast.info(t('Generation stopped.'));
    }
  };

  const runStreamedTurn = async (
    nextMessages: ChatMsg[],
    options: {
      latestPrompt: string;
      regenerate?: boolean;
      editFromMessageId?: number;
      storeSlug?: string;
      sourceUrl?: string;
      attachmentName?: string;
      attachmentText?: string;
      imageDataUrl?: string;
      modeOverride?: 'chat' | 'cowork';
      webSearchOverride?: boolean;
      displayMessage?: string;
    }
  ) => {
    setSending(true);
    const streamMsgId = `stream-${Date.now()}`;
    const placeholderAssistant: ChatMsg = {
      id: streamMsgId,
      role: 'assistant',
      content: '',
      model: selectedModel || undefined,
    };
    setMessages([...nextMessages, placeholderAssistant]);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      await aiService.streamChat(
        {
          sessionId: activeSessionId ?? undefined,
          message: options.latestPrompt,
          messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
          configId: selectedConfigId ? Number(selectedConfigId) : undefined,
          model: selectedModel.trim() || undefined,
          persona: selectedPersona,
          systemPrompt: !activeSessionId && carriedContextPrompt ? carriedContextPrompt : undefined,
          storeSlug: options.storeSlug || undefined,
          sourceUrl: options.sourceUrl || undefined,
          attachmentName: options.attachmentName || undefined,
          attachmentText: options.attachmentText || undefined,
          imageDataUrl: options.imageDataUrl || undefined,
          editFromMessageId: options.editFromMessageId,
          regenerate: options.regenerate,
          enableTools: (options.modeOverride ?? workspaceTab) === 'cowork',
          enableWebSearch: options.webSearchOverride ?? webSearchEnabled,
          mode: options.modeOverride ?? workspaceTab,
          replyLanguage,
          displayMessage: options.displayMessage,
        },
        {
          signal: controller.signal,
          onChunk: (delta) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === streamMsgId ? { ...m, content: m.content + delta } : m
              )
            );
          },
          onDone: (res) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === streamMsgId
                  ? {
                      ...m,
                      id: res.assistantMessageId ? `db-${res.assistantMessageId}` : streamMsgId,
                      dbId: res.assistantMessageId,
                      content: res.reply || m.content,
                      model: res.model,
                      provider: res.provider,
                      latencyMs: res.latencyMs,
                      totalTokens: res.creditsCharged ?? res.totalTokens,
                      steps: Array.isArray(res.steps) ? res.steps : undefined,
                      artifacts: Array.isArray(res.artifacts) ? res.artifacts : undefined,
                    }
                  : m
              )
            );
            if (Array.isArray(res.artifacts) && res.artifacts.length > 0) {
              setCoworkArtifacts((prev) => {
                const map = new Map<string, AiAgentArtifact>();
                for (const item of [...res.artifacts!, ...prev]) {
                  map.set(`${item.type}-${item.id}`, item);
                }
                return Array.from(map.values()).slice(0, 20);
              });
              setArtifactsPanelOpen(true);
            }
            if (res.sessionId) {
              setActiveSessionId(res.sessionId);
              if (carriedContextPrompt) {
                setCarriedContextPrompt('');
                setCarriedContextTitle('');
              }
              if (typeof window !== 'undefined') {
                window.sessionStorage.setItem(AI_STORAGE_KEYS.ACTIVE_SESSION_ID, String(res.sessionId));
              }
              aiService.listChatSessions().then((list) => setSessions(list)).catch(() => {});
            }
          },
          onError: (errMsg) => {
            toast.error(errMsg);
            setMessages((prev) => prev.filter((m) => m.id !== streamMsgId || m.content.trim().length > 0));
          },
        }
      );
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        const msg = err?.message || 'AI request failed.';
        toast.error(msg);
        setMessages((prev) => prev.filter((m) => m.id !== streamMsgId || m.content.trim().length > 0));
      }
    } finally {
      abortControllerRef.current = null;
      setSending(false);
      refreshQuota();
    }
  };

  const handleSend = async (promptOverride?: string) => {
    const rawInput = (promptOverride ?? input).trim();
    const activeSlash = promptOverride ? null : selectedSlashCmd;
    const text = activeSlash
      ? rawInput
        ? `${activeSlash.command} ${rawInput}`
        : activeSlash.command
      : rawInput;
    if (!text || sending) return;

    const storeSlug = attachedStoreSlug;
    const sourceUrl = attachedUrl.trim();
    const fileName = attachedFileName;
    const fileText = attachedFileText;
    const imgUrl = attachedImageDataUrl;

    // Expand slash commands silently under the hood while keeping the clean /command on screen
    const matchedSlash =
      activeSlash ||
      AI_SLASH_PROMPTS.find((p) => text === p.command || text.startsWith(`${p.command} `));
    let effectiveMode: 'chat' | 'cowork' = workspaceTab;
    let effectiveWebSearch = webSearchEnabled;
    let promptForAi = text;
    if (matchedSlash) {
      const extraArgs = text.slice(matchedSlash.command.length).trim();
      promptForAi = extraArgs ? `${matchedSlash.template} ${extraArgs}` : matchedSlash.template;
      if (matchedSlash.command === '/search' || matchedSlash.command === '/image') {
        effectiveWebSearch = true;
        setWebSearchEnabled(true);
      }
      if (isCmsSlashCommand(matchedSlash.command) && workspaceTab !== 'cowork') {
        effectiveMode = 'cowork';
        setWorkspaceTab('cowork');
        setEnableTools(true);
      }
    }
    if (storeSlug) {
      promptForAi += `\n[Store: @${storeSlug}]`;
    }

    let displayContent = text;
    if (storeSlug) displayContent += `\n[Store: @${storeSlug}]`;
    if (sourceUrl) displayContent += `\n[URL: ${sourceUrl}]`;
    if (fileName) displayContent += `\n[File: ${fileName}]`;

    const userMsg: ChatMsg = {
      id: `msg-${Date.now()}-u`,
      role: 'user',
      content: displayContent,
      imageDataUrl: imgUrl || undefined,
    };

    const nextMessages = [...messages, userMsg];
    if (!promptOverride) {
      setInput('');
      setSelectedSlashCmd(null);
    }
    setAttachedUrl('');
    setShowUrlInput(false);
    setAttachedFileName('');
    setAttachedFileText('');
    setAttachedImageDataUrl('');

    await runStreamedTurn(nextMessages, {
      latestPrompt: promptForAi,
      storeSlug,
      sourceUrl,
      attachmentName: fileName,
      attachmentText: fileText,
      imageDataUrl: imgUrl,
      modeOverride: effectiveMode,
      webSearchOverride: effectiveWebSearch,
      displayMessage: text,
    });
  };

  const handleRegenerate = async () => {
    if (sending || messages.length === 0) return;
    const nextMsgs = [...messages];
    if (nextMsgs[nextMsgs.length - 1].role === 'assistant') nextMsgs.pop();
    const lastUser = [...nextMsgs].reverse().find((m) => m.role === 'user');
    if (!lastUser) return;
    await runStreamedTurn(nextMsgs, { latestPrompt: lastUser.content, regenerate: true });
  };

  const handleSubmitEditResend = async (msgIndex: number, targetMsg: ChatMsg) => {
    const clean = editDraftText.trim();
    if (!clean || sending) return;
    setEditingMsgId(null);
    const prior = messages.slice(0, msgIndex);
    const updatedUser: ChatMsg = { id: `msg-${Date.now()}-u`, role: 'user', content: clean };
    await runStreamedTurn([...prior, updatedUser], {
      latestPrompt: clean,
      editFromMessageId: targetMsg.dbId,
    });
  };

  const handleGenerateAndReviewPost = async () => {
    if (creatingPost) return;
    if (createMode === 'review' && !createStoreSlug && !createTopic.trim()) {
      toast.error(t('Please select a Store or enter a topic first.'));
      return;
    }
    if (createMode === 'news' && !createTopic.trim() && !createSourceUrl.trim()) {
      toast.error(t('Please enter a topic or reference URL first.'));
      return;
    }
    setCreatingPost(true);
    try {
      const generated = await aiService.generatePost({
        mode: createMode,
        storeSlug: createMode === 'review' ? createStoreSlug || undefined : undefined,
        sourceUrl: createSourceUrl.trim() || undefined,
        topic: createTopic.trim() || undefined,
        language: createLanguage,
        configId: selectedConfigId ? Number(selectedConfigId) : undefined,
        model: selectedModel.trim() || undefined,
        wordCount: createWordCount,
      });
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem(
          AI_STORAGE_KEYS.DRAFT_IMPORT,
          JSON.stringify({
            title: generated.title,
            slug: generated.slug,
            excerpt: generated.excerpt,
            contentHtml: generated.contentHtml,
            imageUrl: generated.imageUrl || '',
            categoryId: generated.categoryId,
            categoryName: generated.categoryName || '',
            rating: generated.rating || '',
            ctaText: generated.ctaText || '',
            brandDescription: generated.brandDescription || '',
            storeSlug: generated.storeSlug || createStoreSlug || '',
            storeName: generated.storeName || stores.find((s) => s.slug === createStoreSlug)?.name || '',
            tags: generated.tags || [],
            readTime: generated.readTime || '5 min read',
          })
        );
      }
      setShowCreatePostModal(false);
      toast.success(t('Article generated! Opening Post Editor for your review...'));
      router.push(`${ROUTES.ADMIN.POST_CREATE}?fromAiChat=1`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || t('Failed to generate article.'));
    } finally {
      setCreatingPost(false);
    }
  };

  const handleDraftPostInChat = () => {
    const storeObj = stores.find((s) => s.slug === createStoreSlug);
    if (createMode === 'review' && !createStoreSlug && !createTopic.trim()) {
      toast.error(t('Please select a Store or enter a topic first.'));
      return;
    }
    if (createMode === 'news' && !createTopic.trim() && !createSourceUrl.trim()) {
      toast.error(t('Please enter a topic or reference URL first.'));
      return;
    }
    if (createMode === 'review' && createStoreSlug) {
      setAttachedStoreSlug(createStoreSlug);
    }
    if (createSourceUrl.trim()) {
      setAttachedUrl(createSourceUrl.trim());
    }
    const langLabel = createLanguage === 'Vietnamese' ? 'tiếng Việt' : 'English';
    const prompt =
      createMode === 'review'
        ? `Viết 1 bài review chuẩn SEO khoảng ${createWordCount} từ bằng ${langLabel}${storeObj ? ` cho thương hiệu ${storeObj.name}` : ''}${createTopic.trim() ? ` với trọng tâm: ${createTopic.trim()}` : ''}. Bắt buộc có tiêu đề hấp dẫn, tóm tắt đánh giá, bảng Ưu & Nhược điểm, hướng dẫn chọn mua và 5 câu hỏi FAQ.`
        : `Viết 1 bài tin tức/blog chuẩn SEO khoảng ${createWordCount} từ bằng ${langLabel}${createTopic.trim() ? ` về chủ đề: ${createTopic.trim()}` : ''}. Có mở bài súc tích, mục Điểm nổi bật (Key Takeaways), phân tích chi tiết và kết luận cho người mua.`;
    setShowCreatePostModal(false);
    handleSend(prompt);
  };

  const handleSaveAsDraftPost = (msg: ChatMsg) => {
    const parsed = markdownToDraftHtml(msg.content);
    const matchedStore = stores.find((s) => s.slug === attachedStoreSlug);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(
        AI_STORAGE_KEYS.DRAFT_IMPORT,
        JSON.stringify({
          title: parsed.title,
          excerpt: parsed.excerpt,
          contentHtml: parsed.contentHtml,
          storeId: matchedStore ? String(matchedStore.id) : '',
          storeSlug: matchedStore?.slug || '',
          storeName: matchedStore?.name || '',
        })
      );
    }
    toast.success(t('Draft imported to Post Editor!'));
    router.push(`${ROUTES.ADMIN.POST_CREATE}?fromAiChat=1`);
  };

  const handleCopy = (msg: ChatMsg) => {
    navigator.clipboard?.writeText(msg.content);
    setCopiedMsgId(msg.id);
    toast.success(t('Copied response!'));
    setTimeout(() => setCopiedMsgId(null), 1500);
  };

  const activeCfg = savedConfigs.find((c) => String(c.id) === selectedConfigId) || null;
  const activeModelDisplay = selectedModel || activeCfg?.model || status?.model || 'Default';
  const activeProviderDisplay = activeCfg?.provider || status?.provider || 'spring-ai';

  return (
    <div className="-m-4 sm:-m-6 lg:-m-8 h-[calc(100dvh-4rem)] flex bg-white overflow-hidden">
      {/* Left History Sidebar */}
      {sidebarOpen && (
        <aside className="w-64 shrink-0 border-r border-slate-200 bg-slate-50/70 flex flex-col">
          <div className="p-3 border-b border-slate-200/80 space-y-2">
            <button
              type="button"
              onClick={handleNewChat}
              className="w-full h-9 px-3 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-white text-xs font-bold flex items-center justify-center gap-2 shadow-xs transition cursor-pointer"
            >
              <Plus size={15} />
              <span>{t('New Chat')}</span>
            </button>
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={sessionSearch}
                onChange={(e) => setSessionSearch(e.target.value)}
                placeholder={t('Search chats...')}
                className="w-full h-8 pl-8 pr-2.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            <div className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
              {t('Recent Chats')} ({filteredSessions.length})
            </div>
            {filteredSessions.length === 0 ? (
              <div className="px-2.5 py-4 text-[11px] text-slate-400 text-center">
                {t('No saved chats yet.')}
              </div>
            ) : (
              filteredSessions.map((s) => {
                const isActive = s.id === activeSessionId;
                const isRenaming = renamingSessionId === s.id;
                return (
                  <div
                    key={s.id}
                    onClick={() => !isRenaming && handleOpenSession(s)}
                    className={`group flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl text-xs cursor-pointer transition ${
                      isActive
                        ? 'bg-white text-slate-900 font-bold shadow-xs border border-slate-200/80'
                        : 'text-slate-600 hover:bg-slate-200/60 font-medium'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      {isRenaming ? (
                        <input
                          autoFocus
                          value={renameText}
                          onChange={(e) => setRenameText(e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                          onBlur={() => handleSaveRename(s.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveRename(s.id);
                            if (e.key === 'Escape') setRenamingSessionId(null);
                          }}
                          className="w-full px-1.5 py-0.5 rounded border border-brand-primary bg-white text-xs text-slate-900 outline-none"
                        />
                      ) : (
                        <div className="flex items-center gap-1.5 min-w-0">
                          {s.isPinned ? (
                            <Pin size={12} className="text-amber-500 shrink-0" />
                          ) : (
                            <MessageSquare
                              size={12}
                              className={isActive ? 'text-brand-primary shrink-0' : 'text-slate-400 shrink-0'}
                            />
                          )}
                          <span className="truncate">{s.title}</span>
                        </div>
                      )}
                      {s.model && !isRenaming && (
                        <span className="block pl-4.5 text-[10px] font-mono text-slate-400 truncate">
                          {s.model}
                        </span>
                      )}
                    </div>
                    {!isRenaming && (
                      <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 shrink-0 transition">
                        <button
                          type="button"
                          onClick={(e) => handleTogglePin(s, e)}
                          className="p-1 rounded-md text-slate-400 hover:text-amber-600 hover:bg-amber-50 cursor-pointer"
                          title={s.isPinned ? t('Unpin chat') : t('Pin chat')}
                        >
                          {s.isPinned ? <PinOff size={11} /> : <Pin size={11} />}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleStartRename(s, e)}
                          className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                          title={t('Rename chat')}
                        >
                          <Pencil size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteSession(s.id, e)}
                          className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title={t('Delete chat')}
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="p-3 border-t border-slate-200/80 bg-white/60">
            <Link
              href="/admin/ai-automation"
              className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-[11px] font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition"
            >
              <span className="inline-flex items-center gap-1.5">
                <Coins size={13} className="text-amber-500" />
                <span>{t('Credits & Billing')}</span>
              </span>
              <span className="text-[10px] font-mono font-black text-emerald-600">
                {(quota?.totalRemainingCredits ?? 0).toLocaleString()} cr
              </span>
            </Link>
          </div>
        </aside>
      )}

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-white">
        {/* Top Bar: Minimal 1-Row Claude-Style Header */}
        <header className="h-13 px-4 border-b border-slate-200/80 flex items-center justify-between gap-3 shrink-0 bg-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((p) => !p)}
              className="w-8 h-8 rounded-lg border border-slate-200 inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-50 transition cursor-pointer shrink-0"
              title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
            >
              {sidebarOpen ? <PanelLeftClose size={15} /> : <PanelLeftOpen size={15} />}
            </button>

            <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setWorkspaceTab('chat');
                  setEnableTools(false);
                }}
                className={`h-8 px-3.5 rounded-lg text-xs font-black inline-flex items-center gap-1.5 transition cursor-pointer ${
                  workspaceTab === 'chat'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <MessageSquare size={13} className={workspaceTab === 'chat' ? 'text-brand-primary' : ''} />
                <span>Chat AI</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setWorkspaceTab('cowork');
                  setEnableTools(true);
                }}
                className={`h-8 px-3.5 rounded-lg text-xs font-black inline-flex items-center gap-1.5 transition cursor-pointer ${
                  workspaceTab === 'cowork'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Wrench size={13} />
                <span>Cowork Pro</span>
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    workspaceTab === 'cowork' ? 'bg-emerald-200 animate-pulse' : 'bg-emerald-500'
                  }`}
                />
              </button>
            </div>

            {workspaceTab === 'chat' && (() => {
              const personaItems = [
                {
                  value: 'general',
                  label: isVi ? 'Trợ lý Tổng hợp' : 'General Assistant',
                  desc: isVi ? 'Cân bằng cho mọi tác vụ biên tập & hỏi đáp' : 'Balanced helper for all editorial tasks',
                  Icon: Bot,
                  iconCls: 'bg-indigo-50 text-indigo-600',
                },
                {
                  value: 'review_editor',
                  label: isVi ? 'Biên tập viên Review' : 'Review Editor',
                  desc: isVi ? 'Đánh giá sản phẩm khách quan, ưu/nhược điểm' : 'Honest Wirecutter-style product reviews',
                  Icon: Pencil,
                  iconCls: 'bg-emerald-50 text-emerald-600',
                },
                {
                  value: 'seo_strategist',
                  label: isVi ? 'Chuyên gia SEO Affiliate' : 'Affiliate SEO Strategist',
                  desc: isVi ? 'Tiêu đề CTR cao, Meta Description & từ khóa' : 'High-CTR titles, meta & target keywords',
                  Icon: BarChart3,
                  iconCls: 'bg-amber-50 text-amber-600',
                },
                {
                  value: 'news_journalist',
                  label: isVi ? 'Biên tập Tin tức & Deals' : 'Tech & Deals Journalist',
                  desc: isVi ? 'Viết nhanh tin tức, Key Takeaways & săn Deal' : 'Fast newsroom articles & deal roundups',
                  Icon: BookOpen,
                  iconCls: 'bg-sky-50 text-sky-600',
                },
                {
                  value: 'translator',
                  label: isVi ? 'Dịch thuật EN ↔ VI' : 'EN ↔ VI Translator',
                  desc: isVi ? 'Dịch tự nhiên như biên tập viên bản ngữ' : 'Natural native-level editorial translation',
                  Icon: Globe,
                  iconCls: 'bg-violet-50 text-violet-600',
                },
              ];
              const currentPersona = personaItems.find((p) => p.value === selectedPersona) || personaItems[0];
              const ActiveIcon = currentPersona.Icon;
              return (
                <div className="relative hidden md:block">
                  <button
                    type="button"
                    onClick={() => setPersonaMenuOpen((o) => !o)}
                    className="h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-800 inline-flex items-center gap-2 transition cursor-pointer"
                  >
                    <ActiveIcon size={14} className="text-brand-primary shrink-0" />
                    <span className="whitespace-nowrap">{currentPersona.label}</span>
                    <ChevronDown
                      size={13}
                      className={`text-slate-400 transition-transform ${personaMenuOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {personaMenuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => setPersonaMenuOpen(false)}
                      />
                      <div className="absolute left-0 top-full mt-1.5 w-80 rounded-2xl border border-slate-200 bg-white shadow-xl p-1.5 z-40 space-y-0.5">
                        <div className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
                          {isVi ? 'Chọn vai trò trợ lý' : 'Select AI Persona'}
                        </div>
                        {personaItems.map((item) => {
                          const ItemIcon = item.Icon;
                          const isSelected = item.value === currentPersona.value;
                          return (
                            <button
                              key={item.value}
                              type="button"
                              onClick={() => {
                                handleSelectPersona(item.value);
                                setPersonaMenuOpen(false);
                              }}
                              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition cursor-pointer ${
                                isSelected
                                  ? 'bg-indigo-50/90 text-indigo-900'
                                  : 'hover:bg-slate-100/80 text-slate-800'
                              }`}
                            >
                              <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${item.iconCls}`}>
                                <ItemIcon size={15} />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-bold leading-snug">{item.label}</div>
                                <div className="text-[11px] text-slate-500 leading-snug">{item.desc}</div>
                              </div>
                              {isSelected && <Check size={14} className="text-brand-primary shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              );
            })()}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* AI Reply Language Switcher: Auto | VI | EN */}
            <div
              className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200 shrink-0"
              title={isVi ? 'Ngôn ngữ AI trả lời & viết bài (Auto / Tiếng Việt / English)' : 'AI Reply & Writing Language (Auto / VI / EN)'}
            >
              <span className="px-1.5 text-slate-400">
                <Globe size={12} />
              </span>
              {(['auto', 'vi', 'en'] as const).map((langOpt) => (
                <button
                  key={langOpt}
                  type="button"
                  onClick={() => setReplyLanguage(langOpt)}
                  className={`h-7 px-2 rounded-lg text-[10px] font-black uppercase transition cursor-pointer ${
                    replyLanguage === langOpt
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {langOpt === 'auto' ? 'Auto' : langOpt.toUpperCase()}
                </button>
              ))}
            </div>

            {workspaceTab === 'cowork' && (
              <button
                type="button"
                onClick={() => setArtifactsPanelOpen((p) => !p)}
                className={`h-8 px-2.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                  artifactsPanelOpen || coworkArtifacts.length > 0
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    : 'border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
                title={isVi ? 'Mở / Đóng bảng kết quả Cowork' : 'Toggle Cowork Artifacts Panel'}
              >
                {artifactsPanelOpen ? <PanelRightClose size={14} /> : <PanelRightOpen size={14} />}
                <span>Artifacts{coworkArtifacts.length > 0 ? ` (${coworkArtifacts.length})` : ''}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(true)}
              className="w-8 h-8 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50 inline-flex items-center justify-center transition cursor-pointer"
              title={t('How to Use AI Assistant')}
            >
              <BookOpen size={14} />
            </button>
          </div>
        </header>

        {/* Scrollable Message Thread (ChatGPT centered reading column) */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
          <div className="max-w-3xl mx-auto space-y-6">
            {loadingMessages ? (
              <div className="py-16 flex items-center justify-center gap-2 text-xs text-slate-400">
                <Loader2 size={16} className="animate-spin" />
                <span>{t('Loading conversation...')}</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="py-6 sm:py-10 flex flex-col items-center text-center space-y-6">
                <div className="relative">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-primary/15 via-indigo-500/10 to-emerald-500/15 border border-brand-primary/20 flex items-center justify-center text-brand-primary shadow-sm">
                    <Bot size={30} />
                  </div>
                  <span
                    className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white ${
                      enableTools ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                  />
                </div>
                <div className="space-y-2">
                  <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                    {workspaceTab === 'cowork'
                      ? `${SITE_NAME} Cowork Pro`
                      : `${SITE_NAME} Chat AI`}
                  </h2>
                  <p className="text-xs sm:text-[13px] text-slate-500 max-w-lg mx-auto leading-relaxed">
                    {workspaceTab === 'cowork'
                      ? isVi
                        ? 'Giao việc trực tiếp cho AI thực thi trên CMS: tự tạo bài Review Nháp, quét & tự sửa lỗi SEO, dọn Coupon hết hạn, xuất bản bài nháp và lên lịch đăng Social.'
                        : 'Delegate real CMS operations to AI: auto-create SEO review drafts in PostgreSQL, audit & auto-fix missing SEO metadata, clean up expired coupons, publish drafts, and queue social posts.'
                      : isVi
                        ? 'Trò chuyện nhanh để lên ý tưởng nội dung, viết/sửa đoạn văn, tạo tiêu đề SEO, so sánh sản phẩm và dịch thuật (không sửa dữ liệu CMS).'
                        : 'Fast conversational assistant for content brainstorming, copywriting, SEO titles, product comparisons, and EN ↔ VI translation (read-only, no CMS writes).'}
                  </p>
                  <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-mono font-semibold text-slate-700">
                      <Sparkles size={11} className="text-brand-primary" />
                      <span>Core Hub AI / Auto · {replyLanguage === 'auto' ? 'Lang: Auto' : `Lang: ${replyLanguage.toUpperCase()}`}</span>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-bold ${
                        workspaceTab === 'cowork'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : 'bg-indigo-50 border-indigo-200 text-indigo-700'
                      }`}
                    >
                      {workspaceTab === 'cowork' ? <Wrench size={11} /> : <MessageSquare size={11} />}
                      <span>
                        {workspaceTab === 'cowork'
                          ? isVi ? 'Chế độ Cowork · Thực thi CMS' : 'Cowork Mode · Live CMS Execution'
                          : isVi ? 'Chế độ Chat AI · Hỏi đáp & Viết lách' : 'Chat AI Mode · Q&A & Writing'}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowCreatePostModal(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-brand-primary hover:bg-brand-primary-hover text-white text-[11px] font-bold shadow-xs transition cursor-pointer"
                    >
                      <FilePlus2 size={12} />
                      <span>{t('Quick Create Article with AI')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowGuideModal(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100 transition cursor-pointer"
                    >
                      <BookOpen size={11} />
                      <span>{t('How to Use AI Assistant')}</span>
                    </button>
                  </div>
                </div>

                {/* Starter Cards: Chat AI vs Cowork */}
                {workspaceTab === 'cowork' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 w-full pt-1 text-left">
                    {[
                      {
                        badge: isVi ? 'Review Nháp' : 'Draft Review',
                        title: isVi ? 'Viết & Lưu Nháp Review tự động' : 'Auto-Write & Save Review Draft',
                        desc: isVi
                          ? 'Tự chọn Brand nhiều traffic chưa có bài, viết Review chuẩn SEO và lưu Draft vào CMS.'
                          : 'Auto-pick top unreviewed store, write full SEO review HTML & save as DRAFT in PostgreSQL.',
                        prompt: isVi
                          ? 'Hãy tự động chọn cửa hàng nhiều traffic nhất chưa có bài review, viết 1 bài review chuẩn SEO đầy đủ (ưu/nhược điểm & FAQ), lưu bản NHÁP vào CMS và gửi link chỉnh sửa cho tôi.'
                          : 'Automatically pick our highest-traffic unreviewed store, write a full SEO review article (pros/cons & FAQs), save it as a DRAFT post in PostgreSQL, and share the editor link.',
                        box: 'bg-emerald-50 text-emerald-600 border-emerald-200/70',
                        badgeCls: 'bg-emerald-50 text-emerald-700',
                        Icon: FilePlus2,
                      },
                      {
                        badge: isVi ? 'Tự sửa SEO' : 'Auto-Fix SEO',
                        title: isVi ? 'Quét & Tự động sửa Meta SEO' : 'Audit & Auto-Fix Missing SEO',
                        desc: isVi
                          ? 'Tìm các bài viết thiếu Meta Title / Description / Excerpt và tự động điền chuẩn SEO vào DB.'
                          : 'Scan recent posts missing metaTitle, metaDescription, or excerpt and automatically fix them in PostgreSQL.',
                        prompt: isVi
                          ? 'Hãy quét các bài viết gần đây bị thiếu metaTitle, metaDescription hoặc excerpt, sau đó tự động tạo nội dung SEO chuẩn và cập nhật trực tiếp vào DB cho 3 bài đầu tiên.'
                          : 'Audit recent posts for missing metaTitle, metaDescription, or excerpt, then automatically generate and save optimized SEO metadata directly in PostgreSQL for the first 3 posts.',
                        box: 'bg-indigo-50 text-indigo-600 border-indigo-200/70',
                        badgeCls: 'bg-indigo-50 text-indigo-700',
                        Icon: FileSearch,
                      },
                      {
                        badge: isVi ? 'Dọn dẹp' : 'Cleanup',
                        title: isVi ? 'Tắt tự động Coupon hết hạn' : 'Clean Up Expired Coupons',
                        desc: isVi
                          ? 'Quét toàn bộ mã giảm giá đã quá hạn sử dụng và tự động tắt để tránh hiển thị mã chết.'
                          : 'Scan all active offers past their expiration date and deactivate them automatically.',
                        prompt: isVi
                          ? 'Hãy kiểm tra và tắt tự động toàn bộ mã giảm giá (offers) đã quá hạn sử dụng trong CMS, sau đó báo cáo danh sách đã dọn dẹp.'
                          : 'Scan and automatically deactivate all expired offers in the CMS, then summarize what was cleaned up.',
                        box: 'bg-rose-50 text-rose-600 border-rose-200/70',
                        badgeCls: 'bg-rose-50 text-rose-700',
                        Icon: Trash2,
                      },
                      {
                        badge: isVi ? 'Cowork Pro' : 'Health Score',
                        title: isVi ? 'Chấm điểm Sức khỏe Website (/100)' : '100-Point Website Health Audit',
                        desc: isVi
                          ? 'Chấm điểm 4 trụ cột (SEO, Store/Offer, Social, Ads Tracking) + tìm rò rỉ doanh thu và lập kế hoạch 7 ngày P0/P1/P2.'
                          : 'Score 4 pillars (SEO, Offers, Social, Ads Tracking), uncover revenue leaks, and build a 7-day P0/P1/P2 plan.',
                        prompt: isVi
                          ? 'Hãy chạy chấm điểm Sức khỏe Website (/100), phân tích các điểm rò rỉ doanh thu Affiliate (bài nhiều view chưa gắn Store, Store thiếu Offer) và hiệu suất Ads/Social, sau đó đưa ra kế hoạch hành động 7 ngày theo mức ưu tiên P0/P1/P2.'
                          : 'Run the 100-point Website Health Audit, analyze affiliate revenue leaks (unlinked high-view posts, stores missing offers) and Ads/Social performance, then give me a prioritized 7-day P0/P1/P2 action plan.',
                        box: 'bg-blue-50 text-blue-600 border-blue-200/70',
                        badgeCls: 'bg-blue-50 text-blue-700',
                        Icon: BarChart3,
                      },
                      {
                        badge: 'Social Hub',
                        title: isVi ? 'Tạo bài Social từ bài Review' : 'Queue Social Post from Article',
                        desc: isVi
                          ? 'Chọn bài Review nổi bật, tự viết caption thu hút và đẩy vào hàng chờ Mạng Xã Hội.'
                          : 'Draft an engaging social caption from an article and queue it in Social Hub automatically.',
                        prompt: isVi
                          ? 'Hãy kiểm tra bài viết mới nhất trong CMS, viết caption mạng xã hội thật thu hút và tạo sẵn 1 bài đăng vào hàng chờ Social Hub.'
                          : 'Check our latest article in the CMS, write an engaging social media caption, and create a queued Social Hub post for it.',
                        box: 'bg-cyan-50 text-cyan-600 border-cyan-200/70',
                        badgeCls: 'bg-cyan-50 text-cyan-700',
                        Icon: Share2,
                      },
                      {
                        badge: isVi ? 'Hộp thư' : 'Inquiries',
                        title: isVi ? 'Đọc & Trả lời liên hệ khách' : 'Summarize & Draft Replies',
                        desc: isVi
                          ? 'Quét toàn bộ tin nhắn liên hệ chưa đọc, phân loại mức độ ưu tiên và soạn sẵn email phản hồi.'
                          : 'Fetch all unread customer inquiries, prioritize them, and draft polite reply emails.',
                        prompt: isVi
                          ? 'Hãy đọc toàn bộ tin nhắn liên hệ khách hàng chưa xem trong CMS, tóm tắt theo mức độ ưu tiên và soạn sẵn email trả lời lịch sự cho từng tin.'
                          : 'Fetch all unread customer inquiries from the CMS, summarize by priority, and draft polite reply emails for each.',
                        box: 'bg-violet-50 text-violet-600 border-violet-200/70',
                        badgeCls: 'bg-violet-50 text-violet-700',
                        Icon: Inbox,
                      },
                    ].map((card, idx) => {
                      const CardIcon = card.Icon;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSend(card.prompt)}
                          disabled={sending}
                          className="p-3.5 rounded-2xl border border-slate-200 bg-white hover:bg-emerald-50/40 hover:border-emerald-300 hover:shadow-sm transition-all text-left flex items-start gap-3 cursor-pointer group"
                        >
                          <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${card.box}`}>
                            <CardIcon size={16} />
                          </div>
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wide ${card.badgeCls}`}>
                                {card.badge}
                              </span>
                              <ArrowUpRight size={14} className="text-slate-300 group-hover:text-emerald-600 transition shrink-0" />
                            </div>
                            <div className="text-xs font-black text-slate-900 group-hover:text-emerald-700 transition">
                              {card.title}
                            </div>
                            <div className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">{card.desc}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full pt-1 text-left">
                    {[
                      {
                        badge: isVi ? 'Viết bài' : 'Editorial',
                        title: isVi ? 'Lên dàn ý bài Review chuẩn SEO' : 'Build SEO Review Outline',
                        desc: isVi
                          ? 'Tạo cấu trúc H2/H3, bảng Ưu & Nhược điểm, đối tượng phù hợp và 5 câu hỏi FAQ.'
                          : 'Generate H2/H3 structure, Pros & Cons table, Who Should Buy, and 5 buyer FAQs.',
                        prompt: isVi
                          ? 'Hãy lập dàn ý chi tiết một bài review sản phẩm chuẩn SEO (có mở bài, bảng Ưu/Nhược điểm, ai nên mua và 5 câu hỏi FAQ) cho thương hiệu: '
                          : 'Create a detailed SEO product review outline (verdict, Pros & Cons table, who should buy, and 5 FAQs) for brand: ',
                        box: 'bg-indigo-50 text-indigo-600 border-indigo-200/70',
                        badgeCls: 'bg-indigo-50 text-indigo-700',
                        Icon: FilePlus2,
                      },
                      {
                        badge: 'SEO',
                        title: isVi ? 'Tạo 5 Tiêu đề CTR cao & Meta Description' : '5 High-CTR Titles & Meta Descriptions',
                        desc: isVi
                          ? 'Viết tiêu đề dưới 60 ký tự, mô tả dưới 155 ký tự tối ưu tỷ lệ click trên Google.'
                          : 'Craft <60-char titles, <155-char meta descriptions, and 8 target keywords.',
                        prompt: isVi
                          ? 'Hãy gợi ý 5 tiêu đề bài review thu hút (dưới 60 ký tự) và 3 Meta Description (dưới 155 ký tự) kèm 8 từ khóa SEO chính cho chủ đề: '
                          : 'Generate 5 high-CTR review titles (<60 chars), 3 Meta Descriptions (<155 chars), and 8 target SEO keywords for: ',
                        box: 'bg-emerald-50 text-emerald-600 border-emerald-200/70',
                        badgeCls: 'bg-emerald-50 text-emerald-700',
                        Icon: Sparkles,
                      },
                      {
                        badge: isVi ? 'So sánh' : 'Compare',
                        title: isVi ? 'So sánh 2 sản phẩm / thương hiệu' : 'Head-to-Head Product Comparison',
                        desc: isVi
                          ? 'Tạo bảng so sánh tính năng, giá cả, ưu nhược điểm và kết luận nên chọn bên nào.'
                          : 'Build a side-by-side feature & pricing table with a clear winner verdict.',
                        prompt: isVi
                          ? 'Hãy tạo bảng so sánh chi tiết (tính năng, giá, ưu/nhược điểm và kết luận ai nên chọn bên nào) giữa 2 sản phẩm/thương hiệu: '
                          : 'Create a detailed head-to-head comparison table (features, pricing, pros/cons, and winner verdict) between: ',
                        box: 'bg-amber-50 text-amber-600 border-amber-200/70',
                        badgeCls: 'bg-amber-50 text-amber-700',
                        Icon: BarChart3,
                      },
                      {
                        badge: isVi ? 'Dịch & Biên tập' : 'Translate',
                        title: isVi ? 'Dịch thuật & Chuẩn hóa văn phong EN ↔ VI' : 'Editorial EN ↔ VI Translation',
                        desc: isVi
                          ? 'Dịch tự nhiên như biên tập viên bản ngữ, giữ nguyên định dạng Markdown và số liệu.'
                          : 'Translate naturally into native editorial prose while preserving Markdown & numbers.',
                        prompt: isVi
                          ? 'Hãy dịch đoạn văn sau sang ngôn ngữ còn lại (Anh ↔ Việt) theo văn phong tạp chí đánh giá sản phẩm tự nhiên, giữ nguyên số liệu và bố cục:\n\n'
                          : 'Translate the following text into natural editorial prose (English ↔ Vietnamese), keeping all facts and Markdown formatting intact:\n\n',
                        box: 'bg-violet-50 text-violet-600 border-violet-200/70',
                        badgeCls: 'bg-violet-50 text-violet-700',
                        Icon: BookOpen,
                      },
                    ].map((card, idx) => {
                      const CardIcon = card.Icon;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setInput(card.prompt);
                            textareaRef.current?.focus();
                          }}
                          className="p-4 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50/80 hover:border-brand-primary/40 hover:shadow-sm transition-all text-left flex items-start gap-3 cursor-pointer group"
                        >
                          <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${card.box}`}>
                            <CardIcon size={17} />
                          </div>
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wide ${card.badgeCls}`}>
                                {card.badge}
                              </span>
                              <ArrowUpRight size={14} className="text-slate-300 group-hover:text-brand-primary transition shrink-0" />
                            </div>
                            <div className="text-xs font-black text-slate-900 group-hover:text-brand-primary transition">
                              {card.title}
                            </div>
                            <div className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">{card.desc}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Quick Slash Command Pills */}
                <div className="w-full pt-1 space-y-2">
                  <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                    {workspaceTab === 'cowork'
                      ? isVi ? 'Tác vụ nhanh Cowork (CMS)' : 'Quick Cowork Actions (CMS)'
                      : t('Quick Slash Commands')}
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {(workspaceTab === 'cowork' ? AI_SLASH_PROMPTS.slice(0, 6) : AI_SLASH_PROMPTS.slice(6)).map((cmd) => (
                      <button
                        key={cmd.command}
                        type="button"
                        onClick={() => {
                          setSelectedSlashCmd(cmd);
                          setInput('');
                          textareaRef.current?.focus();
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-white hover:border-brand-primary/40 text-[11px] transition cursor-pointer"
                      >
                        <span className="font-mono font-black text-brand-primary">{cmd.command}</span>
                        <span className="text-slate-600 font-semibold">{t(cmd.label)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg, idx) => {
                const isUser = msg.role === 'user';
                const isLastAssistant = !isUser && idx === messages.length - 1;
                const isEditing = editingMsgId === msg.id;

                return (
                  <div key={msg.id} className={`flex gap-3.5 group ${isUser ? 'justify-end' : 'justify-start'}`}>
                    {!isUser && (
                      <div className="w-7 h-7 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 flex items-center justify-center shrink-0 mt-1 shadow-2xs">
                        {sending && isLastAssistant ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Sparkles size={13} />
                        )}
                      </div>
                    )}

                    <div className={`space-y-1.5 ${isUser ? 'max-w-[82%] items-end flex flex-col' : 'flex-1 min-w-0'}`}>
                      {isUser ? (
                        isEditing ? (
                          <div className="w-full min-w-[280px] sm:min-w-[460px] rounded-3xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#2a2a2a] p-3.5 space-y-2.5 shadow-sm">
                            <textarea
                              rows={3}
                              value={editDraftText}
                              onChange={(e) => setEditDraftText(e.target.value)}
                              className="w-full text-sm text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-[#1f1f1f] rounded-2xl p-3 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
                            />
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingMsgId(null)}
                                className="px-3.5 py-1.5 rounded-full text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                              >
                                {t('Cancel')}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSubmitEditResend(idx, msg)}
                                className="px-4 py-1.5 rounded-full text-xs font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 cursor-pointer"
                              >
                                {t('Edit & Resend')}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="bg-slate-200/80 dark:bg-[#2f2f2f] text-slate-900 dark:text-slate-100 rounded-3xl px-5 py-3 text-[14.5px] leading-7 whitespace-pre-wrap break-words space-y-2 select-text cursor-text selection:bg-indigo-500/30">
                              {msg.imageDataUrl && (
                                <img
                                  src={msg.imageDataUrl}
                                  alt="Attached"
                                  className="max-h-56 rounded-2xl border border-slate-300/60 dark:border-white/15 object-contain bg-black/10"
                                />
                              )}
                              {(() => {
                                const imgMatches = Array.from(msg.content.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/g));
                                const strippedContent = msg.content.replace(/!\[[^\]]*\]\([^)]+\)/g, '').trim();
                                const firstLine = strippedContent.split('\n')[0] || '';
                                const cmdMatch = AI_SLASH_PROMPTS.find(
                                  (p) => firstLine === p.command || firstLine.startsWith(`${p.command} `)
                                );
                                const restText = cmdMatch ? strippedContent.slice(cmdMatch.command.length).trim() : strippedContent;
                                const isCmsCmd = cmdMatch ? isCmsSlashCommand(cmdMatch.command) : false;
                                const renderUserLinks = (txt: string) =>
                                  txt.split(/(https?:\/\/[^\s\]<>]+)/g).map((part, pIdx) =>
                                    /^https?:\/\//.test(part) ? (
                                      <a
                                        key={pIdx}
                                        href={part}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="underline font-semibold text-indigo-600 dark:text-indigo-400 hover:opacity-80 break-all"
                                      >
                                        {part}
                                      </a>
                                    ) : (
                                      <span key={pIdx}>{part}</span>
                                    )
                                  );
                                return (
                                  <div className="space-y-1.5 select-text">
                                    {imgMatches.length > 0 && !msg.imageDataUrl && (
                                      <div className="space-y-1.5">
                                        {imgMatches.map((m, idxImg) => (
                                          <a key={idxImg} href={m[2]} target="_blank" rel="noopener noreferrer" className="block">
                                            <img
                                              src={m[2]}
                                              alt={m[1] || 'Uploaded'}
                                              className="max-h-56 rounded-2xl border border-slate-300/60 dark:border-white/15 object-contain bg-black/10"
                                            />
                                          </a>
                                        ))}
                                      </div>
                                    )}
                                    {cmdMatch && (
                                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-500/15 border border-indigo-400/40 font-mono text-xs font-bold text-indigo-700 dark:text-indigo-300">
                                        {isCmsCmd ? <Wrench size={11} /> : <Sparkles size={11} />}
                                        <span>{cmdMatch.command}</span>
                                      </span>
                                    )}
                                    {restText && <div className="pt-0.5 select-text">{renderUserLinks(restText)}</div>}
                                  </div>
                                );
                              })()}
                            </div>
                            <div className="flex items-center gap-2.5 px-2 text-[11px] text-slate-400">
                              <button
                                type="button"
                                onClick={() => handleCopy(msg)}
                                className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200 transition cursor-pointer"
                                title={isVi ? 'Sao chép tin nhắn' : 'Copy message'}
                              >
                                {copiedMsgId === msg.id ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                                <span>{copiedMsgId === msg.id ? (isVi ? 'Đã copy' : 'Copied') : 'Copy'}</span>
                              </button>
                              {!sending && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingMsgId(msg.id);
                                    setEditDraftText(msg.content);
                                  }}
                                  className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200 transition cursor-pointer"
                                >
                                  <Pencil size={11} />
                                  <span>{t('Edit & Resend')}</span>
                                </button>
                              )}
                            </div>
                          </>
                        )
                      ) : (
                        <>
                          {Array.isArray(msg.steps) && msg.steps.length > 0 && (
                            <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/25 px-3.5 py-2.5 space-y-1.5">
                              <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                                <Wrench size={11} />
                                <span>
                                  {isVi
                                    ? `Cowork đã thực thi ${msg.steps.length} bước trên CMS`
                                    : `Cowork executed ${msg.steps.length} CMS step${msg.steps.length > 1 ? 's' : ''}`}
                                </span>
                              </div>
                              <div className="space-y-1">
                                {msg.steps.map((st, sIdx) => (
                                  <div key={sIdx} className="flex items-start gap-2 text-xs">
                                    <CheckCircle2
                                      size={13}
                                      className={`mt-0.5 shrink-0 ${st.status === 'error' ? 'text-rose-500' : 'text-emerald-600'}`}
                                    />
                                    <div className="min-w-0">
                                      <span className="font-bold text-slate-800 dark:text-slate-200">{st.label}:</span>{' '}
                                      <span className="text-slate-600 dark:text-slate-400">{st.summary}</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                          <div className="py-1 text-[15px] leading-7 select-text cursor-text">
                            {msg.content ? (
                              <MarkdownMessage content={msg.content} />
                            ) : sending && isLastAssistant ? (
                              <span className="inline-flex items-center gap-2 text-xs text-slate-400 animate-pulse">
                                <Loader2 size={13} className="animate-spin" />
                                {workspaceTab === 'cowork'
                                  ? isVi
                                    ? 'Cowork đang phân tích & thực thi tác vụ trên CMS...'
                                    : 'Cowork is analyzing & executing live CMS tools...'
                                  : `${t('Thinking with')} ${activeModelDisplay}...`}
                              </span>
                            ) : (
                              <span className="text-xs italic text-slate-400">
                                {isVi ? 'Không có nội dung văn bản bổ sung.' : 'No additional text response.'}
                              </span>
                            )}
                            {Array.isArray(msg.artifacts) &&
                              msg.artifacts.filter((a) => a.type === 'IMAGE' && a.publicUrl).length > 0 && (
                                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  {msg.artifacts
                                    .filter((a) => a.type === 'IMAGE' && a.publicUrl)
                                    .map((art, aIdx) => (
                                      <div
                                        key={`${art.publicUrl}-${aIdx}`}
                                        className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1e1e1e] shadow-sm"
                                      >
                                        <a
                                          href={art.publicUrl!}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="block bg-slate-950/5"
                                        >
                                          {/* eslint-disable-next-line @next/next/no-img-element */}
                                          <img
                                            src={art.publicUrl!}
                                            alt={art.title || 'AI Generated Image'}
                                            className="w-full max-h-96 object-contain"
                                          />
                                        </a>
                                        <div className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-[#262626] border-t border-slate-100 dark:border-slate-700 text-[11px]">
                                          <span className="font-bold text-slate-700 dark:text-slate-200 truncate max-w-[180px]">
                                            {art.title || 'Ảnh AI'}
                                          </span>
                                          <div className="flex items-center gap-1.5">
                                            <a
                                              href={art.publicUrl!}
                                              download
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="px-2.5 py-1 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold hover:opacity-90"
                                            >
                                              {isVi ? 'Tải ảnh' : 'Download'}
                                            </a>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                navigator.clipboard?.writeText(art.publicUrl!).catch(() => {});
                                                toast.success(isVi ? 'Đã copy link ảnh MinIO!' : 'Copied image URL!');
                                              }}
                                              className="px-2.5 py-1 rounded-full bg-white dark:bg-[#1f1f1f] border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 font-bold hover:border-indigo-300 cursor-pointer"
                                            >
                                              {isVi ? 'Copy link' : 'Copy URL'}
                                            </button>
                                          </div>
                                        </div>
                                      </div>
                                    ))}
                                </div>
                              )}
                          </div>
                          {msg.content && (
                            <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px] text-slate-400">
                              <button
                                type="button"
                                onClick={() => handleCopy(msg)}
                                className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200 transition cursor-pointer"
                              >
                                {copiedMsgId === msg.id ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                                <span>{copiedMsgId === msg.id ? (isVi ? 'Đã copy' : 'Copied') : 'Copy'}</span>
                              </button>
                              {isLastAssistant && !sending && (
                                <button
                                  type="button"
                                  onClick={handleRegenerate}
                                  className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200 transition cursor-pointer"
                                >
                                  <RotateCcw size={12} />
                                  <span>{t('Regenerate')}</span>
                                </button>
                              )}
                              {msg.model && (
                                <span className="ml-auto font-mono text-[10px] text-slate-400 truncate max-w-[280px]">
                                  {msg.model}
                                  {msg.totalTokens ? ` • ${msg.totalTokens} cr` : ''}
                                  {msg.latencyMs ? ` • ${(msg.latencyMs / 1000).toFixed(1)}s` : ''}
                                </span>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Bottom Composer — ChatGPT Pill Style */}
        <div className="px-4 sm:px-6 pb-4 pt-2 bg-transparent shrink-0">
          <div className="max-w-3xl mx-auto relative">
            {/* Slash Prompt Command Popup (Searchable) */}
            {(slashPopupOpen || (input.startsWith('/') && !input.includes(' '))) && (
              <div className="absolute bottom-full left-0 right-0 mb-2 bg-white border border-slate-200 rounded-2xl shadow-xl p-2 space-y-1.5 z-20">
                <div className="flex items-center gap-2 px-1.5 pb-1 border-b border-slate-100">
                  <Search size={13} className="text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={input.startsWith('/') && !input.includes(' ') ? input.slice(1) : slashSearch}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (input.startsWith('/') && !input.includes(' ')) {
                        setInput(`/${val}`);
                      } else {
                        setSlashSearch(val);
                      }
                    }}
                    placeholder={
                      isVi
                        ? 'Tìm lệnh nhanh... (vd: seo, coupon, health, social, help, dịch)'
                        : 'Search commands... (e.g. seo, coupon, health, social, help)'
                    }
                    className="flex-1 bg-transparent text-xs text-slate-800 placeholder:text-slate-400 outline-none py-1"
                    autoFocus={slashPopupOpen && !input.startsWith('/')}
                  />
                  <span className="text-[10px] font-bold text-slate-400 shrink-0">
                    {slashMatches.length} {isVi ? 'lệnh' : 'cmds'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSlashPopupOpen(false);
                      setSlashSearch('');
                      if (input.startsWith('/') && !input.includes(' ')) setInput('');
                    }}
                    className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                </div>
                <div className="max-h-64 overflow-y-auto space-y-0.5">
                  {slashMatches.length === 0 ? (
                    <div className="py-4 text-center text-xs text-slate-400">
                      {isVi ? 'Không tìm thấy lệnh phù hợp.' : 'No matching commands found.'}
                    </div>
                  ) : (
                    slashMatches.map((item) => {
                      const isCms = isCmsSlashCommand(item.command);
                      const isHelp = item.command === '/help';
                      return (
                        <button
                          key={item.command}
                          type="button"
                          onClick={() => {
                            setSelectedSlashCmd(item);
                            setInput('');
                            setSlashPopupOpen(false);
                            setSlashSearch('');
                            textareaRef.current?.focus();
                          }}
                          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-slate-100 text-left transition cursor-pointer"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span
                                className={`font-mono text-xs font-black ${
                                  isHelp
                                    ? 'text-amber-600'
                                    : isCms
                                      ? 'text-emerald-600'
                                      : 'text-indigo-600'
                                }`}
                              >
                                {item.command}
                              </span>
                              <span className="text-xs font-bold text-slate-800 truncate">{t(item.label)}</span>
                            </div>
                            <span className="block text-[11px] text-slate-500 truncate">{t(item.desc)}</span>
                            <span className="block text-[10px] font-mono text-slate-400 truncate mt-0.5">
                              {isVi ? 'VD:' : 'Ex:'} {item.example}
                            </span>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase shrink-0 ${
                              isHelp
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : isCms
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                            }`}
                          >
                            {isHelp ? (isVi ? 'Hướng dẫn' : 'Guide') : isCms ? 'Cowork' : 'Chat AI'}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* Inline Store Picker or URL Bar */}
            {showStorePicker && (
              <div className="mb-2 p-2.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-2">
                <StoreIcon size={14} className="text-brand-primary shrink-0" />
                <div className="flex-1">
                  <AdminSearchableSelect
                    value={attachedStoreSlug}
                    onChange={(val) => {
                      setAttachedStoreSlug(val);
                      setShowStorePicker(false);
                    }}
                    placeholder="Select a Store to attach DB profile & live coupons..."
                    searchPlaceholder="Search store..."
                    triggerClassName="h-8 bg-white text-xs"
                    options={[
                      { value: '', label: 'None (Detach Store)' },
                      ...stores.map<SelectOption>((s) => ({
                        value: s.slug,
                        label: s.name,
                        sublabel: `/store/${s.slug}`,
                      })),
                    ]}
                  />
                </div>
                <button type="button" onClick={() => setShowStorePicker(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                  <X size={14} />
                </button>
              </div>
            )}

            {showUrlInput && (
              <div className="mb-2 p-2 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-2">
                <Link2 size={14} className="text-indigo-500 shrink-0 ml-1" />
                <input
                  type="url"
                  value={attachedUrl}
                  onChange={(e) => setAttachedUrl(e.target.value)}
                  placeholder={t('Paste reference URL (news or product page)...')}
                  className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-mono text-slate-800 outline-none focus:border-brand-primary"
                />
                <button type="button" onClick={() => setShowUrlInput(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer pr-1">
                  <X size={14} />
                </button>
              </div>
            )}

            {/* Active Attachment Pills */}
            {(attachedStoreSlug || attachedUrl.trim() || attachedFileName || carriedContextTitle) && (
              <div className="flex flex-wrap items-center gap-1.5 mb-2">
                {carriedContextTitle && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 text-[11px] font-bold text-sky-700 max-w-sm truncate">
                    <RotateCcw size={11} className="shrink-0" />
                    <span className="truncate">
                      {isVi ? `Giữ ngữ cảnh từ: ${carriedContextTitle}` : `Carrying context from: ${carriedContextTitle}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCarriedContextPrompt('');
                        setCarriedContextTitle('');
                      }}
                      className="hover:text-sky-950 cursor-pointer shrink-0"
                      title={isVi ? 'Bỏ giữ ngữ cảnh' : 'Clear carried context'}
                    >
                      <X size={11} />
                    </button>
                  </span>
                )}
                {attachedStoreSlug && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-700">
                    <StoreIcon size={11} />
                    <span>@{attachedStoreSlug}</span>
                    <button type="button" onClick={() => setAttachedStoreSlug('')} className="hover:text-emerald-950 cursor-pointer">
                      <X size={11} />
                    </button>
                  </span>
                )}
                {attachedUrl.trim() && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-[11px] font-bold text-indigo-700 max-w-xs truncate">
                    <Link2 size={11} className="shrink-0" />
                    <span className="truncate">{attachedUrl.trim()}</span>
                    <button type="button" onClick={() => setAttachedUrl('')} className="hover:text-indigo-950 cursor-pointer shrink-0">
                      <X size={11} />
                    </button>
                  </span>
                )}
                {attachedFileName && (
                  <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800">
                    {attachedImageDataUrl ? (
                      <img
                        src={attachedImageDataUrl}
                        alt={attachedFileName}
                        className="w-8 h-8 rounded-lg object-cover border border-amber-300"
                      />
                    ) : (
                      <Paperclip size={11} />
                    )}
                    <span className="max-w-[180px] truncate">{attachedFileName}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAttachedFileName('');
                        setAttachedFileText('');
                        setAttachedImageDataUrl('');
                      }}
                      className="hover:text-amber-950 cursor-pointer"
                    >
                      <X size={11} />
                    </button>
                  </span>
                )}
              </div>
            )}

            {/* Composer Box — ChatGPT Rounded Pill */}
            <div className="rounded-[26px] border border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-[#212121] focus-within:bg-white dark:focus-within:bg-[#262626] focus-within:border-slate-300 dark:focus-within:border-slate-600 shadow-sm px-4 py-2.5 transition">
              {selectedSlashCmd && (() => {
                const isCmsCmd = isCmsSlashCommand(selectedSlashCmd.command);
                const isHelpCmd = selectedSlashCmd.command === '/help';
                return (
                  <div className="mb-1.5 flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-black shadow-2xs ${
                        isHelpCmd
                          ? 'bg-amber-500/15 border-amber-400/50 text-amber-700'
                          : isCmsCmd
                            ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-700'
                            : 'bg-indigo-500/15 border-indigo-400/50 text-indigo-700'
                      }`}
                    >
                      {isHelpCmd ? <BookOpen size={12} /> : isCmsCmd ? <Wrench size={12} /> : <Sparkles size={12} />}
                      <span className="font-mono">{selectedSlashCmd.command}</span>
                      <span className="text-[11px] font-semibold opacity-80">· {t(selectedSlashCmd.label)}</span>
                      <button
                        type="button"
                        onClick={() => setSelectedSlashCmd(null)}
                        className="ml-0.5 hover:opacity-100 opacity-70 cursor-pointer"
                        title={isVi ? 'Bỏ lệnh này' : 'Remove command'}
                      >
                        <X size={12} />
                      </button>
                    </span>
                  </div>
                );
              })()}
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onPaste={(e) => {
                  const items = e.clipboardData?.items;
                  if (!items) return;
                  for (let i = 0; i < items.length; i++) {
                    const it = items[i];
                    if (it.type.startsWith('image/')) {
                      const file = it.getAsFile();
                      if (file) {
                        if (file.size > 4 * 1024 * 1024) {
                          toast.error('Image must be smaller than 4MB.');
                          return;
                        }
                        const reader = new FileReader();
                        reader.onload = () => {
                          setAttachedImageDataUrl(String(reader.result || ''));
                          setAttachedFileName(file.name || `screenshot-${Date.now()}.png`);
                          setAttachedFileText('');
                          toast.success(isVi ? 'Đã dán ảnh vào khung chat!' : 'Screenshot attached!');
                        };
                        reader.readAsDataURL(file);
                      }
                      break;
                    }
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Backspace' && !input && selectedSlashCmd) {
                    e.preventDefault();
                    setSelectedSlashCmd(null);
                    return;
                  }
                  if (e.key === 'Enter' && !e.shiftKey) {
                    if (slashMatches.length > 0) {
                      e.preventDefault();
                      setSelectedSlashCmd(slashMatches[0]);
                      setInput('');
                      return;
                    }
                    e.preventDefault();
                    handleSend();
                  }
                }}
                disabled={sending}
                placeholder={
                  selectedSlashCmd
                    ? isVi
                      ? `Nhập thêm thông tin cho ${selectedSlashCmd.command} (hoặc nhấn Enter để chạy ngay)...`
                      : `Add optional details for ${selectedSlashCmd.command} (or press Enter to run)...`
                    : t('Message AI Assistant... (Enter to send, Shift+Enter for new line)')
                }
                className="w-full bg-transparent resize-none border-0 outline-none text-[13.5px] text-slate-900 placeholder:text-slate-400 max-h-44 py-1 leading-relaxed"
              />

              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/60 mt-1">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setWebSearchEnabled((prev) => !prev)}
                    className={`h-7 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                      webSearchEnabled
                        ? 'bg-sky-100 text-sky-700 border border-sky-300 shadow-2xs'
                        : 'text-slate-500 hover:bg-slate-200/70 hover:text-slate-800'
                    }`}
                    title={isVi ? 'Bật/Tắt tìm kiếm Internet trực tiếp (SearXNG / Web)' : 'Toggle live Web Search'}
                  >
                    <Globe size={12} />
                    <span>{isVi ? 'Search Web' : 'Search'}</span>
                    {webSearchEnabled && <span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-pulse" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowStorePicker((p) => !p)}
                    className={`h-7 px-2 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                      attachedStoreSlug
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'text-slate-500 hover:bg-slate-200/70 hover:text-slate-800'
                    }`}
                    title={t('Attach Store')}
                  >
                    <StoreIcon size={12} />
                    <span className="hidden sm:inline">{t('Attach Store')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowUrlInput((p) => !p)}
                    className={`h-7 px-2 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                      attachedUrl
                        ? 'bg-indigo-100 text-indigo-700'
                        : 'text-slate-500 hover:bg-slate-200/70 hover:text-slate-800'
                    }`}
                    title={t('Attach URL')}
                  >
                    <Link2 size={12} />
                    <span className="hidden sm:inline">{t('Attach URL')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className={`h-7 px-2 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                      attachedFileName
                        ? 'bg-amber-100 text-amber-800'
                        : 'text-slate-500 hover:bg-slate-200/70 hover:text-slate-800'
                    }`}
                    title={t('Attach File / Image')}
                  >
                    <Paperclip size={12} />
                    <span className="hidden sm:inline">{t('Attach File / Image')}</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.md,.csv,.json,image/png,image/jpeg,image/webp"
                    onChange={handleFileSelected}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setSlashPopupOpen((prev) => !prev);
                      setSlashSearch('');
                    }}
                    className={`h-7 px-2 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                      slashPopupOpen
                        ? 'bg-indigo-100 text-indigo-700'
                        : 'text-slate-500 hover:bg-slate-200/70 hover:text-slate-800'
                    }`}
                    title={t('Slash Prompts')}
                  >
                    <Slash size={11} />
                    <span className="hidden md:inline">{t('Slash Prompts')}</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {/* Kiro-style Circular Context Window Ring (Token-based, ~20k optimal budget) */}
                  {(() => {
                    const maxContextTokens = 20000;
                    const baseSystemTokens = workspaceTab === 'cowork' ? 900 : 350;
                    const msgTokens = messages.reduce(
                      (sum, m) => sum + Math.max(12, Math.ceil((m.content?.length || 0) / 3.2)),
                      0
                    );
                    const usedTokens = messages.length === 0 ? 0 : baseSystemTokens + msgTokens;
                    const pct = Math.min(100, Math.round((usedTokens / maxContextTokens) * 100));
                    const usedLabel = usedTokens >= 1000 ? `${(usedTokens / 1000).toFixed(1)}k` : String(usedTokens);
                    const r = 9;
                    const circ = 2 * Math.PI * r;
                    const offset = circ * (1 - pct / 100);
                    const ringColor =
                      pct >= 85 ? 'text-rose-500' : pct >= 60 ? 'text-amber-500' : 'text-emerald-500';
                    const textColor =
                      pct >= 85 ? 'text-rose-600' : pct >= 60 ? 'text-amber-600' : 'text-slate-500';
                    return (
                      <div className="relative flex items-center gap-1.5">
                        {pct >= 80 && (
                          <button
                            type="button"
                            onClick={() => setContextMenuOpen((o) => !o)}
                            className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[10px] font-black text-amber-800 transition cursor-pointer"
                            title={isVi ? 'Ngữ cảnh sắp đầy — chọn cách mở phiên mới' : 'Context almost full — choose how to open a new session'}
                          >
                            <Plus size={11} />
                            <span>{isVi ? 'Phiên mới' : 'New chat'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setContextMenuOpen((o) => !o)}
                          className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-lg border border-slate-200/80 bg-white/80 hover:bg-slate-100 transition cursor-pointer"
                          title={
                            isVi
                              ? `Context Window: ${pct}% (~${usedLabel} / 20k tok · ${messages.length} tin) — Bấm để chọn giữ ngữ cảnh hoặc mở phiên mới`
                              : `Context Window: ${pct}% (~${usedLabel} / 20k tok · ${messages.length} msgs) — Click for handoff options`
                          }
                        >
                          <svg className="w-5 h-5 -rotate-90" viewBox="0 0 24 24">
                            <circle
                              cx="12"
                              cy="12"
                              r={r}
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              className="text-slate-200"
                            />
                            <circle
                              cx="12"
                              cy="12"
                              r={r}
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              strokeDasharray={circ}
                              strokeDashoffset={offset}
                              className={`${ringColor} transition-all duration-300`}
                            />
                          </svg>
                          <span className={`font-mono text-[10px] font-black ${textColor}`}>{pct}%</span>
                        </button>

                        {/* Context Handoff Popover (Carry-over vs Fresh Session) */}
                        {contextMenuOpen && (
                          <>
                            <div className="fixed inset-0 z-30" onClick={() => setContextMenuOpen(false)} />
                            <div className="absolute right-0 bottom-full mb-2 w-72 rounded-2xl border border-slate-200 bg-white shadow-xl p-2 z-40 space-y-1.5">
                              <div className="px-2.5 py-1.5 border-b border-slate-100 flex items-center justify-between">
                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                  {isVi ? 'Ngữ cảnh (Context)' : 'Context Window'}
                                </span>
                                <span className={`font-mono text-[11px] font-black ${textColor}`}>
                                  {pct}% (~{usedLabel}/20k)
                                </span>
                              </div>
                              <button
                                type="button"
                                disabled={messages.length === 0}
                                onClick={handleContinueWithContext}
                                className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-xl hover:bg-sky-50 text-left transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                <div className="w-7 h-7 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0 mt-0.5">
                                  <RotateCcw size={13} />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-black text-slate-900">
                                    {isVi ? 'Mở phiên mới & Giữ ngữ cảnh' : 'New Chat · Keep Context'}
                                  </div>
                                  <div className="text-[10.5px] text-slate-500 leading-snug">
                                    {isVi
                                      ? 'Reset vòng về 0% nhưng tự tóm tắt & mang theo mạch trao đổi cũ sang phiên mới.'
                                      : 'Resets ring to 0% while handing off a summary of this conversation.'}
                                  </div>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={handleNewChat}
                                className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-xl hover:bg-slate-100 text-left transition cursor-pointer"
                              >
                                <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                                  <Plus size={14} />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-black text-slate-900">
                                    {isVi ? 'Mở phiên mới (Không ngữ cảnh)' : 'Fresh Chat · No Context'}
                                  </div>
                                  <div className="text-[10.5px] text-slate-500 leading-snug">
                                    {isVi
                                      ? 'Bắt đầu trắng hoàn toàn cho chủ đề hoặc Brand mới.'
                                      : 'Start completely clean for a new topic or Brand.'}
                                  </div>
                                </div>
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })()}

                  {sending ? (
                    <button
                      type="button"
                      onClick={handleStopStreaming}
                      className="w-9 h-9 rounded-full bg-slate-900 dark:bg-white hover:opacity-90 text-white dark:text-slate-900 inline-flex items-center justify-center shadow-xs transition cursor-pointer"
                      title={t('Stop')}
                    >
                      <Square size={12} fill="currentColor" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSend()}
                      disabled={!input.trim() && !selectedSlashCmd}
                      className="w-9 h-9 rounded-full bg-slate-900 dark:bg-white hover:opacity-90 disabled:opacity-30 disabled:cursor-not-allowed text-white dark:text-slate-900 flex items-center justify-center shrink-0 shadow-xs transition cursor-pointer"
                      title={t('Send message')}
                    >
                      <Send size={14} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            <p className="text-center text-[10px] text-slate-400 mt-1.5">
              Core Hub AI Gateway · {workspaceTab === 'cowork' ? (isVi ? 'Chế độ Cowork (CMS Agent)' : 'Cowork Mode (CMS Agent)') : (isVi ? 'Chế độ Chat AI' : 'Chat AI Mode')}
              {replyLanguage !== 'auto' ? ` · ${replyLanguage.toUpperCase()}` : ''}
              {activeSessionId ? ` • Session #${activeSessionId} (${messages.length} msgs)` : ''}
              {sessionTotalTokens > 0 ? ` • ${isVi ? 'Credit đã dùng' : 'Credits used'}: ${sessionTotalTokens.toLocaleString()} cr` : ''}
            </p>
          </div>
        </div>
      </div>

      {/* Right Panel: Visual Canvas & Live Artifacts (Chat AI + Cowork Pro) */}
      {artifactsPanelOpen && (
        <aside className="hidden lg:flex w-80 shrink-0 border-l border-slate-200 bg-slate-50/70 flex-col">
          <div className="px-4 py-3 border-b border-slate-200/80 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <Layers size={14} />
              </div>
              <div>
                <div className="text-xs font-black text-slate-900">
                  {isVi ? 'Kết quả & Artifacts' : 'Live Artifacts & Results'}
                </div>
                <div className="text-[10px] text-slate-500">
                  {isVi ? 'Dữ liệu thật vừa thao tác trên CMS' : 'Real records created or updated in CMS'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {coworkArtifacts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCoworkArtifacts([])}
                  className="px-2 py-1 rounded-lg hover:bg-slate-200/70 text-[10px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  {isVi ? 'Xóa' : 'Clear'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setArtifactsPanelOpen(false)}
                className="w-7 h-7 rounded-lg hover:bg-slate-200/70 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {coworkArtifacts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white/80 p-4 text-center space-y-2">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                  <Wrench size={16} />
                </div>
                <div className="text-xs font-bold text-slate-800">
                  {isVi ? 'Chưa có Artifact nào' : 'No Artifacts Yet'}
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  {isVi
                    ? 'Khi Cowork tạo bài Review Nháp, sửa SEO, thêm mã giảm giá hoặc tạo bài Social, kết quả thật sẽ xuất hiện ngay tại đây để bạn duyệt 1-click.'
                    : 'Whenever Cowork creates a Review Draft, fixes SEO, adds an Offer, or queues a Social Post, live deliverables will appear here for 1-click review.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {coworkArtifacts.map((art) => (
                  <div
                    key={`${art.type}-${art.id}`}
                    className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2 shadow-2xs hover:border-emerald-300 transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                          art.type === 'POST_DRAFT' || art.type === 'POST_PUBLISHED' || art.type === 'POST_SEO_FIXED'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : art.type === 'OFFER'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : art.type === 'SOCIAL_POST'
                                ? 'bg-cyan-50 text-cyan-700 border border-cyan-200'
                                : art.type === 'SEO_ISSUE'
                                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                  : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                        }`}
                      >
                        {art.type === 'POST_DRAFT'
                          ? isVi ? 'Bài Nháp Review' : 'Review Draft'
                          : art.type === 'POST_PUBLISHED'
                            ? isVi ? 'Đã Xuất Bản' : 'Published'
                            : art.type === 'POST_SEO_FIXED'
                              ? isVi ? 'Đã Sửa SEO' : 'SEO Fixed'
                              : art.type === 'SOCIAL_POST'
                                ? isVi ? 'Hàng chờ Social' : 'Social Draft'
                                : art.type === 'OFFER'
                                  ? isVi ? 'Mã giảm giá' : 'Offer / Coupon'
                                  : art.type === 'SEO_ISSUE'
                                    ? isVi ? 'Cần sửa SEO' : 'SEO Issue'
                                    : art.type === 'IMAGE'
                                      ? isVi ? 'Ảnh AI Canvas' : 'AI Image'
                                      : art.type === 'VIDEO_CANVAS'
                                        ? isVi ? 'Video Canvas' : 'Video Canvas'
                                        : art.type === 'WEB_SOURCE'
                                        ? isVi ? 'Nguồn dẫn chứng' : 'Web Source'
                                        : art.type === 'NAVIGATE'
                                          ? isVi ? 'Điều hướng CMS' : 'Navigate'
                                          : art.type === 'REDIRECT_LINK'
                                            ? isVi ? 'Link /r/' : 'Redirect'
                                            : art.type === 'KNOWLEDGE'
                                              ? isVi ? 'Kho Kiến Thức' : 'Knowledge'
                                              : art.type === 'AI_JOB'
                                                ? 'AI Job'
                                                : isVi ? 'Thương hiệu' : 'Store'}
                      </span>
                      {art.id != null && <span className="font-mono text-[10px] font-bold text-slate-400">#{art.id}</span>}
                    </div>
                    <div className="text-xs font-black text-slate-900 line-clamp-2">{art.title}</div>
                    {art.subtitle && art.type !== 'VIDEO_CANVAS' && (
                      <div className="text-[11px] text-slate-500 line-clamp-2">{art.subtitle}</div>
                    )}
                    <VisualArtifactExtra art={art} />
                    <div className="flex items-center gap-1.5 pt-1">
                      {art.editUrl && (
                        <Link
                          href={art.editUrl}
                          className="flex-1 h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 transition"
                        >
                          <Pencil size={11} />
                          <span>{isVi ? 'Mở chỉnh sửa' : 'Open Editor'}</span>
                        </Link>
                      )}
                      {art.type === 'POST_DRAFT' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleSend(
                              isVi
                                ? `Hãy xuất bản bài viết nháp #${art.id} ngay bây giờ.`
                                : `Publish draft post #${art.id} right now.`
                            )
                          }
                          disabled={sending}
                          className="h-7 px-2.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-[11px] font-bold inline-flex items-center justify-center gap-1 transition cursor-pointer"
                        >
                          <span>{isVi ? 'Duyệt đăng' : 'Publish'}</span>
                        </button>
                      )}
                      {art.publicUrl && (
                        <a
                          href={art.publicUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="h-7 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-bold inline-flex items-center justify-center gap-1 transition"
                        >
                          <ExternalLink size={11} />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2">
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                {isVi ? 'Cowork Pro · Website DNA + 14 Tools' : 'Cowork Pro · Website DNA + 14 Tools'}
              </div>
              <div className="space-y-1.5 text-[11px] text-slate-600">
                {(isVi
                  ? [
                      'Website DNA: Tự hiểu toàn bộ số liệu sống của web',
                      'Chấm điểm Sức khỏe Website (/100) theo 4 trụ cột',
                      'Tìm rò rỉ doanh thu & Soi sâu từng Brand',
                      'Phân tích ảnh chụp (Ads, Banner) & File CSV/TXT',
                      'Chẩn đoán hiệu suất Ads, CAPI & Social ROAS',
                      'Tạo & lưu bài Review Nháp vào PostgreSQL',
                      'Quét & Tự động sửa Meta SEO bài viết',
                      'Duyệt & Xuất bản bài Nháp 1-click',
                      'Tắt tự động Coupon / Offer đã hết hạn',
                      'Tạo bài Social từ bài Review vào hàng chờ',
                      'Tìm Brand hot chưa có Review & Thêm Offer',
                      'Đọc & soạn trả lời liên hệ khách hàng',
                    ]
                  : [
                      'Website DNA: Live real-time site context injected',
                      '100-Point Website Health Score across 4 pillars',
                      'Find affiliate revenue leaks & Deep-dive any Brand',
                      'Analyze screenshots (Ads, Banners) & CSV/TXT files',
                      'Diagnose Ads Clicks, CAPI & Social ROAS funnel',
                      'Auto-write & save Review Drafts in PostgreSQL',
                      'Audit & auto-fix missing SEO metadata',
                      '1-click publish approved Draft posts',
                      'Auto-deactivate expired coupons & offers',
                      'Queue Social Hub posts from Review articles',
                      'Find unreviewed top stores & create new offers',
                      'Summarize & draft replies to inquiries',
                    ]
                ).map((label, i) => (
                  <div key={i} className="flex items-center gap-1.5">
                    <CheckCircle2 size={12} className="text-emerald-500 shrink-0" />
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Quick Create Post Studio Modal */}
      {showCreatePostModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !creatingPost && setShowCreatePostModal(false)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-brand-primary/10 text-brand-primary flex items-center justify-center">
                  <FilePlus2 size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">{t('Quick Create Article with AI')}</h3>
                  <p className="text-[11px] text-slate-500">
                    {t('AI writes & pre-fills the Post Editor so you can review before creating')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={creatingPost}
                onClick={() => setShowCreatePostModal(false)}
                className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 inline-flex items-center justify-center transition cursor-pointer disabled:opacity-40"
              >
                <X size={16} />
              </button>
            </div>

            {/* Form Body */}
            <div className="p-5 space-y-4">
              {/* Step 1: Article Type */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                  {t('Article Type')}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCreateMode('review')}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      createMode === 'review'
                        ? 'border-brand-primary bg-brand-primary/5 ring-2 ring-brand-primary/15'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-black text-slate-900">⭐ {t('Store / Product Review')}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{t('Uses real DB store info & coupons')}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateMode('news')}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      createMode === 'news'
                        ? 'border-brand-primary bg-brand-primary/5 ring-2 ring-brand-primary/15'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-black text-slate-900">📰 {t('News / Editorial Guide')}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{t('From topic or reference URL')}</div>
                  </button>
                </div>
              </div>

              {/* Step 2: Store Picker (for Review) */}
              {createMode === 'review' && (
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                    {t('Select Partner Store')}
                  </label>
                  <AdminSearchableSelect
                    value={createStoreSlug}
                    onChange={setCreateStoreSlug}
                    placeholder={t('Choose a Store (auto-injects live coupons)...')}
                    searchPlaceholder={t('Search store...')}
                    triggerClassName="h-10 bg-slate-50 border-slate-200 text-xs"
                    options={[
                      { value: '', label: t('No specific store (use custom topic below)') },
                      ...stores.map<SelectOption>((s) => ({
                        value: s.slug,
                        label: s.name,
                        sublabel: `/stores/${s.slug}`,
                      })),
                    ]}
                  />
                </div>
              )}

              {/* Step 3: Topic / Focus */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                  {createMode === 'review' ? t('Focus / Angle (Optional)') : t('Topic or Headline')}
                </label>
                <input
                  type="text"
                  value={createTopic}
                  onChange={(e) => setCreateTopic(e.target.value)}
                  placeholder={
                    createMode === 'review'
                      ? t('e.g. Honest 2026 review, pricing, pros/cons & best promo codes')
                      : t('e.g. Top 5 Best Black Friday Tech Deals Worth Buying')
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-primary outline-none text-xs text-slate-900 transition"
                />
              </div>

              {/* Optional Reference URL */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                  {t('Reference URL (Optional)')}
                </label>
                <input
                  type="url"
                  value={createSourceUrl}
                  onChange={(e) => setCreateSourceUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-primary outline-none text-xs font-mono text-slate-900 transition"
                />
              </div>

              {/* Language & Word Count */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                    {t('Language')}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['Vietnamese', 'English'] as const).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => setCreateLanguage(lang)}
                        className={`h-9 rounded-xl border text-xs font-bold transition cursor-pointer ${
                          createLanguage === lang
                            ? 'border-brand-primary bg-brand-primary/10 text-brand-primary'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {lang === 'Vietnamese' ? '🇻🇳 VI' : '🇺🇸 EN'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                    {t('Article Length')}
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { val: 700, label: '700w' },
                      { val: 1100, label: '1100w' },
                      { val: 1800, label: '1800w' },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => setCreateWordCount(opt.val)}
                        className={`h-9 rounded-xl border text-[11px] font-bold transition cursor-pointer ${
                          createWordCount === opt.val
                            ? 'border-brand-primary bg-brand-primary/10 text-brand-primary'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={creatingPost}
                onClick={handleDraftPostInChat}
                className="h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-40"
              >
                <MessageSquare size={13} />
                <span>{t('Draft in Chat First')}</span>
              </button>
              <button
                type="button"
                disabled={creatingPost}
                onClick={handleGenerateAndReviewPost}
                className="h-9 px-4 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer disabled:opacity-60"
              >
                {creatingPost ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                <span>{creatingPost ? t('Generating & Filling Editor...') : t('Generate & Review in Editor')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Usage Guide Modal (Wide Pro Edition) */}
      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-5xl max-h-[90vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
                  <BookOpen size={20} />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    {isVi ? 'Hướng dẫn sử dụng Trợ lý AI & Bảng Lệnh Nhanh (/)' : 'AI Assistant, Cowork Pro & Slash Commands (/) Guide'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {SITE_NAME} • Chat AI + Cowork Pro (Website DNA & 14 Live Tools)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 inline-flex items-center justify-center transition cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Section 1: 3-Step Quick Start (Updated for Chat AI | Cowork Pro) */}
              <div className="space-y-2.5">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                  {isVi ? 'Bắt đầu nhanh trong 3 bước' : '3-Step Quick Start'}
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {[
                    {
                      step: '1',
                      title: isVi ? 'Chọn tab Chat AI hoặc Cowork Pro' : 'Choose Chat AI or Cowork Pro',
                      desc: isVi
                        ? 'Dùng Chat AI để hỏi đáp, viết lách, dịch thuật. Chuyển sang Cowork Pro khi muốn phân tích số liệu thật (Website DNA) và thực thi trực tiếp vào CMS.'
                        : 'Use Chat AI for writing & Q&A. Switch to Cowork Pro for Website DNA audits and live PostgreSQL execution.',
                    },
                    {
                      step: '2',
                      title: isVi ? 'Chọn ngôn ngữ 🌐 & Dán ảnh Ctrl+V' : 'Pick Language 🌐 & Paste Screenshots',
                      desc: isVi
                        ? 'Chọn 🌐 [Auto | VI | EN] ở góc trên để ép AI viết bài tiếng Anh kể cả khi bạn ra lệnh tiếng Việt. Dán thẳng ảnh Ads / Banner bằng Ctrl+V hoặc đính kèm file CSV.'
                        : 'Use 🌐 [Auto | VI | EN] to control AI output language. Paste screenshots with Ctrl+V or attach CSV/TXT files.',
                    },
                    {
                      step: '3',
                      title: isVi ? 'Gõ "/" tìm lệnh nhanh & Bấm chạy' : 'Type "/" to Search Commands & Run',
                      desc: isVi
                        ? 'Gõ "/" hoặc bấm nút Lệnh nhanh → gõ từ khóa không dấu để lọc → chọn thẻ pill màu rồi nhấn Enter chạy ngay (hoặc thêm tên Brand).'
                        : 'Type "/" or click Slash Prompts → filter by keyword → pick a colored command pill and hit Enter.',
                    },
                  ].map((s) => (
                    <div key={s.step} className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5">
                      <span className="w-6 h-6 rounded-lg bg-brand-primary text-white text-xs font-black inline-flex items-center justify-center">
                        {s.step}
                      </span>
                      <div className="text-xs font-black text-slate-900">{s.title}</div>
                      <p className="text-[11.5px] text-slate-600 leading-relaxed">{s.desc}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Section 2: Interactive Slash Commands Reference Grid */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                    {isVi
                      ? `Bảng Lệnh Nhanh (/) — Bấm "Dùng ngay" để điền vào ô chat (${AI_SLASH_PROMPTS.length} lệnh)`
                      : `Quick Slash Commands (/) — Click "Use" to insert (${AI_SLASH_PROMPTS.length} commands)`}
                  </h4>
                  <div className="flex items-center gap-2 text-[10px] font-bold">
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">Cowork Pro</span>
                    <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">{isVi ? 'Hướng dẫn' : 'Guide'}</span>
                    <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">Chat AI</span>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {AI_SLASH_PROMPTS.map((cmd) => {
                    const isCms = isCmsSlashCommand(cmd.command);
                    const isHelp = cmd.command === '/help';
                    return (
                      <div
                        key={cmd.command}
                        className="p-3 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-3 hover:border-indigo-300 transition"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`px-2 py-0.5 rounded-md font-mono text-[11px] font-black border ${
                                isHelp
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : isCms
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                              }`}
                            >
                              {cmd.command}
                            </span>
                            <span className="text-xs font-black text-slate-900 truncate">{t(cmd.label)}</span>
                          </div>
                          <p className="text-[11px] text-slate-500 line-clamp-2">{t(cmd.desc)}</p>
                          <div className="pt-0.5 text-[10.5px] font-mono text-indigo-600/90 truncate">
                            <span className="font-sans font-bold text-slate-400 mr-1">{isVi ? 'VD:' : 'Ex:'}</span>
                            {cmd.example}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setShowGuideModal(false);
                            setSelectedSlashCmd(cmd);
                            setInput('');
                            if (isCms && workspaceTab !== 'cowork') {
                              setWorkspaceTab('cowork');
                              setEnableTools(true);
                            }
                            textareaRef.current?.focus();
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-brand-primary hover:text-white text-[11px] font-bold text-slate-700 inline-flex items-center gap-1 transition cursor-pointer shrink-0"
                        >
                          <span>{isVi ? 'Dùng ngay' : 'Use'}</span>
                          <ArrowUpRight size={12} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Section 3: Pro Tips & Safety Notice side by side */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-8 p-4 rounded-xl border border-amber-200/80 bg-amber-50/60 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-black text-amber-900">
                    <Lightbulb size={14} className="text-amber-600" />
                    <span>{t('Pro Tips')}</span>
                  </div>
                  <ul className="space-y-1.5 text-[11.5px] text-slate-700 leading-relaxed">
                    {AI_USAGE_GUIDE_TIPS.map((tip, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-amber-500 font-black">•</span>
                        <span>{t(tip)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="md:col-span-4 p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-black text-emerald-900">
                      <ShieldCheck size={15} className="text-emerald-600 shrink-0" />
                      <span>{isVi ? 'An toàn dữ liệu tuyệt đối' : '100% Safe Execution'}</span>
                    </div>
                    <p className="text-[11.5px] text-slate-700 leading-relaxed">
                      {t('All AI write actions create DRAFT posts or logged offers and never delete production data.')}
                    </p>
                  </div>
                  <Link
                    href="/admin/guide"
                    onClick={() => setShowGuideModal(false)}
                    className="w-full h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition"
                  >
                    <BookOpen size={12} />
                    <span>{isVi ? 'Xem Cẩm nang A → Z' : 'Full A → Z Manual'}</span>
                  </Link>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
              <Link
                href="/admin/guide"
                onClick={() => setShowGuideModal(false)}
                className="text-xs font-bold text-indigo-600 hover:underline inline-flex items-center gap-1"
              >
                <span>{isVi ? 'Mở trang Hướng dẫn sử dụng chi tiết (/admin/guide)' : 'Open Full User Guide (/admin/guide)'}</span>
                <ArrowUpRight size={13} />
              </Link>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="px-5 py-2 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-white text-xs font-bold transition cursor-pointer"
              >
                {t('Got it')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
