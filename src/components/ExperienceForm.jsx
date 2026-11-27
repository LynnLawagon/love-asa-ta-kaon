import { useEffect, useRef, useState } from 'react';
import { useCouple } from '../lib/couple';
import { db } from '../lib/db';
import { useToast } from '../lib/toast';
import { CRAVINGS, NEVER_AGAIN_VERDICTS, VERDICTS } from '../lib/options';
import { todayISO } from '../lib/format';
import { readFileAsDataUrl } from '../lib/image';
import { Button, Field, Input, Modal, Select, StarRating, Textarea, Toggle } from './ui';
import { Icon } from './Icon';

const MAX_PHOTOS = 4;

export function ExperienceForm({ open, onClose, initialPlace }) {
  const { favorites, couple, addExperience, blockPlace } = useCouple();
  const toast = useToast();

  const [name, setName] = useState('');
  const [placeId, setPlaceId] = useState(null);
  const [visitedOn, setVisitedOn] = useState(todayISO());
  const [rating, setRating] = useState(5);
  const [foodQuality, setFoodQuality] = useState(0);
  const [affordability, setAffordability] = useState(0);
  const [ambiance, setAmbiance] = useState(0);
  const [notes, setNotes] = useState('');
  const [spend, setSpend] = useState('');
  const [cuisine, setCuisine] = useState('');
  const [verdict, setVerdict] = useState('again');
  const [photos, setPhotos] = useState([]);
  const [blockAlso, setBlockAlso] = useState(false);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState(null);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setName(initialPlace?.name || '');
    setPlaceId(initialPlace?.id || initialPlace?.placeId || null);
    setVisitedOn(todayISO());
    setRating(5);
    setFoodQuality(0);
    setAffordability(0);
    setAmbiance(0);
    setNotes('');
    setSpend('');
    setCuisine('');
    setVerdict('again');
    setPhotos([]);
    setBlockAlso(false);
    setError(null);
    setStatus(null);
  }, [open, initialPlace]);

  useEffect(() => {
    setBlockAlso(NEVER_AGAIN_VERDICTS.includes(verdict));
  }, [verdict]);

  const changeName = (value) => {
    setName(value);
    const match = favorites.find((favorite) => favorite.name.toLowerCase() === value.trim().toLowerCase());
    setPlaceId(match ? match.placeId : null);
  };

  const addPhotos = async (fileList) => {
    const files = [...fileList].slice(0, MAX_PHOTOS - photos.length);
    if (!files.length) return;
    const additions = [];
    for (const file of files) {
      if (!file.type.startsWith('image/')) {
        setError('Only image files can be added.');
        continue;
      }
      if (file.size > 8 * 1024 * 1024) {
        setError(`${file.name} is larger than 8 MB.`);
        continue;
      }
      try {
        const preview = await readFileAsDataUrl(file);
        additions.push({ id: `${file.name}-${Date.now()}-${Math.random()}`, file, preview });
      } catch (err) {
        setError(err.message);
      }
    }
    setPhotos((current) => [...current, ...additions].slice(0, MAX_PHOTOS));
    if (fileRef.current) fileRef.current.value = '';
  };

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Add the restaurant name.');
      return;
    }
    if (!visitedOn) {
      setError('Pick the date you visited.');
      return;
    }

    setSaving(true);
    try {
      const urls = [];
      for (let index = 0; index < photos.length; index += 1) {
        if (photos.length > 1) setStatus(`Uploading photo ${index + 1} of ${photos.length}…`);
        urls.push(await db.uploadPhoto(photos[index].file, couple?.id));
      }
      setStatus('Saving your date…');

      await addExperience({
        name: name.trim(),
        placeId,
        visitedOn,
        rating,
        foodQuality,
        affordability,
        ambiance,
        notes,
        spend: spend === '' ? null : Number(spend),
        cuisine,
        verdict,
        photos: urls,
      });

      if (blockAlso && placeId) {
        await blockPlace({ placeId, name: name.trim() }, verdict === 'never_again' ? 'never_again' : verdict);
      }

      toast.success('Food date saved to your shared journal.');
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
      setStatus(null);
    }
  };

  return (
    <Modal
      open={open}
      onClose={saving ? () => {} : onClose}
      size="lg"
      title="Log a food date"
      subtitle="A page for your shared journal."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button icon="check" loading={saving} onClick={submit}>
            Save date
          </Button>
        </>
      }
    >
      <form className="stack" onSubmit={submit}>
        <div className="form-grid">
          <Field label="Restaurant" htmlFor="exp-name">
            <Input
              id="exp-name"
              value={name}
              onChange={(event) => changeName(event.target.value)}
              list="journal-saved-places"
              placeholder="Where did you eat?"
              required
            />
            <datalist id="journal-saved-places">
              {favorites.map((favorite) => (
                <option key={favorite.id} value={favorite.name} />
              ))}
            </datalist>
          </Field>
          <Field label="Date visited" htmlFor="exp-date">
            <Input id="exp-date" type="date" value={visitedOn} max={todayISO()} onChange={(event) => setVisitedOn(event.target.value)} required />
          </Field>
        </div>

        <div className="form-grid">
          <Field label="Cuisine" htmlFor="exp-cuisine" hint="Used for your food statistics.">
            <Select id="exp-cuisine" value={cuisine} onChange={(event) => setCuisine(event.target.value)}>
              <option value="">Not specified</option>
              {CRAVINGS.filter((item) => item.id !== 'any').map((item) => (
                <option key={item.id} value={item.label}>
                  {item.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Total spent (optional)" htmlFor="exp-spend" hint="For both of you, in pesos.">
            <Input
              id="exp-spend"
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              value={spend}
              onChange={(event) => setSpend(event.target.value)}
              placeholder="1200"
            />
          </Field>
        </div>

        <div className="rating-block">
          <div className="rating-row">
            <span>Overall rating</span>
            <StarRating value={rating} onChange={setRating} label="Overall rating" />
          </div>
          <div className="rating-grid">
            <div className="rating-row rating-row--compact">
              <span>Food quality</span>
              <StarRating value={foodQuality} onChange={setFoodQuality} size={18} label="Food quality" />
            </div>
            <div className="rating-row rating-row--compact">
              <span>Affordability</span>
              <StarRating value={affordability} onChange={setAffordability} size={18} label="Affordability" />
            </div>
            <div className="rating-row rating-row--compact">
              <span>Ambiance</span>
              <StarRating value={ambiance} onChange={setAmbiance} size={18} label="Ambiance" />
            </div>
          </div>
        </div>

        <Field label="Notes & memories" htmlFor="exp-notes" hint="What you ordered, what you loved, what to skip next time.">
          <Textarea
            id="exp-notes"
            rows={4}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="The sisig was worth the wait…"
          />
        </Field>

        <Field label="Verdict" htmlFor="exp-verdict">
          <Select id="exp-verdict" value={verdict} onChange={(event) => setVerdict(event.target.value)}>
            {VERDICTS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </Select>
        </Field>

        {placeId ? (
          <Toggle
            id="exp-block"
            checked={blockAlso}
            onChange={setBlockAlso}
            label="Add to our Never again list"
            hint="Keeps it out of Surprise Us and future recommendations. You can allow it again any time."
          />
        ) : (
          <p className="fine-print">
            Tip: pick the restaurant from your saved places to link it to Google, so it can be added to Never again.
          </p>
        )}

        <Field label="Photos" hint={`Up to ${MAX_PHOTOS} photos. Stored with your couple space.`}>
          <div className="photo-uploader">
            <button type="button" className="photo-add" onClick={() => fileRef.current?.click()}>
              <Icon name="camera" size={20} />
              <span>Add photos</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(event) => addPhotos(event.target.files || [])}
            />
            {photos.map((photo) => (
              <span className="photo-thumb" key={photo.id}>
                <img src={photo.preview} alt="Selected memory" />
                <button
                  type="button"
                  className="photo-thumb__remove"
                  onClick={() => setPhotos((current) => current.filter((item) => item.id !== photo.id))}
                  aria-label="Remove photo"
                >
                  <Icon name="x" size={12} />
                </button>
              </span>
            ))}
          </div>
        </Field>

        {error ? (
          <p className="form-error" role="alert">
            <Icon name="alert" size={15} /> {error}
          </p>
        ) : null}
        {status ? <p className="fine-print">{status}</p> : null}
      </form>
    </Modal>
  );
}
