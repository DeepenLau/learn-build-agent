export const panelLayoutKey = 'agent-lab:panel-widths:v1';
export const practiceLayoutKey = 'agent-lab:practice-heights:v1';

/** Stored proportions are shared across lessons; DOM panel ids remain route-specific. */
export function parsePanelSizes(raw: string | null, count: 2 | 3 = 3): number[] | null {
  if (!raw) return null;
  try {
    const sizes: unknown = JSON.parse(raw);
    if (!Array.isArray(sizes) || sizes.length !== count || !sizes.every(size => typeof size === 'number' && Number.isFinite(size) && size > 0 && size < 100)) return null;
    if (Math.abs(sizes.reduce((sum, size) => sum + size, 0) - 100) > 0.1) return null;
    return sizes;
  } catch { return null; }
}
