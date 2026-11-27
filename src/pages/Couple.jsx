import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../lib/auth';
import { useCouple } from '../lib/couple';
import { useToast } from '../lib/toast';
import { isLocalMode } from '../lib/config';
import { formatDay, formatPeso, plural } from '../lib/format';
import { Avatar, Badge, Button, Card, Field, Input, Modal, useCopy } from '../components/ui';
import { Icon } from '../components/Icon';
import { SetupChecklist } from '../components/ConfigNotice';

function monthSeries(experiences) {
  const now = new Date();
  const months = [];
  for (let index = 5; index >= 0; index -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - index, 1);
    months.push({
      key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`,
      label: date.toLocaleDateString('en-PH', { month: 'short' }),
      count: 0,
    });
  }
  experiences.forEach((item) => {
    const key = String(item.visitedOn || '').slice(0, 7);
    const month = months.find((entry) => entry.key === key);
    if (month) month.count += 1;
  });
  const max = Math.max(1, ...months.map((entry) => entry.count));
  return { months, max };
}

export default function Couple() {
  const { user, signOut } = useAuth();
  const {
    couple,
    members,
    partner,
    experiences,
    favorites,
    votes,
    blocked,
    renameCouple,
    leaveCouple,
    busy,
  } = useCouple();
  const toast = useToast();
  const { copied, copy } = useCopy();

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(couple?.name || '');
  const [leaveOpen, setLeaveOpen] = useState(false);

  useEffect(() => {
    setName(couple?.name || '');
  }, [couple?.name]);

  const stats = useMemo(() => {
    const total = experiences.length;
    const avgRating = total ? experiences.reduce((sum, item) => sum + (item.rating || 0), 0) / total : 0;
    const spends = experiences.map((item) => item.spend).filter((value) => typeof value === 'number' && value > 0);
    const totalSpend = spends.reduce((sum, value) => sum + value, 0);
    const cuisineCounts = new Map();
    const placeCounts = new Map();
    experiences.forEach((item) => {
      if (item.cuisine) cuisineCounts.set(item.cuisine, (cuisineCounts.get(item.cuisine) || 0) + 1);
      placeCounts.set(item.name, (placeCounts.get(item.name) || 0) + 1);
    });
    const favoriteCuisine = [...cuisineCounts.entries()].sort((a, b) => b[1] - a[1])[0] || null;
    const mostVisited = [...placeCounts.entries()].sort((a, b) => b[1] - a[1])[0] || null;
    const agreed = new Set();
    votes.forEach((vote) => {
      if (vote.value !== 1) return;
      const count = votes.filter((other) => other.placeId === vote.placeId && other.value === 1).length;
      if (count >= 2) agreed.add(vote.placeId);
    });
    return { total, avgRating, totalSpend, favoriteCuisine, mostVisited, agreed: agreed.size };
  }, [experiences, votes]);

  const { months, max } = useMemo(() => monthSeries(experiences), [experiences]);

  const saveName = async () => {
    try {
      await renameCouple(name.trim());
      toast.success('Couple name updated.');
      setEditing(false);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleLeave = async () => {
    try {
      await leaveCouple();
      toast.success('You left the couple space.');
      setLeaveOpen(false);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const copyCode = async () => {
    const ok = await copy(couple?.inviteCode || '');
    if (ok) toast.success('Invite code copied.');
    else toast.error('Could not copy. Select the code and copy it manually.');
  };

  return (
    <div className="couple">
      <header className="page-head">
        <div>
          <span className="eyebrow">Our space</span>
          <h1 className="page-title">{couple?.name}</h1>
          <p className="page-sub">
            Two people, one shared table. Manage your invite, see your story and keep your data private to the two of you.
          </p>
        </div>
        <Button variant="secondary" icon="logOut" onClick={signOut}>
          Sign out
        </Button>
      </header>

      <div className="couple__grid">
        <Card className="couple__card">
          <div className="card-head">
            <h2>Couple profile</h2>
            {editing ? null : (
              <Button variant="ghost" size="sm" icon="pencil" onClick={() => setEditing(true)}>
                Rename
              </Button>
            )}
          </div>

          {editing ? (
            <div className="stack">
              <Field label="Couple name" htmlFor="couple-rename">
                <Input id="couple-rename" value={name} onChange={(event) => setName(event.target.value)} maxLength={60} />
              </Field>
              <div className="inline-actions">
                <Button size="sm" icon="check" loading={busy} onClick={saveName}>
                  Save
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setName(couple?.name || '');
                    setEditing(false);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className="members">
              {members.map((member) => (
                <div className="member" key={member.id}>
                  <Avatar name={member.name} />
                  <div className="member__text">
                    <strong>
                      {member.name} {member.isYou ? <span className="muted small">(you)</span> : null}
                    </strong>
                    <span className="muted small">Joined {formatDay(String(member.joinedAt).slice(0, 10))}</span>
                  </div>
                  {member.isYou ? <Badge tone="sage">You</Badge> : <Badge tone="neutral">Partner</Badge>}
                </div>
              ))}
              {!partner ? (
                <div className="member member--waiting">
                  <span className="member__placeholder">
                    <Icon name="users" size={18} />
                  </span>
                  <div className="member__text">
                    <strong>Waiting for your partner</strong>
                    <span className="muted small">Share the invite code below. Only one more person can join.</span>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </Card>

        <Card className="couple__card couple__invite">
          <div className="card-head">
            <h2>Invite code</h2>
            <Badge tone={partner ? 'good' : 'warn'}>{partner ? 'Connected' : 'One spot open'}</Badge>
          </div>
          <p className="muted small">Give this code to your partner. They join from “Join with a code” after creating an account.</p>
          <button type="button" className="invite-code" onClick={copyCode} title="Copy invite code">
            <span>{couple?.inviteCode}</span>
            <Icon name={copied ? 'check' : 'copy'} size={17} />
          </button>
          <p className="fine-print">
            {isLocalMode
              ? 'Local preview mode: your partner must join in this same browser. Add Supabase keys for a real shared space.'
              : 'This code is unique to your couple space. Share it privately — anyone with it can take the second spot.'}
          </p>
        </Card>
      </div>

      <section className="story">
        <div className="story__head">
          <div>
            <span className="eyebrow">Our story</span>
            <h2 className="display">A shared appetite, in numbers.</h2>
          </div>
          <span className="muted small">{experiences.length} food dates logged</span>
        </div>

        <div className="story__grid">
          <div className="story__stat">
            <span className="stat__label">Food dates</span>
            <strong className="stat__value">{stats.total}</strong>
          </div>
          <div className="story__stat">
            <span className="stat__label">Average rating</span>
            <strong className="stat__value">{stats.total ? stats.avgRating.toFixed(1) : '—'}</strong>
          </div>
          <div className="story__stat">
            <span className="stat__label">Total spent</span>
            <strong className="stat__value">{stats.totalSpend ? formatPeso(stats.totalSpend) : '—'}</strong>
          </div>
          <div className="story__stat">
            <span className="stat__label">Places saved</span>
            <strong className="stat__value">{favorites.length}</strong>
          </div>
          <div className="story__stat">
            <span className="stat__label">Both agreed</span>
            <strong className="stat__value">{stats.agreed}</strong>
          </div>
          <div className="story__stat">
            <span className="stat__label">Never again</span>
            <strong className="stat__value">{blocked.length}</strong>
          </div>
        </div>

        <div className="story__insights">
          <div>
            <span className="stat__label">Favourite cuisine</span>
            <strong>
              {stats.favoriteCuisine
                ? `${stats.favoriteCuisine[0]} · ${plural(stats.favoriteCuisine[1], 'date')}`
                : 'Not enough dates yet'}
            </strong>
          </div>
          <div>
            <span className="stat__label">Most visited</span>
            <strong>
              {stats.mostVisited
                ? `${stats.mostVisited[0]} · ${plural(stats.mostVisited[1], 'time', 'times')}`
                : 'Not enough dates yet'}
            </strong>
          </div>
          <div>
            <span className="stat__label">Average spend per date</span>
            <strong>{stats.total && experiences.some((item) => item.spend) ? formatPeso(stats.totalSpend / experiences.filter((item) => item.spend > 0).length) : 'Not enough dates yet'}</strong>
          </div>
        </div>

        <div className="bars" role="img" aria-label="Food dates per month for the last six months">
          {months.map((month) => (
            <div className="bars__item" key={month.key}>
              <span className="bars__value">{month.count || ''}</span>
              <div className="bars__track">
                <div className="bars__fill" style={{ height: `${Math.max(4, (month.count / max) * 100)}%` }} />
              </div>
              <span className="bars__label">{month.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="setup" id="setup">
        <div className="story__head">
          <div>
            <span className="eyebrow">Under the hood</span>
            <h2 className="display">Connections & setup.</h2>
            <p className="muted small">
              This app runs on Google Places for real establishments and Supabase for accounts, couple spaces and shared data.
            </p>
          </div>
        </div>
        <SetupChecklist />
        <div className="setup__details">
          <div>
            <h3>Supabase</h3>
            <p>
              Create a project, run <code>supabase/schema.sql</code> in the SQL editor, then add{' '}
              <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to <code>.env</code>. The schema enables
              row-level security so each couple only ever sees its own rows.
            </p>
          </div>
          <div>
            <h3>Google Maps Platform</h3>
            <p>
              Enable <strong>Maps JavaScript API</strong> and <strong>Places API (New)</strong>, then set{' '}
              <code>VITE_GOOGLE_MAPS_API_KEY</code>. Restrict the key to your deployed domain. Nearby searches, ratings,
              photos and price levels are billed by Google — see the README for details.
            </p>
          </div>
        </div>
      </section>

      <Card className="couple__danger">
        <div>
          <h2>Leave this couple space</h2>
          <p className="muted small">
            Your shared favorites, votes, journal and never-again list stay with the space. If you are the last member, the
            space and its data are deleted.
          </p>
        </div>
        <Button variant="danger" icon="logOut" onClick={() => setLeaveOpen(true)}>
          Leave space
        </Button>
      </Card>

      <p className="fine-print">
        Signed in as {user?.email} · {isLocalMode ? 'Local preview mode' : 'Supabase connected'}
      </p>

      <Modal
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        title="Leave this couple space?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setLeaveOpen(false)}>
              Stay
            </Button>
            <Button variant="danger" icon="logOut" loading={busy} onClick={handleLeave}>
              Leave space
            </Button>
          </>
        }
      >
        <p className="muted">
          {partner
            ? `${partner.name} keeps the space and everything in it. You will need a new invite code to come back.`
            : 'You are the only member, so the space and all of its saved data will be deleted.'}
        </p>
      </Modal>
    </div>
  );
}
