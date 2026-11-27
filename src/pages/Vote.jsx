import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCouple } from '../lib/couple';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { directionsUrl } from '../lib/geo';
import { Avatar, Badge, Button, EmptyState, RatingLine, VoteControl } from '../components/ui';
import { Icon } from '../components/Icon';
import { PlaceDetails } from '../components/PlaceDetails';

export default function Vote() {
  const { votes, members, partner, myVote, setVote, addFavorite } = useCouple();
  const { user } = useAuth();
  const toast = useToast();
  const [detail, setDetail] = useState(null);

  const groups = useMemo(() => {
    const map = new Map();
    votes.forEach((vote) => {
      const entry = map.get(vote.placeId) || {
        id: vote.placeId,
        name: vote.name,
        address: vote.address,
        rating: vote.rating,
        priceLabel: vote.priceLabel,
        category: vote.category,
        lat: vote.lat,
        lng: vote.lng,
        photoUrl: vote.photoUrl,
        mapsUrl: vote.mapsUrl,
        votes: [],
      };
      entry.votes.push(vote);
      map.set(vote.placeId, entry);
    });
    return [...map.values()]
      .map((entry) => ({
        ...entry,
        score: entry.votes.reduce((total, vote) => total + (Number(vote.value) || 0), 0),
        yes: entry.votes.filter((vote) => vote.value === 1).length,
      }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  }, [votes]);

  const agreed = groups.filter((group) => group.yes >= 2);
  const deciding = groups.filter((group) => group.yes < 2 && group.score >= 0);
  const passed = groups.filter((group) => group.score < 0);

  const handleVote = async (group, value) => {
    try {
      await setVote(
        {
          placeId: group.id,
          name: group.name,
          address: group.address,
          rating: group.rating,
          priceLabel: group.priceLabel,
          category: group.category,
          lat: group.lat,
          lng: group.lng,
          photoUrl: group.photoUrl,
          mapsUrl: group.mapsUrl,
        },
        value
      );
    } catch (err) {
      toast.error(err.message);
    }
  };

  const savePlace = async (place) => {
    try {
      await addFavorite(
        {
          placeId: place.id || place.placeId,
          name: place.name,
          address: place.address,
          rating: place.rating,
          priceLabel: place.priceLabel,
          category: place.category,
          lat: place.lat,
          lng: place.lng,
          photoUrl: place.photoUrl,
          mapsUrl: place.mapsUrl,
        },
        'Wishlist'
      );
      toast.success('Saved to your shared favorites.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const renderGroup = (group) => (
    <article className="vote-row" key={group.id}>
      <button type="button" className="vote-row__media" onClick={() => setDetail(group)} aria-label={`Open ${group.name}`}>
        {group.photoUrl ? <img src={group.photoUrl} alt={`${group.name} — photo from Google`} loading="lazy" /> : <Icon name="utensils" size={20} />}
      </button>

      <div className="vote-row__body">
        <div className="vote-row__head">
          <h3>
            <button type="button" onClick={() => setDetail(group)}>
              {group.name}
            </button>
          </h3>
          {group.yes >= 2 ? <Badge tone="good" icon="check">Both agree</Badge> : null}
          {group.score < 0 ? <Badge tone="bad">Passed</Badge> : null}
        </div>

        <div className="vote-row__meta">
          <RatingLine rating={group.rating} />
          {group.priceLabel ? <span className="muted small">· {group.priceLabel}</span> : null}
        </div>

        <div className="vote-row__people">
          {members.map((member) => {
            const memberVote = group.votes.find((vote) => vote.userId === member.id);
            const label = memberVote?.value === 1 ? 'Yes' : memberVote?.value === -1 ? 'Pass' : 'No vote';
            return (
              <span className={`person-vote ${memberVote?.value === 1 ? 'is-yes' : memberVote?.value === -1 ? 'is-no' : ''}`} key={member.id}>
                <Avatar name={member.name} size="xs" />
                {member.name}
                {member.id === user?.id ? ' (you)' : ''}
                <strong>{label}</strong>
              </span>
            );
          })}
          {members.length < 2 ? <span className="person-vote">Waiting for your partner to join</span> : null}
        </div>
      </div>

      <div className="vote-row__side">
        <span className={`vote-score ${group.score > 0 ? 'is-positive' : group.score < 0 ? 'is-negative' : ''}`}>
          {group.score > 0 ? `+${group.score}` : group.score}
        </span>
        <VoteControl value={myVote(group.id)} onChange={(value) => handleVote(group, value)} />
        <a className="icon-btn" href={directionsUrl(group)} target="_blank" rel="noreferrer" aria-label={`Directions to ${group.name}`}>
          <Icon name="navigation" size={16} />
        </a>
      </div>
    </article>
  );

  return (
    <div className="vote">
      <header className="page-head">
        <div>
          <span className="eyebrow">We both agree</span>
          <h1 className="page-title">Two votes, one decision.</h1>
          <p className="page-sub">
            {partner ? `You and ${partner.name} vote yes or pass. Places you both want rise to the top.` : 'Vote on places as you browse. When your partner joins, their votes appear here too.'}
          </p>
        </div>
        <Link to="/app/discover" className="btn btn--primary">
          <Icon name="compass" size={16} />
          <span>Vote on more places</span>
        </Link>
      </header>

      {groups.length === 0 ? (
        <EmptyState
          icon="thumbsUp"
          title="No votes yet"
          description="Open Discover, then tap the thumbs up or thumbs down on any place. Every vote is shared with your partner."
        >
          <Link to="/app/discover" className="btn btn--primary">
            <Icon name="compass" size={16} />
            <span>Find places to vote on</span>
          </Link>
        </EmptyState>
      ) : (
        <div className="vote-sections">
          {agreed.length > 0 ? (
            <section>
              <div className="vote-section-head">
                <h2>
                  <Icon name="check" size={16} /> Both said yes
                </h2>
                <span className="muted small">Highest combined votes</span>
              </div>
              <div className="vote-list">{agreed.map(renderGroup)}</div>
            </section>
          ) : null}

          {deciding.length > 0 ? (
            <section>
              <div className="vote-section-head">
                <h2>Still deciding</h2>
                <span className="muted small">{deciding.length}</span>
              </div>
              <div className="vote-list">{deciding.map(renderGroup)}</div>
            </section>
          ) : null}

          {passed.length > 0 ? (
            <section>
              <div className="vote-section-head">
                <h2>Passed for now</h2>
                <span className="muted small">{passed.length}</span>
              </div>
              <div className="vote-list">{passed.map(renderGroup)}</div>
            </section>
          ) : null}
        </div>
      )}

      <PlaceDetails
        open={Boolean(detail)}
        place={detail}
        onClose={() => setDetail(null)}
        saved={false}
        onSave={savePlace}
        myVote={detail ? myVote(detail.id) : 0}
        onVote={(place, value) => handleVote({ ...place, id: place.id || place.placeId }, value)}
      />
    </div>
  );
}
