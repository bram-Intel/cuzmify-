/**
 * CUZMIFY ICON REGISTRY (Engine Primitive v1)
 *
 * Single source of truth for crisp, inline, zero-CDN SVGs across:
 * - Published sites (`/s/[domain]`, `/site/[id]`)
 * - Mobile & Desktop Studio previews
 * - AI Copilot & MCP tool injections (`{{icon:name}}` or `<span data-cz-icon="name"></span>`)
 * - Future React Server Component block renderer (Path 2)
 *
 * Brand icons come directly from `simple-icons` (tree-shaken ESM named imports).
 * UI icons use Lucide-standard 24x24 geometric stroke primitives.
 */

import { CZ_SOCIAL_ICONS, type SocialIconDef } from './social-icon-paths';

export { CZ_SOCIAL_ICONS, type SocialIconDef };

export type SocialPlatform =
  | 'instagram'
  | 'tiktok'
  | 'whatsapp'
  | 'x'
  | 'youtube'
  | 'facebook'
  | 'snapchat'
  | 'threads'
  | 'pinterest'
  | 'linkedin'
  | 'telegram'
  | 'behance'
  | 'dribbble'
  | 'spotify'
  | 'googlemaps'
  | 'linktree'
  | 'vimeo'
  | 'discord'
  | 'website';

export interface UiIconDef {
  name: string;
  label: string;
  innerSvg: string;
}

export interface RenderCzIconOptions {
  size?: number;
  className?: string;
  color?: string; // CSS color, 'currentColor', or 'brand' (uses official brand hex for social icons)
  strokeWidth?: number;
  title?: string;
  style?: string;
}

export const CZ_UI_ICONS: Record<string, UiIconDef> = {
  'chevron-down': {
    name: 'chevron-down',
    label: 'Chevron Down',
    innerSvg: '<path d="m6 9 6 6 6-6"/>',
  },
  'chevron-up': {
    name: 'chevron-up',
    label: 'Chevron Up',
    innerSvg: '<path d="m18 15-6-6-6 6"/>',
  },
  'chevron-left': {
    name: 'chevron-left',
    label: 'Chevron Left',
    innerSvg: '<path d="m15 18-6-6 6-6"/>',
  },
  'chevron-right': {
    name: 'chevron-right',
    label: 'Chevron Right',
    innerSvg: '<path d="m9 18 6-6-6-6"/>',
  },
  'arrow-right': {
    name: 'arrow-right',
    label: 'Arrow Right',
    innerSvg: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  },
  'arrow-up-right': {
    name: 'arrow-up-right',
    label: 'Arrow Up Right',
    innerSvg: '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
  },
  calendar: {
    name: 'calendar',
    label: 'Calendar',
    innerSvg: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  },
  clock: {
    name: 'clock',
    label: 'Clock',
    innerSvg: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  },
  'map-pin': {
    name: 'map-pin',
    label: 'Location',
    innerSvg: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  },
  phone: {
    name: 'phone',
    label: 'Phone',
    innerSvg: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  },
  mail: {
    name: 'mail',
    label: 'Email',
    innerSvg: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  },
  globe: {
    name: 'globe',
    label: 'Website',
    innerSvg: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  },
  star: {
    name: 'star',
    label: 'Star',
    innerSvg: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  },
  heart: {
    name: 'heart',
    label: 'Heart',
    innerSvg: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  },
  check: {
    name: 'check',
    label: 'Check',
    innerSvg: '<path d="M20 6 9 17l-5-5"/>',
  },
  'check-circle': {
    name: 'check-circle',
    label: 'Verified Check',
    innerSvg: '<path d="M21.801 10A10 10 0 1 1 17 3.335"/><path d="m9 11 3 3L22 4"/>',
  },
  'shield-check': {
    name: 'shield-check',
    label: 'Verified Shield',
    innerSvg: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  },
  award: {
    name: 'award',
    label: 'Award',
    innerSvg: '<path d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526"/><circle cx="12" cy="8" r="6"/>',
  },
  camera: {
    name: 'camera',
    label: 'Camera',
    innerSvg: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  },
  scissors: {
    name: 'scissors',
    label: 'Scissors',
    innerSvg: '<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>',
  },
  palette: {
    name: 'palette',
    label: 'Palette',
    innerSvg: '<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>',
  },
  utensils: {
    name: 'utensils',
    label: 'Catering',
    innerSvg: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  },
  music: {
    name: 'music',
    label: 'Music',
    innerSvg: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  },
  home: {
    name: 'home',
    label: 'Home',
    innerSvg: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  },
  users: {
    name: 'users',
    label: 'Clients',
    innerSvg: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  },
  user: {
    name: 'user',
    label: 'User',
    innerSvg: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  },
  copy: {
    name: 'copy',
    label: 'Copy',
    innerSvg: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  },
  share: {
    name: 'share',
    label: 'Share',
    innerSvg: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>',
  },
  'external-link': {
    name: 'external-link',
    label: 'External Link',
    innerSvg: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  },
  play: {
    name: 'play',
    label: 'Play',
    innerSvg: '<polygon points="6 3 20 12 6 21 6 3"/>',
  },
  image: {
    name: 'image',
    label: 'Image',
    innerSvg: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  },
  video: {
    name: 'video',
    label: 'Video',
    innerSvg: '<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
  },
  'shopping-bag': {
    name: 'shopping-bag',
    label: 'Shop',
    innerSvg: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  },
  'credit-card': {
    name: 'credit-card',
    label: 'Payments',
    innerSvg: '<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/>',
  },
  tag: {
    name: 'tag',
    label: 'Price Tag',
    innerSvg: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
  },
  gift: {
    name: 'gift',
    label: 'Gift',
    innerSvg: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
  },
  zap: {
    name: 'zap',
    label: 'Instant',
    innerSvg: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  },
  menu: {
    name: 'menu',
    label: 'Menu',
    innerSvg: '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
  },
  close: {
    name: 'close',
    label: 'Close',
    innerSvg: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  },
  plus: {
    name: 'plus',
    label: 'Plus',
    innerSvg: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  },
  minus: {
    name: 'minus',
    label: 'Minus',
    innerSvg: '<path d="M5 12h14"/>',
  },
  info: {
    name: 'info',
    label: 'Info',
    innerSvg: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  },
  'message-circle': {
    name: 'message-circle',
    label: 'Chat',
    innerSvg: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  },
  send: {
    name: 'send',
    label: 'Send',
    innerSvg: '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
  },
  sliders: {
    name: 'sliders',
    label: 'Compare Sliders',
    innerSvg: '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
  },
  filter: {
    name: 'filter',
    label: 'Filter',
    innerSvg: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
  },
  sparkles: {
    name: 'sparkles',
    label: 'Sparkles',
    innerSvg: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/>',
  },
};

