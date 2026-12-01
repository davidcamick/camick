import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_RECENT_FILMS,
  PROFILE_STORAGE_KEY,
  createDefaultProfileState,
  parseProfileState,
  readProfileState,
  reduceProfileState,
  sanitizeProfileState,
  writeProfileState,
} from '../src/cinema/profileStore.mjs';

const apply = (state, ...actions) => actions.reduce(reduceProfileState, state);

test('first visit asks for a profile; valid stored selection is restored', () => {
  const initial = createDefaultProfileState();
  assert.equal(initial.activeProfileId, null);
  assert.deepEqual(initial.profiles.map(({ taste }) => taste), ['all', 'nightlife', 'sports']);
  const selected = reduceProfileState(initial, { type: 'select', id: 'after-hours' });
  assert.equal(parseProfileState(JSON.stringify(selected)).activeProfileId, 'after-hours');
});

test('invalid JSON, old schemas, and invalid profile collections recover safely', () => {
  for (const value of ['broken-json', 'null', '[]', '{"version":99,"profiles":[]}', '{"version":1,"profiles":[]}']) {
    assert.deepEqual(parseProfileState(value), createDefaultProfileState());
  }
  const state = createDefaultProfileState();
  state.activeProfileId = 'removed-profile';
  assert.equal(sanitizeProfileState(state).activeProfileId, null);
});

test('persisted names, ids, arrays, settings, and unknown fields are sanitized', () => {
  const state = createDefaultProfileState();
  state.profiles[0] = {
    ...state.profiles[0], name: '  A\u0000 viewer  ', avatar: 'external-image-url', taste: 'unsupported',
    savedIds: ['neon', 'neon', null, '../private', 'two-checks'],
    recentlyPlayedIds: ['neon', 'neon', 4], admin: true,
  };
  state.profiles.push({ ...state.profiles[0] });
  state.settings = { autoplay: 'false', intro: false, unknown: true };
  const clean = sanitizeProfileState(state);
  assert.equal(clean.profiles.length, 3);
  assert.equal(clean.profiles[0].name, 'A viewer');
  assert.equal(clean.profiles[0].avatar, 'crimson');
  assert.equal(clean.profiles[0].taste, 'all');
  assert.deepEqual(clean.profiles[0].savedIds, ['neon', 'two-checks']);
  assert.deepEqual(clean.profiles[0].recentlyPlayedIds, ['neon']);
  assert.equal(clean.profiles[0].admin, undefined);
  assert.deepEqual(clean.settings, { autoplay: true, intro: false });
});

test('watchlists and playback history stay isolated between profiles', () => {
  const state = apply(createDefaultProfileState(),
    { type: 'select', id: 'all-access' },
    { type: 'toggleSaved', filmId: 'revenge' },
    { type: 'played', filmId: 'revenge' },
    { type: 'select', id: 'after-hours' },
    { type: 'toggleSaved', filmId: 'neon' },
    { type: 'played', filmId: 'neon' },
  );
  assert.deepEqual(state.profiles[0].savedIds, ['revenge']);
  assert.deepEqual(state.profiles[0].recentlyPlayedIds, ['revenge']);
  assert.deepEqual(state.profiles[1].savedIds, ['neon']);
  assert.deepEqual(state.profiles[1].recentlyPlayedIds, ['neon']);
  assert.deepEqual(state.profiles[2].savedIds, []);
  const removed = reduceProfileState(state, { type: 'toggleSaved', filmId: 'neon' });
  assert.deepEqual(removed.profiles[1].savedIds, []);
  assert.deepEqual(state.profiles[1].savedIds, ['neon'], 'operations do not mutate the previous snapshot');
});

test('history is newest-first, deduplicated, and bounded', () => {
  let state = reduceProfileState(createDefaultProfileState(), { type: 'select', id: 'sports' });
  for (let index = 0; index < 40; index++) state = reduceProfileState(state, { type: 'played', filmId: `film-${index}` });
  state = reduceProfileState(state, { type: 'played', filmId: 'film-20' });
  const history = state.profiles[2].recentlyPlayedIds;
  assert.equal(history.length, MAX_RECENT_FILMS);
  assert.equal(history[0], 'film-20');
  assert.equal(new Set(history).size, history.length);
  assert.equal(history.includes('film-0'), false);
});

test('adding and editing enforce profile limits without overwriting another list', () => {
  let state = apply(createDefaultProfileState(),
    { type: 'add', id: 'new-1', profile: { name: 'Guest', avatar: 'mint', taste: 'nightlife' } },
    { type: 'add', id: 'new-2', profile: { name: 'Another guest', avatar: 'rose', taste: 'all' } },
  );
  assert.equal(state.profiles.length, 5);
  assert.throws(() => reduceProfileState(state, { type: 'add', id: 'new-3', profile: { name: 'Too many' } }), /five profiles/);
  assert.throws(() => reduceProfileState(state, { type: 'update', id: 'new-1', changes: { name: '   ' } }), /name/);
  state = reduceProfileState(state, { type: 'update', id: 'new-1', changes: { name: 'Updated', savedIds: ['injected'], id: 'sports' } });
  assert.equal(state.profiles[3].id, 'new-1');
  assert.equal(state.profiles[3].name, 'Updated');
  assert.deepEqual(state.profiles[3].savedIds, []);
});

test('delete removes the selected profile but never the last profile', () => {
  let state = apply(createDefaultProfileState(),
    { type: 'select', id: 'after-hours' },
    { type: 'delete', id: 'after-hours' },
    { type: 'delete', id: 'sports' },
  );
  assert.equal(state.activeProfileId, null);
  assert.equal(state.profiles.length, 1);
  assert.throws(() => reduceProfileState(state, { type: 'delete', id: 'all-access' }), /at least one profile/);
});

test('blocked and quota-exceeded storage leave an operable in-memory state', () => {
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('quota'); } };
  const result = readProfileState(blocked);
  assert.equal(result.storageAvailable, false);
  const state = apply(result.state, { type: 'select', id: 'all-access' }, { type: 'toggleSaved', filmId: 'neon' });
  assert.equal(writeProfileState(blocked, state), false);
  assert.deepEqual(state.profiles[0].savedIds, ['neon']);
  assert.equal(writeProfileState(null, state), false);
});

test('settings and lists survive a storage round trip', () => {
  const entries = new Map();
  const storage = { getItem: (key) => entries.get(key) || null, setItem: (key, value) => entries.set(key, value) };
  const state = apply(createDefaultProfileState(),
    { type: 'select', id: 'after-hours' },
    { type: 'toggleSaved', filmId: 'neon' },
    { type: 'settings', updates: { autoplay: false, intro: false } },
  );
  assert.equal(writeProfileState(storage, state), true);
  assert.ok(entries.has(PROFILE_STORAGE_KEY));
  assert.deepEqual(readProfileState(storage).state, state);
});

test('unselected profiles and invalid film ids cannot change saved lists', () => {
  const initial = createDefaultProfileState();
  assert.equal(reduceProfileState(initial, { type: 'toggleSaved', filmId: 'neon' }), initial);
  const selected = reduceProfileState(initial, { type: 'select', id: 'all-access' });
  assert.equal(reduceProfileState(selected, { type: 'toggleSaved', filmId: 'https://unknown.example' }), selected);
  assert.equal(reduceProfileState(selected, { type: 'played', filmId: null }), selected);
});
