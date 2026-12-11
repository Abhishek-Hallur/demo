import { forwardRef, useEffect, useRef, useState } from 'react';

function useAnimatedValue(targetValue) {
  const isNumeric = typeof targetValue === 'number' && Number.isFinite(targetValue);
  const [display, setDisplay] = useState(targetValue);
  const prevRef = useRef(isNumeric ? 0 : targetValue);

  useEffect(() => {
    if (!isNumeric) {
      setDisplay(targetValue);
      return undefined;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      prevRef.current = targetValue;
      setDisplay(targetValue);
      return undefined;
    }

    const from = typeof prevRef.current === 'number' ? prevRef.current : 0;
    const to = targetValue;
    if (from === to) {
      setDisplay(to);
      return undefined;
    }

    const duration = 380;
    const start = performance.now();
    let rafId = 0;

    const step = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (to - from) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        prevRef.current = to;
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isNumeric, targetValue]);

  return display;
}

const CARD_TONE_CLASS = {
  tint: 'card-tint',
  beige: 'card-tint',
  danger: 'card-danger',
  rose: 'card-danger',
  coral: 'card-danger',
  amber: 'card-amber',
  gold: 'card-amber',
  primary: 'card-primary',
  brown: 'card-primary',
  emerald: 'card-primary'
};

export const Card = forwardRef(function Card(
  { tone = 'default', hero = false, interactive = false, className = '', children, ...props },
  ref
) {
  const toneClass = CARD_TONE_CLASS[tone] || '';

  return (
    <div
      ref={ref}
      className={['card', toneClass, hero ? 'card-hero' : '', interactive ? 'card-interactive' : '', className]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </div>
  );
});

export function StatCard({
  label,
  value,
  hint,
  hintTone,
  dotTone,
  valueTone,
  tone = 'default',
  className = ''
}) {
  const animatedValue = useAnimatedValue(value);
  const valueColor =
    valueTone === 'primary'
      ? 'var(--primary-ink)'
      : valueTone === 'danger'
        ? 'var(--danger-ink)'
        : valueTone === 'amber'
          ? 'var(--amber-ink)'
          : valueTone === 'green'
            ? 'var(--emerald-ink)'
            : 'var(--text-primary)';

  const hintColor =
    hintTone === 'amber'
      ? 'var(--amber-ink)'
      : hintTone === 'danger'
        ? 'var(--danger-ink)'
        : hintTone === 'green'
          ? 'var(--emerald-ink)'
          : 'var(--text-muted)';

  return (
    <Card
      tone={tone}
      className={className}
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: 8,
        height: '100%'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
        {dotTone ? <span aria-hidden="true" className={`status-dot status-dot-${dotTone}`} /> : null}
        <span
          style={{
            fontSize: 'var(--text-label)',
            fontWeight: 500,
            lineHeight: 1.4,
            color: 'var(--text-secondary)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap'
          }}
        >
          {label}
        </span>
      </div>

      <div
        className="font-display tabular-nums"
        style={{
          fontSize: 'var(--text-kpi)',
          fontWeight: 600,
          lineHeight: 1.2,
          letterSpacing: '-0.02em',
          color: valueColor
        }}
      >
        {animatedValue}
      </div>

      {hint ? (
        <div
          style={{
            fontSize: 'var(--text-caption)',
            fontWeight: 500,
            lineHeight: 1.3,
            color: hintColor
          }}
        >
          {hint}
        </div>
      ) : null}
    </Card>
  );
}
