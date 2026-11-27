import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useCouple } from '../lib/couple';
import { isLocalMode } from '../lib/config';
import { Avatar, Button, Spinner } from './ui';
import { Icon, Logo } from './Icon';
import { Onboarding } from './Onboarding';
import { LocalModeNotice } from './ConfigNotice';

const NAV = [
  { to: '/app/discover', label: 'Discover', icon: 'compass' },
  { to: '/app/surprise', label: 'Surprise us', icon: 'dice' },
  { to: '/app/favorites', label: 'Our favorites', icon: 'heart' },
  { to: '/app/vote', label: 'We both agree', icon: 'thumbsUp' },
  { to: '/app/journal', label: 'Date journal', icon: 'bookOpen' },
  { to: '/app/couple', label: 'Our space', icon: 'users' },
];

const MOBILE_NAV = [
  { to: '/app/discover', label: 'Discover', icon: 'compass' },
  { to: '/app/surprise', label: 'Surprise', icon: 'dice' },
  { to: '/app/favorites', label: 'Saved', icon: 'heart' },
  { to: '/app/vote', label: 'Vote', icon: 'thumbsUp' },
  { to: '/app/journal', label: 'Journal', icon: 'bookOpen' },
];

export function AppShell() {
  const { user, signOut } = useAuth();
  const { couple, partner, loading, error, refresh } = useCouple();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/', { replace: true });
  };

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="sidebar__brand">
          <Link to="/app/discover" aria-label="Love, asa ta kaon? home">
            <Logo />
          </Link>
        </div>

        {couple ? (
          <div className="sidebar__couple">
            <span className="sidebar__couple-label">Eating together</span>
            <strong>{couple.name}</strong>
            <span className="sidebar__couple-members">
              {user?.name}
              {partner ? ` & ${partner.name}` : ' · waiting for your partner'}
            </span>
          </div>
        ) : null}

        <nav className="sidebar__nav" aria-label="Main">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}
            >
              <Icon name={item.icon} size={18} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar__foot">
          {isLocalMode ? (
            <Link to="/app/couple#setup" className="sidebar__mode">
              <Icon name="info" size={14} />
              Local preview mode
            </Link>
          ) : null}
          <div className="sidebar__account">
            <Avatar name={user?.name} size="sm" />
            <div className="sidebar__account-text">
              <strong>{user?.name}</strong>
              <span>{user?.email}</span>
            </div>
            <button type="button" className="icon-btn" onClick={handleSignOut} aria-label="Sign out" title="Sign out">
              <Icon name="logOut" size={17} />
            </button>
          </div>
        </div>
      </aside>

      <div className="shell__main">
        <header className="mobile-bar">
          <Link to="/app/discover" aria-label="Love, asa ta kaon? home">
            <Logo compact />
          </Link>
          <Link to="/app/couple" className="mobile-bar__avatar" aria-label="Our space">
            <Avatar name={user?.name} size="sm" />
          </Link>
        </header>

        <main className="page">
          {loading ? (
            <div className="page-loader">
              <Spinner size={26} />
              <p>Setting the table…</p>
            </div>
          ) : error ? (
            <div className="page-error">
              <Icon name="alert" size={24} />
              <h2>We couldn’t load your couple space</h2>
              <p>{error.message}</p>
              <Button variant="secondary" icon="refresh" onClick={refresh}>
                Try again
              </Button>
            </div>
          ) : !couple ? (
            <>
              <LocalModeNotice />
              <Onboarding />
            </>
          ) : (
            <Outlet />
          )}
        </main>

        <nav className="mobile-nav" aria-label="Main">
          {MOBILE_NAV.map((item) => (
            <NavLink key={item.to} to={item.to} className={({ isActive }) => `mobile-nav__link ${isActive ? 'is-active' : ''}`}>
              <Icon name={item.icon} size={20} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
