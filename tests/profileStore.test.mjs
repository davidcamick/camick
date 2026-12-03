import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_PROFILES,
  MAX_RECENT_FILMS,
  PROFILE_STORE_VERSION,
  PROFILE_STORAGE_KEY,
  createDefaultProfileState,
  parseProfileState,
  readProfileState,
  reduceProfileState,
  sanitizeProfileState,
  writeProfileState,
} from '../src/cinema/profileStore.mjs';

import { filmInCollection, getProfileCollection } from '../src/cinema/profileCollections.mjs';

const apply = (state, ...actions) => actions.reduce(reduceProfileState, state);
const profile = (state, id) => state.profiles.find((entry) => entry.id === id);

test('first visit asks for a profile; valid stored selection is restored', () => {
  const initial = createDefaultProfileState();
  assert.equal(initial.activeProfileId, null);
  assert.deepEqual(initial.profiles.map(({ taste }) => taste), ['all', 'sports', 'nightlife', 'misc', 'creator']);
  const selected = reduceProfileState(initial, { type: 'select', id: 'after-hours' });
  assert.equal(parseProfileState(JSON.stringify(selected)).activeProfileId, 'after-hours');
});

test('invalid JSON, unsupported schemas, and invalid profile collections recover safely', () => {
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
  assert.equal(clean.profiles.length, 5);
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
  assert.deepEqual(profile(state, 'after-hours').savedIds, ['neon']);
  assert.deepEqual(profile(state, 'after-hours').recentlyPlayedIds, ['neon']);
  assert.deepEqual(profile(state, 'sports').savedIds, []);
  const removed = reduceProfileState(state, { type: 'toggleSaved', filmId: 'neon' });
  assert.deepEqual(profile(removed, 'after-hours').savedIds, []);
  assert.deepEqual(profile(state, 'after-hours').savedIds, ['neon'], 'operations do not mutate the previous snapshot');
});

test('history is newest-first, deduplicated, and bounded', () => {
  let state = reduceProfileState(createDefaultProfileState(), { type: 'select', id: 'sports' });
  for (let index = 0; index < 40; index++) state = reduceProfileState(state, { type: 'played', filmId: `film-${index}` });
  state = reduceProfileState(state, { type: 'played', filmId: 'film-20' });
  const history = profile(state, 'sports').recentlyPlayedIds;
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
  assert.equal(state.profiles.length, MAX_PROFILES);
  assert.throws(() => reduceProfileState(state, { type: 'add', id: 'new-3', profile: { name: 'Too many' } }), /seven profiles/);
  assert.throws(() => reduceProfileState(state, { type: 'update', id: 'new-1', changes: { name: '   ' } }), /name/);
  state = reduceProfileState(state, { type: 'update', id: 'new-1', changes: { name: 'Updated', savedIds: ['injected'], id: 'sports' } });
  assert.equal(profile(state, 'new-1').id, 'new-1');
  assert.equal(profile(state, 'new-1').name, 'Updated');
  assert.deepEqual(profile(state, 'new-1').savedIds, []);
});

