import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';
import { initials } from '../lib/format';

export function Button({ variant = 'primary', size = 'md', block = false, loading = false, icon, children, className = '', ...rest }) {
  return (
    <button
      type="button"
      className={`btn btn--${variant} btn--${size} ${block ? 'btn--block' : ''} ${className}`.trim()}
      disabled={loading || rest.disabled}
      {...rest}
    >
      {loading ? <span className="spinner spinner--sm" aria-hidden="true" /> : icon ? <Icon name={icon} size={size === 'sm' ? 15 : 17} /> : null}
      {children ? <span>{children}</span> : null}
    </button>
  );
}

export function Card({ as: Tag = 'section', className = '', children, ...rest }) {
  return (
    <Tag className={`card ${className}`.trim()} {...rest}>
      {children}
    </Tag>
  );
}

export function Chip({ active = false, children, className = '', ...rest }) {
  return (
    <button type="button" className={`chip ${active ? 'is-active' : ''} ${className}`.trim()} aria-pressed={active} {...rest}>
      {children}
    </button>
  );
}

export function Badge({ tone = 'neutral', icon, children }) {
  return (
    <span className={`tag tag--${tone}`}>
      {icon ? <Icon name={icon} size={12} /> : null}
      {children}
    </span>
  );
}

export function Field({ label, hint, error, htmlFor, children, className = '' }) {
  return (
    <div className={`field ${className}`.trim()}>
      {label ? (
        <label className="field__label" htmlFor={htmlFor}>
          {label}
        </label>
      ) : null}
      {children}
      {error ? <p className="field__error">{error}</p> : hint ? <p className="field__hint">{hint}</p> : null}
    </div>
  );
}

export function Input({ className = '', ...rest }) {
  return <input className={`input ${className}`.trim()} {...rest} />;
}

export function Textarea({ className = '', ...rest }) {
  return <textarea className={`input input--area ${className}`.trim()} {...rest} />;
}

export function Select({ className = '', children, ...rest }) {
  return (
    <div className="select-wrap">
      <select className={`input select ${className}`.trim()} {...rest}>
        {children}
      </select>
      <Icon name="chevronDown" size={16} className="select__chevron" />
    </div>
  );
}

export function Toggle({ checked, onChange, label, hint, id }) {
  return (
    <div className="toggle-row">
      <div className="toggle-row__text">
        <span className="toggle-row__label" id={id ? `${id}-label` : undefined}>
          {label}
        </span>
        {hint ? <span className="toggle-row__hint">{hint}</span> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id ? `${id}-label` : undefined}
        className={`switch ${checked ? 'is-on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="switch__knob" />
      </button>
    </div>
  );
}

export function StarRating({ value = 0, onChange, size = 22, label = 'Rating' }) {
  const interactive = typeof onChange === 'function';
  const stars = [1, 2, 3, 4, 5];
  return (
    <div
      className={`stars ${interactive ? 'stars--interactive' : ''}`}
      role={interactive ? 'radiogroup' : 'img'}
      aria-label={`${label}: ${value} of 5`}
    >
      {stars.map((n) =>
        interactive ? (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n > 1 ? 's' : ''}`}
            className={`stars__btn ${n <= value ? 'is-on' : ''}`}
            onClick={() => onChange(n === value ? 0 : n)}
          >
            <Icon name="star" size={size} filled={n <= value} />
          </button>
        ) : (
          <span key={n} className={`stars__item ${n <= value ? 'is-on' : ''}`}>
            <Icon name="star" size={size} filled={n <= value} />
          </span>
        )
      )}
    </div>
  );
}

const AVATAR_TONES = ['sage', 'clay', 'sand', 'moss', 'gold'];

export function Avatar({ name, size = 'md', tone }) {
  const index = useMemo(() => {
    let sum = 0;
    for (const char of String(name || '')) sum += char.charCodeAt(0);
    return sum % AVATAR_TONES.length;
  }, [name]);
  return (
    <span className={`avatar avatar--${size} avatar--${tone || AVATAR_TONES[index]}`} title={name || 'Partner'}>
      {initials(name)}
    </span>
  );
}

export function Spinner({ size = 20 }) {
  return <span className="spinner" style={{ width: size, height: size }} aria-hidden="true" />;
}

export function Skeleton({ className = '', style }) {
  return <span className={`skeleton ${className}`.trim()} style={style} aria-hidden="true" />;
}

export function EmptyState({ icon = 'compass', title, description, children, tone = 'neutral' }) {
  return (
    <div className={`empty empty--${tone}`}>
      <span className="empty__icon">
        <Icon name={icon} size={26} />
      </span>
      <h3 className="empty__title">{title}</h3>
      {description ? <p className="empty__desc">{description}</p> : null}
      {children ? <div className="empty__actions">{children}</div> : null}
    </div>
  );
}

export function Tabs({ tabs, value, onChange, className = '', ariaLabel = 'Sections' }) {
  return (
    <div className={`tabs ${className}`.trim()} role="tablist" aria-label={ariaLabel}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={value === tab.id}
          className={`tabs__tab ${value === tab.id ? 'is-active' : ''}`}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
          {tab.count != null ? <span className="tabs__count">{tab.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div className={`modal modal--${size}`} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : 'Dialog'}>
        <header className="modal__head">
          <div>
            {title ? <h2 className="modal__title">{title}</h2> : null}
            {subtitle ? <p className="modal__subtitle">{subtitle}</p> : null}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close dialog">
            <Icon name="x" size={18} />
          </button>
        </header>
        <div className="modal__body">{children}</div>
        {footer ? <footer className="modal__foot">{footer}</footer> : null}
      </div>
    </div>,
    document.body
  );
}

export function VoteControl({ value = 0, onChange, compact = false, disabled = false }) {
  return (
    <div className={`vote-control ${compact ? 'vote-control--compact' : ''}`} role="group" aria-label="Vote on this place">
      <button
        type="button"
        className={`vote-control__btn ${value === 1 ? 'is-yes' : ''}`}
        onClick={() => onChange(value === 1 ? 0 : 1)}
        aria-pressed={value === 1}
        aria-label="Yes, I want to eat here"
        title="Yes, I want to eat here"
        disabled={disabled}
      >
        <Icon name="thumbsUp" size={compact ? 14 : 16} filled={value === 1} />
      </button>
      <button
        type="button"
        className={`vote-control__btn ${value === -1 ? 'is-no' : ''}`}
        onClick={() => onChange(value === -1 ? 0 : -1)}
        aria-pressed={value === -1}
        aria-label="Not this one"
        title="Not this one"
        disabled={disabled}
      >
        <Icon name="thumbsDown" size={compact ? 14 : 16} filled={value === -1} />
      </button>
    </div>
  );
}

export function RatingLine({ rating, count, size = 14 }) {
  if (rating == null) return <span className="muted small">No Google rating yet</span>;
  return (
    <span className="rating-line">
      <Icon name="star" size={size} filled />
      <strong>{Number(rating).toFixed(1)}</strong>
      {count ? <span className="muted small">({new Intl.NumberFormat('en-PH').format(count)})</span> : null}
    </span>
  );
}

export function useCopy() {
  const [copied, setCopied] = useState(false);
  const copy = async (text) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const area = document.createElement('textarea');
        area.value = text;
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        area.remove();
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      return true;
    } catch {
      return false;
    }
  };
  return { copied, copy };
}
