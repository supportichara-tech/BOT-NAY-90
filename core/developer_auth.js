// Developer numbers come from global.owner in config.js
export function getConfiguredDeveloperNumbers() {
  return (global.owner || [])
    .map((o) => String(Array.isArray(o) ? o[0] : o).replace(/\D/g, ''))
    .filter(Boolean);
}
