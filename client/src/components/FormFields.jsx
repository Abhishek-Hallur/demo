import { AlertCircle, ChevronDown } from 'lucide-react';
import { forwardRef, useId } from 'react';

export const Input = forwardRef(function Input(
  { label, error, id, leadingIcon: LeadingIcon, leadingIconColor, className = '', style, ...props },
  ref
) {
  const autoId = useId();
  const inputId = id || props.name || autoId;
  const errorId = `${inputId}-error`;

  const inputEl = (
    <input
      ref={ref}
      id={inputId}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? errorId : undefined}
      className={[
        'field-control',
        LeadingIcon ? 'has-leading-icon' : '',
        error ? 'field-control-error' : '',
        className
      ]
        .filter(Boolean)
        .join(' ')}
      style={style}
      {...props}
    />
  );

  return (
    <div className="field-group">
      {label ? (
        <label htmlFor={inputId} className="field-label">
          {label}
        </label>
      ) : null}
      {LeadingIcon ? (
        <div className="input-icon-wrap">
          <span
            className="input-leading-icon"
            aria-hidden="true"
            style={leadingIconColor ? { color: leadingIconColor } : undefined}
          >
            <LeadingIcon size={16} strokeWidth={1.5} />
          </span>
          {inputEl}
        </div>
      ) : (
        inputEl
      )}
      {error ? (
        <span id={errorId} className="field-error" role="alert">
          <AlertCircle aria-hidden="true" size={16} strokeWidth={1.5} />
          <span>{error}</span>
        </span>
      ) : null}
    </div>
  );
});

export const Select = forwardRef(function Select(
  { label, error, id, children, className = '', ...props },
  ref
) {
  const autoId = useId();
  const inputId = id || props.name || autoId;
  const errorId = `${inputId}-error`;
  return (
    <div className="field-group">
      {label ? (
        <label htmlFor={inputId} className="field-label">
          {label}
        </label>
      ) : null}
      <div className="select-wrap">
        <select
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={['field-control', error ? 'field-control-error' : '', className]
            .filter(Boolean)
            .join(' ')}
          {...props}
        >
          {children}
        </select>
        <span className="select-chevron" aria-hidden="true">
          <ChevronDown size={16} strokeWidth={1.5} />
        </span>
      </div>
      {error ? (
        <span id={errorId} className="field-error" role="alert">
          <AlertCircle aria-hidden="true" size={16} strokeWidth={1.5} />
          <span>{error}</span>
        </span>
      ) : null}
    </div>
  );
});

export const Textarea = forwardRef(function Textarea(
  { label, error, id, className = '', rows = 3, ...props },
  ref
) {
  const autoId = useId();
  const inputId = id || props.name || autoId;
  const errorId = `${inputId}-error`;
  return (
    <div className="field-group">
      {label ? (
        <label htmlFor={inputId} className="field-label">
          {label}
        </label>
      ) : null}
      <textarea
        ref={ref}
        id={inputId}
        rows={rows}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={['field-control', error ? 'field-control-error' : '', className]
          .filter(Boolean)
          .join(' ')}
        style={{ minHeight: 'auto', resize: 'vertical' }}
        {...props}
      />
      {error ? (
        <span id={errorId} className="field-error" role="alert">
          <AlertCircle aria-hidden="true" size={16} strokeWidth={1.5} />
          <span>{error}</span>
        </span>
      ) : null}
    </div>
  );
});
