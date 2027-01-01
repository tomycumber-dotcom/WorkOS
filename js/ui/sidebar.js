/**
 * WorkOS v2.0 — Hierarchical Sidebar (Domains -> Activities -> Branches -> Items)
 * Clicking Activity / Branch / Item highlights its squares in the grid (Spotlight)
 * and selects it in the Active Brush Bar for instant tagging.
 */
(function (global) {
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function createSidebar(container, store, sidePeek) {
    const expandedActs = new Set();
    const expandedBranches = new Set();
    let showAddActivity = false;
    let addingBranchFor = null;
    let addingItemFor = null; // `${actId}|${branchId}`

    const icon = global.WorkOSIcons.icon;
    const todayHost = document.createElement('div');
    const treeHost = document.createElement('div');
    let todayPanel = null;
    let mounted = false;

    function ensureMounted() {
      if (mounted) return;
      container.innerHTML = '';
      container.appendChild(todayHost);
      container.appendChild(treeHost);
      if (global.WorkOSTodayPanel) {
        todayPanel = global.WorkOSTodayPanel.createTodayPanel(todayHost, store);
        todayPanel.render();
      }
      mounted = true;
    }

    function render() {
      ensureMounted();
      const state = store.getState();
      const session = store.getSession();
      const activeActivities = state.activities.filter((a) => !a.archived);
      const spot = session.spotlight;

      const addActForm = showAddActivity ? `
        <form class="inline-add-form" data-form="add-activity" style="flex-direction:column; align-items:stretch;">
          <input class="input-bare" name="actName" type="text" placeholder="اسم النشاط (مثال: رياضيات، تصميم...)" required style="background:var(--bg-elevated); border-color:var(--border-hairline);" />
          <div style="display:flex; gap:6px;">
            <select class="brush-select" name="trackType" style="flex:1; max-width:none;">
              <option value="time">وقت (مربعات)</option>
              <option value="counter">عدّاد كمّي</option>
              <option value="binary">إنجاز يومي</option>
              <option value="project">مشروع</option>
            </select>
            <input class="brush-select" name="unitMin" type="number" min="5" max="120" value="15" title="دقائق المربع" style="width:62px; min-width:0;" />
          </div>
          <div style="display:flex; gap:6px;">
            <input class="brush-select" name="capacity" type="number" min="1" max="16" value="4" title="سعة المربعات اليومية" style="width:62px; min-width:0;" />
            <input type="color" name="actColor" value="#2F6FEB" title="لون النشاط" />
            <button class="btn btn-primary" type="submit" style="flex:1;">حفظ</button>
            <button class="btn" type="button" data-action="cancel-act">إلغاء</button>
          </div>
        </form>
      ` : '';

      const treeHtml = activeActivities.map((act) => {
        const isExp = expandedActs.has(act.id);
        const isSpotAct = spot.type === 'activity' && spot.id === act.id;
        const branches = act.branches || [];

        const branchesHtml = isExp ? `
          <div class="tree-branches">
            ${branches.map((br) => {
              const brExp = expandedBranches.has(br.id);
              const isSpotBr = spot.type === 'branch' && spot.id === br.id;
              const itemKey = act.id + '|' + br.id;
              return `
                <div>
                  <div class="tree-row ${isSpotBr ? 'active-spot' : ''}">
                    <button type="button" class="tree-mini-btn" data-toggle-branch="${esc(br.id)}" aria-label="توسيع">${brExp ? '▾' : '▸'}</button>
                    <span class="tree-row-label tree-sub-label" data-spot-type="branch" data-spot-id="${esc(br.id)}" data-act-id="${esc(act.id)}">${esc(br.name)}</span>
                    <button type="button" class="tree-mini-btn" data-open-item="${esc(itemKey)}" title="إضافة درس/عنصر">${icon('plus', 'sm')}</button>
                  </div>
                  ${addingItemFor === itemKey ? `
                    <form class="inline-add-form" data-form="add-item" data-act-id="${esc(act.id)}" data-branch-id="${esc(br.id)}" style="margin:4px 0;">
                      <input class="input-bare" name="itemName" type="text" placeholder="اسم الدرس/الخطوة..." required style="flex:1; background:var(--bg-elevated); border-color:var(--border-hairline);" />
                      <button class="btn btn-primary" type="submit" style="height:28px; padding:0 8px;">+</button>
                    </form>
                  ` : ''}
                  ${brExp && br.items && br.items.length > 0 ? `
                    <div class="tree-items">
                      ${br.items.map((it) => {
                        const isSpotIt = spot.type === 'item' && spot.id === it.id;
                        return `<div class="tree-row ${isSpotIt ? 'active-spot' : ''}" data-spot-type="item" data-spot-id="${esc(it.id)}" data-branch-id="${esc(br.id)}" data-act-id="${esc(act.id)}">
                          <span class="tree-row-label tree-sub-label">• ${esc(it.name)}</span>
                        </div>`;
                      }).join('')}
                    </div>
                  ` : ''}
                </div>
              `;
            }).join('')}
            ${addingBranchFor === act.id ? `
              <form class="inline-add-form" data-form="add-branch" data-act-id="${esc(act.id)}" style="margin:4px 0;">
                <input class="input-bare" name="branchName" type="text" placeholder="اسم الفصل/المرحلة..." required style="flex:1; background:var(--bg-elevated); border-color:var(--border-hairline);" />
                <button class="btn btn-primary" type="submit" style="height:28px; padding:0 8px;">+</button>
              </form>
            ` : `
              <button type="button" class="tree-row" data-open-branch="${esc(act.id)}" style="border:none; background:transparent; color:var(--text-muted); font-size:var(--fs-meta);">
                <span>+ إضافة فرع/فصل</span>
              </button>
            `}
          </div>
        ` : '';

        return `
          <div class="tree-activity">
            <div class="tree-row ${isSpotAct ? 'active-spot' : ''}">
              <button type="button" class="tree-mini-btn" data-toggle-act="${esc(act.id)}" aria-label="توسيع">${isExp ? '▾' : '▸'}</button>
              <span class="act-color-bar" style="background:${esc(act.color || '#2F6FEB')}"></span>
              <span class="tree-row-label" data-spot-type="activity" data-spot-id="${esc(act.id)}">${esc(act.name)}</span>
              <button type="button" class="tree-mini-btn" data-edit-act="${esc(act.id)}" title="إعدادات النشاط">${icon('settings', 'sm')}</button>
            </div>
            ${branchesHtml}
          </div>
        `;
      }).join('');

      treeHost.innerHTML = `
        <div class="tree-header">
          <span class="section-label">الأنشطة والفروع</span>
          <button type="button" class="icon-btn" data-action="toggle-add-act" title="إضافة نشاط" aria-label="إضافة نشاط">${icon('plus', 'sm')}</button>
        </div>

        ${addActForm}

        <div style="display:flex; flex-direction:column; gap:2px;">
          ${treeHtml || '<div class="muted sidebar-note">اضغط + لإضافة أول نشاط أو مشروع.</div>'}
        </div>
      `;

      bindEvents();
    }

    function bindEvents() {
      const addBtn = treeHost.querySelector('[data-action="toggle-add-act"]');
      if (addBtn) addBtn.addEventListener('click', () => { showAddActivity = !showAddActivity; render(); });

      const cancelAct = treeHost.querySelector('[data-action="cancel-act"]');
      if (cancelAct) cancelAct.addEventListener('click', () => { showAddActivity = false; render(); });

      const actForm = treeHost.querySelector('[data-form="add-activity"]');
      if (actForm) {
        actForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const name = actForm.actName.value.trim();
          if (!name) return;
          const act = store.addActivity({
            name,
            trackType: actForm.trackType.value,
            unitMin: Number(actForm.unitMin.value) || 15,
            dailyCapacity: Number(actForm.capacity.value) || 4,
            color: actForm.actColor.value || '#2F6FEB'
          });
          showAddActivity = false;
          expandedActs.add(act.id);
          store.setSession({ activeActivityId: act.id, activeBranchId: null, activeItemId: null }, 'brush');
        });
      }

      treeHost.querySelectorAll('[data-toggle-act]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const id = b.dataset.toggleAct;
          if (expandedActs.has(id)) expandedActs.delete(id); else expandedActs.add(id);
          render();
        });
      });

      treeHost.querySelectorAll('[data-toggle-branch]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const id = b.dataset.toggleBranch;
          if (expandedBranches.has(id)) expandedBranches.delete(id); else expandedBranches.add(id);
          render();
        });
      });

      treeHost.querySelectorAll('[data-open-branch]').forEach((b) => {
        b.addEventListener('click', () => { addingBranchFor = b.dataset.openBranch; render(); });
      });

      const brForm = treeHost.querySelector('[data-form="add-branch"]');
      if (brForm) {
        brForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const name = brForm.branchName.value.trim();
          if (!name) return;
          const br = store.addBranch(brForm.dataset.actId, name);
          addingBranchFor = null;
          if (br) expandedBranches.add(br.id);
        });
      }

      treeHost.querySelectorAll('[data-open-item]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          addingItemFor = b.dataset.openItem;
          render();
        });
      });

      const itForm = treeHost.querySelector('[data-form="add-item"]');
      if (itForm) {
        itForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const name = itForm.itemName.value.trim();
          if (!name) return;
          store.addItem(itForm.dataset.actId, itForm.dataset.branchId, name);
          expandedBranches.add(itForm.dataset.branchId);
          addingItemFor = null;
        });
      }

      // Hierarchical Spotlight Click Handlers
      treeHost.querySelectorAll('[data-spot-type]').forEach((el) => {
        el.addEventListener('click', () => {
          const type = el.dataset.spotType;
          const id = el.dataset.spotId;
          if (type === 'activity') {
            store.setSession({ activeActivityId: id, activeBranchId: null, activeItemId: null }, 'brush');
          } else if (type === 'branch') {
            store.setSession({ activeActivityId: el.dataset.actId, activeBranchId: id, activeItemId: null }, 'brush');
          } else if (type === 'item') {
            store.setSession({ activeActivityId: el.dataset.actId, activeBranchId: el.dataset.branchId, activeItemId: id }, 'brush');
          }
          store.toggleSpotlight(type, id);
        });
      });

      treeHost.querySelectorAll('[data-edit-act]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (sidePeek) sidePeek.openActivity(btn.dataset.editAct);
        });
      });
    }

    return { render, renderToday: () => { if (todayPanel) todayPanel.render(); } };
  }

  global.WorkOSSidebar = { createSidebar };
})(typeof window !== 'undefined' ? window : globalThis);
