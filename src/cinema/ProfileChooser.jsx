import React, { useEffect, useRef, useState } from 'react';
import { useProfiles } from './ProfileContext';
import { MAX_PROFILES, PROFILE_AVATARS } from './profileStore.mjs';
import { getProfileCollection } from './profileCollections.mjs';
import './profiles.css';

const AVATAR_NAMES = { crimson: 'Crimson', indigo: 'Indigo', gold: 'Gold', mint: 'Mint', rose: 'Rose', portrait: 'David’s photo' };
const TASTES = [
  { value: 'all', label: 'A little of everything' },
  { value: 'nightlife', label: 'After hours' },
  { value: 'sports', label: 'Gameday' },
  { value: 'misc', label: 'Other / Misc Projects' },
  { value: 'creator', label: 'About David' },
];

/** Shared illustrated collection symbols and the existing creator portrait. */
export function ProfileAvatar({ avatar = 'crimson', taste, name, className = '' }) {
  const safeAvatar = PROFILE_AVATARS.includes(avatar) ? avatar : 'crimson';
  const symbol = taste || ({ gold: 'sports', indigo: 'nightlife', mint: 'misc', portrait: 'creator' }[safeAvatar] || 'all');
  const portrait = symbol === 'creator' || safeAvatar === 'portrait';
  return (
    <span className={`avatar-face avatar-${portrait ? 'portrait' : safeAvatar} ${className}`} role={name ? 'img' : undefined} aria-label={name ? `${name} profile` : undefined} aria-hidden={name ? undefined : true}>
      {portrait ? <img className="avatar-portrait-image" src="/assets/other assets/hero-me.jpg" alt="" /> : <svg viewBox="0 0 160 160" fill="none" aria-hidden="true">
        <path className="avatar-light" d="M-10 123 174-13v70L20 175z" />
        {symbol === 'sports' ? <g transform="rotate(-35 80 80)" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M24 80c13-23 33-35 56-35s43 12 56 35c-13 23-33 35-56 35S37 103 24 80Z" />
          <path d="M45 55v50M115 55v50M61 80h38M68 72v16M80 72v16M92 72v16" />
        </g> : symbol === 'nightlife' ? <g stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="25" y="56" width="110" height="56" rx="7" />
          <circle cx="51" cy="84" r="15" /><circle cx="109" cy="84" r="15" />
          <circle cx="51" cy="84" r="3" fill="currentColor" stroke="none" /><circle cx="109" cy="84" r="3" fill="currentColor" stroke="none" />
          <path d="M75 71v25M85 71v25M71 80h8M81 89h8M43 39l-5-10M80 35V23M117 39l5-10" />
        </g> : symbol === 'misc' ? <g stroke="currentColor" strokeWidth="5.5" strokeLinejoin="round">
          <rect x="32" y="32" width="39" height="39" rx="7" />
          <circle cx="109" cy="51" r="20" />
          <path d="m50 89 23 39H27l23-39Z" />
          <path d="m108 86 23 23-23 23-23-23 23-23Z" />
        </g> : <>
          <circle cx="48" cy="66" r="7" fill="currentColor" />
          <circle cx="112" cy="66" r="7" fill="currentColor" />
          <path d="M47 100c18 24 48 24 66 0" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
        </>}
      </svg>}
    </span>
  );
}

