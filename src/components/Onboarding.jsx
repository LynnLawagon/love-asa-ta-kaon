import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCouple } from '../lib/couple';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { Button, Card, Field, Input } from './ui';
import { Icon } from './Icon';

export function Onboarding() {
  const { user, signOut } = useAuth();
  const { createCouple, joinCouple, busy } = useCouple();
  const toast = useToast();
  const navigate = useNavigate();
  const [tab, setTab] = useState('create');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState(null);

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    try {
      if (tab === 'create') {
        await createCouple(name);
        toast.success('Your couple space is ready. Share the invite code with your partner.');
      } else {
        await joinCouple(code);
        toast.success('You joined the couple space.');
      }
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="onboarding">
      <div className="onboarding__intro">
        <span className="eyebrow">One last step</span>
        <h1 className="display">Two people, one table.</h1>
        <p>
          Create a couple space for you and your partner, or join the one they already made. Favorites, votes and every food
          memory stay private to the two of you.
        </p>
        <ul className="onboarding__list">
          <li>
            <Icon name="lock" size={16} /> Only the two of you can see your space
          </li>
          <li>
            <Icon name="heart" size={16} /> Shared favorites, votes and date journal
          </li>
          <li>
            <Icon name="dice" size={16} /> One tap to settle “asa ta kaon?”
          </li>
        </ul>
        <p className="onboarding__user">
          Signed in as <strong>{user?.name}</strong> · {user?.email}
          <button
            type="button"
            className="link-btn onboarding__signout"
            onClick={async () => {
              await signOut();
              navigate('/', { replace: true });
            }}
          >
            <Icon name="logOut" size={13} />
            Sign out
          </button>
        </p>
      </div>

      <Card className="onboarding__card">
        <div className="segmented">
          <button type="button" className={tab === 'create' ? 'is-active' : ''} onClick={() => { setTab('create'); setError(null); }}>
            Create our space
          </button>
          <button type="button" className={tab === 'join' ? 'is-active' : ''} onClick={() => { setTab('join'); setError(null); }}>
            Join with a code
          </button>
        </div>

        <form onSubmit={submit} className="stack">
          {tab === 'create' ? (
            <Field label="What should we call your space?" htmlFor="couple-name" hint="For example: Ana & Migs, or The Hungry Two.">
              <Input
                id="couple-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ana & Migs"
                maxLength={60}
                autoFocus
                required
              />
            </Field>
          ) : (
            <Field label="Invite code" htmlFor="invite-code" hint="Your partner can find this on their Our Space page.">
              <Input
                id="invite-code"
                value={code}
                onChange={(event) => setCode(event.target.value.toUpperCase())}
                placeholder="ABC123"
                maxLength={12}
                autoCapitalize="characters"
                autoFocus
                required
              />
            </Field>
          )}

          {error ? (
            <p className="form-error" role="alert">
              <Icon name="alert" size={15} /> {error}
            </p>
          ) : null}

          <Button type="submit" block loading={busy} icon={tab === 'create' ? 'plus' : 'users'}>
            {tab === 'create' ? 'Create couple space' : 'Join couple space'}
          </Button>
          <p className="fine-print">
            A couple space holds exactly two people. You can leave it later from Our Space if you need to start over.
          </p>
        </form>
      </Card>
    </div>
  );
}
