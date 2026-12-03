import React, { useId, useState } from 'react';
import { Mail, MessageCircle, Phone, Copy, Check, MapPin, Instagram } from 'lucide-react';
import { CONTACT } from '../data/site';
import { PROJECT_TYPES, buildProjectInquiry } from './contactDraft.mjs';
import './contactPage.css';

export default function ContactPage({ profileTaste = 'all' }) {
  const id = useId();
  const [type, setType] = useState(({ sports: 'Sports', nightlife: 'Nightlife & live music', faith: 'Faith & community' })[profileTaste] || 'Something else');
  const [date, setDate] = useState('');
  const [location, setLocation] = useState('');
  const [details, setDetails] = useState('');
  const [copyState, setCopyState] = useState('');
  const draft = buildProjectInquiry({ type, date, location, details }, CONTACT.email);
  const change = (setter) => (event) => { setter(event.target.value); setCopyState(''); };
  const copyBrief = async () => {
    try { await navigator.clipboard.writeText(draft.body); setCopyState('copied'); }
    catch { setCopyState('manual'); }
  };

  return <main id="main-content" className="project-contact" aria-labelledby="project-contact-title">
    <div className="project-contact-intro">
      <p className="original-label"><span>CAMICK</span> LET’S MAKE IT HAPPEN</p>
      <h1 id="project-contact-title">Your next film<br />starts <em>here.</em></h1>
      <p className="project-contact-lede">The game. The crowd. The moment.<br />Tell me what’s happening. We’ll work out the film.</p>
      <a className="project-contact-jump" href="#project-inquiry">Tell me about your project <span aria-hidden="true">↓</span></a>
      <div className="project-contact-person">
        <img src="/assets/other assets/hero-me.jpg" alt="David CAMICK" width="64" height="64" />
        <div><strong>You’re talking to David.</strong><span>The person behind the camera and the edit.</span></div>
      </div>
      <p className="project-contact-location"><MapPin size={16} aria-hidden="true" />{CONTACT.base} · Available for travel</p>
      <div className="project-contact-next">
        <h2>From first message to first frame.</h2>
        <ol>
          <li><span>01</span><div><strong>Tell me the idea.</strong><p>A date, a place, a rough plan. Start with what you know.</p></div></li>
          <li><span>02</span><div><strong>We talk through the details.</strong><p>Availability, coverage, deliverables, and a quote for your project.</p></div></li>
          <li><span>03</span><div><strong>Make a plan. Make the film.</strong><p>Agree on the scope and timing before the shoot.</p></div></li>
        </ol>
      </div>
    </div>
    <section id="project-inquiry" className="project-inquiry" aria-labelledby="project-inquiry-title">
      <div className="project-inquiry-heading"><span>THE NEXT PROJECT</span><h2 id="project-inquiry-title">What do you have in mind?</h2><p>A rough idea is enough. Fill in what you know, then send it from your email app.</p></div>
      <fieldset className="project-type"><legend>What are we filming?</legend><div>{PROJECT_TYPES.map((item) => <label key={item} className={type === item ? 'selected' : ''}><input type="radio" name={`${id}-type`} value={item} checked={type === item} onChange={change(setType)} /><span>{item}</span>{type === item && <Check size={15} aria-hidden="true" />}</label>)}</div></fieldset>
      <div className="project-inquiry-field"><label htmlFor={`${id}-date`}>When? <span>Optional</span></label><input id={`${id}-date`} value={date} onChange={change(setDate)} placeholder="A date, a season, or still deciding" maxLength={100} autoComplete="off" /></div>
      <div className="project-inquiry-field"><label htmlFor={`${id}-location`}>Where? <span>Optional</span></label><input id={`${id}-location`} value={location} onChange={change(setLocation)} placeholder="City, venue, school, or team" maxLength={160} autoComplete="off" /></div>
      <div className="project-inquiry-field"><label htmlFor={`${id}-details`}>Tell me a little about it. <span>Optional</span></label><textarea id={`${id}-details`} value={details} onChange={change(setDetails)} placeholder="What’s happening, who it’s for, and what you’d love to capture." rows={4} maxLength={1200} /></div>
      <a className="project-inquiry-submit" href={draft.href}><Mail size={20} aria-hidden="true" />Open email draft</a>
      <p className="project-inquiry-note">You’ll review and send the message in your email app.<br />Nothing is submitted from this page.</p>
      <div className="project-inquiry-fallback"><button type="button" onClick={copyBrief}>{copyState === 'copied' ? <Check size={15} /> : <Copy size={15} />}{copyState === 'copied' ? 'Brief copied' : 'Copy brief instead'}</button><a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a></div>
      <div role="status" aria-live="polite" className="project-copy-status">{copyState === 'copied' && 'Paste your brief into an email or message.'}{copyState === 'manual' && 'Select and copy the brief below.'}</div>
      {copyState === 'manual' && <textarea className="project-manual-copy" aria-label="Prepared project brief" value={draft.body} readOnly rows={7} onFocus={(event) => event.target.select()} />}
    </section>
    <section className="project-contact-direct" aria-labelledby="direct-contact-title"><div><h2 id="direct-contact-title">Rather just talk?</h2><p>Use whatever feels easiest.</p></div><div className="project-direct-links"><a href={`sms:${CONTACT.phone}`}><MessageCircle size={19} />Text David</a><a href={`tel:${CONTACT.phone}`}><Phone size={18} />{CONTACT.phoneLabel}</a><a href={CONTACT.instagram} target="_blank" rel="noopener noreferrer"><Instagram size={19} />{CONTACT.instagramHandle}</a></div></section>
  </main>;
}
