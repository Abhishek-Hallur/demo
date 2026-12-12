const STATUS_MAP = {
  active: { tone: 'green', dot: 'green', label: 'Active' },
  in_progress: { tone: 'amber', dot: 'amber', label: 'In transit' },
  scheduled: { tone: 'soft', dot: 'muted', label: 'Scheduled' },
  completed: { tone: 'tint', label: 'Completed' },
  delayed: { tone: 'danger', dot: 'red', label: 'Delayed' },
  maintenance: { tone: 'soft', label: 'Maintenance' },
  inactive: { tone: 'soft', label: 'Inactive' },
  idle: { tone: 'amber', dot: 'amber', label: 'Idle' },
  offline: { tone: 'soft', dot: 'muted', label: 'Offline' },
  cancelled: { tone: 'danger', label: 'Cancelled' },
  open: { tone: 'danger', dot: 'red', label: 'Open' },
  investigating: { tone: 'amber', dot: 'amber', label: 'Investigating' },
  resolved: { tone: 'green', label: 'Resolved' },
  picked_up: { tone: 'green', label: 'Picked up' },
  checked_in: { tone: 'amber', label: 'Checked in' },
  dropped_off: { tone: 'tint', label: 'Dropped off' },
  pending: { tone: 'soft', dot: 'muted', label: 'Pending' },
  approved: { tone: 'green', dot: 'green', label: 'Approved' },
  rejected: { tone: 'danger', dot: 'red', label: 'Rejected' },
  suspended: { tone: 'amber', dot: 'amber', label: 'Suspended' },
  absent: { tone: 'danger', label: 'Absent' },
  low: { tone: 'soft', label: 'Low' },
  medium: { tone: 'amber', label: 'Medium' },
  high: { tone: 'danger', label: 'High' },
  critical: { tone: 'danger', dot: 'red', label: 'Critical' }
};

const SEVERITY_STATUSES = new Set(['low', 'medium', 'high', 'critical']);

function normalizeTone(tone) {
  if (tone === 'neutral') return 'tint';
  return tone || 'tint';
}

export function Badge({ tone, status, variant, dot: dotProp, className = '', children, ...props }) {
  const mapped = status ? STATUS_MAP[status] : null;
  const finalTone = normalizeTone(tone || mapped?.tone || 'tint');
  const dot = dotProp || mapped?.dot;
  const label = children || mapped?.label || status || 'Status';
  const isSeverity = variant === 'severity' || (status && SEVERITY_STATUSES.has(status));

  return (
    <span
      className={['badge', `badge-${finalTone}`, isSeverity ? 'badge-severity' : '', className]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {dot ? <span aria-hidden="true" className={`status-dot status-dot-${dot}`} /> : null}
      {label}
    </span>
  );
}

export function StopEtaBadge({ status, etaMinutes }) {
  if (status === 'passed') {
    return <Badge tone="tint">Passed</Badge>;
  }
  if (etaMinutes == null) {
    return <Badge tone="soft">Waiting for GPS</Badge>;
  }
  if (status === 'approaching') {
    return (
      <Badge tone="amber" dot="amber">
        Bus is near · {etaMinutes} min
      </Badge>
    );
  }
  return <Badge tone="soft">Upcoming · {etaMinutes} min</Badge>;
}
