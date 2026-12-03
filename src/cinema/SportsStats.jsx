import React, { useId } from 'react';
import './sportsStats.css';

// Portfolio totals supplied by David. These are not live game or league data.
const SPORTS_STATS = [
  { id: 'football', value: '100', suffix: '+', label: 'Football games', note: 'From the sidelines to the final cut.' },
  { id: 'basketball', value: '400', suffix: '+', label: 'Basketball games', note: 'Courtside, with the game in focus.' },
  { id: 'athletes', value: '1,000', suffix: '+', label: 'Athletes', note: <>Including <strong>200 Division I athletes</strong> and several NFL & NBA pros.</> },
  { id: 'impressions', value: '3', suffix: 'M+', label: 'Sports impressions', note: 'Across my sports work.' },
  { id: 'retention', value: '40', suffix: '%', label: 'Average retention', note: 'Across my sports work.' },
  { id: 'turnaround', value: '2', suffix: 'HR', label: 'Average turnaround', note: 'After the final whistle.' },
];

const COVERAGE_LEVELS = ['Middle school', 'High school', 'Lower-division college', 'Division I', 'Pros'];
const WORK_FOR = ['Schools', 'Teams', 'Leagues', 'Individual athletes', 'Specific games & matchups'];

export default function SportsStats() {
  const headingId = useId();

  return <section className="sports-stats" aria-labelledby={headingId}>
    <div className="sports-stats-heading">
      <div>
        <p className="sports-stats-eyebrow">CAMICK SPORTS <span aria-hidden="true">/</span> BY THE NUMBERS</p>
        <h2 id={headingId}>The stat sheet.</h2>
      </div>
      <p className="sports-stats-intro">Primarily football and basketball.<br />Every level. Every side of the game.</p>
    </div>

    <div className="sports-stats-board">
      <div className="sports-stats-board-header" aria-hidden="true">
        <span className="sports-stats-board-label">CAREER TOTALS</span>
        <span className="sports-stats-board-sports">FOOTBALL <span>+</span> BASKETBALL</span>
      </div>
      <dl className="sports-stats-grid">
        {SPORTS_STATS.map((stat, index) => <div className={`sports-stat sports-stat-${stat.id}`} key={stat.id} style={{ '--stat-delay': `${index * 45}ms` }}>
          <dt className="sports-stat-label">{stat.label}</dt>
          <dd className="sports-stat-value">{stat.value}<span className={`sports-stat-suffix${stat.suffix === 'HR' ? ' sports-stat-unit' : ''}`}>{stat.suffix}</span></dd>
          <dd className="sports-stat-note">{stat.note}</dd>
        </div>)}
      </dl>
      <div className="sports-stats-coverage">
        <h3>Across the game</h3>
        <ul aria-label="Levels covered">{COVERAGE_LEVELS.map((level) => <li key={level}>{level}</li>)}</ul>
      </div>
    </div>

    <div className="sports-stats-work">
      <p>Who I create for</p>
      <ul>{WORK_FOR.map((type) => <li key={type}>{type}</li>)}</ul>
    </div>
  </section>;
}
