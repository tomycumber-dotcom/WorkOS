/**
 * WorkOS — Monochrome Botanical & Notebook Ink Stamps Layer (inspired by #68)
 * Clean delicate vector ink drawings replacing earlier crude pixel stars.
 * Free drag/drop positioning + custom PNG/WebP/SVG uploads + instant hide toggle.
 */
(function (global) {
  const BUILTIN_STICKERS = [
    {
      id: 'sage-sprig',
      label: 'غصن مريمية',
      svg: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M24 42C24 30 22 18 25 6"/><path d="M23.5 34c-5-1-9-5-9-10 5 1 9 4.5 9 10Z"/><path d="M24.2 31c5-1.5 9-5.5 9-10.5-5 1.5-8.8 5-9 10.5Z"/><path d="M23.8 23c-4.5-1-7.8-4.2-7.8-8.5 4.5 1 7.6 4 7.8 8.5Z"/><path d="M24.6 19.5c4.2-1.2 7.5-4.4 7.5-8.5-4.2 1.2-7.3 4-7.5 8.5Z"/><path d="M25 11.5c-2.5-1.5-3.2-4-2-6.5 2.5 1.5 3.3 4 2 6.5Z"/></svg>'
    },
    {
      id: 'olive-leaf',
      label: 'ورقة زيتون',
      svg: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 38C12 22 21 12 38 10c-2 17-12 26-26 28Z"/><path d="M12 38 30 18"/><path d="M18 31c3 0 6 1.5 8 3"/><path d="M22 26c0-3-1-6-2.5-8"/><path d="M26 23c3-.2 5.5.8 7.5 2.2"/></svg>'
    },
    {
      id: 'bloom',
      label: 'زهرة هادئة',
      svg: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="19" r="3"/><path d="M24 16c-3-6 3-10 3-3 0 1-1 3-3 3Z"/><path d="M24 16c-3-6-9-4-4 0"/><path d="M27 19c6-3 10 3 3 3"/><path d="M27 19c6 3 4 9 0 4"/><path d="M21 19c-6-3-10 3-3 3"/><path d="M21 19c-6 3-4 9 0 4"/><path d="M24 22v19"/><path d="M24 33c-4-.5-7-3-7-6.5 4 .5 6.8 3 7 6.5Z"/><path d="M24 36c4-.5 7-3 7-6.5-4 .5-6.8 3-7 6.5Z"/></svg>'
    },
    {
      id: 'sprout',
      label: 'نبتة صغيرة',
      svg: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 40h20"/><path d="M24 40V22"/><path d="M24 28c-6.5 0-11-4-11-10 6.5 0 11 4 11 10Z"/><path d="M24 24c6.5 0 11-4 11-10-6.5 0-11 4-11 10Z"/></svg>'
    },
    {
      id: 'crescent',
      label: 'هلال ليلي',
      svg: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M31 10a14 14 0 1 0 7 25 11.5 11.5 0 0 1-7-25Z"/><path d="M33 14v3M31.5 15.5h3"/><path d="M38 22v2M37 23h2"/></svg>'
    },
    {
      id: 'star-ink',
      label: 'نجمة دقيقة',
      svg: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M24 6c1.5 11 6.5 16 18 18-11.5 2-16.5 7-18 18-1.5-11-6.5-16-18-18 11.5-2 16.5-7 18-18Z"/><circle cx="36" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="36" r="1.3" fill="currentColor" stroke="none"/></svg>'
    },
    {
      id: 'cup',
      label: 'فنجان دافئ',
      svg: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h20v11a8 8 0 0 1-8 8h-4a8 8 0 0 1-8-8V20Z"/><path d="M32 23h3a4 4 0 0 1 0 8h-3"/><path d="M10 39h24"/><path d="M18 14c0-2 1.5-3 1.5-5"/><path d="M25 14c0-2 1.5-3 1.5-5"/></svg>'
    },
    {
      id: 'book-ink',
      label: 'دفتر مفتوح',
      svg: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M24 14c-4-3-10-4-16-2v24c6-2 12-1 16 2 4-3 10-4 16-2V12c-6-2-12-1-16 2Z"/><path d="M24 14v24"/><path d="M13 19h6M13 24h6M29 19h6M29 24h6"/></svg>'
    }
  ];

  // Fallback mapping for legacy IDs from v2.0
  const LEGACY_MAP = {
    star: 'star-ink',
    coffee: 'cup',
    leaf: 'olive-leaf',
    spark: 'star-ink',
    book: 'book-ink'
  };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function resolveBuiltin(id) {
    const mapped = LEGACY_MAP[id] || id;
    return BUILTIN_STICKERS.find((b) => b.id === mapped) || BUILTIN_STICKERS[0];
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
          : resolveBuiltin(st.data).svg;
        return `<div class="sticker-node" data-st-id="${esc(st.id)}" style="left:${Number(st.x) || 40}px; top:${Number(st.y) || 90}px;">
          ${media}
          <button type="button" class="sticker-remove" data-st-del="${esc(st.id)}" aria-label="إزالة الختم">×</button>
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
          node.style.left = Math.max(4, Math.min(window.innerWidth - 76, e.clientX - ox)) + 'px';
          node.style.top = Math.max(60, Math.min(window.innerHeight - 76, e.clientY - oy)) + 'px';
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
          x: 60 + Math.round(Math.random() * 160),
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
