// True if this browser can draw 3D graphics. The floor plan is an extra: when this is false the
// page shows the list of tables only, and everything still works.
export function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}
