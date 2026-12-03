export const PROFILE_STORAGE_KEY = 'camick.cinema.profiles.v1';
export const PROFILE_STORE_VERSION = 4;
// Preserve a full six-viewer v2 store when adding the creator destination.
export const MAX_PROFILES = 7;
export const MAX_RECENT_FILMS = 24;
export const MAX_SAVED_FILMS = 200;
export const PROFILE_AVATARS = ['crimson', 'indigo', 'gold', 'mint', 'rose', 'portrait'];
export const PROFILE_TASTES = ['all', 'sports', 'nightlife', 'misc', 'creator'];

const DEFAULT_PROFILES = [
  { id: 'all-access', name: 'All Access', avatar: 'crimson', taste: 'all' },
  { id: 'sports', name: 'The Athlete', avatar: 'gold', taste: 'sports' },
  { id: 'after-hours', name: 'The Usual at the Club', avatar: 'indigo', taste: 'nightlife' },
  // Keep this identity stable so existing lists and the selected profile survive.
  { id: 'faithful', name: 'Other Projects', avatar: 'mint', taste: 'misc' },
  { id: 'creator', name: 'David Camick', avatar: 'portrait', taste: 'creator' },
];
const freshProfile = (profile) => ({ ...profile, savedIds: [], recentlyPlayedIds: [] });

const cleanName = (value) => typeof value === 'string'
  ? [...value.replace(/[\u0000-\u001f\u007f]/g, '').trim()].slice(0, 24).join('')
  : '';
const validId = (value) => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(value);
const validFilmId = (value) => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/.test(value);
const plainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const cleanFilmIds = (value, max) => Array.isArray(value)
  ? [...new Set(value.filter(validFilmId))].slice(0, max)
  : [];

export function createDefaultProfileState() {
  return {
    version: PROFILE_STORE_VERSION,
    profiles: DEFAULT_PROFILES.map(freshProfile),
    activeProfileId: null,
    settings: { autoplay: true, intro: true },
  };
}

/** Keep the existing storage key so v1 lists migrate in place without data loss. */
export function sanitizeProfileState(value) {
  if (!plainObject(value) || ![1, 2, 3, PROFILE_STORE_VERSION].includes(value.version) || !Array.isArray(value.profiles)) {
    return createDefaultProfileState();
  }
  const seen = new Set();
  let profiles = [];
  const profileLimit = value.version === 1 ? 5 : value.version === 2 ? 6 : MAX_PROFILES;
  for (const candidate of value.profiles) {
    if (profiles.length >= profileLimit) break;
    if (!plainObject(candidate) || !validId(candidate.id) || seen.has(candidate.id)) continue;
    let name = cleanName(candidate.name);
    if (!name) continue;
    const taste = value.version < 4 && candidate.taste === 'faith' ? 'misc' : candidate.taste;
    if (value.version < 4 && candidate.id === 'faithful' && name === 'The Faithful') name = 'Other Projects';
    seen.add(candidate.id);
    profiles.push({
      id: candidate.id,
      name,
      avatar: PROFILE_AVATARS.includes(candidate.avatar) ? candidate.avatar : 'crimson',
      taste: PROFILE_TASTES.includes(taste) ? taste : 'all',
      savedIds: cleanFilmIds(candidate.savedIds, MAX_SAVED_FILMS),
      recentlyPlayedIds: cleanFilmIds(candidate.recentlyPlayedIds, MAX_RECENT_FILMS),
    });
  }
  if (!profiles.length) return createDefaultProfileState();
  if (value.version === 1) {
    // Rename old defaults without replacing names or collection choices a viewer edited.
    const oldDefaultNames = { 'all-access': 'All access', sports: 'Sports', 'after-hours': 'After hours' };
    profiles = profiles.map((profile) => {
      const preset = DEFAULT_PROFILES.find(({ id }) => id === profile.id);
      return preset && profile.name === oldDefaultNames[profile.id] ? { ...profile, name: preset.name } : profile;
    });
    if (!profiles.some(({ id }) => id === 'faithful')) {
      profiles.push(freshProfile(DEFAULT_PROFILES.find(({ id }) => id === 'faithful')));
    }
  }
  if (value.version < 3) {
    if (!profiles.some(({ id }) => id === 'creator')) {
      profiles.push(freshProfile(DEFAULT_PROFILES.find(({ id }) => id === 'creator')));
    }
    const rank = (profile) => {
      const index = DEFAULT_PROFILES.findIndex(({ id }) => id === profile.id);
      return index < 0 ? DEFAULT_PROFILES.length : index;
    };
    profiles.sort((a, b) => rank(a) - rank(b));
  }
  return {
    version: PROFILE_STORE_VERSION,
    profiles,
    activeProfileId: profiles.some((profile) => profile.id === value.activeProfileId) ? value.activeProfileId : null,
    settings: {
      autoplay: typeof value.settings?.autoplay === 'boolean' ? value.settings.autoplay : true,
      intro: typeof value.settings?.intro === 'boolean' ? value.settings.intro : true,
    },
  };
}

