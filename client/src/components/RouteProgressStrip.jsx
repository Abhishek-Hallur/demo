import React from 'react'
import { normalizeId, sortStops } from '../utils/trackingHelpers'

/**
 * RouteProgressStrip — clean stop-sequence route progress indicator.
 * Displays ordered stops along a bus route with generous breathing room and clear visual hierarchy.
 */
const RouteProgressStrip = ({
  stops = [],
  highlightedStopId = '',
  highlightLabel = '',
  isOnTrip = false,
  compact = false,
}) => {
  const ordered = sortStops(stops)
  if (ordered.length === 0) return null

  const targetId = normalizeId(highlightedStopId)
  const highlightedIndex = targetId
    ? ordered.findIndex((s) => normalizeId(s) === targetId)
    : -1

  return (
    <div className="space-y-3">
      <div className="flex items-center w-full overflow-x-auto py-2 scrollbar-thin">
        {ordered.map((stop, idx) => {
          const stopId = normalizeId(stop)
          const isHighlighted = targetId && stopId === targetId
          const isPassed = highlightedIndex > 0 && idx < highlightedIndex
          const isLast = idx === ordered.length - 1

          const dotClass = isHighlighted
            ? 'bg-amber-400 border-amber-500 ring-4 ring-amber-400/20 scale-125'
            : isPassed
            ? 'bg-emerald-500 border-emerald-600 ring-2 ring-emerald-500/20'
            : isOnTrip && idx === 0 && highlightedIndex === -1
            ? 'bg-gray-900 border-gray-900 ring-2 ring-gray-900/10'
            : 'bg-white border-gray-300'

          const labelClass = isHighlighted
            ? 'text-amber-700 font-bold'
            : isPassed
            ? 'text-emerald-700 font-medium'
            : isLast
            ? 'text-gray-900 font-semibold'
            : 'text-gray-500'

          return (
            <React.Fragment key={stopId || `strip-stop-${idx}`}>
              <div className="flex flex-col items-center shrink-0 min-w-[60px] max-w-[120px] px-1">
                <span
                  className={`w-3.5 h-3.5 rounded-full border transition-all duration-300 ${dotClass}`}
                  title={`#${stop.sequence ?? idx + 1} ${stop.name}`}
                />
                {!compact && (
                  <span
                    className={`mt-2 text-[11px] truncate max-w-[110px] text-center leading-tight tracking-tight ${labelClass}`}
                    title={stop.name}
                  >
                    <span className="font-mono tabular-nums mr-0.5 opacity-80">
                      {stop.sequence ?? idx + 1}.
                    </span>
                    {stop.name}
                  </span>
                )}
              </div>

              {idx < ordered.length - 1 && (
                <div
                  className={`h-0.5 flex-1 min-w-[24px] transition-colors duration-300 ${
                    isPassed ? 'bg-emerald-500' : 'bg-gray-200'
                  }`}
                />
              )}
            </React.Fragment>
          )
        })}
      </div>

      {highlightLabel && (
        <div className="text-xs text-amber-700 font-medium flex items-center gap-2 pl-0.5">
          <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
          <span>{highlightLabel}</span>
        </div>
      )}
    </div>
  )
}

export default RouteProgressStrip

