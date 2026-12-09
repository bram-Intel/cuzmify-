'use client';

import React, { useEffect, useState } from 'react';

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function computeRemaining(targetIso: string) {
  const targetMs = Date.parse(targetIso);
  if (Number.isNaN(targetMs)) return null;
  const diffMs = targetMs - Date.now();
  if (diffMs <= 0) return { expired: true, days: '00', hours: '00', minutes: '00', seconds: '00' };
  const totalSec = Math.floor(diffMs / 1000);
  return {
    expired: false,
    days: pad2(Math.floor(totalSec / 86400)),
    hours: pad2(Math.floor((totalSec % 86400) / 3600)),
    minutes: pad2(Math.floor((totalSec % 3600) / 60)),
    seconds: pad2(totalSec % 60),
  };
}

export function CountdownIsland({
  targetIso,
  expiredText = 'Booking window closed',
  accentVar,
}: {
  targetIso: string;
  expiredText?: string;
  accentVar: string;
}) {
  const [time, setTime] = useState<{
    expired: boolean;
    days: string;
    hours: string;
    minutes: string;
    seconds: string;
  } | null>(null);

  useEffect(() => {
    const tick = () => setTime(computeRemaining(targetIso));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [targetIso]);

  const d = time?.days ?? '00';
  const h = time?.hours ?? '00';
  const m = time?.minutes ?? '00';
  const s = time?.seconds ?? '00';

  return (
    <div
      className="cz-countdown-grid"
      data-cz-countdown={targetIso}
      data-expired-text={expiredText}
    >
      <div className="cz-countdown-unit">
        <span className="cz-countdown-val">{d}</span>
        <span className="cz-countdown-lbl">Days</span>
      </div>
      <div className="cz-countdown-unit">
        <span className="cz-countdown-val">{h}</span>
        <span className="cz-countdown-lbl">Hrs</span>
      </div>
      <div className="cz-countdown-unit">
        <span className="cz-countdown-val">{m}</span>
        <span className="cz-countdown-lbl">Min</span>
      </div>
      <div className="cz-countdown-unit">
        <span className="cz-countdown-val">{s}</span>
        <span className="cz-countdown-lbl">Sec</span>
      </div>
      {time?.expired ? (
        <span style={{ fontSize: 12, fontWeight: 700, color: accentVar }}>{expiredText}</span>
      ) : null}
    </div>
  );
}