function ProfileEditor({ profile, onDone, onCancel }) {
  const { profiles, addProfile, updateProfile, deleteProfile } = useProfiles();
  const [name, setName] = useState(profile?.name || '');
  const [avatar, setAvatar] = useState(profile?.avatar || PROFILE_AVATARS[profiles.length % PROFILE_AVATARS.length]);
  const [taste, setTaste] = useState(profile?.taste || 'all');
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const nameRef = useRef(null);

  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  function save(event) {
    event.preventDefault();
    try {
      if (profile) updateProfile(profile.id, { name, avatar, taste });
      else addProfile({ name, avatar, taste });
      onDone();
    } catch (problem) {
      setError(problem.message);
    }
  }

  function remove() {
    try {
      deleteProfile(profile.id);
      onDone();
    } catch (problem) {
      setError(problem.message);
    }
  }

  return (
    <div className="profiles-editor">
      <h1 id="profiles-title">{profile ? 'Edit profile' : 'Add a profile'}</h1>
      <form className="profiles-form" onSubmit={save}>
        <div className="profiles-form-top">
          <ProfileAvatar avatar={avatar} taste={taste} />
          <div className="profiles-field">
            <label htmlFor="profile-name">Profile name</label>
            <input id="profile-name" ref={nameRef} value={name} onChange={(event) => { setName(event.target.value); setError(''); }} placeholder="Your name" maxLength={24} autoComplete="off" required aria-describedby="profile-name-help" />
            <p id="profile-name-help">Up to 24 characters.</p>
          </div>
        </div>
        <fieldset className="profiles-avatar-picker">
          <legend>Choose an avatar</legend>
          <div className="profiles-avatar-options">
            {PROFILE_AVATARS.map((option) => (
              <button key={option} type="button" className={`profiles-avatar-option ${avatar === option ? 'is-selected' : ''}`} onClick={() => setAvatar(option)} aria-pressed={avatar === option} aria-label={`${AVATAR_NAMES[option]} avatar`}>
                <ProfileAvatar avatar={option} />
                {avatar === option && <span className="profiles-avatar-check" aria-hidden="true">✓</span>}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="profiles-taste-picker">
          <legend>What are you here for?</legend>
          <p>Choose the collection this profile opens.</p>
          <div className="profiles-taste-options">
            {TASTES.map((option) => (
              <label key={option.value} className={taste === option.value ? 'is-selected' : ''}>
                <input type="radio" name="profile-taste" value={option.value} checked={taste === option.value} onChange={() => setTaste(option.value)} />
                <span>{option.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {error && <p className="profiles-error" role="alert">{error}</p>}
        <div className="profiles-form-actions">
          <button className="profiles-button profiles-button-primary" type="submit">Save profile</button>
          <button className="profiles-button" type="button" onClick={onCancel}>Cancel</button>
          {profile && profiles.length > 1 && <button className="profiles-delete" type="button" onClick={() => setConfirmDelete(true)}>Delete profile</button>}
        </div>
        {confirmDelete && <div className="profiles-delete-confirm" role="alert">
          <p>Delete “{profile.name}” and its saved list from this device?</p>
          <div><button type="button" className="profiles-button profiles-button-danger" onClick={remove}>Delete profile</button><button type="button" className="profiles-button" onClick={() => setConfirmDelete(false)}>Keep profile</button></div>
        </div>}
      </form>
    </div>
  );
}

export default function ProfileChooser({ manageOnly = false, onClose }) {
  const { profiles, selectProfile, storageAvailable } = useProfiles();
  const [managing, setManaging] = useState(manageOnly);
  const [editor, setEditor] = useState(null);
  const [dismissedTooltip, setDismissedTooltip] = useState(null);
  const rootRef = useRef(null);
  const titleRef = useRef(null);
  const previousFocus = useRef(null);

  useEffect(() => {
    previousFocus.current = document.activeElement;
    if (!editor) titleRef.current?.focus();
    return () => {
      if (manageOnly && previousFocus.current?.isConnected) previousFocus.current.focus();
    };
  }, [manageOnly]);

  useEffect(() => {
    if (!manageOnly) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [manageOnly]);

  // Another open tab may remove the profile currently being edited.
  useEffect(() => {
    if (editor?.id && !profiles.some((profile) => profile.id === editor.id)) {
      setEditor(null);
      requestAnimationFrame(() => titleRef.current?.focus());
    }
  }, [profiles, editor]);

  function handleKeys(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (editor) { finishEdit(); return; }
      if (manageOnly) onClose?.();
      else if (managing) setManaging(false);
    }
    if (!manageOnly || event.key !== 'Tab') return;
    const elements = [...rootRef.current.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), [tabindex="0"]')].filter((element) => element.getClientRects().length > 0);
    const first = elements[0];
    const last = elements[elements.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === titleRef.current)) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  function finishEdit() {
    setEditor(null);
    requestAnimationFrame(() => titleRef.current?.focus());
  }

  return (
    <div className={`profiles-screen ${manageOnly ? 'profiles-overlay' : ''}`} ref={rootRef} onKeyDown={handleKeys} role={manageOnly ? 'dialog' : 'main'} aria-modal={manageOnly ? true : undefined} aria-labelledby="profiles-title">
      <div className="profiles-topbar">
        <span className="profiles-wordmark" aria-label="CAMICK">CAMICK</span>
        {manageOnly && <button type="button" className="profiles-close" onClick={onClose} aria-label="Close profile manager"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg></button>}
      </div>
      <div className={`profiles-content ${editor ? 'profiles-content-editing' : ''}`}>
        {editor ? <ProfileEditor key={editor.id || 'new'} profile={editor.id ? editor : null} onDone={finishEdit} onCancel={finishEdit} /> : <>
          <h1 id="profiles-title" className="profiles-heading" ref={titleRef} tabIndex={-1}>{managing ? 'Manage profiles' : 'Who’s watching?'}</h1>
          <div className={`profiles-grid${managing ? ' is-managing' : ''}`}>
            {profiles.map((profile, index) => <button key={profile.id} className={`profiles-profile ${managing ? 'is-managing' : ''} ${profile.taste === 'creator' ? 'is-creator' : ''}`} style={{ '--entry-delay': `${160 + index * 70}ms` }} type="button" onClick={() => managing ? setEditor(profile) : selectProfile(profile.id)} aria-label={managing ? `Edit ${profile.name} profile` : profile.taste === 'creator' ? `About ${profile.name}` : `Watch as ${profile.name}`} aria-describedby={managing ? undefined : `profile-tip-${profile.id}`} data-tip-dismissed={dismissedTooltip === profile.id || undefined} onMouseEnter={() => setDismissedTooltip(null)} onFocus={() => setDismissedTooltip(null)} onKeyDown={(event) => { if (!managing && event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setDismissedTooltip(profile.id); } }}>
              <span className="profiles-avatar-wrap"><ProfileAvatar avatar={profile.avatar} taste={profile.taste} />{managing && <span className="profiles-edit-badge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="m5 15 10-10 4 4L9 19l-5 1 1-5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /><path d="m13 7 4 4" stroke="currentColor" strokeWidth="1.8" /></svg></span>}</span>
              <span className="profiles-name">{profile.name}</span>{profile.taste === 'creator' && <span className="profiles-creator-hint">Meet the creator</span>}
              {!managing && <span className="profiles-tooltip" id={`profile-tip-${profile.id}`} role="tooltip"><span className="profiles-tooltip-label">{getProfileCollection(profile.taste).label}</span>{getProfileCollection(profile.taste).tooltip}</span>}
            </button>)}
            {managing && profiles.length < MAX_PROFILES && <button className="profiles-profile profiles-add" style={{ '--entry-delay': `${160 + profiles.length * 70}ms` }} type="button" onClick={() => setEditor({})}><span className="profiles-add-face"><svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M24 10v28M10 24h28" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg></span><span className="profiles-name">Add profile</span></button>}
          </div>
          <div className="profiles-chooser-actions" style={{ '--entry-delay': `${240 + profiles.length * 70}ms` }}>
            <button className={`profiles-button ${managing ? 'profiles-button-primary' : ''}`} type="button" onClick={() => managing && manageOnly ? onClose?.() : setManaging(!managing)}>{!managing && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m5 15 10-10 4 4L9 19l-5 1 1-5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /><path d="m13 7 4 4" stroke="currentColor" strokeWidth="1.7" /></svg>}{managing ? 'Done' : 'Manage profiles'}</button>
          </div>
        </>}
      </div>
      {(managing || editor || !storageAvailable) && <div className="profiles-privacy"><p>{storageAvailable ? 'Profiles and lists stay on this device.' : 'Browser storage is unavailable. Changes last for this visit.'}</p></div>}
    </div>
  );
}
