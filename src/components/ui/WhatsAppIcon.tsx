import React from 'react';
import { CZ_SOCIAL_ICONS } from '@/core/social-icon-paths';

export function WhatsAppIcon({
  className = 'w-5 h-5',
  title = 'WhatsApp',
}: {
  className?: string;
  title?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      aria-label={title}
      className={className}
    >
      <path d={CZ_SOCIAL_ICONS.whatsapp.path} />
    </svg>
  );
}
