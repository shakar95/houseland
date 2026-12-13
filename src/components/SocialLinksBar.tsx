import { Globe, MessageCircle, Send } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import type { Lang } from '@/i18n';
import type { SocialLink, SocialPlatform } from '@/types';

export const SOCIAL_PLATFORMS: {
  id: SocialPlatform;
  name: string;
  labels: Record<Lang, string>;
  placeholder: string;
  badgeClass: string;
}[] = [
  {
    id: 'facebook',
    name: 'Facebook',
    labels: { ku: 'فەیسبووک (Facebook)', ar: 'فيسبوك (Facebook)', en: 'Facebook' },
    placeholder: 'https://facebook.com/...',
    badgeClass: 'border-blue-500/35 bg-blue-500/15 text-blue-300 hover:bg-blue-500/25',
  },
  {
    id: 'instagram',
    name: 'Instagram',
    labels: { ku: 'ئینستاگرام (Instagram)', ar: 'إنستغرام (Instagram)', en: 'Instagram' },
    placeholder: 'https://instagram.com/...',
    badgeClass: 'border-pink-500/35 bg-pink-500/15 text-pink-300 hover:bg-pink-500/25',
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    labels: { ku: 'تیکتۆک (TikTok)', ar: 'تيك توك (TikTok)', en: 'TikTok' },
    placeholder: 'https://tiktok.com/@...',
    badgeClass: 'border-cyan-400/35 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    labels: { ku: 'یوتیوب (YouTube)', ar: 'يوتيوب (YouTube)', en: 'YouTube' },
    placeholder: 'https://youtube.com/@...',
    badgeClass: 'border-red-500/35 bg-red-500/15 text-red-300 hover:bg-red-500/25',
  },
  {
    id: 'snapchat',
    name: 'Snapchat',
    labels: { ku: 'سناپچات (Snapchat)', ar: 'سناب شات (Snapchat)', en: 'Snapchat' },
    placeholder: 'https://snapchat.com/add/...',
    badgeClass: 'border-yellow-400/35 bg-yellow-400/15 text-yellow-200 hover:bg-yellow-400/25',
  },
  {
    id: 'telegram',
    name: 'Telegram',
    labels: { ku: 'تێلێگرام (Telegram)', ar: 'تيليجرام (Telegram)', en: 'Telegram' },
    placeholder: 'https://t.me/...',
    badgeClass: 'border-sky-400/35 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    labels: { ku: 'واتسئاپ (WhatsApp)', ar: 'واتساب (WhatsApp)', en: 'WhatsApp' },
    placeholder: 'https://wa.me/964...',
    badgeClass: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25',
  },
  {
    id: 'x',
    name: 'X',
    labels: { ku: 'ئێکس (X / Twitter)', ar: 'إكس (X / Twitter)', en: 'X / Twitter' },
    placeholder: 'https://x.com/...',
    badgeClass: 'border-royal-500/40 bg-royal-800/70 text-royal-100 hover:bg-royal-700',
  },
  {
    id: 'website',
    name: 'Website',
    labels: { ku: 'وێبسایت (Website)', ar: 'الموقع الإلكتروني (Website)', en: 'Website' },
    placeholder: 'https://...',
    badgeClass: 'border-gold-500/35 bg-gold-500/15 text-gold-300 hover:bg-gold-500/25',
  },
];

export function getPlatformLabel(platform: string, lang: Lang): string {
  const meta = getPlatformMeta(platform);
  return meta.labels[lang] || meta.name;
}

export function getPlatformMeta(platform: string) {
  return SOCIAL_PLATFORMS.find((p) => p.id === platform) ?? SOCIAL_PLATFORMS[SOCIAL_PLATFORMS.length - 1];
}

export function SocialIcon({ platform, className = 'h-4 w-4' }: { platform: string; className?: string }) {
  switch (platform) {
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.9.3-1.5 1.6-1.5h1.7V4.9c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2V11H7.5v3h2.7v8h3.3z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.69a8.18 8.18 0 0 0 4.78 1.52V6.75a4.85 4.85 0 0 1-1.01-.06z" />
        </svg>
      );
    case 'youtube':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z" />
        </svg>
      );
    case 'snapchat':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 2.5c-3.2 0-5.4 2.2-5.4 5.5 0 .7.1 1.6.2 2.4-.5.2-1.1.3-1.5.1-.3-.1-.6 0-.7.3-.1.3 0 .6.3.8.6.4 1.3.7 1.9.8-.2.9-.8 2.2-2.2 2.8-.4.2-.6.5-.5.8.1.4.5.6 1.2.8.8.2 1.3.5 1.5.9.2.4.5.5.9.5.5 0 1.2-.2 2.1-.2.7 0 1.2.4 2.2.4s1.5-.4 2.2-.4c.9 0 1.6.2 2.1.2.4 0 .7-.1.9-.5.2-.4.7-.7 1.5-.9.7-.2 1.1-.4 1.2-.8.1-.3-.1-.6-.5-.8-1.4-.6-2-1.9-2.2-2.8.6-.1 1.3-.4 1.9-.8.3-.2.4-.5.3-.8-.1-.3-.4-.4-.7-.3-.4.2-1 .1-1.5-.1.1-.8.2-1.7.2-2.4 0-3.3-2.2-5.5-5.4-5.5z" />
        </svg>
      );
    case 'telegram':
      return <Send className={className} />;
    case 'whatsapp':
      return <MessageCircle className={className} />;
    case 'x':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    default:
      return <Globe className={className} />;
  }
}

export function normalizeSocialUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '#';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function SocialLinksBar({
  links,
  compact = false,
}: {
  links?: SocialLink[];
  compact?: boolean;
}) {
  const { lang } = useLanguage();
  const valid = (links ?? []).filter((l) => l && l.url?.trim());
  if (valid.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {valid.map((item) => {
        const meta = getPlatformMeta(item.platform);
        const defaultName = getPlatformLabel(item.platform, lang).split(' ')[0];
        const text = item.label?.trim() || defaultName;
        return (
          <a
            key={item.id}
            href={normalizeSocialUrl(item.url)}
            target="_blank"
            rel="noreferrer"
            className={`inline-flex items-center gap-1.5 rounded-xl border font-semibold transition active:scale-95 ${
              compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-xs'
            } ${meta.badgeClass}`}
          >
            <SocialIcon platform={item.platform} className="h-3.5 w-3.5 shrink-0" />
            <span>{text}</span>
          </a>
        );
      })}
    </div>
  );
}
