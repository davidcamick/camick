import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Search, X, Play, Info, ChevronDown, Check, Pause, Plus, Mail, Phone, Instagram, FileText, Film, Settings, Users, CheckCheck } from 'lucide-react';
import { CONTACT, COVERAGE, INCLUDED, EXTRAS } from '../data/site';
import { ALL_FILMS, FILMS, FEATURED, REEL, SPORTS_FILMS, NIGHTLIFE_FILMS, CLIENT_CREDITS, filmById, filmsByIds, searchFilms } from './library';
import { useProfiles } from './ProfileContext';
import ProfileChooser, { ProfileAvatar } from './ProfileChooser';
import ProfileWelcome from './ProfileWelcome';
import NightlifeClients from './NightlifeClients';
import './portfolioRefinements.css';
import { filmInCollection, getProfileCollection } from './profileCollections.mjs';
import './collections.css';
import FilmCard from './FilmCard';
import FilmRow from './FilmRow';
import FilmDialog from './FilmDialog';
import PlayerDialog from './PlayerDialog';
import useDialogFocus from './useDialogFocus';
import './cinema.css';

function AmbientPreview({ film, enabled, paused, onPausedChange }) {
  const ref = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const [permitted, setPermitted] = useState(false);
  useEffect(() => {
    setLoaded(false);
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const connection = navigator.connection;
    const canPlay = enabled && !motion.matches && !connection?.saveData && !/(^|-)2g$/.test(connection?.effectiveType || '');
    setPermitted(canPlay);
    const onMotion = () => setPermitted(enabled && !motion.matches && !connection?.saveData && !/(^|-)2g$/.test(connection?.effectiveType || ''));
    motion.addEventListener?.('change', onMotion);
    return () => motion.removeEventListener?.('change', onMotion);
  }, [enabled, film.id]);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (paused || !permitted) video.pause();
    else { let active = true; video.play().catch(() => { if (active) { setLoaded(false); onPausedChange(true); } }); return () => { active = false; video.pause(); }; }
  }, [paused, permitted, film.id, onPausedChange]);
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) ref.current?.pause();
      else if (permitted && !paused) ref.current?.play().catch(() => {});
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [paused, permitted]);
  return <><div className="billboard-art"><img src={film.img.lg} alt="" fetchpriority="high" />{permitted && film.previewSrc && <video key={film.id} ref={ref} src={film.previewSrc} autoPlay muted loop playsInline preload="metadata" aria-hidden="true" onPlaying={() => setLoaded(true)} onError={() => { setLoaded(false); onPausedChange(true); }} style={{ opacity: loaded ? 1 : 0 }} />}</div>{permitted && film.previewSrc && <button className="preview-control" onClick={() => onPausedChange((v) => !v)} aria-label={paused ? 'Play background preview' : 'Pause background preview'}>{paused ? <Play size={18} /> : <Pause size={18} />}<span>Preview</span></button>}</>;
}

