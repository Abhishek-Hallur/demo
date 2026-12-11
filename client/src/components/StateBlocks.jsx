import { AlertCircle, CheckCircle2, Inbox } from 'lucide-react';
import { Button } from './Button.jsx';
import { Card } from './Card.jsx';

export function LoadingState({ rows = 3, label = 'Loading data' }) {
  return (
    <Card role="status" aria-busy="true" aria-label={label}>
      <span className="sr-only">{label}</span>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="skeleton" style={{ height: 20, width: '32%' }} />
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="skeleton" style={{ height: 48, width: '100%' }} />
        ))}
      </div>
    </Card>
  );
}

export function EmptyState({ title = 'Nothing here yet', description, action }) {
  return (
    <Card style={{ textAlign: 'center', padding: '48px 24px' }}>
      <div
        style={{
          width: 48,
          height: 48,
          margin: '0 auto 14px auto',
          borderRadius: 14,
          backgroundColor: 'var(--bg-container)',
          border: 'var(--border-hairline)',
          color: 'var(--text-secondary)',
          display: 'grid',
          placeItems: 'center'
        }}
      >
        <Inbox aria-hidden="true" size={16} strokeWidth={1.5} />
      </div>
      <h3
        className="font-display"
        style={{ margin: '0 0 8px 0', fontSize: 'var(--text-card-title)', fontWeight: 600, lineHeight: 1.35, color: 'var(--text-primary)' }}
      >
        {title}
      </h3>
      {description ? (
        <p style={{ margin: '0 auto 20px auto', maxWidth: '46ch', fontSize: 'var(--text-label)', color: 'var(--text-secondary)' }}>
          {description}
        </p>
      ) : null}
      {action || null}
    </Card>
  );
}

export function ErrorState({ title = 'Something went wrong', message, onRetry, summaryRef }) {
  return (
    <Card ref={summaryRef} tabIndex={summaryRef ? -1 : undefined} tone="danger" role="alert" style={{ padding: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
        <span
          aria-hidden="true"
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            backgroundColor: 'var(--danger-surface)',
            border: '1px solid var(--danger-border)',
            color: 'var(--danger-ink)',
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0
          }}
        >
          <AlertCircle size={16} strokeWidth={1.5} />
        </span>
        <div style={{ flex: 1, minWidth: 220 }}>
          <h3 style={{ margin: '0 0 4px 0', fontSize: 'var(--text-card-title)', fontWeight: 600, lineHeight: 1.35, color: 'var(--text-primary)' }}>
            {title}
          </h3>
          <p style={{ margin: 0, color: 'var(--text-primary)', fontSize: 'var(--text-label)', lineHeight: 1.45 }}>
            {message || 'Please check your connection and try again.'}
          </p>
        </div>
        {onRetry ? (
          <Button variant="primary" size="sm" onClick={onRetry}>
            Try again
          </Button>
        ) : null}
      </div>
    </Card>
  );
}

export function SuccessBanner({ message, onDismiss }) {
  if (!message) return null;
  return (
    <div
      role="status"
      className="status-banner-enter"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 12,
        padding: '12px 16px',
        borderRadius: 'var(--radius-card)',
        backgroundColor: 'var(--emerald-surface)',
        border: '1px solid var(--emerald-border)',
        marginBottom: 16
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 500, fontSize: 'var(--text-label)', color: 'var(--emerald-ink)' }}>
        <CheckCircle2 aria-hidden="true" size={16} strokeWidth={1.5} />
        <span>{message}</span>
      </div>
      {onDismiss ? (
        <Button variant="ghost" size="sm" onClick={onDismiss}>
          Dismiss
        </Button>
      ) : null}
    </div>
  );
}
