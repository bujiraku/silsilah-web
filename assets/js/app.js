/**
 * Silsilah - Family Tree Web App
 * Data model:
 *   person = { id, name, gender: 'male'|'female'|'unknown', birth: '', note: '', parentIds: [], spouseIds: [], childIds: [] }
 * All relationships are stored bidirectionally.
 * Data is persisted to localStorage.
 */
(() => {
  'use strict';

  // -------------------- Constants --------------------
  const STORAGE_KEY = 'silsilah_data_v1';
  const APP_VERSION = 1;

  // -------------------- i18n helper --------------------
  const tr = (key, fallback, vars) => {
    let text = (window.I18N && typeof window.I18N.t === 'function') ? window.I18N.t(key, fallback) : (fallback || key);
    if (vars && typeof text === 'string') {
      Object.keys(vars).forEach(k => { text = text.replace(new RegExp('\\{' + k + '\\}', 'g'), String(vars[k])); });
    }
    return text;
  };
  function getLang(){ return (window.I18N && window.I18N.getLang) ? window.I18N.getLang() : 'id'; }

  // -------------------- State --------------------
  const DEFAULT_SETTINGS = {
    roleColors: {
      parent: '#6E7F74',
      spouse: '#9B6A66',
      sibling: '#6F7A74',
      child: '#7A6A5A'
    },
    compactMode: false,
    showNotes: true
  };

  let state = {
    version: APP_VERSION,
    treeName: 'Keluarga Saya',
    people: {}, // id -> person
    focusId: null,
    customRelations: [], // {id, fromId, toId, label, color}
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS))
  };

  // -------------------- DOM --------------------
  const $ = (id) => document.getElementById(id);

  const sidebar = $('sidebar');
  const sidebarScrim = $('sidebarScrim');
  const btnOpenSidebar = $('btnOpenSidebar');
  const btnCloseSidebar = $('btnCloseSidebar');
  const treeNameInput = $('treeNameInput');
  const topbarTitle = $('topbarTitle');
  const memberList = $('memberList');
  const memberCount = $('memberCount');
  const searchInput = $('searchInput');
  const btnAddRoot = $('btnAddRoot');
  const welcomeCard = $('welcomeCard');
  const btnDismissWelcome = $('btnDismissWelcome');
  const btnWelcomeStart = $('btnWelcomeStart');
  const btnWelcomeLater = $('btnWelcomeLater');
  const btnExportJson = $('btnExportJson');
  const btnImportJson = $('btnImportJson');
  const btnExportPdf = $('btnExportPdf');
  const importFileInput = $('importFileInput');
  const btnSetFocusRoot = $('btnSetFocusRoot');

  // Focus panel
  const focusAvatar = $('focusAvatar');
  const focusInitial = $('focusInitial');
  const focusName = $('focusName');
  const focusGenderBadge = $('focusGenderBadge');
  const focusMeta = $('focusMeta');
  const focusNoteWrap = $('focusNoteWrap');
  const focusNote = $('focusNote');
  const quickAddName = $('quickAddName');

  const btnEditPerson = $('btnEditPerson');
  const btnDeletePerson = $('btnDeletePerson');
  const btnAddParent = $('btnAddParent');
  const btnAddSpouse = $('btnAddSpouse');
  const btnAddChild = $('btnAddChild');
  const btnAddSibling = $('btnAddSibling');

  // Relation lists
  const listParents = $('listParents');
  const listSpouses = $('listSpouses');
  const listSiblings = $('listSiblings');
  const listChildren = $('listChildren');

  // Person modal
  const personModal = $('personModal');
  const personModalTitle = $('personModalTitle');
  const personModalKicker = $('personModalKicker');
  const personForm = $('personForm');
  const personIdInput = $('personId');
  const personRelationTypeInput = $('personRelationType');
  const personRelationAnchorInput = $('personRelationAnchor');
  const personNameInput = $('personName');
  const personBirthInput = $('personBirth');
  const personOrderInput = $('personOrder');
  const personNoteInput = $('personNote');
  const personFormError = $('personFormError');
  const btnClosePersonModal = $('btnClosePersonModal');
  const btnCancelPersonModal = $('btnCancelPersonModal');

  // Confirm modal
  const confirmModal = $('confirmModal');
  const confirmModalTitle = $('confirmModalTitle');
  const confirmMessage = $('confirmMessage');
  const btnCloseConfirmModal = $('btnCloseConfirmModal');
  const btnCancelConfirm = $('btnCancelConfirm');
  const btnOkConfirm = $('btnOkConfirm');

  // About modal
  const aboutModal = $('aboutModal');
  const btnAbout = $('btnAbout');
  const btnCloseAboutModal = $('btnCloseAboutModal');
  const btnCloseAboutOk = $('btnCloseAboutOk');

  // Settings modal
  const settingsModal = $('settingsModal');
  const btnSettings = $('btnSettings');
  const btnCloseSettings = $('btnCloseSettings');
  const btnDoneSettings = $('btnDoneSettings');
  const btnResetSettings = $('btnResetSettings');
  const settingColorParent = $('settingColorParent');
  const settingColorSpouse = $('settingColorSpouse');
  const settingColorSibling = $('settingColorSibling');
  const settingColorChild = $('settingColorChild');
  const settingCompactMode = $('settingCompactMode');
  const settingShowNotes = $('settingShowNotes');

  // Custom relation modal
  const customRelModal = $('customRelModal');
  const customRelForm = $('customRelForm');
  const customRelId = $('customRelId');
  const customRelFrom = $('customRelFrom');
  const customRelTo = $('customRelTo');
  const customRelLabel = $('customRelLabel');
  const customRelColor = $('customRelColor');
  const customRelError = $('customRelError');
  const btnAddCustomRel = $('btnAddCustomRel');
  const btnCloseCustomRelModal = $('btnCloseCustomRelModal');
  const btnCancelCustomRel = $('btnCancelCustomRel');
  const listCustom = $('listCustom');

  // Toast
  const toastWrap = $('toastWrap');

  let confirmAction = null;
  // -------------------- Utilities --------------------
  function uid() {
    return 'p_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeName(name) {
    return String(name || '').trim().replace(/\s+/g, ' ');
  }

  function getInitial(name) {
    const n = normalizeName(name);
    if (!n) return '?';
    // Use first letter of first word
    return n.charAt(0).toUpperCase();
  }

  function genderLabel(gender) {
    if (gender === 'male') return tr('form.genderMale','Laki-laki');
    if (gender === 'female') return tr('form.genderFemale','Perempuan');
    return '';
  }

  function genderShort(gender) {
    if (gender === 'male') return 'L';
    if (gender === 'female') return 'P';
    return '';
  }

  function personById(id) {
    return id ? state.people[id] || null : null;
  }

  function allPeople() {
    return Object.values(state.people);
  }

  function getFocusPerson() {
    return personById(state.focusId);
  }

  function ensureFocus() {
    if (state.focusId && state.people[state.focusId]) return;
    const people = allPeople();
    if (people.length > 0) {
      // Pick the "root-ish" person: someone with no parents, else first
      const root = people.find(p => (p.parentIds || []).length === 0) || people[0];
      state.focusId = root.id;
    } else {
      state.focusId = null;
    }
  }

  function sortPeople(list) {
    return list.slice().sort((a, b) => {
      const oa = parseInt(a.order, 10);
      const ob = parseInt(b.order, 10);
      const ha = Number.isFinite(oa) && oa > 0;
      const hb = Number.isFinite(ob) && ob > 0;
      if (ha && hb && oa !== ob) return oa - ob;
      if (ha !== hb) return ha ? -1 : 1;

      const ba = parseBirthYear(a.birth);
      const bb = parseBirthYear(b.birth);
      if (ba !== null && bb !== null && ba !== bb) return ba - bb;
      if ((ba !== null) !== (bb !== null)) return ba !== null ? -1 : 1;

      const na = normalizeName(a.name).toLowerCase();
      const nb = normalizeName(b.name).toLowerCase();
      if (na < nb) return -1;
      if (na > nb) return 1;
      return 0;
    });
  }

  function parseBirthYear(value) {
    const m = String(value || '').match(/(19|20)d{2}/);
    if (!m) return null;
    const n = parseInt(m[0], 10);
    return Number.isFinite(n) ? n : null;
  }

  function showToast(message, type) {
    const el = document.createElement('div');
    el.className = 'toast' + (type === 'error' ? ' is-error' : '');
    el.textContent = message;
    toastWrap.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 3000);
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function safeFileName(name) {
    return String(name || 'silsilah')
      .trim()
      .replace(/[\\/:*?"<>|]+/g, '-')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'silsilah';
  }

  function formatDateShort(date) {
    const d = date instanceof Date ? date : new Date(date);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  // -------------------- Persistence --------------------
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !parsed.people) return false;
      state = {
        version: APP_VERSION,
        treeName: typeof parsed.treeName === 'string' && parsed.treeName.trim() ? parsed.treeName : 'Keluarga Saya',
        people: sanitizePeople(parsed.people),
        focusId: typeof parsed.focusId === 'string' ? parsed.focusId : null,
        customRelations: sanitizeCustomRelations(parsed.customRelations),
        settings: sanitizeSettings(parsed.settings)
      };
      // drop custom relations pointing to missing people
      state.customRelations = state.customRelations.filter(r => state.people[r.fromId] && state.people[r.toId]);
      ensureFocus();
      return true;
    } catch (e) {
      console.warn('Gagal memuat data:', e);
      return false;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Gagal menyimpan data:', e);
      showToast('Gagal menyimpan ke penyimpanan lokal.', 'error');
    }
  }

  function sanitizePeople(peopleObj) {
    const out = {};
    if (!peopleObj || typeof peopleObj !== 'object') return out;

    for (const [id, p] of Object.entries(peopleObj)) {
      if (!p || typeof p !== 'object') continue;
      const pid = typeof p.id === 'string' ? p.id : id;
      out[pid] = {
        id: pid,
        name: normalizeName(p.name || 'Tanpa Nama') || 'Tanpa Nama',
        gender: (p.gender === 'male' || p.gender === 'female') ? p.gender : 'unknown',
        birth: typeof p.birth === 'string' ? p.birth.trim().slice(0, 20) : '',
        order: normalizeOrder(p.order ?? p.birthOrder ?? p.childOrder ?? ''),
        note: typeof p.note === 'string' ? p.note.trim().slice(0, 500) : '',
        parentIds: Array.isArray(p.parentIds) ? p.parentIds.filter(x => typeof x === 'string') : [],
        spouseIds: Array.isArray(p.spouseIds) ? p.spouseIds.filter(x => typeof x === 'string') : [],
        childIds: Array.isArray(p.childIds) ? p.childIds.filter(x => typeof x === 'string') : []
      };
    }

    // Clean dangling references
    for (const p of Object.values(out)) {
      p.parentIds = unique(p.parentIds.filter(id => out[id] && id !== p.id));
      p.spouseIds = unique(p.spouseIds.filter(id => out[id] && id !== p.id));
      p.childIds = unique(p.childIds.filter(id => out[id] && id !== p.id));
    }

    // Ensure bidirectional consistency (best effort)
    for (const p of Object.values(out)) {
      for (const parentId of p.parentIds) {
        const parent = out[parentId];
        if (parent && !parent.childIds.includes(p.id)) parent.childIds.push(p.id);
      }
      for (const childId of p.childIds) {
        const child = out[childId];
        if (child && !child.parentIds.includes(p.id)) child.parentIds.push(p.id);
      }
      for (const spouseId of p.spouseIds) {
        const spouse = out[spouseId];
        if (spouse && !spouse.spouseIds.includes(p.id)) spouse.spouseIds.push(p.id);
      }
    }

    // Deduplicate again
    for (const p of Object.values(out)) {
      p.parentIds = unique(p.parentIds);
      p.spouseIds = unique(p.spouseIds);
      p.childIds = unique(p.childIds);
    }

    return out;
  }

  function unique(arr) {
    return Array.from(new Set(arr));
  }

  function sanitizeCustomRelations(list) {
    if (!Array.isArray(list)) return [];
    const out = [];
    const seen = new Set();
    for (const r of list) {
      if (!r || typeof r !== 'object') continue;
      const fromId = typeof r.fromId === 'string' ? r.fromId : '';
      const toId = typeof r.toId === 'string' ? r.toId : '';
      const label = normalizeName(r.label || '').slice(0, 60);
      const color = sanitizeColor(r.color);
      if (!fromId || !toId || fromId === toId || !label) continue;
      const id = typeof r.id === 'string' ? r.id : uid();
      const key = id;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ id, fromId, toId, label, color });
    }
    return out;
  }

  function sanitizeColor(color) {
    const v = String(color || '').trim();
    if (/^#[0-9a-fA-F]{6}$/.test(v)) return v.toUpperCase();
    // allow a small named palette
    const allowed = ['#6B8F7A','#B07C5A','#7A86B0','#B06A7A','#8A7A5A','#5A8AA0','#A06A9A'];
    const up = v.toUpperCase();
    return allowed.includes(up) ? up : '#B07C5A';
  }

  function sanitizeSettings(raw) {
    const d = DEFAULT_SETTINGS;
    const s = raw && typeof raw === 'object' ? raw : {};
    const rc = s.roleColors && typeof s.roleColors === 'object' ? s.roleColors : {};
    const pick = (v, fallback) => {
      const t = String(v || '').trim();
      return /^#[0-9a-fA-F]{6}$/.test(t) ? t.toUpperCase() : fallback;
    };
    return {
      roleColors: {
        parent: pick(rc.parent, d.roleColors.parent),
        spouse: pick(rc.spouse, d.roleColors.spouse),
        sibling: pick(rc.sibling, d.roleColors.sibling),
        child: pick(rc.child, d.roleColors.child)
      },
      compactMode: !!s.compactMode,
      showNotes: s.showNotes !== false
    };
  }

  function hexToRgb(hex) {
    const m = String(hex || '').trim().match(/^#?([0-9a-fA-F]{6})$/);
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  function mix(a, b, t) { return Math.round(a + (b - a) * t); }
  function rgba(hex, alpha) {
    const rgb = hexToRgb(hex); if (!rgb) return '';
    return 'rgba(' + rgb.r + ',' + rgb.g + ',' + rgb.b + ',' + alpha + ')';
  }
  function tint(hex, amount) {
    const rgb = hexToRgb(hex); if (!rgb) return hex;
    return '#' + [mix(rgb.r,255,amount), mix(rgb.g,255,amount), mix(rgb.b,255,amount)].map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();
  }
  function shade(hex, amount) {
    const rgb = hexToRgb(hex); if (!rgb) return hex;
    return '#' + [mix(rgb.r,0,amount), mix(rgb.g,0,amount), mix(rgb.b,0,amount)].map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();
  }

  function applySettings() {
    const s = state.settings || sanitizeSettings(null);
    const root = document.documentElement.style;
    const roles = ['parent','spouse','sibling','child'];
    roles.forEach(role => {
      const base = s.roleColors[role] || DEFAULT_SETTINGS.roleColors[role];
      root.setProperty('--role-' + role + '-text', shade(base, 0.15));
      root.setProperty('--role-' + role + '-bg', tint(base, 0.90));
      root.setProperty('--role-' + role + '-border', tint(base, 0.75));
      root.setProperty('--role-' + role + '-soft', tint(base, 0.94));
    });
    document.body.classList.toggle('compact-mode', !!s.compactMode);
    document.body.classList.toggle('hide-notes', !s.showNotes);
  }
  // -------------------- Relationship helpers --------------------
  function linkParentChild(parentId, childId) {
    const parent = personById(parentId);
    const child = personById(childId);
    if (!parent || !child || parentId === childId) return;
    if (!parent.childIds.includes(childId)) parent.childIds.push(childId);
    if (!child.parentIds.includes(parentId)) child.parentIds.push(parentId);
  }

  function unlinkParentChild(parentId, childId) {
    const parent = personById(parentId);
    const child = personById(childId);
    if (parent) parent.childIds = parent.childIds.filter(id => id !== childId);
    if (child) child.parentIds = child.parentIds.filter(id => id !== parentId);
  }

  function linkSpouses(aId, bId) {
    const a = personById(aId);
    const b = personById(bId);
    if (!a || !b || aId === bId) return;
    if (!a.spouseIds.includes(bId)) a.spouseIds.push(bId);
    if (!b.spouseIds.includes(aId)) b.spouseIds.push(aId);
  }

  function unlinkSpouses(aId, bId) {
    const a = personById(aId);
    const b = personById(bId);
    if (a) a.spouseIds = a.spouseIds.filter(id => id !== bId);
    if (b) b.spouseIds = b.spouseIds.filter(id => id !== aId);
  }

  function getParents(person) {
    if (!person) return [];
    return sortPeople(person.parentIds.map(personById).filter(Boolean));
  }

  function getChildren(person) {
    if (!person) return [];
    return sortPeople(person.childIds.map(personById).filter(Boolean));
  }

  function getSpouses(person) {
    if (!person) return [];
    return sortPeople(person.spouseIds.map(personById).filter(Boolean));
  }

  function getSiblings(person) {
    if (!person) return [];
    const sibIds = new Set();
    for (const pid of person.parentIds) {
      const parent = personById(pid);
      if (!parent) continue;
      for (const cid of parent.childIds) {
        if (cid !== person.id) sibIds.add(cid);
      }
    }
    return sortPeople(Array.from(sibIds).map(personById).filter(Boolean));
  }

  function getChildrenWithOtherParent(focus, otherParent) {
    if (!focus || !otherParent) return [];
    return getChildren(focus).filter(c => (c.parentIds || []).includes(otherParent.id));
  }

  function countRelations(person) {
    if (!person) return 0;
    const sibs = getSiblings(person);
    return (person.parentIds?.length || 0) + (person.spouseIds?.length || 0) + (person.childIds?.length || 0) + sibs.length;
  }
  // -------------------- Dynamic role labels --------------------
  function parentRoleLabel(parent, child) {
    if (!parent) return 'Orang tua';
    if (parent.gender === 'male') return 'Ayah';
    if (parent.gender === 'female') return 'Ibu';
    return 'Orang tua';
  }

  function childRoleLabel(child, parent) {
    if (!child) return 'Anak';
    if (child.gender === 'male') return 'Putra';
    if (child.gender === 'female') return 'Putri';
    return 'Anak';
  }

  function spouseRoleLabel(spouse, focus) {
    if (!spouse) return 'Pasangan';
    if (spouse.gender === 'male') return 'Suami';
    if (spouse.gender === 'female') return 'Istri';
    return 'Pasangan';
  }

  function siblingRoleLabel(sibling, focus) {
    if (!sibling) return 'Saudara';
    if (sibling.gender === 'male') return 'Saudara laki-laki';
    if (sibling.gender === 'female') return 'Saudara perempuan';
    return 'Saudara';
  }

  function relationContextLine(person) {
    const bits = [];
    if (person.order) bits.push('Urutan ' + person.order);
    if (person.birth) bits.push('Lahir ' + person.birth);
    const g = genderShort(person.gender);
    if (g) bits.push(g);
    return bits.join(' · ');
  }

  function personMetaSummary(person) {
    const parts = [];
    const g = genderLabel(person.gender);
    if (g) parts.push(g);
    if (person.birth) parts.push(tr('meta.birthYear','Lahir {year}', {year: person.birth}));
    const relCount = countRelations(person);
    if (relCount > 0) parts.push(tr('meta.relationCount','{count} relasi tercatat', {count: relCount}));
    const customCount = getCustomRelationsForPerson(person.id).length;
    if (customCount > 0) parts.push(tr('meta.customCount','{count} relasi khusus', {count: customCount}));
    return parts.join(' · ');
  }

  function getCustomRelationsForPerson(personId) {
    if (!personId) return [];
    return (state.customRelations || []).filter(r => r.fromId === personId || r.toId === personId);
  }

  function getCustomRelationsForFocus() {
    const focus = getFocusPerson();
    if (!focus) return [];
    return getCustomRelationsForPerson(focus.id).map(r => {
      const otherId = r.fromId === focus.id ? r.toId : r.fromId;
      const other = personById(otherId);
      const direction = r.fromId === focus.id ? 'ke' : 'dari';
      return { ...r, other, otherId, direction };
    }).filter(r => r.other);
  }
  // -------------------- Rendering --------------------
  function render() {
    ensureFocus();
    applySettings();
    renderTopbar();
    renderMemberList();
    renderFocus();
    renderTreeMap();
    renderRelations();
    syncTreeNameInput();
    maybeShowWelcome();
  }

  function syncTreeNameInput() {
    if (document.activeElement !== treeNameInput) {
      treeNameInput.value = state.treeName;
    }
  }

  function renderTopbar() {
    const fallback = tr('sidebar.defaultTreeName', 'Keluarga Saya');
    topbarTitle.textContent = state.treeName || fallback;
    const appName = tr('app.name', 'Silsilah');
    document.title = (state.treeName ? state.treeName + ' — ' + appName : appName + ' — ' + tr('app.tagline', 'Pencatat Silsilah Keluarga'));
  }

  function renderMemberList() {
    const people = sortPeople(allPeople());
    memberCount.textContent = String(people.length);

    const q = normalizeName(searchInput.value).toLowerCase();
    const filtered = q
      ? people.filter(p => p.name.toLowerCase().includes(q) || (p.note || '').toLowerCase().includes(q) || (p.birth || '').toLowerCase().includes(q))
      : people;

    if (people.length === 0) {
      memberList.innerHTML = '<div class="member-empty">' + escapeHtml(tr('empty.noMembersAdd', 'Belum ada anggota. Mulai dengan menambahkan orang pertama.')) + '</div>';
      return;
    }

    if (filtered.length === 0) {
      memberList.innerHTML = '<div class="member-empty">' + escapeHtml(tr('empty.noMatch', 'Tidak ada nama yang cocok dengan pencarian.')) + '</div>';
      return;
    }

    memberList.innerHTML = filtered.map(p => {
      const active = p.id === state.focusId ? ' is-active' : '';
      const meta = personMetaSummary(p) || tr('meta.noDetail','Belum ada detail');
      return '' +
        '<button type="button" class="member-item' + active + '" data-focus-id="' + escapeHtml(p.id) + '" title="' + escapeHtml(tr('sidebar.focusTo', 'Fokus ke')) + ' ' + escapeHtml(p.name) + '">' +
          '<span class="member-avatar" aria-hidden="true">' + escapeHtml(getInitial(p.name)) + '</span>' +
          '<span class="member-info">' +
            '<span class="member-name">' + escapeHtml(p.name) + '</span>' +
            '<span class="member-meta">' + escapeHtml(meta) + '</span>' +
          '</span>' +
        '</button>';
    }).join('');
  }
  function renderFocus() {
    const person = getFocusPerson();
    const hasPerson = !!person;

    // Toggle action availability
    btnEditPerson.disabled = !hasPerson;
    btnDeletePerson.disabled = !hasPerson;
    btnAddParent.disabled = !hasPerson;
    btnAddSpouse.disabled = !hasPerson;
    btnAddChild.disabled = !hasPerson;
    btnAddSibling.disabled = !hasPerson;

    // Also inline buttons (data-add) rely on focus
    document.querySelectorAll('[data-add]').forEach(btn => {
      btn.disabled = !hasPerson;
      btn.style.opacity = hasPerson ? '' : '0.55';
      btn.style.pointerEvents = hasPerson ? '' : 'none';
    });

    if (!person) {
      focusAvatar.className = 'focus-avatar is-unknown';
      focusInitial.textContent = '?';
      focusName.textContent = tr('focus.emptyTitle','Belum ada anggota');
      focusGenderBadge.textContent = '';
      focusGenderBadge.className = 'focus-badge';
      focusMeta.textContent = tr('focus.emptyBody','Tambahkan anggota keluarga untuk memulai.');
      focusNoteWrap.classList.add('is-empty');
      focusNote.textContent = '';
      quickAddName.textContent = tr('focus.thisPerson','orang ini');
      return;
    }

    focusAvatar.className = 'focus-avatar is-' + (person.gender || 'unknown');
    focusInitial.textContent = getInitial(person.name);
    focusName.textContent = person.name;

    const gLabel = genderLabel(person.gender);
    focusGenderBadge.textContent = gLabel;
    focusGenderBadge.className = 'focus-badge' + (person.gender === 'male' ? ' is-male' : person.gender === 'female' ? ' is-female' : '');

    const metaParts = [];
    if (person.birth) metaParts.push(tr('meta.birthYearLong','Lahir tahun {year}', {year: person.birth}));
    const summary = personMetaSummary(person);
    if (summary) metaParts.push(summary);
    focusMeta.textContent = metaParts.length ? metaParts.join(' · ') : tr('focus.noExtraDetail','Belum ada detail tambahan. Anda bisa menambah catatan atau relasi keluarga.');

    if (person.note) {
      focusNoteWrap.classList.remove('is-empty');
      focusNote.textContent = person.note;
    } else {
      focusNoteWrap.classList.add('is-empty');
      focusNote.textContent = '';
    }

    quickAddName.textContent = person.name;
  }
  function renderRelations() {
    const focus = getFocusPerson();

    if (!focus) {
      listParents.innerHTML = emptyRelationHTML(tr('empty.noParentsShort','Belum ada orang tua.'));
      listSpouses.innerHTML = emptyRelationHTML(tr('empty.noSpousesShort','Belum ada pasangan.'));
      listSiblings.innerHTML = emptyRelationHTML(tr('empty.noSiblingsShort','Belum ada saudara.'));
      listChildren.innerHTML = emptyRelationHTML(tr('empty.noChildrenShort','Belum ada anak.'));
      listCustom.innerHTML = emptyRelationHTML(tr('empty.noCustomRelations','Belum ada relasi khusus.'));
      return;
    }

    // Parents
    const parents = getParents(focus);
    listParents.innerHTML = parents.length
      ? parents.map(p => personCardHTML(p, parentRoleLabel(p, focus), 'is-parent')).join('')
      : emptyRelationHTML(tr('empty.noParents', 'Belum ada orang tua yang dicatat.'));

    // Spouses
    const spouses = getSpouses(focus);
    listSpouses.innerHTML = spouses.length
      ? spouses.map(p => {
          const sharedChildren = getChildrenWithOtherParent(focus, p);
          const noteExtra = sharedChildren.length > 0
            ? tr('relations.sharedChildrenCount', '{count} anak bersama: {names}', {count: sharedChildren.length, names: sharedChildren.map(c => c.name).join(', ')})
            : '';
          return personCardHTML(p, spouseRoleLabel(p, focus), 'is-spouse', noteExtra);
        }).join('')
      : emptyRelationHTML(tr('empty.noSpouses', 'Belum ada pasangan yang dicatat.'));

    // Siblings
    const siblings = getSiblings(focus);
    listSiblings.innerHTML = siblings.length
      ? siblings.map(p => personCardHTML(p, siblingRoleLabel(p, focus), 'is-sibling')).join('')
      : emptyRelationHTML(tr('empty.noSiblings', 'Belum ada saudara yang dicatat.'));

    // Children
    const children = getChildren(focus);
    listChildren.innerHTML = children.length
      ? children.map(p => {
          // Show other parent if any
          const otherParents = (p.parentIds || []).filter(id => id !== focus.id).map(personById).filter(Boolean);
          const extra = otherParents.length ? (tr('relations.otherParent', 'Orang tua lain: {names}', {names: otherParents.map(x => x.name).join(', ')})) : '';
          return personCardHTML(p, childRoleLabel(p, focus), 'is-child', extra);
        }).join('')
      : emptyRelationHTML(tr('empty.noChildren', 'Belum ada anak yang dicatat.'));

    // Custom relations
    const customs = getCustomRelationsForFocus();
    listCustom.innerHTML = customs.length
      ? customs.map(r => customRelCardHTML(r, focus)).join('')
      : emptyRelationHTML(tr('empty.noCustomRelationsHint', 'Belum ada relasi khusus. Gunakan ini untuk hubungan seperti "dibesarkan oleh", "wali", atau "tinggal bersama".'));
  }

  function emptyRelationHTML(message) {
    return '<div class="relation-empty">' + escapeHtml(message) + '</div>';
  }

  function personCardHTML(person, roleLabel, roleClass, extraLine) {
    const avatarClass = 'person-avatar is-' + (person.gender || 'unknown');
    const meta = relationContextLine(person);
    const noteSnippet = person.note ? escapeHtml(person.note) : '';
    const extra = extraLine ? escapeHtml(extraLine) : '';
    const safeName = escapeHtml(person.name);
    const safeId = escapeHtml(person.id);

    return '' +
      '<div class="person-card" data-person-id="' + safeId + '">' +
        '<button type="button" class="person-card-main" data-focus-id="' + safeId + '" title="' + escapeHtml(tr('common.viewPerson', 'Lihat')) + ' ' + safeName + '">' +
          '<span class="' + avatarClass + '" aria-hidden="true">' + escapeHtml(getInitial(person.name)) + '</span>' +
          '<span class="person-card-body">' +
            '<span class="person-card-top">' +
              '<span class="person-name">' + safeName + '</span>' +
              '<span class="person-role ' + escapeHtml(roleClass || '') + '">' + escapeHtml(roleLabel) + '</span>' +
            '</span>' +
            (meta ? '<span class="person-meta">' + escapeHtml(meta) + '</span>' : '<span class="person-meta">' + escapeHtml(tr('common.tapToView', 'Ketuk untuk melihat detail')) + '</span>') +
            (extra ? '<span class="person-note-snippet">' + extra + '</span>' : (noteSnippet ? '<span class="person-note-snippet">' + noteSnippet + '</span>' : '')) +
          '</span>' +
        '</button>' +
        '<div class="card-actions" aria-label="' + escapeHtml(tr('common.actionsFor', 'Aksi untuk')) + ' ' + safeName + '">' +
          '<button type="button" class="card-action-btn" data-edit-id="' + safeId + '" aria-label="' + escapeHtml(tr('focus.edit', 'Ubah')) + ' ' + safeName + '" title="' + escapeHtml(tr('focus.edit', 'Ubah')) + '">' + iconEdit() + '</button>' +
          '<button type="button" class="card-action-btn card-action-btn-danger" data-delete-id="' + safeId + '" aria-label="' + escapeHtml(tr('focus.delete', 'Hapus')) + ' ' + safeName + '" title="' + escapeHtml(tr('focus.delete', 'Hapus')) + '">' + iconTrash() + '</button>' +
        '</div>' +
      '</div>';
  }

  function iconEdit() {
    return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 20H20" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M15.5 4.5L19 8L9 18H5.5V14.5L15.5 4.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  }
  function iconTrash() {
    return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 7L7 20H17L18 7" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M9 7V5H15V7" stroke="currentColor" stroke-width="1.5"/><path d="M4 7H20" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  }

  function customRelCardHTML(rel, focus) {
    const other = rel.other;
    const safeName = escapeHtml(other.name);
    const safeId = escapeHtml(other.id);
    const color = sanitizeColor(rel.color);
    const dirText = rel.direction === 'ke' ? tr('custom.dirTo', 'ke') : tr('custom.dirFrom', 'dari');
    const label = escapeHtml(rel.label || tr('relations.custom', 'Relasi khusus'));
    const meta = relationContextLine(other);
    return '' +
      '<div class="person-card custom-rel-card" data-person-id="' + safeId + '">' +
        '<button type="button" class="person-card-main" data-focus-id="' + safeId + '" title="' + escapeHtml(tr('common.viewPerson', 'Lihat')) + ' ' + safeName + '">' +
          '<span class="person-avatar is-' + (other.gender || 'unknown') + '" aria-hidden="true">' + escapeHtml(getInitial(other.name)) + '</span>' +
          '<span class="person-card-body">' +
            '<span class="person-card-top">' +
              '<span class="person-name">' + safeName + '</span>' +
              '<span class="custom-rel-pill" style="--rel-color:' + color + '"><span class="custom-rel-dot" aria-hidden="true"></span>' + label + '</span>' +
            '</span>' +
            '<span class="person-meta">' + escapeHtml((focus.name || 'Fokus') + ' ' + dirText + ' ' + (other.name || '')) + (meta ? ' · ' + escapeHtml(meta) : '') + '</span>' +
          '</span>' +
        '</button>' +
        '<div class="card-actions" aria-label="Aksi relasi khusus">' +
          '<button type="button" class="card-action-btn" data-edit-custom-rel="' + escapeHtml(rel.id) + '" aria-label="Ubah relasi khusus" title="Ubah relasi">' + iconEdit() + '</button>' +
          '<button type="button" class="card-action-btn card-action-btn-danger" data-delete-custom-rel="' + escapeHtml(rel.id) + '" aria-label="Hapus relasi khusus" title="Hapus relasi">' + iconTrash() + '</button>' +
        '</div>' +
      '</div>';
  }
  // -------------------- Actions --------------------
  function setFocus(personId) {
    if (!personId || !state.people[personId]) return;
    state.focusId = personId;
    saveState();
    render();
    closeSidebar();
    // Scroll main to top on focus change for mobile comfort
    const main = $('main');
    if (main && window.innerWidth <= 960) {
      main.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }

  function normalizeOrder(value) {
    const n = parseInt(String(value ?? '').trim(), 10);
    if (!Number.isFinite(n) || n < 1) return '';
    return String(Math.min(n, 99));
  }

  function addPerson(data) {
    const id = uid();
    const person = {
      id: id,
      name: normalizeName(data.name),
      gender: (data.gender === 'male' || data.gender === 'female') ? data.gender : 'unknown',
      birth: String(data.birth || '').trim().slice(0, 20),
      order: normalizeOrder(data.order),
      note: String(data.note || '').trim().slice(0, 500),
      parentIds: [],
      spouseIds: [],
      childIds: []
    };
    state.people[id] = person;
    return person;
  }

  function updatePerson(id, data) {
    const person = personById(id);
    if (!person) return null;
    person.name = normalizeName(data.name);
    person.gender = (data.gender === 'male' || data.gender === 'female') ? data.gender : 'unknown';
    person.birth = String(data.birth || '').trim().slice(0, 20);
    person.order = normalizeOrder(data.order);
    person.note = String(data.note || '').trim().slice(0, 500);
    return person;
  }

  function deletePerson(id) {
    const person = personById(id);
    if (!person) return;

    // Unlink from all relations
    for (const parentId of person.parentIds.slice()) unlinkParentChild(parentId, id);
    for (const childId of person.childIds.slice()) unlinkParentChild(id, childId);
    for (const spouseId of person.spouseIds.slice()) unlinkSpouses(id, spouseId);

    // Remove custom relations involving this person
    state.customRelations = (state.customRelations || []).filter(r => r.fromId !== id && r.toId !== id);

    delete state.people[id];

    if (state.focusId === id) {
      state.focusId = null;
      ensureFocus();
    }
  }

  function createAndLink({ name, gender, birth, order, note, relationType, anchorId }) {
    const anchor = personById(anchorId);
    const person = addPerson({ name, gender, birth, order, note });

    if (anchor) {
      if (relationType === 'parent') {
        // New person is a parent of anchor
        linkParentChild(person.id, anchor.id);
      } else if (relationType === 'child') {
        // New person is a child of anchor
        linkParentChild(anchor.id, person.id);
        // If anchor has exactly 1 spouse, offer? (no, keep simple and explicit) - skip auto-link
      } else if (relationType === 'spouse') {
        linkSpouses(anchor.id, person.id);
      } else if (relationType === 'sibling') {
        // New person shares same parents as anchor
        for (const pid of anchor.parentIds) {
          linkParentChild(pid, person.id);
        }
        // If anchor has no parents, create a sibling by creating no shared parent link.
        // That would be confusing, so we just create the person and note in toast if needed.
      }
    }

    // Set focus to the newly created person when it was created as a fresh root or to help user continue
    if (!anchor) {
      state.focusId = person.id;
    } else {
      // Keep focus on anchor, but it's often useful to see the new person.
      // We'll keep anchor focused for context, but show a toast.
      state.focusId = anchor.id;
    }

    return person;
  }
  // -------------------- Person Modal --------------------
  function openPersonModal({ mode, personId, relationType, anchorId }) {
    personForm.reset();
    personFormError.textContent = '';
    personFormError.classList.remove('show');

    personIdInput.value = personId || '';
    personRelationTypeInput.value = relationType || '';
    personRelationAnchorInput.value = anchorId || '';

    const anchor = personById(anchorId);
    const person = personById(personId);

    if (mode === 'edit' && person) {
      personModalKicker.textContent = tr('modal.editKicker', 'Ubah data');
      personModalTitle.textContent = tr('modal.editMember', 'Ubah anggota');
      personNameInput.value = person.name;
      personBirthInput.value = person.birth || '';
      personOrderInput.value = person.order || '';
      personNoteInput.value = person.note || '';
      setGenderValue(person.gender || 'unknown');
      $('btnSavePerson').textContent = tr('modal.saveChanges', 'Simpan perubahan');
    } else {
      personModalKicker.textContent = tr('modal.member', 'Anggota keluarga');
      personModalTitle.textContent = addModalTitle(relationType, anchor);
      personNameInput.value = '';
      personBirthInput.value = '';
      personOrderInput.value = '';
      personNoteInput.value = '';
      // Default gender guess based on relation type
      const defaultGender = defaultGenderForRelation(relationType);
      setGenderValue(defaultGender);
      $('btnSavePerson').textContent = tr('modal.save', 'Simpan');
    }

    openModal(personModal);
    refreshLinkExistingUI();
    refreshExtraParentUI();
    // Focus name input after animation
    setTimeout(() => personNameInput.focus(), 60);
  }

  function addModalTitle(relationType, anchor) {
    const name = anchor ? anchor.name : '';
    switch (relationType) {
      case 'parent': return name ? tr('modal.addParentFor', 'Tambah orang tua untuk {name}', {name}) : tr('modal.addParent', 'Tambah orang tua');
      case 'spouse': return name ? tr('modal.addSpouseFor', 'Tambah pasangan untuk {name}', {name}) : tr('modal.addSpouse', 'Tambah pasangan');
      case 'child':  return name ? tr('modal.addChildFor', 'Tambah anak untuk {name}', {name}) : tr('modal.addChild', 'Tambah anak');
      case 'sibling': return name ? tr('modal.addSiblingFor', 'Tambah saudara untuk {name}', {name}) : tr('modal.addSibling', 'Tambah saudara');
      default: return tr('modal.addMember', 'Tambah anggota keluarga');
    }
  }

  function defaultGenderForRelation(relationType) {
    // No assumption; leave unknown. (Could guess but better not.)
    return 'unknown';
  }

  function setGenderValue(value) {
    const radios = personForm.querySelectorAll('input[name="personGender"]');
    let matched = false;
    radios.forEach(r => {
      r.checked = (r.value === value);
      if (r.checked) matched = true;
    });
    if (!matched) {
      radios.forEach(r => { if (r.value === 'unknown') r.checked = true; });
    }
  }

  function getGenderValue() {
    const checked = personForm.querySelector('input[name="personGender"]:checked');
    return checked ? checked.value : 'unknown';
  }

  function closePersonModal() {
    closeModal(personModal);
    personFormError.textContent = '';
    personFormError.classList.remove('show');
  }

  function showFormError(message) {
    personFormError.textContent = message;
    personFormError.classList.add('show');
  }
  // -------------------- Link existing person --------------------
  function getLinkableCandidates(relationType, anchorId) {
    const anchor = personById(anchorId);
    if (!anchor || !relationType) return [];

    return sortPeople(allPeople().filter(p => {
      if (p.id === anchor.id) return false;
      if (relationType === 'parent') {
        // can't already be a parent
        if (anchor.parentIds.includes(p.id)) return false;
        // avoid cycles: p cannot be a descendant of anchor
        if (isDescendant(p.id, anchor.id)) return false;
        return true;
      }
      if (relationType === 'child') {
        if (anchor.childIds.includes(p.id)) return false;
        // avoid cycles: p cannot be an ancestor of anchor
        if (isAncestor(p.id, anchor.id)) return false;
        return true;
      }
      if (relationType === 'spouse') {
        if (anchor.spouseIds.includes(p.id)) return false;
        return true;
      }
      if (relationType === 'sibling') {
        if (anchor.parentIds.length === 0) return false; // need shared parent context; handled separately
        // candidate is linkable if they are not already a sibling (i.e. don't already share a parent with anchor?) 
        // Actually for sibling, linking means "make this existing person also a child of anchor's parents".
        // So candidate should not already be anchor and not already share all same parent links in a conflicting way; simpler: not already a child of any of anchor's parents.
        const anchorParentSet = new Set(anchor.parentIds);
        const alreadyShares = (p.parentIds || []).some(id => anchorParentSet.has(id));
        if (alreadyShares) return false;
        if (isAncestor(p.id, anchor.id)) return false;
        return true;
      }
      return false;
    }));
  }

  function isAncestor(possibleAncestorId, personId) {
    // BFS up parents from personId
    const visited = new Set();
    const queue = [personId];
    while (queue.length) {
      const cur = queue.shift();
      const p = personById(cur);
      if (!p) continue;
      for (const pid of p.parentIds || []) {
        if (pid === possibleAncestorId) return true;
        if (!visited.has(pid)) { visited.add(pid); queue.push(pid); }
      }
    }
    return false;
  }

  function isDescendant(possibleDescendantId, personId) {
    // BFS down children
    const visited = new Set();
    const queue = [personId];
    while (queue.length) {
      const cur = queue.shift();
      const p = personById(cur);
      if (!p) continue;
      for (const cid of p.childIds || []) {
        if (cid === possibleDescendantId) return true;
        if (!visited.has(cid)) { visited.add(cid); queue.push(cid); }
      }
    }
    return false;
  }

  function refreshLinkExistingUI() {
    const relationType = personRelationTypeInput.value;
    const anchorId = personRelationAnchorInput.value;
    const personId = personIdInput.value; // if editing, hide
    const wrap = $('linkExistingWrap');
    const select = $('existingPersonSelect');
    const btn = $('btnLinkExisting');

    if (personId || !relationType || !anchorId) {
      wrap.hidden = true;
      return;
    }

    const anchor = personById(anchorId);
    if (!anchor) { wrap.hidden = true; return; }

    // Special case: sibling but anchor has no parents
    if (relationType === 'sibling' && (anchor.parentIds || []).length === 0) {
      wrap.hidden = false;
      select.innerHTML = '<option value="">' + escapeHtml(tr('common.unavailable', 'Tidak tersedia')) + '</option>';
      select.disabled = true;
      btn.disabled = true;
      wrap.querySelector('.field-hint').textContent = tr('hint.siblingNeedsParent', 'Untuk menghubungkan saudara yang sudah ada, tambahkan dulu orang tua dari {name} agar hubungan saudara bisa ditentukan dengan jelas.', {name: anchor.name});
      return;
    }

    const candidates = getLinkableCandidates(relationType, anchorId);
    wrap.hidden = false;
    select.disabled = false;
    btn.disabled = candidates.length === 0;

    const placeholder = candidates.length ? tr('form.pickName', 'Pilih nama...') : tr('form.noCandidates', 'Tidak ada kandidat yang cocok');
    select.innerHTML = '<option value="">' + escapeHtml(placeholder) + '</option>' + candidates.map(p => {
      const meta = personMetaSummary(p);
      const label = p.name + (meta ? ' (' + meta + ')' : '');
      return '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(label) + '</option>';
    }).join('');

    const hint = wrap.querySelector('.field-hint');
    if (relationType === 'sibling') {
      hint.textContent = tr('hint.linkSibling', 'Orang yang dipilih akan dihubungkan sebagai saudara dari {name} (berbagi orang tua yang sama).', {name: anchor.name});
    } else if (relationType === 'parent') {
      hint.textContent = tr('hint.linkParent', 'Pilih anggota yang sudah ada untuk dijadikan orang tua dari {name}.', {name: anchor.name});
    } else if (relationType === 'child') {
      hint.textContent = tr('hint.linkChild', 'Pilih anggota yang sudah ada untuk dijadikan anak dari {name}.', {name: anchor.name});
    } else if (relationType === 'spouse') {
      hint.textContent = tr('hint.linkSpouse', 'Pilih anggota yang sudah ada untuk dijadikan pasangan dari {name}.', {name: anchor.name});
    } else {
      hint.textContent = tr('form.linkExistingHint', 'Gunakan ini jika orangnya sudah ada di daftar.');
    }
  }

  function linkExistingPerson() {
    const relationType = personRelationTypeInput.value;
    const anchorId = personRelationAnchorInput.value;
    const targetId = $('existingPersonSelect').value;
    const anchor = personById(anchorId);
    const target = personById(targetId);

    if (!relationType || !anchor || !target) {
      showToast(tr('toast.selectMemberToLink','Pilih anggota yang ingin dihubungkan.'), 'error');
      return;
    }

    if (relationType === 'parent') {
      if (isDescendant(target.id, anchor.id)) {
        showToast(tr('toast.cycleParent','Tidak bisa: orang ini sudah berada di garis keturunan.'), 'error');
        return;
      }
      linkParentChild(target.id, anchor.id);
      showToast(tr('toast.parentLinked','{name} ditambahkan sebagai orang tua.', {name: target.name}));
    } else if (relationType === 'child') {
      if (isAncestor(target.id, anchor.id)) {
        showToast(tr('toast.cycleChild','Tidak bisa: orang ini sudah menjadi leluhur.'), 'error');
        return;
      }
      linkParentChild(anchor.id, target.id);
      showToast(tr('toast.childLinked','{name} ditambahkan sebagai anak.', {name: target.name}));
    } else if (relationType === 'spouse') {
      linkSpouses(anchor.id, target.id);
      showToast(tr('toast.spouseLinked','{name} ditambahkan sebagai pasangan.', {name: target.name}));
    } else if (relationType === 'sibling') {
      if ((anchor.parentIds || []).length === 0) {
        showToast(tr('toast.needParentFirst','Tambahkan orang tua terlebih dahulu.'), 'error');
        return;
      }
      for (const pid of anchor.parentIds) {
        linkParentChild(pid, target.id);
      }
      showToast(tr('toast.siblingLinked','{name} dihubungkan sebagai saudara.', {name: target.name}));
    } else {
      showToast(tr('toast.unknownRelation','Jenis hubungan tidak dikenal.'), 'error');
      return;
    }

    saveState();
    closePersonModal();
    render();
  }
  function refreshExtraParentUI() {
    const relationType = personRelationTypeInput.value;
    const anchorId = personRelationAnchorInput.value;
    const personId = personIdInput.value;
    const row = $('extraParentRow');
    const select = $('extraParentSelect');

    if (personId || relationType !== 'child' || !anchorId) {
      row.hidden = true;
      return;
    }
    const anchor = personById(anchorId);
    if (!anchor) { row.hidden = true; return; }

    const spouses = getSpouses(anchor);
    row.hidden = spouses.length === 0;
    if (spouses.length === 0) return;

    select.innerHTML = '<option value="">Tidak ada / pilih nanti</option>' + spouses.map(p => {
      return '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(p.name) + ' (' + escapeHtml(spouseRoleLabel(p, anchor)) + ')</option>';
    }).join('');
  }
  // -------------------- Custom relation modal --------------------
  function openCustomRelModal(relId) {
    const focus = getFocusPerson();
    if (!focus) { showToast(tr('toast.focusFirst','Pilih/fokuskan anggota terlebih dahulu.'), 'error'); return; }
    customRelError.textContent = '';
    customRelError.classList.remove('show');
    customRelId.value = relId || '';
    customRelFrom.value = focus.name;

    // populate targets
    const others = sortPeople(allPeople().filter(p => p.id !== focus.id));
    customRelTo.innerHTML = '<option value="">Pilih anggota...</option>' + others.map(p => {
      return '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(p.name) + '</option>';
    }).join('');

    const existing = (state.customRelations || []).find(r => r.id === relId);
    if (existing) {
      $('customRelModalTitle').textContent = 'Ubah relasi khusus';
      customRelLabel.value = existing.label || '';
      customRelColor.value = sanitizeColor(existing.color);
      // determine the other side relative to focus
      const otherId = existing.fromId === focus.id ? existing.toId : (existing.toId === focus.id ? existing.fromId : existing.toId);
      customRelTo.value = otherId;
    } else {
      $('customRelModalTitle').textContent = 'Tambah relasi khusus';
      customRelLabel.value = '';
      customRelColor.value = '#B07C5A';
      customRelTo.value = '';
    }

    syncColorPresets();
    openModal(customRelModal);
    setTimeout(() => customRelLabel.focus(), 60);
  }

  function closeCustomRelModal() {
    closeModal(customRelModal);
    customRelError.textContent = '';
    customRelError.classList.remove('show');
  }

  function saveCustomRel(e) {
    e.preventDefault();
    const focus = getFocusPerson();
    if (!focus) { showCustomRelError('Fokus tidak ditemukan.'); return; }
    const toId = customRelTo.value;
    const label = normalizeName(customRelLabel.value).slice(0, 60);
    const color = sanitizeColor(customRelColor.value);
    const id = customRelId.value.trim();

    if (!toId || !personById(toId)) { showCustomRelError('Pilih anggota tujuan.'); return; }
    if (toId === focus.id) { showCustomRelError('Pilih anggota lain (bukan diri sendiri).'); return; }
    if (!label) { showCustomRelError('Keterangan relasi wajib diisi.'); return; }

    if (id) {
      const rel = (state.customRelations || []).find(r => r.id === id);
      if (rel) {
        // keep direction anchored to focus if focus is one side, else preserve
        if (rel.fromId === focus.id || rel.toId === focus.id) {
          rel.fromId = focus.id;
          rel.toId = toId;
        } else {
          rel.toId = toId;
        }
        rel.label = label;
        rel.color = color;
      }
    } else {
      state.customRelations = state.customRelations || [];
      state.customRelations.push({ id: uid(), fromId: focus.id, toId, label, color });
    }

    saveState();
    render();
    closeCustomRelModal();
    showToast(tr('toast.customSaved','Relasi khusus disimpan.'));
  }

  function deleteCustomRel(id) {
    const rel = (state.customRelations || []).find(r => r.id === id);
    if (!rel) return;
    state.customRelations = (state.customRelations || []).filter(r => r.id !== id);
    saveState();
    render();
    showToast(tr('toast.customDeleted','Relasi khusus dihapus.'));
  }

  function showCustomRelError(msg) {
    customRelError.textContent = msg;
    customRelError.classList.add('show');
  }

  function syncColorPresets() {
    const val = sanitizeColor(customRelColor.value);
    document.querySelectorAll('#customRelPresets .color-preset').forEach(btn => {
      btn.classList.toggle('is-active', btn.getAttribute('data-color').toLowerCase() === val.toLowerCase());
    });
  }

  // -------------------- Settings modal --------------------
  function openSettingsModal() {
    syncSettingsForm();
    openModal(settingsModal);
  }
  function closeSettingsModal() { closeModal(settingsModal); }
  function syncSettingsForm() {
    const s = state.settings || sanitizeSettings(null);
    settingColorParent.value = s.roleColors.parent;
    settingColorSpouse.value = s.roleColors.spouse;
    settingColorSibling.value = s.roleColors.sibling;
    settingColorChild.value = s.roleColors.child;
    settingCompactMode.checked = !!s.compactMode;
    settingShowNotes.checked = !!s.showNotes;
  }
  function updateSettings(patch) {
    state.settings = sanitizeSettings({ ...(state.settings || DEFAULT_SETTINGS), ...patch, roleColors: { ...((state.settings||DEFAULT_SETTINGS).roleColors), ...(patch.roleColors || {}) } });
    applySettings();
    saveState();
  }
  function resetSettings() {
    state.settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    applySettings();
    syncSettingsForm();
    saveState();
    render();
    showToast(tr('toast.settingsReset','Pengaturan tampilan direset.'));
  }

  // -------------------- Modal helpers --------------------
  function openModal(modal) {
    // close others? no
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeModal(modal) {
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    // restore scroll only if no other modals open
    if (!document.querySelector('.modal-overlay.is-open')) {
      document.body.style.overflow = '';
    }
  }

  function closeAllModals() {
    document.querySelectorAll('.modal-overlay.is-open').forEach(m => closeModal(m));
  }

  function openConfirm({ title, message, okLabel, okClass, onOk }) {
    confirmModalTitle.textContent = title || 'Konfirmasi';
    confirmMessage.textContent = message || '';
    btnOkConfirm.textContent = okLabel || 'Hapus';
    btnOkConfirm.className = 'btn-primary ' + (okClass || 'btn-danger');
    confirmAction = typeof onOk === 'function' ? onOk : null;
    openModal(confirmModal);
  }

  function closeConfirm() {
    closeModal(confirmModal);
    confirmAction = null;
  }
  // -------------------- Sidebar (mobile) --------------------
  function openSidebar() {
    sidebar.classList.add('is-open');
    sidebarScrim.classList.add('is-open');
    btnOpenSidebar.setAttribute('aria-expanded', 'true');
  }
  function closeSidebar() {
    sidebar.classList.remove('is-open');
    sidebarScrim.classList.remove('is-open');
    btnOpenSidebar.setAttribute('aria-expanded', 'false');
  }

  // -------------------- Export / Import --------------------
  function exportJson() {
    const payload = {
      app: 'silsilah',
      version: APP_VERSION,
      exportedAt: new Date().toISOString(),
      treeName: state.treeName,
      focusId: state.focusId,
      people: state.people,
      customRelations: state.customRelations || [],
      settings: state.settings || DEFAULT_SETTINGS
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const name = safeFileName(state.treeName) + '-silsilah.json';
    downloadBlob(blob, name);
    showToast(tr('toast.exported','Data silsilah berhasil diekspor.'));
  }

  async function importJsonFile(file) {
    if (!file) return;
    try {
      const text = await readFileAsText(file);
      const parsed = JSON.parse(text);
      const peopleRaw = parsed && typeof parsed === 'object' ? (parsed.people || parsed.data?.people || null) : null;
      if (!peopleRaw || typeof peopleRaw !== 'object') {
        showToast(tr('toast.invalidImport','File JSON tidak valid atau tidak berisi data silsilah.'), 'error');
        return;
      }

      // Confirm replace
      const count = Object.keys(peopleRaw).length;
      openConfirm({
        title: 'Impor data silsilah?',
        message: 'Data saat ini akan diganti dengan data dari file "' + file.name + '" (' + count + ' anggota). Pastikan Anda sudah mengekspor cadangan jika perlu.',
        okLabel: 'Impor dan ganti',
        okClass: '',
        onOk: () => {
          state = {
            version: APP_VERSION,
            treeName: typeof parsed.treeName === 'string' && parsed.treeName.trim() ? parsed.treeName.trim() : state.treeName,
            people: sanitizePeople(peopleRaw),
            focusId: typeof parsed.focusId === 'string' ? parsed.focusId : null,
            customRelations: sanitizeCustomRelations(parsed.customRelations),
            settings: sanitizeSettings(parsed.settings)
          };
          ensureFocus();
          saveState();
          render();
          closeConfirm();
          showToast(tr('toast.imported','Data silsilah berhasil diimpor.'));
        }
      });
    } catch (e) {
      console.error(e);
      showToast(tr('toast.importReadFailed','Gagal membaca file JSON. Pastikan formatnya benar.'), 'error');
    } finally {
      importFileInput.value = '';
    }
  }

  function readFileAsText(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error || new Error('Gagal membaca file'));
      reader.readAsText(file);
    });
  }

  function exportPdf() {
    // Use browser print dialog; user can "Save as PDF"
    // Close modals/sidebar for a clean print
    closeSidebar();
    closeAllModals();
    // Small delay to let UI settle
    setTimeout(() => {
      window.print();
    }, 80);
  }

  // -------------------- Event wiring --------------------
  function bindEvents() {
    // Sidebar
    btnOpenSidebar.addEventListener('click', openSidebar);
    if (btnCloseSidebar) btnCloseSidebar.addEventListener('click', closeSidebar);
    sidebarScrim.addEventListener('click', closeSidebar);

    // Tree name
    treeNameInput.addEventListener('input', () => {
      state.treeName = treeNameInput.value.trim().slice(0, 80) || 'Keluarga Saya';
      topbarTitle.textContent = state.treeName;
      document.title = state.treeName + ' — Silsilah';
      saveState();
    });

    treeNameInput.addEventListener('blur', () => {
      // normalize empty
      if (!treeNameInput.value.trim()) {
        state.treeName = 'Keluarga Saya';
        treeNameInput.value = state.treeName;
        topbarTitle.textContent = state.treeName;
        saveState();
      }
    });

    // Search
    searchInput.addEventListener('input', renderMemberList);

    // Welcome
    if (btnWelcomeStart) btnWelcomeStart.addEventListener('click', () => { dismissWelcome(true); openPersonModal({ mode: 'add', relationType: '', anchorId: '' }); });
    if (btnWelcomeLater) btnWelcomeLater.addEventListener('click', () => dismissWelcome(true));
    if (btnDismissWelcome) btnDismissWelcome.addEventListener('click', () => dismissWelcome(true));

    // Add root
    btnAddRoot.addEventListener('click', () => {
      dismissWelcome(false);
      openPersonModal({ mode: 'add', relationType: '', anchorId: '' });
    });

    // Top actions
    if (btnAbout) btnAbout.addEventListener('click', () => openModal(aboutModal));
    const btnCloseAboutModal = $('btnCloseAboutModal');
    const btnCloseAboutOk = $('btnCloseAboutOk');
    if (btnCloseAboutModal) btnCloseAboutModal.addEventListener('click', () => closeModal(aboutModal));
    if (btnCloseAboutOk) btnCloseAboutOk.addEventListener('click', () => closeModal(aboutModal));
    if (aboutModal) aboutModal.addEventListener('click', (e) => { if (e.target === aboutModal) closeModal(aboutModal); });

    btnSetFocusRoot.addEventListener('click', () => {
      const people = allPeople();
      if (people.length === 0) { showToast(tr('toast.noMembers', 'Belum ada anggota.')); return; }
      // pick a root-like person
      const root = people.find(p => (p.parentIds || []).length === 0) || sortPeople(people)[0];
      setFocus(root.id);
      showToast(tr('toast.showingFrom', 'Menampilkan dari: {name}', {name: root.name}));
    });

    // Focus actions
    btnEditPerson.addEventListener('click', () => {
      const p = getFocusPerson();
      if (!p) return;
      openPersonModal({ mode: 'edit', personId: p.id });
    });

    btnDeletePerson.addEventListener('click', () => {
      const p = getFocusPerson();
      if (!p) return;
      openConfirm({
        title: 'Hapus anggota?',
        message: 'Hapus "' + p.name + '" dari silsilah? Hubungan dengan anggota lain juga akan dilepas. Tindakan ini tidak bisa dibatalkan.',
        okLabel: 'Hapus',
        okClass: 'btn-danger',
        onOk: () => {
          deletePerson(p.id);
          saveState();
          render();
          closeConfirm();
          showToast('Anggota dihapus.');
        }
      });
    });

    btnAddParent.addEventListener('click', () => openAddForFocus('parent'));
    btnAddSpouse.addEventListener('click', () => openAddForFocus('spouse'));
    btnAddChild.addEventListener('click', () => openAddForFocus('child'));
    btnAddSibling.addEventListener('click', () => openAddForFocus('sibling'));

    // Inline add buttons in relation groups
    document.querySelectorAll('[data-add]').forEach(btn => {
      btn.addEventListener('click', () => {
        const type = btn.getAttribute('data-add');
        openAddForFocus(type);
      });
    });

    // Delegate clicks for member list and person cards
    document.addEventListener('click', (e) => {
      const editBtn = e.target.closest('[data-edit-id]');
      if (editBtn) {
        const id = editBtn.getAttribute('data-edit-id');
        const p = personById(id);
        if (p) openPersonModal({ mode: 'edit', personId: id });
        return;
      }
      const deleteBtn = e.target.closest('[data-delete-id]');
      if (deleteBtn) {
        const id = deleteBtn.getAttribute('data-delete-id');
        const p = personById(id);
        if (p) {
          openConfirm({
            title: 'Hapus anggota?',
            message: 'Hapus "' + p.name + '" dari silsilah? Hubungan dengan anggota lain juga akan dilepas. Tindakan ini tidak bisa dibatalkan.',
            okLabel: 'Hapus',
            okClass: 'btn-danger',
            onOk: () => { deletePerson(id); saveState(); render(); closeConfirm(); showToast('Anggota dihapus.'); }
          });
        }
        return;
      }
      const editCustom = e.target.closest('[data-edit-custom-rel]');
      if (editCustom) {
        openCustomRelModal(editCustom.getAttribute('data-edit-custom-rel'));
        return;
      }
      const delCustom = e.target.closest('[data-delete-custom-rel]');
      if (delCustom) {
        const id = delCustom.getAttribute('data-delete-custom-rel');
        openConfirm({
          title: 'Hapus relasi khusus?',
          message: 'Relasi khusus ini akan dihapus. Anggota terkait tidak akan dihapus.',
          okLabel: 'Hapus relasi',
          okClass: 'btn-danger',
          onOk: () => { deleteCustomRel(id); closeConfirm(); }
        });
        return;
      }
      const focusTarget = e.target.closest('[data-focus-id]');
      if (focusTarget) {
        const id = focusTarget.getAttribute('data-focus-id');
        if (id) setFocus(id);
        return;
      }
    });
    // Person modal
    btnClosePersonModal.addEventListener('click', closePersonModal);
    btnCancelPersonModal.addEventListener('click', closePersonModal);
    personModal.addEventListener('click', (e) => {
      if (e.target === personModal) closePersonModal();
    });

    personForm.addEventListener('submit', (e) => {
      e.preventDefault();
      handlePersonFormSubmit();
    });

    // Link existing
    $('btnLinkExisting').addEventListener('click', linkExistingPerson);

    // Confirm modal
    btnCloseConfirmModal.addEventListener('click', closeConfirm);
    btnCancelConfirm.addEventListener('click', closeConfirm);
    confirmModal.addEventListener('click', (e) => {
      if (e.target === confirmModal) closeConfirm();
    });
    btnOkConfirm.addEventListener('click', () => {
      if (typeof confirmAction === 'function') confirmAction();
    });

    // About modal
    btnAbout.addEventListener('click', () => openModal(aboutModal));
    btnCloseAboutModal.addEventListener('click', () => closeModal(aboutModal));
    btnCloseAboutOk.addEventListener('click', () => closeModal(aboutModal));
    aboutModal.addEventListener('click', (e) => {
      if (e.target === aboutModal) closeModal(aboutModal);
    });

    // Custom relations
    btnAddCustomRel.addEventListener('click', () => openCustomRelModal(''));
    btnCloseCustomRelModal.addEventListener('click', closeCustomRelModal);
    btnCancelCustomRel.addEventListener('click', closeCustomRelModal);
    customRelModal.addEventListener('click', (e) => { if (e.target === customRelModal) closeCustomRelModal(); });
    customRelForm.addEventListener('submit', saveCustomRel);
    customRelColor.addEventListener('input', syncColorPresets);
    document.querySelectorAll('#customRelPresets .color-preset').forEach(btn => {
      btn.addEventListener('click', () => {
        customRelColor.value = btn.getAttribute('data-color');
        syncColorPresets();
      });
    });

    // Settings
    btnSettings.addEventListener('click', openSettingsModal);
    btnCloseSettings.addEventListener('click', closeSettingsModal);
    btnDoneSettings.addEventListener('click', closeSettingsModal);
    settingsModal.addEventListener('click', (e) => { if (e.target === settingsModal) closeSettingsModal(); });
    btnResetSettings.addEventListener('click', resetSettings);
    const onColor = (key, el) => el.addEventListener('input', () => {
      updateSettings({ roleColors: { [key]: el.value } });
    });
    onColor('parent', settingColorParent);
    onColor('spouse', settingColorSpouse);
    onColor('sibling', settingColorSibling);
    onColor('child', settingColorChild);
    settingCompactMode.addEventListener('change', () => { updateSettings({ compactMode: settingCompactMode.checked }); render(); });
    settingShowNotes.addEventListener('change', () => { updateSettings({ showNotes: settingShowNotes.checked }); render(); });

    // Data actions
    btnExportJson.addEventListener('click', exportJson);
    btnImportJson.addEventListener('click', () => importFileInput.click());
    importFileInput.addEventListener('change', () => {
      const file = importFileInput.files && importFileInput.files[0];
      if (file) importJsonFile(file);
    });
    btnExportPdf.addEventListener('click', exportPdf);

    // Keyboard
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (aboutModal.classList.contains('is-open')) { closeModal(aboutModal); return; }
        if (settingsModal.classList.contains('is-open')) { closeSettingsModal(); return; }
        if (confirmModal.classList.contains('is-open')) { closeConfirm(); return; }
        if (customRelModal.classList.contains('is-open')) { closeCustomRelModal(); return; }
        if (personModal.classList.contains('is-open')) { closePersonModal(); return; }
        if (sidebar.classList.contains('is-open')) { closeSidebar(); return; }
        const mapPanel = document.querySelector('.map-panel');
        if (mapPanel && mapPanel.classList.contains('is-fullscreen')) { setMapFullscreen(false); return; }
      }
    });
  }

  function openAddForFocus(relationType) {
    const focus = getFocusPerson();
    if (!focus) {
      openPersonModal({ mode: 'add', relationType: '', anchorId: '' });
      return;
    }

    // Guard: sibling needs a parent context to make a meaningful link
    if (relationType === 'sibling' && (focus.parentIds || []).length === 0) {
      // Still allow adding sibling, but we need to create/link via a shared parent.
      // We'll open modal but explain after save; also we can offer to create a placeholder? No.
      // Better: allow creating the person but warn that without shared parent the sibling link can't be auto-made.
      // We'll handle this in submit by showing a gentle note and offering to add parent first.
      // For now, open modal and let refreshLinkExistingUI show guidance.
    }

    openPersonModal({ mode: 'add', relationType, anchorId: focus.id });
  }
  function handlePersonFormSubmit() {
    personFormError.textContent = '';
    personFormError.classList.remove('show');

    const name = normalizeName(personNameInput.value);
    const gender = getGenderValue();
    const birth = String(personBirthInput.value || '').trim();
    const order = normalizeOrder(personOrderInput.value);
    const note = String(personNoteInput.value || '').trim();
    const personId = personIdInput.value.trim();
    const relationType = personRelationTypeInput.value.trim();
    const anchorId = personRelationAnchorInput.value.trim();

    if (!name) {
      showFormError(tr('error.nameRequired', 'Nama wajib diisi.'));
      personNameInput.focus();
      return;
    }

    if (personId) {
      // Edit
      const existing = personById(personId);
      if (!existing) {
        showFormError(tr('error.memberNotFound', 'Data anggota tidak ditemukan.'));
        return;
      }
      updatePerson(personId, { name, gender, birth, order, note });
      saveState();
      render();
      closePersonModal();
      showToast('Perubahan disimpan.');
      return;
    }

    // Add new
    const anchor = personById(anchorId);
    if (relationType && !anchor) {
      // anchor missing, fall back to plain add
    }

    // Sibling special case: no parents on anchor
    if (relationType === 'sibling' && anchor && (anchor.parentIds || []).length === 0) {
      // Create person but cannot auto-link as sibling without shared parent.
      // We'll create as unlinked and explain.
      const person = addPerson({ name, gender, birth, order, note });
      state.focusId = anchor.id;
      saveState();
      render();
      closePersonModal();
      showToast('Anggota ditambahkan, tetapi belum terhubung sebagai saudara karena orang tua ' + anchor.name + ' belum dicatat. Tambahkan orang tua dulu, lalu hubungkan.');
      return;
    }

    const person = createAndLink({ name, gender, birth, order, note, relationType, anchorId });

    // Extra parent for child
    if (relationType === 'child' && anchor) {
      const extraParentId = $('extraParentSelect').value;
      if (extraParentId && extraParentId !== anchor.id && personById(extraParentId)) {
        linkParentChild(extraParentId, person.id);
      }
    }

    saveState();
    render();
    closePersonModal();

    if (!anchor) {
      setFocus(person.id);
      showToast('Anggota baru ditambahkan.');
    } else {
      const relMsg = {
        parent: 'Orang tua ditambahkan.',
        child: 'Anak ditambahkan.',
        spouse: 'Pasangan ditambahkan.',
        sibling: 'Saudara ditambahkan.'
      }[relationType] || 'Anggota ditambahkan.';
      showToast(relMsg);
    }
  }
  // -------------------- Demo seed --------------------
  function seedDemoData() {
    // A small sample so the app is not empty on first use
    const hadi = addPerson({ name: 'Hadi Santoso', gender: 'male', birth: '1955', note: 'Alamat: Jl. Melati No. 12, Bandung.' });
    const siti = addPerson({ name: 'Siti Aminah', gender: 'female', birth: '1958', note: '' });
    linkSpouses(hadi.id, siti.id);

    const budi = addPerson({ name: 'Budi Santoso', gender: 'male', birth: '1980', note: '' });
    linkParentChild(hadi.id, budi.id);
    linkParentChild(siti.id, budi.id);

    const rina = addPerson({ name: 'Rina Santoso', gender: 'female', birth: '1983', note: 'Panggilan: Rina.' });
    linkParentChild(hadi.id, rina.id);
    linkParentChild(siti.id, rina.id);

    const dewi = addPerson({ name: 'Dewi Lestari', gender: 'female', birth: '1982', note: '' });
    linkSpouses(budi.id, dewi.id);

    const arka = addPerson({ name: 'Arka Pratama', gender: 'male', birth: '2008', note: '' });
    linkParentChild(budi.id, arka.id);
    linkParentChild(dewi.id, arka.id);

    const nadia = addPerson({ name: 'Nadia Pratama', gender: 'female', birth: '2012', note: '' });
    linkParentChild(budi.id, nadia.id);
    linkParentChild(dewi.id, nadia.id);

    state.treeName = 'Keluarga Santoso';
    state.focusId = budi.id;
  }

  // -------------------- Init --------------------
  // Welcome / first-visit guide
  const WELCOME_DISMISSED_KEY = 'silsilah_welcome_dismissed_v1';
  function isWelcomeDismissed() {
    try { return localStorage.getItem(WELCOME_DISMISSED_KEY) === '1'; } catch { return false; }
  }
  function dismissWelcome(permanent) {
    if (permanent) { try { localStorage.setItem(WELCOME_DISMISSED_KEY, '1'); } catch {} }
    if (welcomeCard) welcomeCard.hidden = true;
  }
  function maybeShowWelcome() {
    if (!welcomeCard) return;
    const hasPeople = (state.people || []).length > 0;
    const shouldShow = !isWelcomeDismissed() && (firstVisit || !hasPeople);
    welcomeCard.hidden = !shouldShow;
  }

  let firstVisit = false;
  function init() {
    const loaded = loadState();
    if (!loaded) {
      firstVisit = true;
      seedDemoData();
      saveState();
    }

    if (window.I18N && typeof window.I18N.init === 'function') window.I18N.init();
    bindEvents();
    document.addEventListener('silsilah:langchange', () => { render(); });
    render();

    // Expose for debugging (handy, no security risk for a local app)
    window.SilsilahApp = {
      getState: () => JSON.parse(JSON.stringify(state)),
      setFocus,
      exportJson
    };

    // redraw custom lines on resize (positions depend on layout)
    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const panel = document.querySelector('.map-panel');
        if (panel && panel.classList.contains('is-fullscreen') && !mapView.userAdjusted) fitMapToViewport();
        else ensureMapFitted();
        renderCustomRelationLines();
      }, 120);
    });

    // Map controls
    const btnMapZoomIn = document.getElementById('btnMapZoomIn');
    const btnMapZoomOut = document.getElementById('btnMapZoomOut');
    const btnMapZoomReset = document.getElementById('btnMapZoomReset');
    const btnMapFit = document.getElementById('btnMapFit');
    const btnMapFullscreen = document.getElementById('btnMapFullscreen');

    btnMapZoomIn.addEventListener('click', () => zoomMapIn());
    btnMapZoomOut.addEventListener('click', () => zoomMapOut());
    btnMapZoomReset.addEventListener('click', () => resetMapZoom());
    btnMapFit.addEventListener('click', () => { mapView.userAdjusted = false; fitMapToViewport(); renderCustomRelationLines(); });
    btnMapFullscreen.addEventListener('click', () => toggleMapFullscreen());

    document.querySelectorAll('[data-map-toggle]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-map-toggle');
        if (!key || !(key in mapDisplay)) return;
        mapDisplay[key] = !mapDisplay[key];
        syncMapToggleButtons();
        mapView.userAdjusted = false; // refit for new layout
        render();
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // -------------------- Map zoom/pan --------------------
  const MAP_ZOOM_MIN = 0.35;
  const MAP_ZOOM_MAX = 2.4;
  const MAP_ZOOM_STEP = 1.15;
  const mapView = { zoom: 1, panX: 20, panY: 16, userAdjusted: false, fittedOnce: false };
  const mapDisplay = {
    showSpouses: true,
    showSiblings: true,
    showDescendants: true,
    showGrandparents: true,
    showSpouseParents: false
  };

  function syncMapToggleButtons() {
    document.querySelectorAll('[data-map-toggle]').forEach(btn => {
      const key = btn.getAttribute('data-map-toggle');
      const on = !!mapDisplay[key];
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function getMapEls() {
    return {
      viewport: document.getElementById('treeMapViewport'),
      map: document.getElementById('treeMap'),
      label: document.getElementById('mapZoomLabel')
    };
  }

  function clampMapZoom(z) { return Math.min(MAP_ZOOM_MAX, Math.max(MAP_ZOOM_MIN, z)); }

  function applyMapTransform() {
    const { map, label } = getMapEls();
    if (!map) return;
    map.style.transform = 'translate(' + mapView.panX + 'px,' + mapView.panY + 'px) scale(' + mapView.zoom + ')';
    if (label) label.textContent = Math.round(mapView.zoom * 100) + '%';
  }

  function setMapZoom(nextZoom, center) {
    const { viewport } = getMapEls();
    if (!viewport) return;
    const z = clampMapZoom(nextZoom);
    const cx = center ? center.x : viewport.clientWidth / 2;
    const cy = center ? center.y : viewport.clientHeight / 2;
    const ratio = z / mapView.zoom;
    mapView.panX = cx - (cx - mapView.panX) * ratio;
    mapView.panY = cy - (cy - mapView.panY) * ratio;
    mapView.zoom = z;
    mapView.userAdjusted = true;
    applyMapTransform();
  }

  function zoomMapIn(center) { setMapZoom(mapView.zoom * MAP_ZOOM_STEP, center); }
  function zoomMapOut(center) { setMapZoom(mapView.zoom / MAP_ZOOM_STEP, center); }
  function resetMapZoom() {
    mapView.zoom = 1; mapView.panX = 20; mapView.panY = 16; mapView.userAdjusted = true;
    applyMapTransform();
  }

  function fitMapToViewport() {
    const { viewport, map } = getMapEls();
    if (!viewport || !map) return;
    // scrollWidth/scrollHeight are layout sizes (unaffected by transform)
    const contentW = map.scrollWidth;
    const contentH = map.scrollHeight;
    const vw = viewport.clientWidth;
    const vh = viewport.clientHeight;
    if (!contentW || !contentH || !vw || !vh) { applyMapTransform(); return; }
    const pad = 24;
    const scale = Math.min((vw - pad * 2) / contentW, (vh - pad * 2) / contentH, 1);
    mapView.zoom = clampMapZoom(scale);
    mapView.panX = Math.max(12, (vw - contentW * mapView.zoom) / 2);
    mapView.panY = Math.max(12, (vh - contentH * mapView.zoom) / 2);
    mapView.userAdjusted = false;
    mapView.fittedOnce = true;
    applyMapTransform();
  }

  function ensureMapFitted(force) {
    const { map } = getMapEls();
    if (!map) return;
    if (force || !mapView.userAdjusted) {
      fitMapToViewport();
    } else {
      // keep transform but re-apply after DOM rebuild
      applyMapTransform();
    }
  }

  function setMapFullscreen(active) {
    const panel = document.querySelector('.map-panel');
    const btn = document.getElementById('btnMapFullscreen');
    if (!panel) return;
    panel.classList.toggle('is-fullscreen', !!active);
    document.body.classList.toggle('map-fullscreen-active', !!active);
    if (btn) {
      btn.textContent = active ? 'Tutup layar penuh' : 'Layar penuh';
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.title = active ? 'Tutup layar penuh' : 'Layar penuh';
    }
    // Refit after layout changes so the map uses the larger area
    requestAnimationFrame(() => {
      if (!mapView.userAdjusted) fitMapToViewport();
      else applyMapTransform();
      renderCustomRelationLines();
    });
  }

  function toggleMapFullscreen() {
    const panel = document.querySelector('.map-panel');
    const isActive = !!(panel && panel.classList.contains('is-fullscreen'));
    setMapFullscreen(!isActive);
  }

  function setupMapInteractions() {
    const viewport = document.getElementById('treeMapViewport');
    if (!viewport || viewport.dataset.bound === '1') return;
    viewport.dataset.bound = '1';

    let pointers = new Map();
    let drag = null;
    let pinch = null;
    let didDrag = false;

    viewport.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        drag = {
          startX: e.clientX,
          startY: e.clientY,
          basePanX: mapView.panX,
          basePanY: mapView.panY,
          moved: false,
          pointerId: e.pointerId,
          captureSet: false
        };
        didDrag = false;
        viewport.classList.add('is-panning');
      } else if (pointers.size === 2) {
        const pts = Array.from(pointers.values());
        const dx = pts[0].x - pts[1].x;
        const dy = pts[0].y - pts[1].y;
        const dist = Math.hypot(dx, dy) || 1;
        const rect = viewport.getBoundingClientRect();
        pinch = {
          dist,
          baseZoom: mapView.zoom,
          center: { x: ((pts[0].x + pts[1].x) / 2) - rect.left, y: ((pts[0].y + pts[1].y) / 2) - rect.top }
        };
        drag = null;
        didDrag = true;
        // Capture on pinch so continued gesture stays on viewport
        try { viewport.setPointerCapture(e.pointerId); } catch (_) {}
      }
    });

    viewport.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointers.size === 2 && pinch) {
        const pts = Array.from(pointers.values());
        const dx = pts[0].x - pts[1].x;
        const dy = pts[0].y - pts[1].y;
        const dist = Math.hypot(dx, dy) || 1;
        const rect = viewport.getBoundingClientRect();
        const center = { x: ((pts[0].x + pts[1].x) / 2) - rect.left, y: ((pts[0].y + pts[1].y) / 2) - rect.top };
        const nextZoom = clampMapZoom(pinch.baseZoom * (dist / pinch.dist));
        const ratio = nextZoom / mapView.zoom;
        mapView.panX = center.x - (center.x - mapView.panX) * ratio;
        mapView.panY = center.y - (center.y - mapView.panY) * ratio;
        mapView.panX += (center.x - pinch.center.x);
        mapView.panY += (center.y - pinch.center.y);
        mapView.zoom = nextZoom;
        pinch.center = center;
        pinch.dist = dist;
        pinch.baseZoom = nextZoom;
        mapView.userAdjusted = true;
        didDrag = true;
        applyMapTransform();
        e.preventDefault();
        return;
      }

      if (pointers.size === 1 && drag) {
        const dx = e.clientX - drag.startX;
        const dy = e.clientY - drag.startY;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
          drag.moved = true;
          didDrag = true;
          // Capture pointer only after a real drag starts, so normal clicks still work.
          if (!drag.captureSet) {
            try { viewport.setPointerCapture(e.pointerId); } catch (_) {}
            drag.captureSet = true;
          }
        }
        if (drag.moved) {
          mapView.panX = drag.basePanX + dx;
          mapView.panY = drag.basePanY + dy;
          mapView.userAdjusted = true;
          applyMapTransform();
        }
      }
    });

    const endPointer = (e) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = null;
      if (pointers.size === 0) {
        // keep didDrag state for the click event that may follow
        if (drag && drag.moved) didDrag = true;
        drag = null;
        viewport.classList.remove('is-panning');
        // clear drag flag shortly after click is processed
        setTimeout(() => { didDrag = false; }, 0);
      } else if (pointers.size === 1) {
        const remaining = Array.from(pointers.values())[0];
        drag = { startX: remaining.x, startY: remaining.y, basePanX: mapView.panX, basePanY: mapView.panY, moved: true };
      }
    };
    viewport.addEventListener('pointerup', endPointer);
    viewport.addEventListener('pointercancel', endPointer);
    viewport.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'mouse') endPointer(e); });

    // Prevent accidental card click after a drag-pan gesture
    viewport.addEventListener('click', (e) => {
      if (!didDrag) return;
      const cardBtn = e.target.closest('[data-focus-id], [data-edit-id], [data-delete-id]');
      if (cardBtn) { e.preventDefault(); e.stopPropagation(); }
    }, true);

    // Wheel zoom (ctrl+wheel or plain wheel over map). Plain wheel zooms for convenience; keep it smooth.
    viewport.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = viewport.getBoundingClientRect();
      const center = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      const delta = -e.deltaY;
      const factor = delta > 0 ? (1 + Math.min(0.25, delta * 0.002)) : (1 / (1 + Math.min(0.25, Math.abs(delta) * 0.002)));
      setMapZoom(mapView.zoom * factor, center);
    }, { passive: false });

    // Double click/tap to reset fit (only when not on card buttons)
    viewport.addEventListener('dblclick', (e) => {
      if (e.target.closest('[data-focus-id], [data-edit-id], [data-delete-id]')) return;
      e.preventDefault();
      mapView.userAdjusted = false;
      fitMapToViewport();
    });
  }

  // -------------------- Tree map rendering --------------------
  function renderTreeMap() {
    const container = document.getElementById('treeMap');
    const noteEl = document.getElementById('mapNote');
    const focus = getFocusPerson();
    setupMapInteractions();

    if (!focus) {
      container.innerHTML = '<div class="map-empty">Belum ada data untuk ditampilkan. Tambahkan anggota keluarga terlebih dahulu.</div>';
      noteEl.textContent = '';
      resetMapZoom();
      return;
    }

    syncMapToggleButtons();

    const parents = getParents(focus);
    const siblings = getSiblings(focus); // includes half-siblings by shared parent
    const spouses = mapDisplay.showSpouses ? getSpouses(focus) : [];
    const children = getChildren(focus);

    // Build the focus generation: focus + siblings (children of same parents)
    // If no parents, just the focus person.
    let focusGeneration = [];
    let generationLabel = 'Fokus';
    let generationSubLabel = '';
    if (parents.length > 0) {
      // Collect all children of these parents (union), keeps siblings + focus
      const genIds = new Set();
      for (const par of parents) {
        for (const cid of (par.childIds || [])) genIds.add(cid);
      }
      genIds.add(focus.id);
      let genPeople = sortPeople(Array.from(genIds).map(personById).filter(Boolean));
      if (!mapDisplay.showSiblings) {
        genPeople = genPeople.filter(p => p.id === focus.id);
      }
      focusGeneration = genPeople;
      generationLabel = mapDisplay.showSiblings ? 'Generasi fokus (anak dari orang tua)' : 'Fokus';
      generationSubLabel = mapDisplay.showSiblings ? 'Termasuk saudara' : '';
    } else {
      // No known parents: optionally include siblings by shared spouse? No reliable sibling relation; keep focus only.
      focusGeneration = [focus];
      generationLabel = 'Fokus';
    }

    // Grandparents (parents of each parent)
    const grandparentBlocks = [];
    for (const p of parents) {
      const gps = getParents(p);
      if (gps.length > 0) {
        grandparentBlocks.push({ parent: p, grandparents: gps });
      }
    }
    // Unique grandparents list for display (may overlap in complex trees, rare)
    const grandparents = [];
    const gpSeen = new Set();
    for (const b of grandparentBlocks) {
      for (const gp of b.grandparents) {
        if (!gpSeen.has(gp.id)) { gpSeen.add(gp.id); grandparents.push(gp); }
      }
    }

    // Determine if we should show the "upward" grandparents row
    const showGrandparents = mapDisplay.showGrandparents && grandparents.length > 0;

    // Spouse parents (in-laws) for focus spouses
    const focusSpousesForInlaws = getSpouses(focus);
    const spouseParentGroups = mapDisplay.showSpouseParents
      ? focusSpousesForInlaws.map(sp => ({ spouse: sp, parents: getParents(sp) }))
      : [];

    let html = '<div class="tree-map-inner tree-map-wide">';

    // Grandparents level
    if (showGrandparents) {
      html += '<div class="map-section-label">' + escapeHtml(tr('map.grandparents','Kakek/Nenek')) + '</div>';
      html += '<div class="map-row">';
      for (const gp of grandparents) {
        // label relative to which parent? show generic
        const role = gpRoleLabel(gp);
        html += mapNodeHTML(gp, role, gp.id === focus.id, '');
      }
      html += '</div>';
      html += '<div class="map-connector-down" aria-hidden="true"></div>';
    }

    // Parents level (and optionally in-laws) in one aligned row
    const showParentRow = parents.length > 0 || mapDisplay.showSpouseParents;
    if (showParentRow) {
      html += '<div class="map-parents-wrap">';
      if (parents.length > 0 || !mapDisplay.showSpouseParents) {
        html += '<div class="map-parents-block">';
        html += '<div class="map-section-label">' + escapeHtml(tr('relations.parents','Orang tua')) + '</div>';
        html += '<div class="map-row"><div class="map-spouses">';
        if (parents.length > 0) {
          parents.forEach((p, idx) => {
            if (idx > 0) html += '<span class="map-spouse-link" aria-hidden="true"></span>';
            const role = parentRoleLabel(p, focus);
            html += mapNodeHTML(p, role, p.id === focus.id, '');
          });
        } else {
          html += mapPlaceholderNode(tr('empty.noParentsShort','Belum ada orang tua'), tr('hint.addParentFromFocus','Tambah orang tua dari fokus'));
        }
        html += '</div></div>';
        html += '</div>';
      }

      if (mapDisplay.showSpouseParents) {
        for (const g of spouseParentGroups) {
          html += '<div class="map-parents-block">';
          html += '<div class="map-section-label">' + escapeHtml(tr('map.inLaws','Mertua')) + ' (' + escapeHtml(g.spouse.name) + ')</div>';
          html += '<div class="map-row"><div class="map-spouses">';
          if (g.parents.length > 0) {
            g.parents.forEach((p, idx) => {
              if (idx > 0) html += '<span class="map-spouse-link" aria-hidden="true"></span>';
              const label = parentRoleLabel(p, g.spouse);
              html += mapNodeHTML(p, label, p.id === focus.id, tr('relations.parentOf','Orang tua {name}', {name:g.spouse.name}));
            });
          } else {
            html += mapPlaceholderNode(tr('empty.noData','Belum ada data'), tr('relations.parentOf','Orang tua {name}', {name:g.spouse.name}));
          }
          html += '</div></div>';
          html += '</div>';
        }
        if (spouseParentGroups.length === 0) {
          html += '<div class="map-parents-block">';
          html += '<div class="map-section-label">' + escapeHtml(tr('map.inLaws','Mertua')) + '</div>';
          html += '<div class="map-row">' + mapPlaceholderNode(tr('empty.noSpouse','Belum ada pasangan'), tr('hint.addSpouseFirst','Tambahkan pasangan dulu')) + '</div>';
          html += '</div>';
        }
      }
      html += '</div>';
      html += '<div class="map-connector-down" aria-hidden="true"></div>';
    } else {
      html += '<div class="map-section-label">' + escapeHtml(tr('map.upperGeneration','Generasi di atas')) + '</div>';
      html += '<div class="map-row">';
      html += mapPlaceholderNode(tr('empty.noParentsShort','Belum ada orang tua'), tr('hint.addParentFromFocus','Tambah orang tua dari fokus'));
      html += '</div>';
      html += '<div class="map-connector-down" aria-hidden="true" style="opacity:0.45;"></div>';
    }

    // Focus generation row (siblings + focus). Each may have spouse(s) and descendants.
    html += '<div class="map-section-label">' + escapeHtml(generationLabel) + '</div>';
    html += '<div class="map-children-wrap">';
    html += '<div class="map-children-row' + (focusGeneration.length > 1 ? ' has-many' : '') + '">';

    const renderedAsMain = new Set();
    for (const person of focusGeneration) {
      if (renderedAsMain.has(person.id)) continue;
      renderedAsMain.add(person.id);
      html += '<div class="map-child-branch">';
      html += renderPersonWithFamily(person, focus, 0, new Set([person.id]), renderedAsMain);
      html += '</div>';
    }
    html += '</div>';
    html += '</div>';

    html += '</div>';
    container.innerHTML = html;
    // Auto-fit when focus/structure changes; preserve manual zoom for minor rerenders
    const sig = [focus.id, parents.length, focusGeneration.length, spouses.length, children.length, grandparentBlocks.length, (state.customRelations||[]).length].join('|');
    const forceFit = mapView._lastSig !== sig;
    mapView._lastSig = sig;
    ensureMapFitted(forceFit);
    // draw lines after layout settles (transform applied)
    requestAnimationFrame(() => { renderCustomRelationLines(); });

    // Notes
    const notes = [];
    notes.push('Gunakan tombol di atas peta untuk menampilkan/menyembunyikan cabang tertentu.');
    if (!mapDisplay.showSpouses && getSpouses(focus).length > 0) notes.push('Pasangan sedang disembunyikan.');
    if (!mapDisplay.showDescendants && getChildren(focus).length > 0) notes.push('Keturunan sedang disembunyikan.');
    if (mapDisplay.showSpouseParents) notes.push('Orang tua pasangan (mertua) ditampilkan bila datanya ada.');
    noteEl.textContent = notes.join(' ');
  }

  function gpRoleLabel(person) {
    if (!person) return 'Kakek/Nenek';
    if (person.gender === 'male') return 'Kakek';
    if (person.gender === 'female') return 'Nenek';
    return 'Kakek/Nenek';
  }

  function renderPersonWithFamily(person, focus, depth, pathSet, renderedAsMain) {
    // Renders a person card, their spouse(s) beside/below them, and descendants below.
    const maxDepth = 4; // generations below the focus generation
    const isFocus = person.id === focus.id;
    const role = roleForMapPerson(person, focus);
    const spouses = mapDisplay.showSpouses ? getSpouses(person) : [];

    // Mark spouses as rendered in this generation context to avoid duplicate top-level cards
    for (const sp of spouses) renderedAsMain.add(sp.id);

    let html = '<div class="map-family">';

    if (spouses.length <= 1) {
      const sp = spouses[0] || null;
      html += '<div class="map-row map-couple-row">';
      html += '<div class="map-spouses">';
      html += mapNodeHTML(person, role, isFocus, '');
      if (sp) {
        html += '<span class="map-spouse-link" aria-hidden="true"></span>';
        html += mapNodeHTML(sp, spouseRoleLabel(sp, person), sp.id === focus.id, '');
      }
      html += '</div>';
      html += '</div>';
      html += renderDescendantsForPair(person, sp, focus, depth, pathSet, renderedAsMain, maxDepth);
    } else {
      // Multiple spouses: show person, then one branch per spouse (with shared children only)
      html += '<div class="map-row map-couple-row">';
      html += '<div class="map-spouses">';
      html += mapNodeHTML(person, role, isFocus, '');
      html += '</div>';
      html += '</div>';

      const groups = buildSpouseChildGroups(person, spouses);
      if (mapDisplay.showDescendants && depth < maxDepth) {
        html += '<div class="map-connector-down" aria-hidden="true"></div>';
        html += '<div class="map-children-wrap">';
        html += '<div class="map-children-row' + (groups.length > 1 ? ' has-many' : '') + '">';

        for (const g of groups) {
          html += '<div class="map-child-branch">';
          html += '<div class="map-family">';

          if (g.spouse) {
            html += '<div class="map-row map-couple-row">';
            html += '<div class="map-spouses">';
            html += '<span class="map-pair-label" aria-hidden="true">dengan</span>';
            html += mapNodeHTML(g.spouse, spouseRoleLabel(g.spouse, person), g.spouse.id === focus.id, '');
            html += '</div>';
            html += '</div>';
          } else if (g.label) {
            html += '<div class="map-row map-couple-row">';
            html += '<div class="map-spouses">';
            html += '<span class="map-pair-label">' + escapeHtml(g.label) + '</span>';
            html += '</div>';
            html += '</div>';
          }

          if (g.kids.length > 0) {
            if (g.spouse || g.label) {
              html += '<div class="map-connector-down" aria-hidden="true"></div>';
            }
            html += '<div class="map-children-wrap">';
            html += '<div class="map-children-row' + (g.kids.length > 1 ? ' has-many' : '') + '">';
            for (const child of g.kids) {
              if (pathSet.has(child.id)) {
                html += '<div class="map-child-branch">';
                html += '<div class="map-family"><div class="map-row map-couple-row"><div class="map-spouses">';
                html += mapNodeHTML(child, childRoleLabel(child, person), child.id === focus.id, '');
                html += '</div></div></div>';
                html += '</div>';
                continue;
              }
              const nextPath = new Set(pathSet);
              nextPath.add(child.id);
              html += '<div class="map-child-branch">';
              html += renderPersonWithFamily(child, focus, depth + 1, nextPath, renderedAsMain);
              html += '</div>';
            }
            html += '</div></div>';
          } else if (g.spouse) {
            html += '<div class="map-connector-down" aria-hidden="true" style="opacity:0.35;"></div>';
            html += '<div class="map-more">Belum ada anak bersama</div>';
          }

          html += '</div>'; // map-family (branch)
          html += '</div>'; // map-child-branch
        }

        html += '</div></div>';
      } else if (mapDisplay.showDescendants) {
        // depth limit reached but there are spouses/groups
        const totalKids = groups.reduce((n, g) => n + g.kids.length, 0);
        if (totalKids > 0) {
          html += '<div class="map-connector-down" aria-hidden="true" style="opacity:0.35;"></div>';
          html += '<div class="map-more">+' + totalKids + ' keturunan lagi</div>';
        }
      }
    }

    html += '</div>';
    return html;
  }

  function buildSpouseChildGroups(person, spouses) {
    const groups = [];
    const knownSpouseIds = new Set(spouses.map(s => s.id));
    const kids = getChildren(person);

    // Children with no other parent (belong to this person only)
    const soloKids = sortPeople(kids.filter(k => {
      const others = (k.parentIds || []).filter(id => id !== person.id);
      return others.length === 0;
    }));
    if (soloKids.length > 0) {
      groups.push({ spouse: null, kids: soloKids, label: 'Tanpa pasangan tercatat' });
    }

    // One group per spouse (shared children only)
    for (const sp of spouses) {
      const shared = sortPeople(kids.filter(k => (k.parentIds || []).includes(sp.id)));
      groups.push({ spouse: sp, kids: shared });
    }

    // Children whose other parent is someone else (not in spouse list)
    const otherKids = sortPeople(kids.filter(k => {
      const others = (k.parentIds || []).filter(id => id !== person.id);
      return others.length > 0 && !others.some(id => knownSpouseIds.has(id));
    }));
    if (otherKids.length > 0) {
      groups.push({ spouse: null, kids: otherKids, label: 'Dengan orang tua lain' });
    }

    // If no groups at all (no spouses? shouldn't happen here) return empty
    return groups;
  }

  function renderDescendantsForPair(person, spouse, focus, depth, pathSet, renderedAsMain, maxDepth) {
    if (!mapDisplay.showDescendants) return '';
    const kids = getChildrenOfPair(person, spouse);
    if (kids.length === 0) return '';
    if (depth >= maxDepth) {
      return '<div class="map-connector-down" aria-hidden="true" style="opacity:0.35;"></div>' +
             '<div class="map-more">+' + kids.length + ' keturunan lagi</div>';
    }

    let html = '<div class="map-connector-down" aria-hidden="true"></div>';
    html += '<div class="map-children-wrap">';
    html += '<div class="map-children-row' + (kids.length > 1 ? ' has-many' : '') + '">';

    for (const child of kids) {
      if (pathSet.has(child.id)) {
        html += '<div class="map-child-branch">';
        html += '<div class="map-family"><div class="map-row map-couple-row"><div class="map-spouses">';
        html += mapNodeHTML(child, childRoleLabel(child, person), child.id === focus.id, '');
        html += '</div></div></div>';
        html += '</div>';
        continue;
      }
      const nextPath = new Set(pathSet);
      nextPath.add(child.id);
      html += '<div class="map-child-branch">';
      html += renderPersonWithFamily(child, focus, depth + 1, nextPath, renderedAsMain);
      html += '</div>';
    }

    html += '</div></div>';
    return html;
  }

  function getChildrenOfPair(person, spouse) {
    // Children belonging to this person. When a spouse is specified, only include
    // children that are shared with that spouse OR have no other parent recorded.
    // Children linked to a different other parent are excluded (prevents showing
    // step-children from another spouse as if they belong to this pair).
    const kids = getChildren(person);
    if (!spouse) {
      return sortPeople(kids);
    }
    return sortPeople(kids.filter(k => {
      const pids = k.parentIds || [];
      if (!pids.includes(person.id)) return false;
      const others = pids.filter(id => id !== person.id);
      if (others.length === 0) return true; // only this person as parent
      return others.includes(spouse.id); // shared with this spouse
    }));
  }

  function roleForMapPerson(person, focus) {
    if (person.id === focus.id) return 'Fokus';
    // if sibling of focus
    const focusParents = new Set((focus.parentIds || []));
    const isSibling = (person.parentIds || []).some(pid => focusParents.has(pid));
    if (isSibling) return siblingRoleLabel(person, focus);
    // if parent
    if ((focus.parentIds || []).includes(person.id)) return parentRoleLabel(person, focus);
    // if child
    if ((focus.childIds || []).includes(person.id)) return childRoleLabel(person, focus);
    // fallback
    if (person.gender === 'male') return 'Laki-laki';
    if (person.gender === 'female') return 'Perempuan';
    return 'Anggota';
  }

  function hasDeeperDescendants(person, levels) {
    const kids = getChildren(person);
    if (kids.length === 0) return false;
    if (levels <= 1) return true;
    return kids.some(k => hasDeeperDescendants(k, levels - 1));
  }

  function orderLabelForContext(person, focus) {
    if (!person || !focus || !person.order) return '';
    const ord = person.order;
    if ((focus.childIds || []).includes(person.id)) return 'Anak ke-' + ord;
    const focusParents = new Set(focus.parentIds || []);
    const isSibling = person.id !== focus.id && (person.parentIds || []).some(pid => focusParents.has(pid));
    if (isSibling) return 'Saudara ke-' + ord;
    if (person.id === focus.id && (focus.parentIds || []).length > 0) {
      // if focus is in same generation as siblings, show as saudara/anak ke
      return 'Anak ke-' + ord;
    }
    return '';
  }

  function mapHoverMeta(person, focus) {
    const parts = [];
    const ord = orderLabelForContext(person, focus);
    if (ord) parts.push(ord);
    return parts.join(' · ');
  }

  function mapNodeHTML(person, roleLabel, isFocus, extra) {
    const focusClass = isFocus ? ' is-focus' : '';
    const safeName = escapeHtml(person.name);
    const safeRole = escapeHtml(roleLabel || '');
    const safeId = escapeHtml(person.id);
    const extraHtml = extra ? '<span class="map-card-note">' + escapeHtml(extra) + '</span>' : '';
    const noteSnippet = (!extra && person.note) ? '<span class="map-card-note">' + escapeHtml(person.note) + '</span>' : '';
    const metaLine = person.birth ? '<span class="map-card-note">Lahir ' + escapeHtml(person.birth) + '</span>' : '';
    const bottom = extraHtml || metaLine || noteSnippet;

    const rels = getCustomRelationsForPerson(person.id);
    const relBadges = rels.length ? ('<span class="map-rel-badges">' + rels.slice(0,3).map(r => {
      const c = sanitizeColor(r.color);
      return '<span class="map-rel-badge" style="--rel-color:' + c + '" title="' + escapeHtml(r.label) + '"></span>';
    }).join('') + (rels.length > 3 ? '<span class="map-rel-more">+' + (rels.length-3) + '</span>' : '') + '</span>') : '';

    const focus = getFocusPerson();
    const hoverMeta = mapHoverMeta(person, focus);
    const hoverHtml = hoverMeta ? '<span class="map-hover-meta">' + escapeHtml(hoverMeta) + '</span>' : '';
    const titleText = hoverMeta ? (safeName + ' — ' + escapeHtml(hoverMeta)) : ('Fokus ke ' + safeName);

    return '' +
      '<div class="map-node" data-map-person="' + safeId + '">' +
        '<div class="map-card-wrap">' +
          '<button type="button" class="map-card' + focusClass + '" data-focus-id="' + safeId + '" title="' + titleText + '">' +
            '<span class="map-card-role">' + safeRole + '</span>' +
            '<span class="map-card-name">' + safeName + '</span>' +
            bottom +
            hoverHtml +
            relBadges +
          '</button>' +
          '<div class="card-actions map-card-actions" aria-label="Aksi untuk ' + safeName + '">' +
            '<button type="button" class="card-action-btn" data-edit-id="' + safeId + '" aria-label="Ubah ' + safeName + '" title="Ubah">' + iconEdit() + '</button>' +
            '<button type="button" class="card-action-btn card-action-btn-danger" data-delete-id="' + safeId + '" aria-label="Hapus ' + safeName + '" title="Hapus">' + iconTrash() + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function mapPlaceholderNode(title, subtitle) {
    return '' +
      '<div class="map-node">' +
        '<div class="map-card is-muted" aria-hidden="true" style="cursor:default;">' +
          '<span class="map-card-role">Kosong</span>' +
          '<span class="map-card-name" style="color:#7A7772;font-weight:500;">' + escapeHtml(title) + '</span>' +
          '<span class="map-card-note">' + escapeHtml(subtitle) + '</span>' +
        '</div>' +
      '</div>';
  }

  function renderCustomRelationLines() {
    const container = document.getElementById('treeMap');
    if (!container) return;
    // remove old overlay
    const oldSvg = container.querySelector('.map-lines-overlay');
    if (oldSvg) oldSvg.remove();

    const rels = (state.customRelations || []).filter(r => personById(r.fromId) && personById(r.toId));
    if (rels.length === 0) return;

    const nodes = Array.from(container.querySelectorAll('[data-map-person]'));
    const pos = new Map();
    const cRect = container.getBoundingClientRect();
    const z = mapView.zoom || 1;

    // Because the map is transformed (translate+scale), convert viewport coords to
    // local map content coords by removing the container's screen rect and dividing by zoom.
    for (const node of nodes) {
      const id = node.getAttribute('data-map-person');
      const card = node.querySelector('.map-card');
      if (!id || !card) continue;
      const r = card.getBoundingClientRect();
      const left = (r.left - cRect.left) / z;
      const top = (r.top - cRect.top) / z;
      const w = r.width / z;
      const h = r.height / z;
      pos.set(id, {
        cx: left + (w / 2),
        cy: top + (h / 2),
        top: top,
        bottom: top + h,
        left: left,
        right: left + w,
        w: w,
        h: h
      });
    }

    const visible = rels.filter(r => pos.has(r.fromId) && pos.has(r.toId));
    if (visible.length === 0) return;

    const width = container.scrollWidth;
    const height = container.scrollHeight;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.classList.add('map-lines-overlay');
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(height));
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);

    visible.forEach((r, i) => {
      const a = pos.get(r.fromId);
      const b = pos.get(r.toId);
      const color = sanitizeColor(r.color);
      // curve: if mostly vertical, bend horizontally; if horizontal, bend vertically
      const dx = b.cx - a.cx;
      const dy = b.cy - a.cy;
      const mx = (a.cx + b.cx) / 2;
      const my = (a.cy + b.cy) / 2;
      const bend = Math.min(80, Math.max(26, Math.abs(dx) * 0.2 + Math.abs(dy) * 0.2));
      let c1x, c1y, c2x, c2y;
      if (Math.abs(dx) > Math.abs(dy)) {
        c1x = mx; c1y = my - bend;
        c2x = mx; c2y = my - bend;
      } else {
        c1x = mx + bend; c1y = my;
        c2x = mx + bend; c2y = my;
      }
      const path = document.createElementNS(ns, 'path');
      const d = 'M ' + a.cx + ' ' + a.cy + ' Q ' + c1x + ' ' + c1y + ' ' + b.cx + ' ' + b.cy;
      path.setAttribute('d', d);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', color);
      path.setAttribute('stroke-width', '2');
      path.setAttribute('stroke-dasharray', '6 4');
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('opacity', '0.9');
      svg.appendChild(path);

      // label
      const label = (r.label || '').trim();
      if (label) {
        const tx = (a.cx + 2 * c1x + b.cx) / 4;
        const ty = (a.cy + 2 * c1y + b.cy) / 4;
        const text = document.createElementNS(ns, 'text');
        text.setAttribute('x', String(tx));
        text.setAttribute('y', String(ty - 4));
        text.setAttribute('text-anchor', 'middle');
        text.setAttribute('font-size', '11');
        text.setAttribute('font-family', 'DM Sans, sans-serif');
        text.setAttribute('fill', color);
        text.textContent = label;
        // background for readability
        // Approximate bg using a rect added after measuring isn't easy without DOM; add stroke outline
        text.setAttribute('paint-order', 'stroke');
        text.setAttribute('stroke', '#FCFBF9');
        text.setAttribute('stroke-width', '4');
        text.setAttribute('stroke-linejoin', 'round');
        svg.appendChild(text);
      }
    });

    container.appendChild(svg);
  }


})();
