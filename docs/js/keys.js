// Per-view keyboard handler (laptop: space flips, 1-3 rate, arrows move between screens).
let handler = null;
export function setKeys(fn) { handler = fn; }
export function getKeys() { return handler; }
