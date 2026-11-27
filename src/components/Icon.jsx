const PATHS = {
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" />
    </>
  ),
  sparkles: (
    <>
      <path d="M11 3.5l1.8 4.7L17.5 10l-4.7 1.8L11 16.5 9.2 11.8 4.5 10l4.7-1.8L11 3.5Z" />
      <path d="M18 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8Z" />
    </>
  ),
  dice: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
      <circle cx="8.6" cy="8.6" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="15.4" cy="8.6" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="8.6" cy="15.4" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="15.4" cy="15.4" r="1.15" fill="currentColor" stroke="none" />
    </>
  ),
  heart: (
    <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l8.8 8.8 8.8-8.8a5.5 5.5 0 0 0 0-7.8Z" />
  ),
  thumbsUp: (
    <>
      <path d="M7 10v10.5H4.2A1.2 1.2 0 0 1 3 19.3V11a1.2 1.2 0 0 1 1.2-1.2H7Z" />
      <path d="M7 10.4 11.1 3a2.1 2.1 0 0 1 3.7 1.5V9h4a2.2 2.2 0 0 1 2.1 2.7l-1.4 6.7a2.2 2.2 0 0 1-2.1 1.7H7" />
    </>
  ),
  thumbsDown: (
    <>
      <path d="M7 14V3.5H4.2A1.2 1.2 0 0 0 3 4.7V13a1.2 1.2 0 0 0 1.2 1.2H7Z" />
      <path d="M7 13.6 11.1 21a2.1 2.1 0 0 0 3.7-1.5V15h4a2.2 2.2 0 0 0 2.1-2.7l-1.4-6.7A2.2 2.2 0 0 0 17.4 4H7" />
    </>
  ),
  bookOpen: (
    <>
      <path d="M12 6.6C10.5 5 8.4 4.4 4.8 4.4v13.1c3.6 0 5.7.6 7.2 2.1 1.5-1.5 3.6-2.1 7.2-2.1V4.4c-3.6 0-5.7.6-7.2 2.2Z" />
      <path d="M12 6.6v13" />
    </>
  ),
  users: (
    <>
      <path d="M15.5 20v-1.4a3.6 3.6 0 0 0-3.6-3.6H7.1a3.6 3.6 0 0 0-3.6 3.6V20" />
      <circle cx="9.5" cy="8" r="3.2" />
      <path d="M20.5 20v-1.4a3.6 3.6 0 0 0-2.7-3.5" />
      <path d="M15.3 5.2a3.2 3.2 0 0 1 0 5.6" />
    </>
  ),
  mapPin: (
    <>
      <path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11Z" />
      <circle cx="12" cy="10" r="2.6" />
    </>
  ),
  star: (
    <path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.2 1 5.9L12 16.9l-5.2 2.9 1-5.9-4.3-4.2 5.9-.8L12 3.5Z" />
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m15.8 15.8 4.7 4.7" />
    </>
  ),
  navigation: <path d="M20.5 3.5 3.8 10.2l7 2.9 2.9 7 6.8-16.6Z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  x: <path d="m6 6 12 12M18 6 6 18" />,
  check: <path d="m4.5 12.5 5 5 10-11" />,
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2.2" />
      <path d="M15 5.6A2.6 2.6 0 0 0 12.4 3H6a2 2 0 0 0-2 2v6.4A2.6 2.6 0 0 0 6.6 14" />
    </>
  ),
  logOut: (
    <>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="m16 17 5-5-5-5" />
      <path d="M21 12H9" />
    </>
  ),
  chevronDown: <path d="m6 9 6 6 6-6" />,
  chevronRight: <path d="m9 6 6 6-6 6" />,
  chevronLeft: <path d="m15 6-6 6 6 6" />,
  sliders: (
    <>
      <path d="M4 7h9M17.5 7H20M4 17h3.5M11.5 17H20" />
      <circle cx="15.2" cy="7" r="2.2" />
      <circle cx="9.2" cy="17" r="2.2" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8.4h2.4L8 6.2h8l1.6 2.2H20a1.2 1.2 0 0 1 1.2 1.2v8.2A1.2 1.2 0 0 1 20 19H4a1.2 1.2 0 0 1-1.2-1.2v-8.2A1.2 1.2 0 0 1 4 8.4Z" />
      <circle cx="12" cy="13.4" r="3.1" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16M9.2 7V5.4A1.4 1.4 0 0 1 10.6 4h2.8a1.4 1.4 0 0 1 1.4 1.4V7" />
      <path d="M6.2 7l.9 11.7A2 2 0 0 0 9.1 20.6h5.8a2 2 0 0 0 2-1.9L17.8 7" />
      <path d="M10 11v5.6M14 11v5.6" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 7.4V12l3.1 2" />
    </>
  ),
  externalLink: (
    <>
      <path d="M14 4h6v6" />
      <path d="M20 4 11 13" />
      <path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10" />
    </>
  ),
  leaf: (
    <>
      <path d="M4 20c0-8 5-14 16-15 0 10-5 15-13 15H4Z" />
      <path d="M4 20c3-4 6-6 11-8" />
    </>
  ),
  lock: (
    <>
      <rect x="4.5" y="10" width="15" height="10" rx="2.2" />
      <path d="M8 10V7.4a4 4 0 0 1 8 0V10" />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2.4" />
      <path d="m3.6 7 8.4 6 8.4-6" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 4.6 15a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 11.5 4a2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 22 11a2 2 0 1 1 0 4Z" />
    </>
  ),
  arrowRight: (
    <>
      <path d="M4 12h15" />
      <path d="m13 6 6 6-6 6" />
    </>
  ),
  utensils: (
    <>
      <path d="M7 3v8M4.6 3v4.4a2.4 2.4 0 0 0 4.8 0V3" />
      <path d="M7 11v10" />
      <path d="M17 3c-2.2 0-3.4 2.4-3.4 6s1.2 5 3.4 5V3Z" />
      <path d="M17 14v7" />
    </>
  ),
  coffee: (
    <>
      <path d="M4 8.5h12v5.8a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8.5Z" />
      <path d="M16 9.6h1.6a2.5 2.5 0 0 1 0 5H16" />
      <path d="M7 4.4c.8-.8.8-1.6 0-2.4M11 4.4c.8-.8.8-1.6 0-2.4" />
    </>
  ),
  cake: (
    <>
      <path d="M4 20.5h16" />
      <path d="M5.4 20.5v-5.9a2 2 0 0 1 2-2h9.2a2 2 0 0 1 2 2v5.9" />
      <path d="M5.4 16.2c1.6 1.3 3.2 1.3 4.8 0s3.2-1.3 4.8 0 3.2 1.3 4.8 0" />
      <path d="M12 8.2V5.4" />
      <path d="M12 3c.8.8.8 1.6 0 2.4-.8-.8-.8-1.6 0-2.4Z" />
    </>
  ),
  wallet: (
    <>
      <rect x="3" y="6" width="18" height="13" rx="2.6" />
      <path d="M3 10.4h18" />
      <circle cx="16.6" cy="14.8" r="1.15" fill="currentColor" stroke="none" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="2.6" />
      <path d="M8 3v4M16 3v4M3.5 10h17" />
    </>
  ),
  alert: (
    <>
      <path d="M12 4 3 20h18L12 4Z" />
      <path d="M12 10v4.2" />
      <circle cx="12" cy="17.2" r=".95" fill="currentColor" stroke="none" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 11v5.2" />
      <circle cx="12" cy="8" r=".95" fill="currentColor" stroke="none" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 11a8 8 0 0 0-13.7-4.8L4 8.5" />
      <path d="M4 4.5v4h4" />
      <path d="M4 13a8 8 0 0 0 13.7 4.8L20 15.5" />
      <path d="M20 19.5v-4h-4" />
    </>
  ),
  pencil: (
    <>
      <path d="M4 20h4L20 8l-4-4L4 16v4Z" />
      <path d="m14.6 5.4 4 4" />
    </>
  ),
  link: (
    <>
      <path d="M10 13a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7L11.4 6" />
      <path d="M14 11a4 4 0 0 0-5.7 0l-2.8 2.8a4 4 0 0 0 5.7 5.7L12.6 18" />
    </>
  ),
  map: (
    <>
      <path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2V6Z" />
      <path d="M9 4v14M15 6v14" />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.8" />
    </>
  ),
  dot: <circle cx="12" cy="12" r="3.2" fill="currentColor" stroke="none" />,
};

export function Icon({ name, size = 18, strokeWidth = 1.6, filled = false, className = '', ...rest }) {
  return (
    <svg
      className={`icon ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {PATHS[name] ?? PATHS.dot}
    </svg>
  );
}

export function Logo({ compact = false }) {
  return (
    <span className={`logo ${compact ? 'logo--compact' : ''}`}>
      <span className="logo__mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="20" height="20">
          <path
            d="M16 25.5s-7.8-4.7-7.8-9.9a4.4 4.4 0 0 1 7.8-2.8 4.4 4.4 0 0 1 7.8 2.8c0 5.2-7.8 9.9-7.8 9.9Z"
            fill="currentColor"
          />
        </svg>
      </span>
      <span className="logo__word">
        <span className="logo__love">Love,</span>
        <span className="logo__name">asa ta kaon?</span>
      </span>
    </span>
  );
}