const ICON_ALIASES: Record<string, string> = {
  ig: 'instagram',
  insta: 'instagram',
  wa: 'whatsapp',
  twitter: 'x',
  'twitter-x': 'x',
  yt: 'youtube',
  fb: 'facebook',
  snap: 'snapchat',
  pin: 'pinterest',
  maps: 'googlemaps',
  'google-maps': 'googlemaps',
  website: 'globe',
  web: 'globe',
  location: 'map-pin',
  address: 'map-pin',
  email: 'mail',
  dropdown: 'chevron-down',
  'caret-down': 'chevron-down',
  'caret-up': 'chevron-up',
  tick: 'check',
  verified: 'shield-check',
  chat: 'message-circle',
  link: 'external-link',
  'x-mark': 'close',
  'before-after': 'sliders',
  compare: 'sliders',
  booking: 'calendar',
  time: 'clock',
  hours: 'clock',
};

export const CZ_SOCIAL_PLATFORM_NAMES = [
  ...Object.keys(CZ_SOCIAL_ICONS),
  'website',
] as SocialPlatform[];

export const CZ_ICON_NAMES: string[] = [
  ...Object.keys(CZ_SOCIAL_ICONS),
  ...Object.keys(CZ_UI_ICONS),
];

function escapeAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function sanitizeColor(color?: string): string | undefined {
  if (!color) return undefined;
  const trimmed = color.trim();
  if (/^(currentColor|#[0-9a-fA-F]{3,8}|var\(--cz-[a-z0-9-]+\)|rgba?\([\d.,\s%]+\))$/i.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

export function resolveCzIconName(rawName: string): string {
  const normalized = String(rawName || '')
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, '-')
    .replace(/[^a-z0-9-]/g, '');
  if (!normalized) return '';
  return ICON_ALIASES[normalized] || normalized;
}

export function isKnownCzIcon(rawName: string): boolean {
  const key = resolveCzIconName(rawName);
  return Boolean(CZ_SOCIAL_ICONS[key] || CZ_UI_ICONS[key]);
}

export function getSocialPlatformLabel(platform: string): string {
  const key = resolveCzIconName(platform);
  if (key === 'globe' || platform.toLowerCase() === 'website') return 'Website';
  return CZ_SOCIAL_ICONS[key]?.label || platform;
}

/**
 * Render a crisp, inline `<svg>` for any registered social brand or UI icon.
 * Returns empty string if the icon name is unknown.
 */
export function renderCzIcon(rawName: string, options?: RenderCzIconOptions): string {
  const key = resolveCzIconName(rawName);
  if (!key) return '';

  const size = Math.max(10, Math.min(64, Math.round(options?.size ?? 18)));
  const clsAttr = options?.className ? ` class="${escapeAttr(options.className)}"` : '';
  const ariaAttr = options?.title
    ? ` role="img" aria-label="${escapeAttr(options.title)}"`
    : ' aria-hidden="true"';

  const social = CZ_SOCIAL_ICONS[key];
  if (social) {
    const fill =
      options?.color === 'brand'
        ? social.brandColor
        : sanitizeColor(options?.color) || 'currentColor';
    const style = `flex-shrink:0;display:inline-block;vertical-align:middle;${options?.style ? options.style : ''}`;
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}"${clsAttr}${ariaAttr} data-cz-rendered-icon="${key}" style="${escapeAttr(style)}"><path d="${social.path}"/></svg>`;
  }

  const ui = CZ_UI_ICONS[key];
  if (ui) {
    const stroke = sanitizeColor(options?.color) || 'currentColor';
    const sw = Math.max(1.25, Math.min(3, Number(options?.strokeWidth ?? 2)));
    const style = `flex-shrink:0;display:inline-block;vertical-align:middle;${options?.style ? options.style : ''}`;
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"${clsAttr}${ariaAttr} data-cz-rendered-icon="${key}" style="${escapeAttr(style)}">${ui.innerSvg}</svg>`;
  }

  return '';
}

/**
 * Expand declarative icon tokens inside sanitized HTML from AI / templates / slots:
 * 1. `{{icon:instagram}}`, `{{icon:chevron-down:16}}`, `{{icon:tiktok:20:brand}}`
 * 2. `<span data-cz-icon="instagram" data-size="18" data-color="brand"></span>`
 *    (also supports `<i>` or `<div>` with `data-cz-icon="..."`)
 */
export function expandCzIconTokens(html: string): string {
  if (!html) return html;

  // 1. Expand {{icon:name[:size[:color]]}}
  let out = html.replace(
    /\{\{\s*icon:([a-z0-9_-]+)(?::(\d{1,2}))?(?::([a-z0-9#(),.%-]+))?\s*\}\}/gi,
    (match, name: string, sizeStr?: string, colorStr?: string) => {
      const svg = renderCzIcon(name, {
        size: sizeStr ? Number(sizeStr) : 18,
        color: colorStr,
      });
      return svg || match;
    }
  );

  // 2. Expand <span|i data-cz-icon="name" ...></span>
  out = out.replace(
    /<(span|i)\b([^>]*\bdata-cz-icon=["']([^"']+)["'][^>]*)>\s*<\/\1>/gi,
    (match, _tag: string, attrs: string, iconName: string) => {
      const sizeMatch = attrs.match(/\bdata-size=["'](\d{1,2})["']/i);
      const colorMatch = attrs.match(/\bdata-color=["']([^"']+)["']/i);
      const classMatch = attrs.match(/\bclass=["']([^"']+)["']/i);
      const svg = renderCzIcon(iconName, {
        size: sizeMatch ? Number(sizeMatch[1]) : 18,
        color: colorMatch ? colorMatch[1] : undefined,
        className: classMatch ? classMatch[1] : undefined,
      });
      return svg || match;
    }
  );

  return out;
}

/**
 * Normalize a creator's social platform + handle or URL into a safe clickable href.
 */
export function buildSocialPlatformUrl(platform: string, rawUrlOrHandle: string): string {
  const value = String(rawUrlOrHandle || '').trim();
  if (!value) return '';
  if (/^(?:javascript|data|vbscript):/i.test(value)) return '';
  if (/^https?:\/\//i.test(value) || /^mailto:/i.test(value) || /^tel:/i.test(value)) {
    return value;
  }

  const key = resolveCzIconName(platform);
  const cleanHandle = value.replace(/^@/, '').replace(/^\/+/, '');

  switch (key) {
    case 'instagram':
      return `https://instagram.com/${cleanHandle}`;
    case 'tiktok':
      return `https://tiktok.com/@${cleanHandle}`;
    case 'whatsapp': {
      const digits = value.replace(/[^\d]/g, '');
      return digits ? `https://wa.me/${digits}` : '';
    }
    case 'x':
      return `https://x.com/${cleanHandle}`;
    case 'youtube':
      return cleanHandle.startsWith('channel/') || cleanHandle.startsWith('c/')
        ? `https://youtube.com/${cleanHandle}`
        : `https://youtube.com/@${cleanHandle}`;
    case 'facebook':
      return `https://facebook.com/${cleanHandle}`;
    case 'snapchat':
      return `https://snapchat.com/add/${cleanHandle}`;
    case 'threads':
      return `https://threads.net/@${cleanHandle}`;
    case 'pinterest':
      return `https://pinterest.com/${cleanHandle}`;
    case 'linkedin':
      return cleanHandle.startsWith('company/') || cleanHandle.startsWith('in/')
        ? `https://linkedin.com/${cleanHandle}`
        : `https://linkedin.com/in/${cleanHandle}`;
    case 'telegram':
      return `https://t.me/${cleanHandle}`;
    case 'behance':
      return `https://behance.net/${cleanHandle}`;
    case 'dribbble':
      return `https://dribbble.com/${cleanHandle}`;
    case 'linktree':
      return `https://linktr.ee/${cleanHandle}`;
    default:
      return `https://${cleanHandle}`;
  }
}
