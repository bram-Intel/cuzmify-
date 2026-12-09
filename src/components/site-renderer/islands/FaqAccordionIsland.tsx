'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { BlueprintFaqItem } from '@/core/blueprint-schema';

export function FaqAccordionIsland({
  items,
  borderColor,
  cardBg,
  mutedColor,
}: {
  items: BlueprintFaqItem[];
  borderColor: string;
  cardBg: string;
  mutedColor: string;
}) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="cz-faq-list" data-cz-accordion="single" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {items.map((f, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div
            key={f.id || `faq-${idx}`}
            className="cz-faq-item"
            data-cuzmify-target-id={f.id || ''}
            data-cuzmify-item-index={idx}
            style={{
              border: `1px solid ${borderColor}`,
              background: cardBg,
              borderRadius: 14,
              padding: '15px 18px',
            }}
          >
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              className="cz-faq-summary"
              data-cuzmify-field="faq-question"
              data-cuzmify-item-index={idx}
              style={{
                width: '100%',
                background: 'transparent',
                border: 'none',
                padding: 0,
                color: 'inherit',
                font: 'inherit',
                fontSize: 14,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              <span>{f.question}</span>
              <ChevronDown
                className="w-4 h-4 shrink-0"
                style={{
                  transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />
            </button>
            {isOpen && (
              <p
                data-cuzmify-field="faq-answer"
                data-cuzmify-item-index={idx}
                style={{
                  margin: '10px 0 0',
                  fontSize: 13,
                  lineHeight: 1.65,
                  color: mutedColor,
                }}
              >
                {f.answer}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
