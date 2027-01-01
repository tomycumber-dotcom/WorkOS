/**
 * WorkOS — Pointer Input Engine (Stylus Mildliner Marker vs Finger/Mouse Flat Fill)
 * Pure helper with zero UI coupling. Supports optional simulated-pen check if ever needed.
 */
(function (global) {
  function classifyPointer(event) {
    const pt = (event && event.pointerType) ? String(event.pointerType).toLowerCase() : 'mouse';
    if (pt === 'pen') {
      return { inputType: 'pen', renderStyle: 'marker' };
    }
    if (pt === 'touch') {
      return { inputType: 'touch', renderStyle: 'flat' };
    }
    return { inputType: 'mouse', renderStyle: 'flat' };
  }

  function createStrokeTracker() {
    let active = false;
    let info = { inputType: 'mouse', renderStyle: 'flat' };
    const visited = new Set();

    return {
      begin(event) {
        active = true;
        info = classifyPointer(event);
        visited.clear();
        return info;
      },
      shouldPaint(cellKey) {
        if (!active || !cellKey || visited.has(cellKey)) return false;
        visited.add(cellKey);
        return true;
      },
      isActive() { return active; },
      getInfo() { return info; },
      end() {
        active = false;
        visited.clear();
      }
    };
  }

  const api = { classifyPointer, createStrokeTracker };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.WorkOSPointer = api;
})(typeof window !== 'undefined' ? window : globalThis);