function Billboard({ film, onPlay, onOpen, autoplay, previewPaused, onPreviewPause, onFeatured, profileTaste, choices = FEATURED }) {
  return <section className={`billboard billboard-${film.id}`} aria-labelledby="featured-title">
    <AmbientPreview key={`preview-${film.id}`} film={film} enabled={autoplay} paused={previewPaused} onPausedChange={onPreviewPause} />
    <div className="billboard-shade" />
    <div className="billboard-content" key={`content-${film.id}`}>
      <p className="original-label"><span aria-hidden="true">CAMICK</span> FILMS</p>
      <h1 id="featured-title" className={`feature-title ${film.id === 'showreel' ? '' : 'feature-title-editorial'}`} aria-label={film.title}>{film.id === 'showreel' ? <>COVER<br />REEL<span>.</span></> : film.id === 'fsu-static' ? <><span className="feature-title-main">FLORIDA STATE</span><span className="feature-title-sub">at Alabama Recap</span></> : film.id === 'fetty-wap' ? <><span className="feature-title-main">FETTY WAP</span><span className="feature-title-sub">at Mercedes-Benz Amphitheater</span></> : film.title}</h1>
      <div className="feature-meta"><span className="feature-category">{film.kind}</span>{film.year && <span>{film.year}</span>}{film.runtime && <span>{film.runtime}</span>}{film.client && <span>{film.client}</span>}</div>
      <p className="feature-description">{film.description}</p>
      <div className="feature-actions"><button className="cinema-button cinema-button-light" onClick={() => onPlay(film)}><Play size={23} fill="currentColor" />Play film</button><button className="cinema-button cinema-button-glass" onClick={() => onOpen(film)}><Info size={23} />More info</button></div>
      <div className="hero-tagline">{profileTaste === 'sports' ? 'EVERY FRAME. EVERY FEELING.' : profileTaste === 'nightlife' ? 'BIG MOMENTS. SMALL HOURS.' : 'SPORTS. STAGES. STORIES.'}</div>
    </div>
    <div className="feature-picker" aria-label="Choose featured film">{choices.map((item, index) => <button key={item.id} className={item.id === film.id ? 'active' : ''} onClick={() => onFeatured(item.id)} aria-label={`Feature ${item.title}`} aria-pressed={item.id === film.id}><span /><span className="sr-only">{index + 1}</span></button>)}</div>
    <div className="billboard-edition">THE CAMICK COLLECTION<span>2027 EDITION</span></div>
  </section>;
}

function Credits({ onExplore }) {
  return <section className="credits-section" aria-labelledby="credits-heading"><div className="section-heading"><div><p className="section-eyebrow">GOOD COMPANY. GREAT STORIES.</p><h2 id="credits-heading">A few names in the credits.</h2></div><Link to="/about">Meet the filmmaker</Link></div><div className="credits-grid">{CLIENT_CREDITS.map((client) => <button className="credit-card" key={client.id} onClick={() => onExplore(client)} aria-label={`About work with ${client.name}`}><img src={client.image} alt="" loading="lazy" /><div className="credit-gradient" /><div className="credit-label"><span>{client.name}</span><small>{client.role}</small></div></button>)}</div></section>;
}

function AboutPage({ onPlay, onBrowse }) {
  return <main className="editorial-page"><section className="about-hero"><div className="about-copy"><p className="original-label"><span>CAMICK</span> ABOUT ME</p><h1>Hi, I’m David.<br /><em>Behind the camera.</em></h1><p className="about-lede">I'm David CAMICK. I make films that put you back in the moment.</p><p>Alabama gamedays. Artists on stage. The best nights of the year. I shoot sports and events, then build the cut around the energy that made them matter.</p><div className="about-actions"><button className="cinema-button cinema-button-light" onClick={() => onPlay(REEL)}><Play size={20} fill="currentColor" />Watch my reel</button><a className="cinema-button cinema-button-glass" href={CONTACT.resumePdf} target="_blank" rel="noopener noreferrer"><FileText size={20} />2026 resume</a>{onBrowse && <button className="cinema-button cinema-button-glass" onClick={onBrowse}><Users size={20} />Explore my work</button>}</div></div><div className="about-portrait"><img src="/assets/other assets/hero-me.jpg" alt="David CAMICK on location" /><span>CAMERA / EDIT / SOUND / COLOR</span></div></section><div className="about-details"><div><span>BASED IN</span><strong>{CONTACT.base}</strong></div><div><span>ON THE ROAD</span><strong>Travel available</strong></div><div><span>IN THE EDIT</span><strong>Premiere Pro / After Effects / Blender</strong></div></div><ContactBanner /></main>;
}

