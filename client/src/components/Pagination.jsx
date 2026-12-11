import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './Button.jsx';

export function Pagination({ meta, onPageChange }) {
  if (!meta || meta.totalPages <= 1) return null;

  return (
    <nav
      aria-label="Pagination"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
        marginTop: 20,
        padding: '12px 16px',
        borderRadius: 'var(--radius-card)',
        backgroundColor: 'var(--bg-surface)',
        border: 'var(--border-hairline)',
        backdropFilter: 'blur(16px)',
        flexWrap: 'wrap'
      }}
    >
      <span className="mono" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
        Page <strong style={{ color: 'var(--text-primary)' }}>{meta.page}</strong> of{' '}
        <strong style={{ color: 'var(--text-primary)' }}>{meta.totalPages}</strong> &middot;{' '}
        {meta.total} total
      </span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Button
          variant="ghost"
          size="sm"
          disabled={meta.page <= 1}
          onClick={() => onPageChange(meta.page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft aria-hidden="true" size={16} strokeWidth={1.5} />
          <span>Previous</span>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={meta.page >= meta.totalPages}
          onClick={() => onPageChange(meta.page + 1)}
          aria-label="Next page"
        >
          <span>Next</span>
          <ChevronRight aria-hidden="true" size={16} strokeWidth={1.5} />
        </Button>
      </div>
    </nav>
  );
}
