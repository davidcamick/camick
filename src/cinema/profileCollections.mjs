/** Public collection copy shared by the chooser, welcome notice and portfolio. */
const COLLECTIONS = Object.freeze({
  all: Object.freeze({
    label: 'All work',
    tooltip: 'Explore the full collection, from sports to nightlife and entertainment.',
    description: 'You’ll see my full collection of work, from sports and athlete stories to nightlife, music and entertainment.',
    continueLabel: 'All Access',
    empty: false,
  }),
  sports: Object.freeze({
    label: 'Sports',
    tooltip: 'View all my sports work, from gameday recaps to athlete highlights.',
    description: 'You’ll see all my sports work: gameday recaps, cinematic moments and athlete highlights.',
    continueLabel: 'Sports',
    empty: false,
  }),
  nightlife: Object.freeze({
    label: 'Nightlife & entertainment',
    tooltip: 'Explore my nightlife, music and entertainment work.',
    description: 'You’ll see my nightlife and entertainment work: club nights, music, events and the moments after dark.',
    continueLabel: 'Nightlife',
    empty: false,
  }),
  faith: Object.freeze({
    label: 'Faith & church',
    tooltip: 'Church and faith projects are coming soon to this collection.',
    description: 'This is the home for my church and faith projects. The collection is coming soon, with new stories on the way.',
    continueLabel: 'The Faithful',
    empty: true,
  }),
  creator: Object.freeze({
    label: 'About me',
    tooltip: 'Meet David and learn about the filmmaker behind the collection.',
    description: 'Meet David, the filmmaker behind the sports and event films in this collection.',
    continueLabel: 'About me',
    empty: false,
  }),
});

export function getProfileCollection(taste) {
  return COLLECTIONS[taste] || COLLECTIONS.all;
}

/** Collection profiles show only work explicitly tagged for that collection. */
export function filmInCollection(film, taste) {
  if (taste === 'creator') return false;
  if (!COLLECTIONS[taste] || taste === 'all') return true;
  return film?.category === taste;
}
