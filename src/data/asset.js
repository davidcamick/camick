// The optional portable review build supplies inline resources at startup.
export const asset = path => window.__camickFiles?.[path] || path
