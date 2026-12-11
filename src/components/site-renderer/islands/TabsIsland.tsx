'use client';

import React, { useState } from 'react';

export interface TabIslandItem {
  id: string;
  label: string;
  detail: string;
  iconSvg?: string;
  rawIndex?: number;
}

export function TabsIsland({
  items,
  accentVar,
  surfaceVar,
  borderVar,
  mutedVar,
}: {
  items: TabIslandItem[];
  accentVar: string;
  surfaceVar: string;
  borderVar: string;
  mutedVar: string;
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  if (items.length === 0) return null;
  const active = items[activeIdx] || items[0];

  return (
    <div data-cz-tabs="" style={{ ['--cz-active-accent' as string]: accentVar }}>
      <div className="cz-tab-list" role="tablist">
        {items.map((item, idx) => {
          const isSelected = idx === activeIdx;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveIdx(idx)}
              className={isSelected ? 'is-active' : ''}
              data-cz-tab={`tab-${idx}`}
            >
              {item.iconSvg ? <span dangerouslySetInnerHTML={{ __html: item.iconSvg }} /> : null}
              <span data-cuzmify-field="custom-item-label" data-cuzmify-item-index={item.rawIndex ?? idx}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        data-cz-tab-panel={`tab-${activeIdx}`}
        style={{
          padding: '22px 24px',
          borderRadius: 16,
          border: `1px solid ${borderVar}`,
          background: surfaceVar,
        }}
      >
        <h3
          data-cuzmify-field="custom-item-label"
          data-cuzmify-item-index={active.rawIndex ?? activeIdx}
          style={{ margin: '0 0 8px', fontSize: 16, fontWeight: 700, color: accentVar }}
        >
          {active.label}
        </h3>
        {active.detail ? (
          <p
            data-cuzmify-field="custom-item-detail"
            data-cuzmify-item-index={active.rawIndex ?? activeIdx}
            style={{ margin: 0, fontSize: 14, lineHeight: 1.7, color: mutedVar }}
          >
            {active.detail}
          </p>
        ) : null}
      </div>
    </div>
  );
}