function ContactBanner() { return <section className="contact-banner"><div><p className="section-eyebrow">YOUR STORY COULD BE NEXT.</p><h2>Let's make<br />something worth watching.</h2></div><Link className="cinema-button cinema-button-red" to="/contact">Start a project</Link></section>; }

function ContactPage() {
  return <main className="contact-page"><p className="original-label"><span>CAMICK</span> THE NEXT FEATURE</p><h1>What are<br />we making?</h1><p className="contact-lede">A game. A show. A night worth keeping.<br />Tell me what you have in mind.</p><div className="contact-options"><a href={`mailto:${CONTACT.email}`}><Mail /><div><span>Email me</span><strong>{CONTACT.email}</strong></div></a><a href={`tel:${CONTACT.phone}`}><Phone /><div><span>Call or text</span><strong>{CONTACT.phoneLabel}</strong></div></a><a href={CONTACT.instagram} target="_blank" rel="noopener noreferrer"><Instagram /><div><span>Find me on Instagram</span><strong>{CONTACT.instagramHandle}</strong></div></a></div><div className="contact-note">Based in {CONTACT.base}. Available for travel.</div></main>;
}

function EventCoverage() {
  return <section className="event-coverage"><div className="section-heading"><div><p className="section-eyebrow">FROM FIRST TRACK TO LAST CALL</p><h2>Whatever the night holds.</h2></div><Link className="cinema-button cinema-button-red" to="/contact">Book coverage</Link></div><div className="coverage-grid">{COVERAGE.map((item) => <div key={item.name}><h3>{item.name}</h3><p>{item.blurb}</p></div>)}</div><div className="coverage-details"><div><h3>Every project includes</h3><ul>{INCLUDED.map((item) => <li key={item}><Check size={16} />{item}</li>)}</ul></div><div><h3>Make it yours</h3><ul>{EXTRAS.map((item) => <li key={item}><Plus size={16} />{item}</li>)}</ul></div></div></section>;
}

function Footer({ profileTaste = 'all' }) { return <footer className="cinema-footer"><Link className="wordmark" to={profileTaste === 'creator' ? '/about' : '/'}>CAMICK</Link><div><Link to="/about">About David</Link>{['all', 'nightlife'].includes(profileTaste) && <Link to="/events">Event coverage</Link>}<Link to="/resume">Resume</Link><Link to="/contact">Contact</Link><a href={CONTACT.instagram} target="_blank" rel="noopener noreferrer">Instagram</a></div><p>Independent films. Real moments.<br /><span>© {new Date().getFullYear()} David CAMICK · Portfolio edition 2027</span></p></footer>; }

export default function CinemaApp() {
  const { activeProfile, entryPending, continueProfile, switchProfile, isSaved, toggleSaved, markPlayed, savedFilmIds, recentFilmIds, settings, setSettings, storageAvailable } = useProfiles();
  const [managing, setManaging] = useState(false);
  const [menu, setMenu] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [playing, setPlaying] = useState(null);
  const [clientDetail, setClientDetail] = useState(null);
  const [toast, setToast] = useState('');
  const [featuredId, setFeaturedId] = useState(null);
  const [previewPaused, setPreviewPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [scrolled, setScrolled] = useState(false);
  const searchRef = useRef(null);
  const menuRef = useRef(null);
  const toastTimer = useRef(null);
  const location = useLocation(); const navigate = useNavigate();
  const route = location.pathname.replace(/\/+$/, '') || '/';
  const query = new URLSearchParams(location.search).get('q') || '';
  const taste = activeProfile?.taste || 'all';
  const profileHome = taste === 'creator' ? '/about' : '/';
  const page = entryPending ? profileHome : taste === 'creator' && !['/about', '/resume', '/contact'].includes(route) ? '/about' : route;
  const collection = getProfileCollection(taste);
  const category = taste !== 'all' ? taste : page === '/sports' ? 'sports' : page === '/events' ? 'nightlife' : null;
  const choices = FEATURED.filter((film) => filmInCollection(film, category || 'all'));
  const featured = choices.find((film) => film.id === featuredId) || choices[0] || REEL;
  const saved = filmsByIds(savedFilmIds).filter((film) => filmInCollection(film, taste));
  const recent = filmsByIds(recentFilmIds).filter((film) => filmInCollection(film, taste));
  const searchResults = useMemo(() => searchFilms(query).filter((film) => filmInCollection(film, taste)), [query, taste]);
  const visibleRecent = recent.filter((film) => filmInCollection(film, category || 'all'));
  const visibleSaved = saved.filter((film) => filmInCollection(film, category || 'all'));
  const welcomePreview = !['faith', 'creator'].includes(taste) && Boolean(featured.previewSrc) && settings.autoplay !== false && !reducedMotion && !navigator.connection?.saveData && !/(^|-)2g$/.test(navigator.connection?.effectiveType || '');
  const browseLinks = taste === 'creator' ? [['/about', 'About me'], ['/contact', 'Get in touch']] : taste === 'all' ? [['/', 'Home'], ['/sports', 'Sports'], ['/events', 'Nightlife'], ['/my-list', 'My List']] : taste === 'faith' ? [['/', collection.label]] : [['/', collection.label], ['/my-list', 'My List']];

  useEffect(() => { const motion = window.matchMedia('(prefers-reduced-motion: reduce)'); const update = () => setReducedMotion(motion.matches); motion.addEventListener?.('change', update); return () => motion.removeEventListener?.('change', update); }, []);
  useEffect(() => { setPreviewPaused(false); }, [activeProfile?.id, featured.id]);
  useEffect(() => { const handle = () => setScrolled(window.scrollY > 30); handle(); window.addEventListener('scroll', handle, { passive: true }); return () => window.removeEventListener('scroll', handle); }, []);
  useEffect(() => { setMenu(false); setFeaturedId(null); setDetail(null); setPlaying(null); setClientDetail(null); window.scrollTo({ top: 0, behavior: 'instant' }); }, [page, activeProfile?.id]);
  useEffect(() => { if (activeProfile && (entryPending || (taste === 'creator' && route !== page))) navigate(page, { replace: true }); }, [activeProfile?.id, entryPending, page, route, taste, navigate]);
  useEffect(() => { setManaging(false); setPlaying(null); setSearchOpen(false); setToast(''); clearTimeout(toastTimer.current); }, [activeProfile?.id]);
  useEffect(() => { if (searchOpen) searchRef.current?.focus(); }, [searchOpen]);
  useEffect(() => { const onKey = (event) => { if (event.key === '/' && !['faith', 'creator'].includes(taste) && activeProfile && !entryPending && !clientDetail && !/INPUT|TEXTAREA|SELECT/.test(event.target.tagName) && !detail && !playing && !managing) { event.preventDefault(); setSearchOpen(true); } if (event.key === 'Escape') { setMenu(false); setSearchOpen(false); } }; document.addEventListener('keydown', onKey); return () => document.removeEventListener('keydown', onKey); }, [detail, playing, managing, clientDetail, activeProfile, entryPending, taste]);
  useEffect(() => { if (!menu) return; const outside = (event) => { if (!menuRef.current?.contains(event.target)) setMenu(false); }; document.addEventListener('pointerdown', outside); return () => document.removeEventListener('pointerdown', outside); }, [menu]);
  useEffect(() => () => clearTimeout(toastTimer.current), []);
  useEffect(() => { const titles = { '/about': 'Behind the Camera', '/resume': 'Resume', '/contact': 'Contact', '/events': 'Nightlife Films', '/sports': 'Sports Films', '/my-list': 'My List', '/search': 'Search Films', '/video': 'Cover Reel' }; document.title = activeProfile ? `${titles[page] || 'Films by David CAMICK'} — CAMICK` : 'Who’s watching? — CAMICK'; }, [page, activeProfile?.id]);

  const announce = (message) => { setToast(message); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(''), 3000); };
  const save = (id) => { const wasSaved = isSaved(id); toggleSaved(id); announce(`${wasSaved ? 'Removed from' : 'Added to'} ${activeProfile?.name || 'your'}${activeProfile ? "'s" : ''} list.`); };
  const play = (film) => { markPlayed(film.id); setPlaying(film); };
  const rowProps = { onOpen: setDetail, onPlay: play, savedIds: savedFilmIds, onToggleSaved: save };
  const handleSearch = (value) => navigate(`/search${value ? `?q=${encodeURIComponent(value)}` : ''}`, { replace: page === '/search' });
  const isBrowse = ['/', '/sports', '/events'].includes(page);

  if (!activeProfile) return <ProfileChooser />;
  return <><div className="cinema-app" inert={entryPending ? '' : undefined} aria-hidden={entryPending || undefined}>
    <a className="cinema-skip" href="#main-content">Skip to content</a>
    <header className={`cinema-header ${scrolled || !isBrowse ? 'solid' : ''}`}><Link className="wordmark" to={profileHome} aria-label="CAMICK home">CAMICK</Link><nav className="primary-nav" aria-label="Browse films">{browseLinks.map(([to, title]) => <Link key={to} to={to} aria-current={page === to ? 'page' : undefined}>{title}{to === '/my-list' && saved.length > 0 && <span className="list-count">{saved.length}</span>}</Link>)}</nav><div className="header-actions">{!['faith', 'creator'].includes(taste) && <div className={`search-control ${searchOpen || page === '/search' ? 'expanded' : ''}`}><button aria-label={searchOpen ? 'Close search' : 'Search films'} onClick={() => setSearchOpen((value) => !value)}><Search size={21} /></button>{(searchOpen || page === '/search') && <><input ref={searchRef} aria-label="Search titles, clients, genres" placeholder="Titles, clients, genres" value={query} onChange={(event) => handleSearch(event.target.value)} />{query && <button onClick={() => handleSearch('')} aria-label="Clear search"><X size={16} /></button>}</>}</div>}<Link to="/contact" className="header-contact">Work with me</Link><div className="profile-menu-wrap" ref={menuRef}><button className="profile-trigger" onClick={() => setMenu((value) => !value)} aria-expanded={menu} aria-controls="profile-menu" aria-label={`Profile: ${activeProfile.name}`}><ProfileAvatar taste={activeProfile.taste} avatar={activeProfile.avatar} name={activeProfile.name} className="header-avatar" /><ChevronDown size={14} /></button>{menu && <div className="profile-menu" id="profile-menu"><div className="profile-menu-identity"><ProfileAvatar taste={activeProfile.taste} avatar={activeProfile.avatar} name={activeProfile.name} /><div><strong>{activeProfile.name}</strong><span>Your viewing space</span></div></div><button onClick={() => { setMenu(false); setManaging(true); }}><Settings size={17} />Manage profiles</button><button onClick={() => { setMenu(false); switchProfile(); }}><Users size={17} />Switch profile</button><Link to="/about"><Film size={17} />Behind the camera</Link><div className="menu-divider" /><label><span>Autoplay previews</span><input type="checkbox" checked={settings.autoplay !== false} onChange={(event) => setSettings({ autoplay: event.target.checked })} /></label><p>{storageAvailable ? 'Profiles and lists stay on this device.' : 'Browser storage is unavailable. This session still works.'}</p></div>}</div></div></header>

    {isBrowse && (category === 'faith' ? <main id="main-content" className="faith-collection">
      <div className="faith-collection-glow" aria-hidden="true" />
      <div className="faith-collection-content">
        <p className="section-eyebrow">THE FAITHFUL · COMING SOON</p>
        <h1>Stories rooted<br />in faith.</h1>
        <p>A home for my church and faith projects.<br />The first stories are on their way.</p>
        <div className="faith-collection-actions"><button className="cinema-button cinema-button-light" onClick={switchProfile}><Users size={19} />Switch profiles</button><Link className="cinema-button cinema-button-glass" to="/contact">Work with me</Link></div>
      </div>
      <span className="faith-collection-edition">CAMICK COLLECTIONS · 2027</span>
    </main> : <main id="main-content">
      <Billboard film={featured} choices={choices} onPlay={play} onOpen={setDetail} autoplay={settings.autoplay !== false} previewPaused={previewPaused} onPreviewPause={setPreviewPaused} onFeatured={setFeaturedId} profileTaste={category || 'all'} />
      <div className="browse-content">
        <div className="welcome-line"><span>{category ? (category === 'sports' ? 'THE ATHLETE · SPORTS COLLECTION' : 'THE USUAL AT THE CLUB · NIGHTLIFE & ENTERTAINMENT') : 'ALL ACCESS · THE WHOLE COLLECTION'}</span>{!category && <Link to="/video"><Play size={13} fill="currentColor" />Cover reel</Link>}</div>
        {category === 'nightlife' && <NightlifeClients onOpen={setDetail} />}
        {visibleRecent.length > 0 && <FilmRow title="Worth another look" subtitle="Your recently opened films" films={visibleRecent} {...rowProps} />}
        {category ? <FilmRow title={category === 'sports' ? 'Under the stadium lights' : 'After dark. On repeat.'} subtitle={category === 'sports' ? 'Gamedays, athlete stories, and every moment in between.' : 'Nightlife, music, and entertainment. All in one place.'} films={category === 'sports' ? SPORTS_FILMS : NIGHTLIFE_FILMS} {...rowProps} /> : <>
          <FilmRow title="After dark. On repeat." subtitle="For nights you wish you could play back." films={NIGHTLIFE_FILMS} {...rowProps} />
          <FilmRow title="Start with these" subtitle="A curated first look at the collection" films={FEATURED} ranked {...rowProps} />
          <FilmRow title="Under the stadium lights" films={SPORTS_FILMS} {...rowProps} />
        </>}
        {visibleSaved.length > 0 && <FilmRow title="On your list" subtitle={`Saved for ${activeProfile.name}`} films={visibleSaved} {...rowProps} />}
        {category === 'nightlife' && <EventCoverage />}
        {!category && <><Credits onExplore={setClientDetail} /><section className="reel-feature"><img src={REEL.img.lg} alt="A frame from David CAMICK's showreel" loading="lazy" /><div><p className="original-label"><span>CAMICK</span> THE FULL PICTURE</p><h2>The Cover Reel.</h2><p>Football. Basketball. The moments around the game.<br />Get the full picture.</p><button className="cinema-button cinema-button-light" onClick={() => play(REEL)}><Play size={20} fill="currentColor" />Watch the reel</button></div></section></>}
        <ContactBanner />
      </div>
    </main>)}

    {page === '/my-list' && <main id="main-content" className="library-page"><p className="section-eyebrow">SAVED FOR {activeProfile.name.toUpperCase()}</p><h1>My List<span>{saved.length} {saved.length === 1 ? 'film' : 'films'}</span></h1>{saved.length ? <div className="film-grid">{saved.map((film) => <FilmCard key={film.id} film={film} onOpen={setDetail} onPlay={play} isSaved={isSaved(film.id)} onToggleSaved={save} />)}</div> : <div className="empty-library"><Plus size={44} strokeWidth={1} /><h2>Save a little something<br />for later.</h2><p>Tap the plus on any film to make it part of your collection.</p><Link className="cinema-button cinema-button-light" to="/">Find your next film</Link></div>}</main>}
    {page === '/search' && <main id="main-content" className="library-page"><p className="section-eyebrow">FIND YOUR NEXT WATCH</p><h1>{query ? <>Results for “{query}”</> : 'Explore the collection'}</h1><p className="search-caption">{query ? `${searchResults.length} ${searchResults.length === 1 ? 'film' : 'films'} found` : 'Search by film, client, year, or genre.'}</p>{searchResults.length ? <div className="film-grid">{searchResults.map((film) => <FilmCard key={film.id} film={film} onOpen={setDetail} onPlay={play} isSaved={isSaved(film.id)} onToggleSaved={save} />)}</div> : <div className="empty-library"><Search size={40} /><h2>No films found.</h2><p>Try “Alabama,” “nightlife,” or “2026.”</p><button className="cinema-button cinema-button-light" onClick={() => handleSearch('')}>Show all films</button></div>}</main>}
    {['/about', '/resume'].includes(page) && <div id="main-content"><AboutPage onPlay={play} onBrowse={taste === 'creator' ? switchProfile : undefined} /></div>}
    {page === '/contact' && <div id="main-content"><ContactPage /></div>}
    {page === '/video' && <main className="reel-page" id="main-content"><p className="original-label"><span>CAMICK</span> THE FULL PICTURE</p><h1>The Cover Reel.</h1><p>From the stadium tunnel to the basketball court.</p><button className="reel-poster" onClick={() => play(REEL)} aria-label="Play the cover reel"><img src={REEL.img.lg} alt="David CAMICK showreel" /><span><Play fill="currentColor" size={32} /></span></button><div className="reel-page-actions"><button className="cinema-button cinema-button-light" onClick={() => play(REEL)}><Play size={20} fill="currentColor" />Play reel</button><button className="cinema-button cinema-button-glass" onClick={() => save(REEL.id)}>{isSaved(REEL.id) ? <Check /> : <Plus />}{isSaved(REEL.id) ? 'On My List' : 'My List'}</button></div></main>}
    {page === '/links' && <main id="main-content" className="link-page"><img src="/assets/other assets/hero-me.jpg" alt="David CAMICK" /><h1>David CAMICK</h1><p>Films for the feeling.</p>{[['/', 'Explore my films'], ['/events', 'Book event coverage'], ['/video', 'Cover reel'], ['/resume', 'Resume'], ['/contact', 'Get in touch']].map(([to, label]) => <Link to={to} key={to}>{label}</Link>)}<a href="https://camstem.org" target="_blank" rel="noopener noreferrer">CamStem</a></main>}
    {!['/', '/sports', '/events', '/about', '/resume', '/contact', '/video', '/links', '/my-list', '/search'].includes(page) && <main id="main-content" className="not-found"><h1>This title isn't in the collection.</h1><Link className="cinema-button cinema-button-light" to="/">Back to browsing</Link></main>}
    <Footer profileTaste={taste} />
    {detail && <FilmDialog film={detail} onClose={() => setDetail(null)} onPlay={play} isSaved={isSaved(detail.id)} onToggleSaved={save} related={FILMS.filter((film) => film.category === detail.category && film.id !== detail.id)} onOpen={setDetail} />}
    {playing && <PlayerDialog film={playing} onClose={() => setPlaying(null)} />}
    {managing && <ProfileChooser manageOnly onClose={() => setManaging(false)} />}
    {clientDetail && <ClientModal client={clientDetail} onClose={() => setClientDetail(null)} onPlay={play} onOpen={(film) => { setClientDetail(null); setDetail(film); }} />}
    <div className={`cinema-toast ${toast ? 'visible' : ''}`} role="status" aria-live="polite">{toast && <><CheckCheck size={18} />{toast}</>}</div>
  </div>{entryPending && <ProfileWelcome key={activeProfile.id} profile={activeProfile} onContinue={continueProfile} onSwitch={switchProfile} previewAvailable={welcomePreview} previewPaused={previewPaused} onTogglePreview={() => setPreviewPaused((paused) => !paused)} />}</>;
}

function ClientModal({ client, onClose, onOpen }) {
  const closeRef = useRef(null); const panelRef = useRef(null);
  useDialogFocus(panelRef, onClose);
  const films = FILMS.filter((film) => client.id === 'alabama' ? film.client.includes('Alabama') : client.id === 'byx' ? film.client === 'Beta Upsilon Chi' : client.id === 'shipwrek' ? film.id === 'shipwrek' : false);
  return <div className="client-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section ref={panelRef} className="client-dialog" role="dialog" aria-modal="true" aria-labelledby="client-title"><button ref={closeRef} data-dialog-initial className="modal-close" onClick={onClose} aria-label="Close client details"><X /></button><img src={client.image} alt={client.name} /><div><p className="section-eyebrow">IN THE CREDITS</p><h2 id="client-title">{client.name}</h2><p>{client.role}</p>{films.length ? <div className="client-film-links">{films.map((film) => <button key={film.id} onClick={() => onOpen(film)}><Play size={16} />{film.title}</button>)}</div> : <p className="client-note">For more from this collaboration, get in touch.</p>}<Link className="cinema-button cinema-button-light" to="/contact" onClick={onClose}>Talk about a project</Link></div></section></div>;
}
