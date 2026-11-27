import { Link } from 'react-router-dom';
import { Icon, Logo } from '../components/Icon';

const STEPS = [
  {
    n: '01',
    title: 'Set the table',
    body: 'Create your couple space and send your partner the invite code. Two people, one shared list.',
  },
  {
    n: '02',
    title: 'Pick a craving',
    body: 'Choose Filipino, Japanese, samgyupsal, milk tea — then set your budget and how far you will travel.',
  },
  {
    n: '03',
    title: 'Agree or leave it to fate',
    body: 'Vote together, or tap Surprise Us and let the app pick from real places that fit both of you.',
  },
  {
    n: '04',
    title: 'Eat, then remember',
    body: 'Log the date, rate the food, add photos, and mark the places you would happily return to.',
  },
];

const FEATURES = [
  {
    icon: 'compass',
    title: 'Real places only',
    body: 'Restaurants, fast food, cafés, milk tea, buffets, samgyupsal, street food and bakeries pulled live from Google Places.',
  },
  {
    icon: 'sliders',
    title: 'Filters that settle debates',
    body: 'Combine cuisine, budget per person and distance so you only see places that actually work tonight.',
  },
  {
    icon: 'dice',
    title: 'Surprise us',
    body: 'One tap picks a place that respects your filters — with a photo, rating, address and directions ready to go.',
  },
  {
    icon: 'thumbsUp',
    title: 'We both agree',
    body: 'Both partners vote yes or pass. The places you agree on rise straight to the top of the list.',
  },
  {
    icon: 'bookOpen',
    title: 'Date journal',
    body: 'Rate the food, affordability and ambiance, add photos, and keep every food date in one shared story.',
  },
  {
    icon: 'heart',
    title: 'Never again',
    body: 'Bad experience? Block it once and it stays out of your recommendations — unless you choose otherwise.',
  },
];

export default function Landing() {
  return (
    <div className="landing">
      <header className="landing__nav">
        <Link to="/" aria-label="Love, asa ta kaon? home">
          <Logo />
        </Link>
        <nav className="landing__links" aria-label="Sections">
          <a href="#how">How it works</a>
          <a href="#features">Features</a>
          <a href="#real">Real places</a>
        </nav>
        <div className="landing__actions">
          <Link to="/login" className="btn btn--ghost btn--sm">
            Log in
          </Link>
          <Link to="/signup" className="btn btn--primary btn--sm">
            Start free
          </Link>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero__copy">
            <span className="eyebrow">
              <Icon name="heart" size={13} filled />
              For couples who can’t decide
            </span>
            <h1 className="display">
              Less arguing,
              <br />
              <em>more eating.</em>
            </h1>
            <p className="hero__lede">
              “Asa ta kaon?” stops being a debate. Find real restaurants near you, agree in one tap, and keep every food date in
              one shared place.
            </p>
            <div className="hero__actions">
              <Link to="/signup" className="btn btn--primary btn--lg">
                Start your food story
                <Icon name="arrowRight" size={17} />
              </Link>
              <a href="#how" className="btn btn--secondary btn--lg">
                See how it works
              </a>
            </div>
            <ul className="hero__proof">
              <li>
                <Icon name="mapPin" size={15} /> Real places from Google Maps
              </li>
              <li>
                <Icon name="lock" size={15} /> Private to the two of you
              </li>
            </ul>
          </div>

          <div className="hero__visual">
            <div className="hero__frame">
              <img src="/images/hero-table.jpg" alt="A warm table set for two with Filipino food" />
            </div>
            <div className="hero__chip hero__chip--top">
              <span className="hero__chip-label">Tonight</span>
              <strong>Surprise us</strong>
              <span className="hero__chip-meta">Your craving, budget & distance respected</span>
            </div>
            <div className="hero__chip hero__chip--bottom">
              <span className="hero__chip-heart">
                <Icon name="heart" size={16} filled />
              </span>
              <div>
                <strong>Both said yes</strong>
                <span>Table for two · 7:30 PM</span>
              </div>
            </div>
          </div>
        </section>

        <section className="strip" aria-label="What powers the app">
          <span>Real establishments</span>
          <span className="strip__dot" />
          <span>Real Google ratings</span>
          <span className="strip__dot" />
          <span>Real opening hours</span>
          <span className="strip__dot" />
          <span>Real directions</span>
        </section>

        <section id="how" className="section">
          <div className="section__head">
            <span className="eyebrow">How it works</span>
            <h2 className="display">From “ikaw bahala” to a table for two.</h2>
            <p>Four small steps, one very good dinner.</p>
          </div>
          <div className="steps">
            {STEPS.map((step) => (
              <article className="step" key={step.n}>
                <span className="step__n">{step.n}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="features" className="section section--beige">
          <div className="section__head">
            <span className="eyebrow">What’s inside</span>
            <h2 className="display">Everything a food date needs.</h2>
            <p>Built for two people who love eating but hate deciding.</p>
          </div>
          <div className="features">
            {FEATURES.map((feature) => (
              <article className="feature" key={feature.title}>
                <span className="feature__icon">
                  <Icon name={feature.icon} size={20} />
                </span>
                <h3>{feature.title}</h3>
                <p>{feature.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="real" className="section">
          <div className="real">
            <div className="real__copy">
              <span className="eyebrow">No invented restaurants</span>
              <h2 className="display">If Google doesn’t have it, we don’t show it.</h2>
              <p>
                Every card in the app comes from Google Places: the name, the photos, the rating, the address, the opening
                status, and the directions link. Nothing is hardcoded and no rating is made up.
              </p>
              <ul className="real__list">
                <li>
                  <Icon name="check" size={16} /> Live nearby search around your real location
                </li>
                <li>
                  <Icon name="check" size={16} /> Filters applied to actual establishments
                </li>
                <li>
                  <Icon name="check" size={16} /> Clear “price not published” labels instead of fake prices
                </li>
                <li>
                  <Icon name="check" size={16} /> Friendly messages when a key or permission is missing
                </li>
              </ul>
            </div>
            <figure className="real__figure">
              <img src="/images/journal-table.jpg" alt="Coffee and cake shared at a café table" />
              <figcaption>
                <Icon name="bookOpen" size={15} />
                Every date becomes a page in your shared journal.
              </figcaption>
            </figure>
          </div>
        </section>

        <section className="cta">
          <div className="cta__inner">
            <span className="eyebrow eyebrow--light">Your next favorite place</span>
            <h2 className="display">Probably three kilometers away.</h2>
            <p>Make a space for two, pick a craving, and let dinner decide itself.</p>
            <div className="cta__actions">
              <Link to="/signup" className="btn btn--cream btn--lg">
                Create our couple space
                <Icon name="arrowRight" size={17} />
              </Link>
              <Link to="/login" className="btn btn--outline-light btn--lg">
                I already have one
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing__foot">
        <div className="landing__foot-brand">
          <Logo />
          <p>Less arguing, more eating.</p>
        </div>
        <p className="landing__foot-note">
          Built with Google Maps Platform and Supabase. Restaurant data, ratings and opening hours belong to Google and the
          establishments themselves.
        </p>
      </footer>
    </div>
  );
}
