// Both portable and mobile builds can supply already downloaded media.
export const cachedMedia = new Map()
export const asset = path => window.__camickFiles?.[path] || cachedMedia.get(path) || path
