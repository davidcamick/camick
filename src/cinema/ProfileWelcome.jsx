import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Users, Pause, Play } from 'lucide-react';
import { ProfileAvatar } from './ProfileChooser';
import { getProfileCollection } from './profileCollections.mjs';
import useDialogFocus from './useDialogFocus';
import './profileWelcome.css';

const EXIT_MS = 260;

/** The portfolio is visible underneath; this notice owns focus until a choice. */
export default function ProfileWelcome({ profile, onContinue, onSwitch, previewAvailable = false, previewPaused = false, onTogglePreview }) {
  const dialogRef = useRef(null);
  const exitTimer = useRef(null);
  const actionRef = useRef(null);
  const callbacks = useRef({ onContinue, onSwitch });
  const [leaving, setLeaving] = useState(false);
  const titleId = useId();
  const descriptionId = useId();
  callbacks.current = { onContinue, onSwitch };

  useEffect(() => () => window.clearTimeout(exitTimer.current), []);

  function leave(action) {
    if (actionRef.current) return;
    actionRef.current = action;
    setLeaving(true);
    const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : EXIT_MS;
    exitTimer.current = window.setTimeout(() => {
      const callback = action === 'continue' ? callbacks.current.onContinue : callbacks.current.onSwitch;
      callback?.();
    }, delay);
  }

  useDialogFocus(dialogRef, () => leave('switch'), Boolean(profile));
  if (!profile) return null;
  const collection = getProfileCollection(profile.taste);

  return createPortal(
    <div className={`profile-welcome${leaving ? ' is-leaving' : ''}`}>
      <section className="profile-welcome-card" ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId} tabIndex={-1}>
        <div className="profile-welcome-avatar"><ProfileAvatar avatar={profile.avatar} taste={profile.taste} /></div>
        <p className="profile-welcome-eyebrow">You’re watching as</p>
        <h2 id={titleId}>{profile.name}</h2>
        <div className="profile-welcome-copy">
          <span className="profile-welcome-collection">{collection.label}{collection.empty && <span className="profile-welcome-soon">Coming soon</span>}</span>
          <p id={descriptionId}>{collection.description}</p>
        </div>
        <div className="profile-welcome-actions">
          <button className="profile-welcome-continue" type="button" onClick={() => leave('continue')} aria-disabled={leaving || undefined} data-dialog-initial>Continue to {collection.continueLabel}</button>
          <button className="profile-welcome-switch" type="button" onClick={() => leave('switch')} aria-disabled={leaving || undefined}><Users size={17} aria-hidden="true" />Switch profiles</button>
        </div>
        {previewAvailable && <button className="profile-welcome-preview" type="button" onClick={onTogglePreview} aria-label={previewPaused ? 'Play background preview' : 'Pause background preview'}>{previewPaused ? <Play size={14} /> : <Pause size={14} />}<span>{previewPaused ? 'Play preview' : 'Pause preview'}</span></button>}
      </section>
    </div>,
    document.body
  );
}
