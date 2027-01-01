/**
 * WorkOS v2.0 — Independent Stickers & Art Layer
 * Built-in minimal pixel drawings + custom local image uploads (PNG/WebP/SVG).
 * Free drag/drop positioning + instant toggle to hide.
 */
(function (global) {
  const BUILTIN_STICKERS = [
    {
      id: 'star',
      label: 'نجمة',
      svg: '<svg viewBox="0 0 24 24" fill="currentColor" shape-rendering="crispEdges"><path d="M11 2h2v5h2v2h5v2h-3v2h-2v2h2v5h-2v-2h-2v-2h-2v2H9v2H7v-5h2v-2H7v-2H4V9h5V7h2V2z"/></svg>'
    },
    {
      id: 'coffee',
      label: 'كوب',
      svg: '<svg viewBox="0 0 24 24" fill="currentColor" shape-rendering="crispEdges"><path d="M5 7h12v2h3v5h-3v4H5V7zm2 2v7h8V9H7zm10 2v1h1v-1h-1zM7 4h2v2H7V4zm4 0h2v2h-2V4z"/></svg>'
    },
    {
      id: 'leaf',
      label: 'ورقة',
      svg: '<svg viewBox="0 0 24 24" fill="currentColor" shape-rendering="crispEdges"><path d="M14 4h6v6h-2v4h-2v2h-2v2H8v2H6v-2H4v-2h2v-6h2V8h2V6h4V4zm2 2v2h-2v2h-2v2h-2v4h4v-2h2v-2h2V6h-2z"/></svg>'
    },
    {
      id: 'spark',
      label: 'لمعة',
      svg: '<svg viewBox="0 0 24 24" fill="currentColor" shape-rendering="crispEdges"><path d="M11 3h2v6h6v2h-6v6h-2v-6H5V9h6V3zM4 16h2v2H4v-2zm14 0h2v2h-2v-2z"/></svg>'
    },
    {
      id: 'book',
      label: 'كتاب',
      svg: '<svg viewBox="0 0 24 24" fill="currentColor" shape-rendering="crispEdges"><path d="M3 5h8v2h2V5h8v14h-8v2h-2v-2H3V5zm2 2v10h6V7H5zm8 0v10h6V7h-6z"/></svg>'
    }
  ];

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function createStickersLayer(overlayEl, store) {
    function render() {
      const state = store.getState();
      const visible = state.settings.showStickers !== false;
      overlayEl.classList.toggle('is-hidden', !visible);
      if (!visible) return;

      overlayEl.innerHTML = (state.stickers || []).map((st) => {
        const media = st.source === 'upload'
          ? `<img src="${esc(st.data)}" alt="" draggable="false" />`
          : (BUILTIN_STICKERS.find((b) => b.id === st.data) || BUILTIN_STICKERS[0]).svg;
        return `<div class="sticker-node" data-st-id="${esc(st.id)}" style="left:${Number(st.x) || 40}px; top:${Number(st.y) || 90}px;">
          ${media}
          <button type="button" class="sticker-remove" data-st-del="${esc(st.id)}" aria-label="إزالة الملصق">×</button>
        </div>`;
      }).join('');

      overlayEl.querySelectorAll('[data-st-del]').forEach((btn) => {
        btn.addEventListener('pointerdown', (e) => e.stopPropagation());
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const id = btn.dataset.stDel;
          store.mutate((s) => { s.stickers = s.stickers.filter((x) => x.id !== id); }, 'sticker:remove');
        });
      });

      overlayEl.querySelectorAll('.sticker-node').forEach((node) => {
        let dragging = false;
        let ox = 0;
        let oy = 0;

        node.addEventListener('pointerdown', (e) => {
          dragging = true;
          const rect = node.getBoundingClientRect();
          ox = e.clientX - rect.left;
          oy = e.clientY - rect.top;
          if (node.setPointerCapture) node.setPointerCapture(e.pointerId);
        });

        node.addEventListener('pointermove', (e) => {
          if (!dragging) return;
          node.style.left = Math.max(4, Math.min(window.innerWidth - 72, e.clientX - ox)) + 'px';
          node.style.top = Math.max(54, Math.min(window.innerHeight - 72, e.clientY - oy)) + 'px';
        });

        node.addEventListener('pointerup', () => {
          if (!dragging) return;
          dragging = false;
          const id = node.dataset.stId;
          const x = parseFloat(node.style.left) || 40;
          const y = parseFloat(node.style.top) || 90;
          store.mutate((s) => {
            const target = s.stickers.find((st) => st.id === id);
            if (target) { target.x = Math.round(x); target.y = Math.round(y); }
          }, 'sticker:move');
        });
      });
    }

    function addBuiltin(stickerId) {
      store.mutate((s) => {
        s.settings.showStickers = true;
        s.stickers.push({
          id: 'st_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
          source: 'builtin',
          data: stickerId,
          x: 60 + Math.round(Math.random() * 140),
          y: 120 + Math.round(Math.random() * 120)
        });
      }, 'sticker:add');
    }

    function addUpload(dataUrl) {
      store.mutate((s) => {
        s.settings.showStickers = true;
        s.stickers.push({
          id: 'st_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
          source: 'upload',
          data: dataUrl,
          x: 80,
          y: 140
        });
      }, 'sticker:add');
    }

    return { render, addBuiltin, addUpload, BUILTIN_STICKERS };
  }

  global.WorkOSStickers = { createStickersLayer, BUILTIN_STICKERS };
})(typeof window !== 'undefined' ? window : globalThis);