test('delete removes the selected profile but never the last profile', () => {
  let state = apply(createDefaultProfileState(),
    { type: 'select', id: 'after-hours' },
    { type: 'delete', id: 'after-hours' },
    { type: 'delete', id: 'sports' },
    { type: 'delete', id: 'faithful' },
    { type: 'delete', id: 'creator' },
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


const legacyState = () => ({
  version: 1,
  profiles: [
    { id: 'all-access', name: 'All access', avatar: 'crimson', taste: 'all', savedIds: ['neon'], recentlyPlayedIds: ['revenge'] },
    { id: 'after-hours', name: 'After hours', avatar: 'indigo', taste: 'nightlife', savedIds: ['two-checks'], recentlyPlayedIds: ['neon'] },
    { id: 'sports', name: 'Sports', avatar: 'gold', taste: 'sports', savedIds: ['revenge'], recentlyPlayedIds: ['bama-cinematic'] },
  ],
  activeProfileId: 'sports',
  settings: { autoplay: false, intro: false },
});

test('the five defaults use the requested names, order and collection scopes', () => {
  const state = createDefaultProfileState();
  assert.deepEqual(state.profiles.map(({ name, taste }) => [name, taste]), [
    ['All Access', 'all'], ['The Athlete', 'sports'],
    ['The Usual at the Club', 'nightlife'], ['Other Projects', 'misc'], ['David Camick', 'creator'],
  ]);
  assert.equal(profile(state, 'faithful').avatar, 'mint');
  assert.equal(getProfileCollection('misc').empty, false);
  assert.equal(getProfileCollection('misc').label, 'Other / Misc Projects');
  assert.match(getProfileCollection('misc').description, /miscellaneous projects/);
});

test('v1 migration renames and reorders built-ins without losing lists, history or settings', () => {
  const legacy = legacyState();
  legacy.profiles[2].avatar = 'rose';
  const migrated = parseProfileState(JSON.stringify(legacy));
  assert.equal(migrated.version, PROFILE_STORE_VERSION);
  assert.deepEqual(migrated.profiles.map(({ id }) => id), ['all-access', 'sports', 'after-hours', 'faithful', 'creator']);
  for (const old of legacy.profiles) {
    const current = profile(migrated, old.id);
    assert.deepEqual(current.savedIds, old.savedIds);
    assert.deepEqual(current.recentlyPlayedIds, old.recentlyPlayedIds);
    assert.equal(current.avatar, old.avatar);
  }
  assert.equal(profile(migrated, 'sports').name, 'The Athlete');
  assert.equal(profile(migrated, 'after-hours').name, 'The Usual at the Club');
  assert.equal(migrated.activeProfileId, 'sports');
  assert.deepEqual(migrated.settings, legacy.settings);
  assert.deepEqual(sanitizeProfileState(migrated), migrated, 'migration runs only once');
  assert.equal(legacy.version, 1, 'migration does not mutate its input');
});

test('v1 migration keeps edited default profile names and collection choices', () => {
  const legacy = legacyState();
  legacy.profiles[2].name = 'My favorite films';
  legacy.profiles[2].taste = 'nightlife';
  const migrated = sanitizeProfileState(legacy);
  assert.deepEqual(profile(migrated, 'sports'), legacy.profiles[2]);
  assert.equal(profile(migrated, 'faithful').name, 'Other Projects');
  assert.equal(profile(migrated, 'faithful').taste, 'misc');
});

test('a full v1 store keeps both personal viewers when Other Projects and the creator are added', () => {
  const legacy = legacyState();
  for (const id of ['viewer-one', 'viewer-two']) legacy.profiles.push({
    id, name: id, avatar: 'rose', taste: 'all', savedIds: ['neon'], recentlyPlayedIds: ['two-checks'],
  });
  const migrated = sanitizeProfileState(legacy);
  assert.equal(migrated.profiles.length, 7);
  assert.deepEqual(migrated.profiles.slice(5), legacy.profiles.slice(3));
  assert.deepEqual(parseProfileState(JSON.stringify(migrated)), migrated);
});

test('migration respects removed old profiles and does not recreate removed current profiles', () => {
  const legacy = legacyState();
  legacy.profiles = legacy.profiles.filter(({ id }) => id !== 'after-hours');
  const migrated = sanitizeProfileState(legacy);
  assert.equal(profile(migrated, 'after-hours'), undefined);
  const withoutFaithful = reduceProfileState(migrated, { type: 'delete', id: 'faithful' });
  assert.equal(profile(sanitizeProfileState(withoutFaithful), 'faithful'), undefined);
});

test('collection matching keeps sports, nightlife and miscellaneous projects separate', () => {
  const sports = { category: 'sports' };
  const byx = { category: 'nightlife', client: 'Beta Upsilon Chi' };
  const reel = { category: 'all' };
  const miscellaneous = { category: 'misc' };
  assert.equal(filmInCollection(sports, 'sports'), true);
  assert.equal(filmInCollection(byx, 'sports'), false);
  assert.equal(filmInCollection(byx, 'nightlife'), true);
  assert.equal(filmInCollection(byx, 'misc'), false);
  assert.equal(filmInCollection(sports, 'misc'), false);
  assert.equal(filmInCollection(reel, 'misc'), false);
  assert.equal(filmInCollection(reel, 'sports'), false);
  assert.equal(filmInCollection(miscellaneous, 'misc'), true);
  assert.equal(filmInCollection(miscellaneous, 'all'), true);
  assert.equal(filmInCollection(sports, 'unknown'), true);
  assert.equal(getProfileCollection('unknown'), getProfileCollection('all'));
});


test('v2 migration adds the creator after collections without changing existing viewers', () => {
  const legacy = { ...createDefaultProfileState(), version: 2 };
  legacy.profiles = legacy.profiles.filter(({ id }) => id !== 'creator');
  legacy.profiles.push({ id: 'guest-one', name: 'Guest one', avatar: 'rose', taste: 'all', savedIds: ['revenge'], recentlyPlayedIds: ['neon'] });
  legacy.profiles.push({ id: 'guest-two', name: 'Guest two', avatar: 'indigo', taste: 'nightlife', savedIds: ['two-checks'], recentlyPlayedIds: ['byx-rush'] });
  legacy.profiles[0].name = 'My collection';
  legacy.activeProfileId = 'guest-two';
  legacy.settings = { autoplay: false, intro: false };
  const migrated = sanitizeProfileState(legacy);
  assert.equal(migrated.version, PROFILE_STORE_VERSION);
  assert.equal(migrated.profiles.length, 7);
  assert.equal(migrated.profiles[4].id, 'creator');
  assert.equal(migrated.activeProfileId, 'guest-two');
  assert.deepEqual(migrated.settings, legacy.settings);
  for (const old of legacy.profiles) assert.deepEqual(profile(migrated, old.id), old);
  assert.equal(profile(migrated, 'creator').avatar, 'portrait');
  assert.equal(profile(migrated, 'creator').taste, 'creator');
  assert.deepEqual(sanitizeProfileState(migrated), migrated);
});

test('v2 migration respects a removed collection and current schemas do not resurrect a removed creator', () => {
  const legacy = { ...createDefaultProfileState(), version: 2 };
  legacy.profiles = legacy.profiles.filter(({ id }) => !['faithful', 'creator'].includes(id));
  const migrated = sanitizeProfileState(legacy);
  assert.equal(profile(migrated, 'faithful'), undefined);
  assert.equal(profile(migrated, 'creator').name, 'David Camick');
  const removed = reduceProfileState(migrated, { type: 'delete', id: 'creator' });
  assert.equal(profile(sanitizeProfileState(removed), 'creator'), undefined);
});

for (const version of [2, 3]) {
  test(`v${version} faith migration keeps identity, selection, lists, history and custom names`, () => {
    const legacy = { ...createDefaultProfileState(), version, activeProfileId: 'faithful' };
    if (version === 2) legacy.profiles = legacy.profiles.filter(({ id }) => id !== 'creator');
    Object.assign(profile(legacy, 'faithful'), {
      name: 'The Faithful', taste: 'faith', avatar: 'rose',
      savedIds: ['revenge', 'neon'], recentlyPlayedIds: ['two-checks', 'revenge'],
    });
    legacy.profiles.push({
      id: 'my-collection', name: 'The Faithful', taste: 'faith', avatar: 'gold',
      savedIds: ['byx-rush'], recentlyPlayedIds: ['neon'],
    });
    legacy.settings = { autoplay: false, intro: false };
    const before = structuredClone(legacy);
    const migrated = sanitizeProfileState(legacy);
    assert.equal(migrated.version, PROFILE_STORE_VERSION);
    assert.equal(migrated.activeProfileId, 'faithful');
    assert.deepEqual(migrated.settings, legacy.settings);
    assert.deepEqual(profile(migrated, 'faithful'), {
      ...profile(legacy, 'faithful'), name: 'Other Projects', taste: 'misc',
    });
    assert.deepEqual(profile(migrated, 'my-collection'), {
      ...profile(legacy, 'my-collection'), taste: 'misc',
    }, 'a custom identity with the former default name keeps its name');
    assert.deepEqual(legacy, before, 'migration leaves the input unchanged');
    assert.deepEqual(parseProfileState(JSON.stringify(migrated)), migrated, 'migration is idempotent');

    profile(legacy, 'faithful').name = 'My personal picks';
    assert.equal(profile(sanitizeProfileState(legacy), 'faithful').name, 'My personal picks');
  });
}

test('v3 migration leaves deleted collection and creator profiles deleted', () => {
  const legacy = { ...createDefaultProfileState(), version: 3, activeProfileId: 'sports' };
  legacy.profiles = legacy.profiles.filter(({ id }) => !['faithful', 'creator'].includes(id));
  const migrated = sanitizeProfileState(legacy);
  assert.deepEqual(migrated.profiles, legacy.profiles);
  assert.equal(migrated.activeProfileId, 'sports');
  assert.equal(profile(migrated, 'faithful'), undefined);
  assert.equal(profile(migrated, 'creator'), undefined);
});

test('creator destination is about the filmmaker rather than a film collection', () => {
  const creator = getProfileCollection('creator');
  assert.equal(creator.label, 'About me');
  assert.match(creator.tooltip, /filmmaker/);
  assert.equal(creator.continueLabel, 'About me');
  for (const category of ['all', 'sports', 'nightlife', 'misc', 'creator']) {
    assert.equal(filmInCollection({ category }, 'creator'), false);
  }
});
