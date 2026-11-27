import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useCouple } from '../lib/couple';
import { useToast } from '../lib/toast';
import { verdictMeta } from '../lib/options';
import { formatDay, formatPeso, plural } from '../lib/format';
import { mapsSearchUrl } from '../lib/geo';
import { Badge, Button, Chip, EmptyState, Modal, StarRating, Tabs } from '../components/ui';
import { Icon } from '../components/Icon';
import { ExperienceForm } from '../components/ExperienceForm';

function computeStats(experiences) {
  const total = experiences.length;
  const avgRating = total ? experiences.reduce((sum, item) => sum + (item.rating || 0), 0) / total : 0;
  const spends = experiences.map((item) => item.spend).filter((value) => typeof value === 'number' && value > 0);
  const totalSpend = spends.reduce((sum, value) => sum + value, 0);
  const avgSpend = spends.length ? totalSpend / spends.length : null;

  const cuisines = new Map();
  const places = new Map();
  experiences.forEach((item) => {
    if (item.cuisine) cuisines.set(item.cuisine, (cuisines.get(item.cuisine) || 0) + 1);
    places.set(item.name, (places.get(item.name) || 0) + 1);
  });
  const favoriteCuisine = [...cuisines.entries()].sort((a, b) => b[1] - a[1])[0] || null;
  const mostVisited = [...places.entries()].sort((a, b) => b[1] - a[1])[0] || null;
  const revisit = experiences.filter((item) => item.verdict === 'again').length;

  return { total, avgRating, avgSpend, totalSpend, favoriteCuisine, mostVisited, revisit };
}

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

