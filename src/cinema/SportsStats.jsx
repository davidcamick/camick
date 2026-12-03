import React, { useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown, Clock3, Trophy, Users, Activity } from 'lucide-react';
import './sportsStats.css';

const VIEWS = [
  { id: 'games', label: 'Games filmed', value: '500+', icon: Trophy },
  { id: 'athletes', label: 'Athletes', value: '1,000+', icon: Users },
  { id: 'impact', label: 'Impact', value: '3M+', icon: Activity },
];
const LEVELS = ['Middle school', 'High school', 'Lower-division college', 'Division I', 'Pros'];
const CLIENTS = ['Schools', 'Teams', 'Leagues', 'Individual athletes', 'Games & matchups'];

function AnimatedValue({ value, suffix, run, reduced }) {
  const [display, setDisplay] = useState(value);
  useEffect(() => {
    if (!run || reduced) { setDisplay(value); return undefined; }
    let frame;
    const start = performance.now();
    const tick = (time) => {
      const progress = Math.min((time - start) / 650, 1);
      setDisplay(Math.round(value * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, run, reduced]);
  return <><span aria-hidden="true">{display.toLocaleString()}<em>{suffix}</em></span><span className="sr-only">{value.toLocaleString()}{suffix}</span></>;
}

export default function SportsStats() {
  const id = useId();
  const sectionRef = useRef(null);
  const tabs = useRef([]);
  const [view, setView] = useState('games');
  const [game, setGame] = useState('all');
  const [impact, setImpact] = useState('retention');
  const [coverage, setCoverage] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(motion.matches);
    sync(); motion.addEventListener?.('change', sync);
    if (!('IntersectionObserver' in window)) setVisible(true);
    const observer = 'IntersectionObserver' in window ? new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.disconnect(); }
    }, { threshold: .2 }) : null;
    if (sectionRef.current) observer?.observe(sectionRef.current);
    return () => { observer?.disconnect(); motion.removeEventListener?.('change', sync); };
  }, []);
  const changeView = (next) => { setView(next); setGame('all'); };
  const onTabKey = (event, index) => {
    let next;
    if (event.key === 'ArrowRight') next = (index + 1) % VIEWS.length;
    if (event.key === 'ArrowLeft') next = (index + VIEWS.length - 1) % VIEWS.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = VIEWS.length - 1;
    if (next === undefined) return;
    event.preventDefault(); changeView(VIEWS[next].id); tabs.current[next]?.focus();
  };
  const gameData = game === 'football'
    ? { value: 100, label: 'Football games', detail: 'From the opening kickoff to the final whistle.' }
    : game === 'basketball'
      ? { value: 400, label: 'Basketball games', detail: 'Courtside, from tip-off to the final buzzer.' }
      : { value: 500, label: 'Games behind the lens', detail: 'Football. Basketball. Every level of the game.' };

  return <section ref={sectionRef} className={`sports-lab${visible ? ' is-visible' : ''}${reduced ? ' is-reduced' : ''}`} aria-labelledby={`${id}-heading`}>
    <div className="sports-lab-heading"><div><span className="sports-lab-kicker">CAMICK / SPORTS</span><h2 id={`${id}-heading`}>Beyond the highlights.</h2></div><span className="sports-lab-hint">A closer look <ArrowUpRight size={15} aria-hidden="true" /></span></div>
    <div className="sports-lab-panel">
      <div className="sports-lab-tabs" role="tablist" aria-label="Explore sports stats">
        {VIEWS.map(({ id: key, label, value, icon: Icon }, index) => <button type="button" key={key} ref={(node) => { tabs.current[index] = node; }} role="tab" id={`${id}-${key}-tab`} aria-controls={`${id}-panel`} aria-selected={view === key} tabIndex={view === key ? 0 : -1} onClick={() => changeView(key)} onKeyDown={(event) => onTabKey(event, index)}><Icon size={15} aria-hidden="true" /><span>{label}</span><strong>{value}</strong></button>)}
      </div>
      <div className="sports-lab-stage" role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${view}-tab`} tabIndex={0}>
        {view === 'games' && <div className="sports-lab-view" key="games">
          <div className="sports-lab-summary"><span className="sports-lab-label">{gameData.label}</span><strong className="sports-lab-number"><AnimatedValue value={gameData.value} suffix="+" run={visible} reduced={reduced} /></strong><p>{gameData.detail}</p></div>
          <div className="sports-game-chart">
            <div className="sports-chart-top"><span>GAMES FILMED</span><button type="button" onClick={() => setGame('all')} aria-pressed={game === 'all'}>Both sports</button></div>
            {[{ id: 'football', name: 'Football', value: '100+', scale: .25 }, { id: 'basketball', name: 'Basketball', value: '400+', scale: 1 }].map((sport) => <button key={sport.id} type="button" className={`sports-game-bar${game === sport.id ? ' is-selected' : ''}`} onMouseEnter={() => setGame(sport.id)} onFocus={() => setGame(sport.id)} onClick={() => setGame(sport.id)} aria-pressed={game === sport.id} aria-label={`${sport.name}: ${sport.value} games`}><span className="sports-game-bar-label">{sport.name}<strong>{sport.value}<ArrowUpRight size={13} aria-hidden="true" /></strong></span><span className="sports-game-bar-track" aria-hidden="true"><span style={{ '--bar-scale': sport.scale }} /><i style={{ '--bar-position': `${sport.scale * 100}%` }} /></span></button>)}
            <p className="sports-chart-note">Minimum totals. Select a sport to explore.</p>
          </div>
        </div>}
        {view === 'athletes' && <div className="sports-lab-view" key="athletes">
          <div className="sports-lab-summary"><span className="sports-lab-label">Athletes captured</span><strong className="sports-lab-number"><AnimatedValue value={1000} suffix="+" run={visible} reduced={reduced} /></strong><p>From the next generation to the biggest stages.</p></div>
          <div className="sports-athlete-chart"><div className="sports-chart-top"><span>DIVISION I EXPERIENCE</span><strong>200 athletes</strong></div><svg className="sports-dot-matrix" viewBox="0 0 400 100" role="img" aria-label="200 dots representing 200 Division I athletes">{Array.from({ length: 200 }, (_, index) => <circle key={index} cx={10 + (index % 40) * 9.75} cy={10 + Math.floor(index / 40) * 20} r="3.2" style={{ '--dot-delay': `${(index % 40) * 12 + Math.floor(index / 40) * 35}ms` }} />)}</svg><div className="sports-athlete-key"><span><i />1 dot = 1 Division I athlete</span><span>Plus several <b>NFL & NBA</b> pros</span></div></div>
        </div>}
        {view === 'impact' && <div className="sports-lab-view" key="impact">
          <div className="sports-lab-summary"><span className="sports-lab-label">Sports impressions</span><strong className="sports-lab-number"><AnimatedValue value={3} suffix="M+" run={visible} reduced={reduced} /></strong><p>The moments travel beyond the final score.</p></div>
          <div className="sports-impact-chart"><div className="sports-impact-options" role="group" aria-label="Impact metric"><button type="button" aria-pressed={impact === 'retention'} onClick={() => setImpact('retention')}>Retention</button><button type="button" aria-pressed={impact === 'delivery'} onClick={() => setImpact('delivery')}>Turnaround</button></div>
            {impact === 'retention' ? <div className="sports-retention" key="retention"><div className="sports-retention-ring"><svg viewBox="0 0 110 110" aria-hidden="true"><circle cx="55" cy="55" r="45" className="sports-ring-track" /><circle cx="55" cy="55" r="45" pathLength="100" className="sports-ring-fill" /></svg><strong>40<span>%</span></strong></div><div><strong>They stay for the story.</strong><p>40% average retention<br />across my sports work.</p></div></div> : <div className="sports-delivery" key="delivery"><div className="sports-delivery-labels"><span><b>00:00</b>Final whistle</span><span><b>02:00</b>Film delivered</span></div><div className="sports-delivery-track" aria-hidden="true"><span /><i /></div><p>2 hours average turnaround after the final whistle.</p></div>}
          </div>
        </div>}
      </div>
      <div className="sports-lab-footer"><button type="button" className="sports-coverage-toggle" aria-expanded={coverage} aria-controls={`${id}-coverage`} onClick={() => setCoverage((value) => !value)}>Every level. Every angle.<ChevronDown size={14} aria-hidden="true" /></button><button type="button" className="sports-turnaround-link" onClick={() => { setView('impact'); setImpact('delivery'); }}><Clock3 size={14} aria-hidden="true" /><span><b>2 HR</b> avg. turnaround</span><ArrowUpRight size={13} aria-hidden="true" /></button></div>
      <div id={`${id}-coverage`} className={`sports-coverage-drawer${coverage ? ' is-open' : ''}`} inert={!coverage ? '' : undefined} aria-hidden={!coverage}><div><div className="sports-coverage-inner"><p><strong>Every level</strong><span>{LEVELS.map((level) => <span key={level}>{level}</span>)}</span></p><p><strong>Who I shoot for</strong><span>{CLIENTS.map((client) => <span key={client}>{client}</span>)}</span></p></div></div></div>
    </div>
  </section>;
}
