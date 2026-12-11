import { Bus, CheckCircle2, Clock } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';

function TelemetryTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div
      style={{
        backgroundColor: 'var(--bg-solid)',
        border: 'var(--border-hairline)',
        borderRadius: 10,
        padding: '8px 12px',
        boxShadow: 'var(--shadow-md)',
        fontSize: '0.76rem'
      }}
    >
      <div className="mono" style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
        {item.label} &middot; {item.routeCode}
      </div>
      <div style={{ color: 'var(--primary)', fontWeight: 600, marginTop: 2 }}>
        {item.speed !== undefined ? `${item.speed} km/h` : `${item.eta} min ETA`}
      </div>
      {item.progress !== undefined ? (
        <div style={{ color: 'var(--text-secondary)', marginTop: 1 }}>Progress {item.progress}%</div>
      ) : null}
    </div>
  );
}

export function CorridorAreaChart({
  buses = [],
  trips = [],
  selectedBusId = null,
  onSelectBusId,
  darkSurface = false
}) {
  const data = buses.map((bus) => {
    const trip = trips.find((t) => String(t.busId?._id || t.busId) === String(bus._id));
    const speed = Math.round(trip?.currentLocation?.speedKmh ?? bus.currentLocation?.speedKmh ?? 0);
    const totalStops = trip?.routeId?.stops?.length || bus.assignedRouteId?.stops?.length || 1;
    const currentStop = trip?.currentStopOrder || 0;
    const progress = Math.min(100, Math.round((currentStop / totalStops) * 100));

    return {
      id: String(bus._id),
      label: bus.busNumber,
      routeCode: trip?.routeId?.code || bus.assignedRouteId?.code || 'Depot',
      speed,
      progress
    };
  });

  if (data.length === 0) {
    return (
      <div
        style={{
          fontSize: '0.8125rem',
          color: darkSurface ? 'var(--telemetry-muted)' : 'var(--text-muted)',
          padding: '24px 12px',
          textAlign: 'center',
          borderRadius: 'var(--radius-control)',
          border: darkSurface ? '1px dashed rgba(255,255,255,0.14)' : '1px dashed var(--outline-variant)'
        }}
      >
        No active corridor vehicles reporting speed yet.
      </div>
    );
  }

  const chartData =
    data.length === 1
      ? [
          { id: data[0].id, label: 'Start', routeCode: data[0].routeCode, speed: Math.max(0, data[0].speed - 6), progress: 0 },
          data[0],
          { id: data[0].id, label: 'Next stop', routeCode: data[0].routeCode, speed: data[0].speed, progress: 100 }
        ]
      : data;

  const strokeHex = darkSurface ? '#4cc38a' : 'var(--primary)';
  const tickHex = darkSurface ? '#a1a1a6' : 'var(--text-muted)';
  const gridHex = darkSurface ? 'rgba(237, 237, 237, 0.08)' : 'var(--outline-variant)';

  return (
    <div style={{ width: '100%', height: 148, minWidth: 0 }}>
      <ResponsiveContainer width="100%" height={148} minWidth={0}>
        <AreaChart
          data={chartData}
          margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
          onClick={(state) => {
            const clicked = state?.activePayload?.[0]?.payload;
            if (clicked?.id && onSelectBusId) {
              onSelectBusId(clicked.id === String(selectedBusId) ? null : clicked.id);
            }
          }}
        >
          <defs>
            <linearGradient id={darkSurface ? 'srChartDark' : 'srChartLight'} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={darkSurface ? '#4cc38a' : 'var(--primary)'} stopOpacity={0.22} />
              <stop offset="100%" stopColor={darkSurface ? '#4cc38a' : 'var(--primary)'} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridHex} />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={{ fill: tickHex, fontSize: 10, fontFamily: 'JetBrains Mono' }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: tickHex, fontSize: 10, fontFamily: 'JetBrains Mono' }}
          />
          <Tooltip content={<TelemetryTooltip />} />
          <Area
            type="monotone"
            dataKey="speed"
            stroke={strokeHex}
            strokeWidth={2.2}
            fill={`url(#${darkSurface ? 'srChartDark' : 'srChartLight'})`}
            activeDot={{ r: 4, fill: strokeHex, stroke: darkSurface ? 'var(--telemetry-bg)' : 'var(--bg-solid)', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StopEtaTelemetryChart({ stopEtas = [] }) {
  if (!stopEtas.length) return null;

  const data = stopEtas.map((stop) => ({
    label: `#${stop.order}`,
    routeCode: stop.name,
    eta: stop.status === 'passed' ? 0 : Number(stop.etaMinutes || 0)
  }));

  return (
    <div style={{ width: '100%', height: 160, minWidth: 0 }}>
      <ResponsiveContainer width="100%" height={160} minWidth={0}>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
          <defs>
            <linearGradient id="saferoadEtaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.22} />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--outline-variant)" />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={{ fill: 'var(--text-muted)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: 'var(--text-muted)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
          />
          <Tooltip content={<TelemetryTooltip />} />
          <Area
            type="monotone"
            dataKey="eta"
            stroke="var(--primary)"
            strokeWidth={2}
            fill="url(#saferoadEtaFill)"
            activeDot={{ r: 4, fill: 'var(--primary)', stroke: 'var(--bg-solid)', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RadialGauge({
  percent = 0,
  valueLabel,
  label,
  sublabel,
  tone = 'green',
  size = 76
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const strokeColor =
    tone === 'amber'
      ? 'var(--amber)'
      : tone === 'danger'
        ? 'var(--danger)'
        : 'var(--emerald)';

  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={`${label}: ${valueLabel ?? `${clamped}%`}`}
          style={{ transform: 'rotate(-90deg)', display: 'block' }}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--bg-raised)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 400ms var(--ease)' }}
          />
        </svg>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            textAlign: 'center'
          }}
        >
          <span
            className="tabular-nums"
            style={{
              fontSize: '0.95rem',
              fontWeight: 600,
              color: 'var(--text-primary)',
              lineHeight: 1
            }}
          >
            {valueLabel ?? `${clamped}%`}
          </span>
        </div>
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text-primary)' }}>
          {label}
        </div>
        {sublabel ? (
          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 2 }}>
            {sublabel}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function RouteProgressFigure({
  routeName,
  routeCode,
  busNumber,
  speedKmh = 0,
  stopEtas = [],
  highlightStopIds = []
}) {
  if (!stopEtas.length) return null;

  const total = stopEtas.length;
  const passedCount = stopEtas.filter((s) => s.status === 'passed').length;
  const approachingIndex = stopEtas.findIndex((s) => s.status === 'approaching');
  const activeStep = approachingIndex >= 0 ? approachingIndex + 0.5 : passedCount;
  const progressPct = total > 1 ? Math.min(100, Math.max(4, (activeStep / (total - 1)) * 100)) : 50;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <h2 className="font-display" style={{ margin: 0, fontWeight: 500, fontSize: '1.0625rem', color: 'var(--text-primary)' }}>
            {routeName || 'Assigned route progress'}
          </h2>
          {routeCode ? <span className="badge badge-primary">{routeCode}</span> : null}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.78rem' }}>
          <span className="mono" style={{ color: 'var(--text-secondary)' }}>
            {passedCount}/{total} stops cleared
          </span>
          <span className="badge badge-tint">
            <Clock aria-hidden="true" size={16} strokeWidth={1.5} />
            {Math.round(speedKmh)} km/h
          </span>
        </div>
      </div>

      <div style={{ overflowX: 'auto', paddingBottom: 4 }}>
        <div style={{ minWidth: total > 3 ? total * 96 : '100%' }}>
          <div style={{ position: 'relative', paddingTop: 28, paddingBottom: 4 }}>
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: `${Math.min(Math.max(progressPct, 6), 94)}%`,
                top: 0,
                transform: 'translateX(-50%)',
                transition: 'left 400ms var(--ease)',
                zIndex: 3
              }}
            >
              <span className="badge badge-primary" style={{ padding: '4px 8px', fontSize: '0.75rem' }}>
                <Bus size={16} strokeWidth={1.5} />
                {busNumber || 'Bus'}
              </span>
            </div>

            <div
              style={{
                position: 'relative',
                height: 6,
                borderRadius: 6,
                backgroundColor: 'var(--bg-raised)',
                overflow: 'hidden'
              }}
            >
              <div
                style={{
                  width: `${progressPct}%`,
                  height: '100%',
                  backgroundColor: 'var(--primary)',
                  borderRadius: 6,
                  transition: 'width 400ms var(--ease)'
                }}
              />
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))`,
                gap: 6,
                marginTop: 10
              }}
            >
              {stopEtas.map((stop) => {
                const isHighlighted = highlightStopIds.includes(String(stop.stopId));
                const isPassed = stop.status === 'passed';
                const isApproaching = stop.status === 'approaching';
                return (
                  <div key={stop.stopId} style={{ textAlign: 'center', minWidth: 0 }}>
                    <div
                      style={{
                        width: 24,
                        height: 24,
                        margin: '0 auto 5px auto',
                        borderRadius: '50%',
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: '0.68rem',
                        fontWeight: 600,
                        fontFamily: 'var(--font-mono)',
                        backgroundColor: isPassed
                          ? 'var(--emerald-surface)'
                          : isApproaching
                            ? 'var(--amber-surface)'
                            : 'var(--bg-solid)',
                        color: isPassed
                          ? 'var(--emerald-ink)'
                          : isApproaching
                            ? 'var(--amber-ink)'
                            : 'var(--text-secondary)',
                        border: isHighlighted
                          ? '2px solid var(--primary)'
                          : isPassed
                            ? '1.5px solid var(--emerald)'
                            : isApproaching
                              ? '1.5px solid var(--amber)'
                              : '1px solid var(--outline-variant)'
                      }}
                    >
                      {isPassed ? <CheckCircle2 size={13} strokeWidth={2.2} /> : stop.order}
                    </div>
                    <div
                      style={{
                        fontSize: '0.73rem',
                        fontWeight: isHighlighted ? 600 : 400,
                        color: isHighlighted ? 'var(--primary)' : 'var(--text-secondary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}
                      title={stop.name}
                    >
                      {isHighlighted ? `${stop.name} (Yours)` : stop.name}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