export function parseProfileState(raw) {
  if (!raw) return createDefaultProfileState();
  try {
    return sanitizeProfileState(JSON.parse(raw));
  } catch {
    return createDefaultProfileState();
  }
}

export function readProfileState(storage) {
  try {
    if (!storage || typeof storage.getItem !== 'function') throw new Error('Storage unavailable');
    return { state: parseProfileState(storage.getItem(PROFILE_STORAGE_KEY)), storageAvailable: true };
  } catch {
    return { state: createDefaultProfileState(), storageAvailable: false };
  }
}

export function writeProfileState(storage, state) {
  try {
    if (!storage || typeof storage.setItem !== 'function') return false;
    storage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(sanitizeProfileState(state)));
    return true;
  } catch {
    return false;
  }
}

export function createProfileId() {
  if (typeof globalThis.crypto?.randomUUID === 'function') return `viewer-${globalThis.crypto.randomUUID()}`;
  return `viewer-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 11)}`;
}

/** Pure operations make profile boundaries and persistence behavior testable. */
export function reduceProfileState(state, action) {
  switch (action.type) {
    case 'select':
      return state.profiles.some((profile) => profile.id === action.id)
        ? { ...state, activeProfileId: action.id }
        : state;
    case 'switch':
      return { ...state, activeProfileId: null };
    case 'add': {
      if (state.profiles.length >= MAX_PROFILES) throw new Error('You can have up to seven profiles on this device.');
      const name = cleanName(action.profile?.name);
      if (!name) throw new Error('Give this profile a name.');
      const id = action.id;
      if (!validId(id) || state.profiles.some((profile) => profile.id === id)) throw new Error('Could not create this profile. Please try again.');
      const profile = {
        id,
        name,
        avatar: PROFILE_AVATARS.includes(action.profile.avatar) ? action.profile.avatar : 'crimson',
        taste: PROFILE_TASTES.includes(action.profile.taste) ? action.profile.taste : 'all',
        savedIds: [],
        recentlyPlayedIds: [],
      };
      return { ...state, profiles: [...state.profiles, profile] };
    }
    case 'update': {
      if (!state.profiles.some((profile) => profile.id === action.id)) return state;
      const changes = plainObject(action.changes) ? action.changes : {};
      if ('name' in changes && !cleanName(changes.name)) throw new Error('Give this profile a name.');
      return {
        ...state,
        profiles: state.profiles.map((profile) => profile.id === action.id ? {
          ...profile,
          name: 'name' in changes ? cleanName(changes.name) : profile.name,
          avatar: PROFILE_AVATARS.includes(changes.avatar) ? changes.avatar : profile.avatar,
          taste: PROFILE_TASTES.includes(changes.taste) ? changes.taste : profile.taste,
        } : profile),
      };
    }
    case 'delete': {
      if (!state.profiles.some((profile) => profile.id === action.id)) return state;
      if (state.profiles.length === 1) throw new Error('Keep at least one profile on this device.');
      return {
        ...state,
        profiles: state.profiles.filter((profile) => profile.id !== action.id),
        activeProfileId: state.activeProfileId === action.id ? null : state.activeProfileId,
      };
    }
    case 'toggleSaved': {
      if (!state.activeProfileId || !validFilmId(action.filmId)) return state;
      return {
        ...state,
        profiles: state.profiles.map((profile) => {
          if (profile.id !== state.activeProfileId) return profile;
          const savedIds = profile.savedIds.includes(action.filmId)
            ? profile.savedIds.filter((id) => id !== action.filmId)
            : [action.filmId, ...profile.savedIds].slice(0, MAX_SAVED_FILMS);
          return { ...profile, savedIds };
        }),
      };
    }
    case 'played': {
      if (!state.activeProfileId || !validFilmId(action.filmId)) return state;
      return {
        ...state,
        profiles: state.profiles.map((profile) => profile.id === state.activeProfileId ? {
          ...profile,
          recentlyPlayedIds: [action.filmId, ...profile.recentlyPlayedIds.filter((id) => id !== action.filmId)].slice(0, MAX_RECENT_FILMS),
        } : profile),
      };
    }
    case 'settings':
      return {
        ...state,
        settings: {
          autoplay: typeof action.updates?.autoplay === 'boolean' ? action.updates.autoplay : state.settings.autoplay,
          intro: typeof action.updates?.intro === 'boolean' ? action.updates.intro : state.settings.intro,
        },
      };
    default:
      return state;
  }
}
