const SAVE_KEY = 'block_world_save_v1';

export function loadWorldSave() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.version !== 1) return null;
    if (!Array.isArray(data.blocks) || !Array.isArray(data.friends)) return null;
    return data;
  } catch {
    return null;
  }
}

export function saveWorldState(payload) {
  try {
    const data = { version: 1, ...payload };
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function clearWorldSave() {
  try {
    window.localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore storage errors
  }
}