export default function Journal() {
  const { experiences, blocked, deleteExperience, unblockPlace, busy } = useCouple();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [tab, setTab] = useState('dates');
  const [filter, setFilter] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [prefill, setPrefill] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    if (location.state?.place) {
      setPrefill(location.state.place);
      setFormOpen(true);
      navigate(location.pathname, { replace: true });
    }
  }, [location.state, location.pathname, navigate]);

  const stats = useMemo(() => computeStats(experiences), [experiences]);
  const { months, max } = useMemo(() => monthSeries(experiences), [experiences]);

  const visible = useMemo(() => {
    if (filter === 'again') return experiences.filter((item) => item.verdict === 'again');
    if (filter === 'passed') return experiences.filter((item) => item.verdict !== 'again');
    return experiences;
  }, [experiences, filter]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteExperience(deleteTarget.id);
      toast.success('Removed from your journal.');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleUnblock = async (row) => {
    try {
      await unblockPlace(row.id);
      toast.success(`${row.name} can be recommended again.`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="journal">
      <header className="page-head">
        <div>
          <span className="eyebrow">Date journal</span>
          <h1 className="page-title">Every meal, remembered.</h1>
          <p className="page-sub">Ratings, photos and notes from the two of you — plus the places you would rather forget.</p>
        </div>
        <Button
          icon="plus"
          onClick={() => {
            setPrefill(null);
            setFormOpen(true);
          }}
        >
          Add a date
        </Button>
      </header>

      <section className="stat-strip" aria-label="Food statistics">
        <div className="stat">
          <span className="stat__label">Food dates</span>
          <strong className="stat__value">{stats.total}</strong>
          <span className="stat__note">{stats.revisit} worth repeating</span>
        </div>
        <div className="stat">
          <span className="stat__label">Average rating</span>
          <strong className="stat__value">{stats.total ? stats.avgRating.toFixed(1) : '—'}</strong>
          <span className="stat__note">out of 5</span>
        </div>
        <div className="stat">
          <span className="stat__label">Average spend</span>
          <strong className="stat__value">{stats.avgSpend != null ? formatPeso(stats.avgSpend) : '—'}</strong>
          <span className="stat__note">per date</span>
        </div>
        <div className="stat">
          <span className="stat__label">Favourite cuisine</span>
          <strong className="stat__value stat__value--text">{stats.favoriteCuisine ? stats.favoriteCuisine[0] : '—'}</strong>
          <span className="stat__note">
            {stats.favoriteCuisine ? plural(stats.favoriteCuisine[1], 'date') : 'Add a cuisine to see this'}
          </span>
        </div>
      </section>

      <Tabs
        value={tab}
        onChange={setTab}
        ariaLabel="Journal sections"
        tabs={[
          { id: 'dates', label: 'Our dates', count: experiences.length },
          { id: 'never', label: 'Never again', count: blocked.length },
        ]}
      />

      {tab === 'dates' ? (
        <>
          {experiences.length > 0 ? (
            <div className="chip-row">
              <Chip active={filter === 'all'} onClick={() => setFilter('all')}>
                All
              </Chip>
              <Chip active={filter === 'again'} onClick={() => setFilter('again')}>
                Would revisit
              </Chip>
              <Chip active={filter === 'passed'} onClick={() => setFilter('passed')}>
                Not again
              </Chip>
            </div>
          ) : null}

          {experiences.length === 0 ? (
            <EmptyState
              icon="bookOpen"
              title="Your journal is still empty"
              description="After your next food date, log the restaurant, rate the food and add a photo. Both of you will see it here."
            >
              <Button icon="plus" onClick={() => setFormOpen(true)}>
                Log your first date
              </Button>
            </EmptyState>
          ) : visible.length === 0 ? (
            <EmptyState icon="bookOpen" title="Nothing in this view" description="Try another filter." />
          ) : (
            <div className="journal-list">
              {visible.map((entry) => {
                const meta = verdictMeta(entry.verdict);
                return (
                  <article className="journal-entry" key={entry.id}>
                    <div className="journal-entry__head">
                      <div>
                        <h3>{entry.name}</h3>
                        <span className="muted small">
                          {formatDay(entry.visitedOn)} · logged by {entry.createdByName}
                        </span>
                      </div>
                      <div className="journal-entry__head-right">
                        {meta ? <Badge tone={meta.tone === 'good' ? 'good' : meta.tone === 'bad' ? 'bad' : 'warn'}>{meta.label}</Badge> : null}
                        <button
                          type="button"
                          className="icon-btn icon-btn--danger"
                          onClick={() => setDeleteTarget(entry)}
                          aria-label={`Delete the ${entry.name} entry`}
                          disabled={busy}
                        >
                          <Icon name="trash" size={16} />
                        </button>
                      </div>
                    </div>

                    <div className="journal-entry__ratings">
                      <span className="journal-entry__rating">
                        <StarRating value={entry.rating} size={15} label="Overall rating" />
                        <strong>{entry.rating}/5</strong>
                      </span>
                      <span className="journal-score">Food <strong>{entry.foodQuality || '—'}</strong></span>
                      <span className="journal-score">Affordability <strong>{entry.affordability || '—'}</strong></span>
                      <span className="journal-score">Ambiance <strong>{entry.ambiance || '—'}</strong></span>
                      {entry.cuisine ? <Badge tone="neutral">{entry.cuisine}</Badge> : null}
                    </div>

                    {entry.notes ? <p className="journal-entry__notes">{entry.notes}</p> : null}

                    {entry.photos?.length ? (
                      <div className="journal-entry__photos">
                        {entry.photos.map((photo, index) => (
                          <a key={`${entry.id}-${index}`} href={photo} target="_blank" rel="noreferrer" className="journal-photo">
                            <img src={photo} alt={`Memory at ${entry.name}`} loading="lazy" />
                          </a>
                        ))}
                      </div>
                    ) : null}

                    <div className="journal-entry__foot">
                      {entry.spend != null ? (
                        <span className="muted small">
                          <Icon name="wallet" size={13} /> {formatPeso(entry.spend)} total
                        </span>
                      ) : null}
                      {entry.placeId ? (
                        <a className="link-btn" href={mapsSearchUrl(entry.name)} target="_blank" rel="noreferrer">
                          <Icon name="mapPin" size={13} /> View place on OpenStreetMap
                        </a>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <>
          {blocked.length === 0 ? (
            <EmptyState
              icon="x"
              title="Nothing blocked"
              description="When a place disappoints, mark it Never again from a place card or from a journal entry. It stays out of your recommendations."
            />
          ) : (
            <div className="blocked-list">
              {blocked.map((row) => {
                const meta = verdictMeta(row.reason);
                return (
                  <article className="blocked-row" key={row.id}>
                    <span className="blocked-row__icon">
                      <Icon name="x" size={18} />
                    </span>
                    <div className="blocked-row__body">
                      <strong>{row.name}</strong>
                      <span className="muted small">
                        {meta ? meta.label : 'Never again'} · added by {row.createdByName}
                      </span>
                    </div>
                    <Button variant="secondary" size="sm" icon="refresh" onClick={() => handleUnblock(row)}>
                      Allow again
                    </Button>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      <section className="journal-chart">
        <div className="journal-chart__head">
          <h2>Food dates by month</h2>
          <span className="muted small">Last six months</span>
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

      <ExperienceForm open={formOpen} onClose={() => setFormOpen(false)} initialPlace={prefill} />

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete this journal entry?"
        subtitle={deleteTarget ? `${deleteTarget.name} · ${formatDay(deleteTarget.visitedOn)}` : ''}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              Keep it
            </Button>
            <Button variant="danger" icon="trash" loading={busy} onClick={handleDelete}>
              Delete entry
            </Button>
          </>
        }
      >
        <p className="muted">Photos and notes for this date will be removed for both of you. This cannot be undone.</p>
      </Modal>
    </div>
  );
}
