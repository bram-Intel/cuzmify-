'use client';

import React from 'react';
import { Check, Palette, RotateCcw } from 'lucide-react';

export const BRAND_COLOR_SWATCHES = [
  { hex: '#0D5771', label: 'Deep Teal' },
  { hex: '#D4A84F', label: 'Warm Gold' },
  { hex: '#C95B7A', label: 'Dusty Rose' },
  { hex: '#1E40AF', label: 'Royal Navy' },
  { hex: '#059669', label: 'Emerald' },
  { hex: '#E5482B', label: 'Coral Red' },
  { hex: '#7C3AED', label: 'Violet' },
  { hex: '#0F172A', label: 'Jet Ink' },
] as const;

interface BrandColorPickerProps {
  value?: string;
  onChange: (nextHex: string) => void;
  label?: string;
  helperText?: string;
  compact?: boolean;
}

/**
 * Clean, zero-jargon Brand Color picker shared across Onboarding Step 1 and
 * Business Setup -> Brand, Niche & Bio. Empty string means "Let template decide".
 */
export function BrandColorPicker({
  value = '',
  onChange,
  label = 'Brand Color (Optional)',
  helperText = 'Pick your signature color or leave on Auto to let each template style it.',
  compact = false,
}: BrandColorPickerProps) {
  const cleanHex = /^#[0-9a-f]{6}$/i.test(value.trim()) ? value.trim().toUpperCase() : '';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11px] font-bold text-[#0D5771] uppercase tracking-wider font-mono flex items-center gap-1.5">
          <Palette className="w-3.5 h-3.5" />
          <span>{label}</span>
        </label>
        {cleanHex ? (
          <button
            type="button"
            onClick={() => onChange('')}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] font-bold cursor-pointer transition-colors"
            title="Clear brand color and use template defaults"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            <span>Auto</span>
          </button>
        ) : (
          <span className="text-[10px] font-mono font-semibold text-slate-400">Auto (Template)</span>
        )}
      </div>

      {!compact && helperText ? (
        <p className="text-[11px] text-slate-500 leading-snug">{helperText}</p>
      ) : null}

      <div className="flex items-center flex-wrap gap-2">
        {BRAND_COLOR_SWATCHES.map((swatch) => {
          const isSelected = cleanHex === swatch.hex.toUpperCase();
          return (
            <button
              key={swatch.hex}
              type="button"
              onClick={() => onChange(isSelected ? '' : swatch.hex)}
              title={swatch.label}
              aria-label={`Select ${swatch.label} (${swatch.hex})`}
              className={`w-7 h-7 rounded-full border-2 flex items-center justify-center cursor-pointer transition-transform ${
                isSelected
                  ? 'border-slate-900 scale-110 ring-2 ring-[#0D5771]/25'
                  : 'border-white shadow-xs hover:scale-105'
              }`}
              style={{ backgroundColor: swatch.hex }}
            >
              {isSelected && <Check className="w-3.5 h-3.5 text-white drop-shadow-xs" />}
            </button>
          );
        })}

        {/* Custom Color Picker Pill */}
        <label
          className={`inline-flex items-center gap-1.5 px-2.5 h-7 rounded-full border text-[11px] font-semibold cursor-pointer transition-colors ${
            cleanHex && !BRAND_COLOR_SWATCHES.some((s) => s.hex.toUpperCase() === cleanHex)
              ? 'border-[#0D5771] bg-[#0D5771]/8 text-[#0D5771]'
              : 'border-slate-200 bg-slate-50 hover:bg-white text-slate-600'
          }`}
          title="Choose any custom brand hex color"
        >
          <input
            type="color"
            value={cleanHex || '#0D5771'}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            className="w-4 h-4 rounded-full border-0 p-0 cursor-pointer bg-transparent"
            aria-label="Custom brand color"
          />
          <span className="font-mono text-[10px]">{cleanHex || 'Custom'}</span>
        </label>
      </div>
    </div>
  );
}
