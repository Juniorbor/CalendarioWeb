(() => {
  const MONTHS_PT = [
    'JANEIRO',
    'FEVEREIRO',
    'MARÇO',
    'ABRIL',
    'MAIO',
    'JUNHO',
    'JULHO',
    'AGOSTO',
    'SETEMBRO',
    'OUTUBRO',
    'NOVEMBRO',
    'DEZEMBRO',
  ];

  const MONTHS_CAP = [
    'Janeiro',
    'Fevereiro',
    'Março',
    'Abril',
    'Maio',
    'Junho',
    'Julho',
    'Agosto',
    'Setembro',
    'Outubro',
    'Novembro',
    'Dezembro',
  ];

  const WEEKDAYS_CAP = [
    'Domingo',
    'Segunda-feira',
    'Terça-feira',
    'Quarta-feira',
    'Quinta-feira',
    'Sexta-feira',
    'Sábado',
  ];

  const LIT_LABELS = {
    branco: 'Branco',
    verde: 'Verde',
    vermelho: 'Vermelho',
    roxo: 'Roxo',
    rosa: 'Rosa',
    dourado: 'Dourado',
    preto: 'Preto',
  };

  const ROLE_LABELS = {
    admin: 'Administrador',
    editor: 'Editor',
    viewer: 'Visualizador',
  };

  const THEME_LABELS = {
    finados: 'Finados',
    culto: 'Culto',
    biblia: 'Bíblia',
    cruz: 'Páscoa / Cruz',
    anonovo: 'Ano Novo',
    natal: 'Natal',
    consciencia: 'Consciência Negra',
    brasil: 'Brasil',
    formacao: 'Formação',
    reuniao: 'Reunião',
    aniversario: 'Aniversário',
    citacao: 'Reflexão',
    eucaristia: 'Santa Ceia',
    trabalho: 'Trabalho',
    coracao: 'Ação Social',
    musica: 'Música / Coral',
    carnaval: 'Carnaval',
  };

  const state = {
    user: null,
    publicMode:
      window.location.pathname === '/comunidade' ||
      new URLSearchParams(window.location.search).get('modo') === 'comunidade',
    viewMode: 'grid',
    notepadTab: 'tomorrow',
    today: {
      year: new Date().getFullYear(),
      month: new Date().getMonth() + 1,
      day: new Date().getDate(),
    },
    viewYear: new Date().getFullYear(),
    viewMonth: new Date().getMonth() + 1,
    monthData: { verse: '', versePinned: false, cells: {} },
    monthBirthdays: [],
    allBirthdays: [],
    cloudDbConnected: false,
    yearOverviewYear: new Date().getFullYear(),
    deferredInstallPrompt: null,
    editingCellKey: null,
    editingCellInfo: null,
    cellModalDirty: false,
    selectedLitColor: '',
    selectedCellColor: '',
    selectedThemeImage: '',
    customImageData: '',
    flashCellKey: null,
    dragSourceKey: null,
    lastUndo: null,
  };

  function normalizeTextForMatch(text) {
    return (text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function detectThemeKey(text) {
    const t = normalizeTextForMatch(text);
    if (!t.trim()) return '';
    if (/(finado|memoria|falecid|saudade|luto)/.test(t)) return 'finados';
    if (/(ano novo|confraterniza|reveillon)/.test(t)) return 'anonovo';
    if (/(natal|advento|presepio)/.test(t)) return 'natal';
    if (/(pascoa|sexta-feira santa|sexta feira santa|paixao|crucific|ressurreic|cruz)/.test(t)) return 'cruz';
    if (/(corpus christi|santa ceia|eucarist|\bceia\b)/.test(t)) return 'eucaristia';
    if (/(consciencia negra|zumbi)/.test(t)) return 'consciencia';
    if (/(independencia|republica|tiradentes|patria|brasil)/.test(t)) return 'brasil';
    if (/(carnaval)/.test(t)) return 'carnaval';
    if (/(trabalho|trabalhador)/.test(t)) return 'trabalho';
    if (/(teologic|formacao|estudo|curso|palestra|seminario|escola|ensino)/.test(t)) return 'formacao';
    if (/(biblia|evangelho|palavra|salmo|escritura)/.test(t)) return 'biblia';
    if (/(reuniao|assembleia|diretoria|conselho|presbiterio|encontro)/.test(t)) return 'reuniao';
    if (/(aniversario|parabens|comemoracao)/.test(t)) return 'aniversario';
    if (/(coral|musica|louvor|cantico|ensaio|cantata)/.test(t)) return 'musica';
    if (/(crianca|aparecida|social|caridade|doacao|diaconia|maes|pais)/.test(t)) return 'coracao';
    if (/(citacao|reflexao|lutero|lema|meditacao)/.test(t)) return 'citacao';
    if (/(culto|missa|epifania|igreja|oracao|vigilia|adoracao|batismo|confirmacao)/.test(t)) return 'culto';
    return '';
  }

  function resolveThemeImage(cellData, fallbackText) {
    if (cellData && cellData.customImage) {
      return { src: cellData.customImage, alt: cellData.title || fallbackText || 'Imagem do tema' };
    }
    if (
      cellData &&
      cellData.themeImage &&
      cellData.themeImage !== 'none' &&
      THEME_LABELS[cellData.themeImage]
    ) {
      return {
        src: `/images/themes/${cellData.themeImage}.svg`,
        alt: THEME_LABELS[cellData.themeImage],
      };
    }
    return null;
  }

  const $ = (id) => document.getElementById(id);

  // =========================
  // UTILITÁRIOS DE DATA & FERIADOS BR
  // =========================
  function getEasterDate(year) {
    // Algoritmo de Meeus/Jones/Butcher
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(year, month - 1, day);
  }

  function addDays(date, days) {
    const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    copy.setDate(copy.getDate() + days);
    return copy;
  }

  function getBrazilianHolidays(year) {
    const map = {
      '1-1': 'Ano Novo (Confraternização Universal)',
      '4-21': 'Tiradentes',
      '5-1': 'Dia do Trabalho',
      '9-7': 'Independência do Brasil',
      '10-12': 'Nossa Senhora Aparecida / Dia das Crianças',
      '11-2': 'Finados',
      '11-15': 'Proclamação da República',
      '11-20': 'Dia da Consciência Negra',
      '12-25': 'Natal',
    };
    const easter = getEasterDate(year);
    const addMovable = (offset, label) => {
      const dt = addDays(easter, offset);
      map[`${dt.getMonth() + 1}-${dt.getDate()}`] = label;
    };
    addMovable(-47, 'Carnaval');
    addMovable(-2, 'Sexta-Feira Santa');
    addMovable(0, 'Páscoa');
    addMovable(60, 'Corpus Christi');
    return map;
  }

  function normalizeTagClass(tag) {
    const clean = (tag || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (clean.includes('feriado')) return 'tag-feriado';
    if (clean.includes('culto')) return 'tag-culto';
    if (clean.includes('reuniao')) return 'tag-reuniao';
    if (clean.includes('evento')) return 'tag-evento';
    if (clean.includes('formacao')) return 'tag-formacao';
    if (clean.includes('citacao')) return 'tag-citacao';
    if (clean.includes('aniversario')) return 'tag-aniversario';
    return '';
  }

  function formatDateTimePt(iso) {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleString('pt-BR');
    } catch {
      return iso;
    }
  }

  // =========================
  // EDITOR RICO SEGURO (NEGRITO, ITÁLICO, SUBLINHADO E CORES)
  // =========================
  let savedRichRange = null;

  function sanitizeSafeColorClient(raw) {
    if (typeof raw !== 'string') return '';
    const c = raw.trim().toLowerCase();
    if (/^#[0-9a-f]{3}$/.test(c) || /^#[0-9a-f]{6}$/.test(c)) return c;
    const m = c.match(/^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/);
    if (m) {
      return `rgb(${Math.min(255, Number(m[1]))}, ${Math.min(255, Number(m[2]))}, ${Math.min(255, Number(m[3]))})`;
    }
    return '';
  }

  function buildSanitizedRichFragment(html) {
    const frag = document.createDocumentFragment();
    if (typeof html !== 'string' || !html.trim()) return frag;

    const parsed = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
    const root = parsed.body.firstElementChild;
    if (!root) return frag;

    function walk(node, targetParent) {
      if (node.nodeType === Node.TEXT_NODE) {
        if (node.nodeValue) {
          targetParent.appendChild(document.createTextNode(node.nodeValue));
        }
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;

      const tag = node.tagName.toLowerCase();
      if (tag === 'script' || tag === 'style' || tag === 'iframe' || tag === 'object') return;

      if (tag === 'br') {
        targetParent.appendChild(document.createElement('br'));
        return;
      }

      if (tag === 'div' || tag === 'p') {
        if (targetParent.childNodes.length > 0 && targetParent.lastChild.nodeName !== 'BR') {
          targetParent.appendChild(document.createElement('br'));
        }
      }

      const safeColor = sanitizeSafeColorClient(
        node.style?.color || node.getAttribute('color') || ''
      );
      const fw = (node.style?.fontWeight || '').toLowerCase();
      const isBold =
        tag === 'b' || tag === 'strong' || fw === 'bold' || fw === 'bolder' || Number(fw) >= 600;
      const isItalic =
        tag === 'i' || tag === 'em' || (node.style?.fontStyle || '').toLowerCase() === 'italic';
      const isUnderline =
        tag === 'u' ||
        (node.style?.textDecoration || '').includes('underline') ||
        (node.style?.textDecorationLine || '').includes('underline');

      let outer = null;
      let inner = targetParent;

      const wrapWith = (el) => {
        if (!outer) {
          outer = el;
        } else {
          inner.appendChild(el);
        }
        inner = el;
      };

      if (safeColor) {
        const sp = document.createElement('span');
        sp.style.color = safeColor;
        wrapWith(sp);
      }
      if (isBold) wrapWith(document.createElement('b'));
      if (isItalic) wrapWith(document.createElement('i'));
      if (isUnderline) wrapWith(document.createElement('u'));

      node.childNodes.forEach((child) => walk(child, inner));
      if (outer && outer.childNodes.length > 0) {
        targetParent.appendChild(outer);
      }
    }

    root.childNodes.forEach((child) => walk(child, frag));
    return frag;
  }

  function renderRichNotesInto(containerEl, cellData) {
    if (!containerEl) return;
    containerEl.innerHTML = '';
    if (cellData && cellData.notesHtml) {
      containerEl.appendChild(buildSanitizedRichFragment(cellData.notesHtml));
    } else if (cellData && cellData.notes) {
      containerEl.textContent = cellData.notes;
    }
  }

  function setRichEditorContent(editorEl, cellData) {
    if (!editorEl) return;
    editorEl.innerHTML = '';
    if (cellData && cellData.notesHtml) {
      editorEl.appendChild(buildSanitizedRichFragment(cellData.notesHtml));
    } else if (cellData && cellData.notes) {
      const lines = String(cellData.notes).split(/\r?\n/);
      lines.forEach((ln, idx) => {
        if (idx > 0) editorEl.appendChild(document.createElement('br'));
        if (ln) editorEl.appendChild(document.createTextNode(ln));
      });
    }
  }

  function serializeRichEditor(editorEl) {
    if (!editorEl) return { plain: '', html: '' };
    const frag = buildSanitizedRichFragment(editorEl.innerHTML);
    const wrap = document.createElement('div');
    wrap.appendChild(frag);
    // Remove trailing <br> vazios inseridos pelo navegador
    while (wrap.lastChild && wrap.lastChild.nodeName === 'BR') {
      wrap.removeChild(wrap.lastChild);
    }

    // Extrair texto puro preservando quebras de linha
    const plainLines = [];
    function extractText(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        plainLines.push(node.nodeValue || '');
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        if (node.tagName.toLowerCase() === 'br') {
          plainLines.push('\n');
        } else {
          node.childNodes.forEach(extractText);
        }
      }
    }
    wrap.childNodes.forEach(extractText);
    const plain = plainLines.join('').replace(/\u00a0/g, ' ').trim();
    if (!plain) return { plain: '', html: '' };
    return {
      plain: plain.slice(0, 1500),
      html: wrap.innerHTML.slice(0, 4500),
    };
  }

  function saveRichSelection() {
    const editor = $('cellNotes');
    const sel = window.getSelection();
    if (!editor || !sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (editor.contains(range.commonAncestorContainer)) {
      savedRichRange = range.cloneRange();
    }
  }

  function restoreRichSelection() {
    const editor = $('cellNotes');
    if (!editor) return;
    editor.focus();
    if (savedRichRange) {
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(savedRichRange);
    }
  }

  let activeRichColor = '';

  function normalizeColorToRgb(colorStr) {
    if (!colorStr) return '';
    const c = colorStr.trim().toLowerCase();
    if (/^rgb\(/.test(c)) return c.replace(/\s+/g, '');
    if (/^#[0-9a-f]{6}$/.test(c)) {
      const r = parseInt(c.slice(1, 3), 16);
      const g = parseInt(c.slice(3, 5), 16);
      const b = parseInt(c.slice(5, 7), 16);
      return `rgb(${r},${g},${b})`;
    }
    return c;
  }

  function updateRichToolbarState() {
    const editor = $('cellNotes');
    const sel = window.getSelection();
    const inside = Boolean(
      editor &&
        sel &&
        sel.rangeCount > 0 &&
        editor.contains(sel.anchorNode)
    );
    document.querySelectorAll('.rich-btn[data-cmd]').forEach((btn) => {
      let active = false;
      if (inside) {
        try {
          active = Boolean(document.queryCommandState(btn.dataset.cmd));
        } catch {}
      }
      btn.classList.toggle('active', active);
    });

    let curColor = '';
    if (inside) {
      try {
        curColor = normalizeColorToRgb(document.queryCommandValue('foreColor'));
      } catch {}
    }
    document.querySelectorAll('.rich-color-dot[data-color]').forEach((dot) => {
      const dotRgb = normalizeColorToRgb(dot.dataset.color);
      dot.classList.toggle('active', Boolean(curColor && dotRgb === curColor));
    });
  }

  function applyRichFormatCmd(cmd) {
    const editor = $('cellNotes');
    if (!editor) return;
    editor.focus();
    const sel = window.getSelection();
    const isCollapsed = Boolean(!sel || sel.isCollapsed);
    let colorBefore = '';
    if (isCollapsed) {
      try {
        colorBefore = sanitizeSafeColorClient(document.queryCommandValue('foreColor')) || activeRichColor;
      } catch {
        colorBefore = activeRichColor;
      }
    }
    try {
      document.execCommand('styleWithCSS', false, true);
      document.execCommand(cmd, false, null);
      // Garante que em cursor vazio a cor escolhida antes de clicar em Negrito/Itálico/Sublinhado não seja perdida
      if (isCollapsed && colorBefore) {
        document.execCommand('foreColor', false, colorBefore);
      }
    } catch {}
    saveRichSelection();
    updateRichToolbarState();
    markCellDirty();
  }

  function applyRichTextColor(hexColor) {
    const editor = $('cellNotes');
    const safe = sanitizeSafeColorClient(hexColor);
    if (!editor || !safe) return;
    activeRichColor = safe;
    editor.focus();
    try {
      document.execCommand('styleWithCSS', false, true);
      document.execCommand('foreColor', false, safe);
    } catch {}
    saveRichSelection();
    updateRichToolbarState();
    markCellDirty();
  }

  let toastTimer = null;
  let activeUndoHandler = null;
  function showToast(message, type = 'info', undoHandler = null) {
    const el = $('toast');
    const txt = $('toastText');
    const act = $('toastActionBtn');
    if (txt) txt.textContent = message;
    else el.textContent = message;

    activeUndoHandler = typeof undoHandler === 'function' ? undoHandler : null;
    if (activeUndoHandler) {
      state.lastUndo = activeUndoHandler;
      updateUndoButtonUi();
    }
    if (act) {
      act.classList.toggle('hidden', !activeUndoHandler);
    }

    el.className = `toast ${type === 'success' ? 'toast-success' : type === 'error' ? 'toast-error' : ''}`;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.add('hidden');
    }, activeUndoHandler ? 8000 : 3400);
  }

  function updateUndoButtonUi() {
    const btn = $('undoToolbarBtn');
    if (btn) {
      btn.classList.toggle('hidden', !canEdit() || !state.lastUndo);
    }
  }

  async function runLastUndo() {
    const fn = state.lastUndo;
    if (!fn || !canEdit()) return;
    state.lastUndo = null;
    activeUndoHandler = null;
    updateUndoButtonUi();
    $('toast').classList.add('hidden');
    await fn();
  }

  const TOKEN_STORAGE_KEY = 'calendario_auth_token';
  const CRED_PROOF_STORAGE_KEY = 'calendario_cred_proof';
  const CACHE_STORAGE_KEY = 'calendario_months_cache';
  const VAULT_SNAPSHOTS_KEY = 'calendario_vault_snapshots_v1';
  const DELETED_CELLS_KEY = 'calendario_deleted_cells_v1';
  const CLOUD_WARN_DISMISSED_KEY = 'calendario_cloud_warn_dismissed';

  function getStoredToken() {
    try {
      return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  }

  function setStoredToken(token) {
    try {
      if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
      else localStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {}
  }

  function getStoredCredProof() {
    try {
      return localStorage.getItem(CRED_PROOF_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  }

  function setStoredCredProof(proof) {
    try {
      if (proof) localStorage.setItem(CRED_PROOF_STORAGE_KEY, proof);
      else localStorage.removeItem(CRED_PROOF_STORAGE_KEY);
    } catch {}
  }

  // =========================
  // COFRE DE SEGURANÇA (LOCALSTORAGE + INDEXEDDB + MESCLAGEM ANTI-PERDA)
  // =========================
  function openVaultIdb() {
    return new Promise((resolve) => {
      if (typeof indexedDB === 'undefined') return resolve(null);
      try {
        const req = indexedDB.open('CalendarioParoquiaVault', 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('kv')) {
            db.createObjectStore('kv');
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async function idbPutVault(key, value) {
    const db = await openVaultIdb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction('kv', 'readwrite');
        tx.objectStore('kv').put(value, key);
        tx.oncomplete = () => {
          db.close();
          resolve(true);
        };
        tx.onerror = () => {
          db.close();
          resolve(false);
        };
      } catch {
        try { db.close(); } catch {}
        resolve(false);
      }
    });
  }

  async function idbGetVault(key) {
    const db = await openVaultIdb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction('kv', 'readonly');
        const req = tx.objectStore('kv').get(key);
        req.onsuccess = () => {
          const val = req.result || null;
          db.close();
          resolve(val);
        };
        req.onerror = () => {
          db.close();
          resolve(null);
        };
      } catch {
        try { db.close(); } catch {}
        resolve(null);
      }
    });
  }

  function isSeedPlaceholderCell(cell) {
    if (!cell || typeof cell !== 'object') return false;
    return (
      cell.title === 'Culto Dominical' &&
      cell.notes === 'Clique neste quadrado para editar horários e avisos.' &&
      !cell.notesHtml &&
      (!Array.isArray(cell.schedule) || cell.schedule.length === 0) &&
      (!Array.isArray(cell.team) || cell.team.length === 0)
    );
  }

  function countRealUserCells(months) {
    let total = 0;
    if (!months || typeof months !== 'object') return 0;
    for (const [mKey, mObj] of Object.entries(months)) {
      if (mKey === '2027-01') continue; // ignora mês de demonstração padrão na contagem de dados do usuário
      const cells = mObj?.cells || {};
      for (const cell of Object.values(cells)) {
        if (!cell || typeof cell !== 'object') continue;
        if (isSeedPlaceholderCell(cell)) continue;
        const hasReal = Boolean(
          cell.title ||
            cell.notes ||
            cell.notesHtml ||
            cell.tag ||
            (Array.isArray(cell.schedule) && cell.schedule.length > 0) ||
            (Array.isArray(cell.team) && cell.team.length > 0) ||
            cell.liturgicalColor ||
            cell.cellColor
        );
        if (hasReal) total += 1;
      }
    }
    return total;
  }

  function countAllFilledCells(months) {
    let total = 0;
    if (!months || typeof months !== 'object') return 0;
    for (const mObj of Object.values(months)) {
      const cells = mObj?.cells || {};
      for (const cell of Object.values(cells)) {
        if (!cell || typeof cell !== 'object') continue;
        if (isSeedPlaceholderCell(cell)) continue;
        total += 1;
      }
    }
    return total;
  }

  function readDeletedCellsMap() {
    try {
      const raw = localStorage.getItem(DELETED_CELLS_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return {};
      const cutoff = Date.now() - 1000 * 60 * 60 * 24 * 60;
      const pruned = {};
      for (const [k, ts] of Object.entries(parsed)) {
        if (Number(ts) > cutoff) pruned[k] = Number(ts);
      }
      return pruned;
    } catch {
      return {};
    }
  }

  function writeDeletedCellsMap(map) {
    try {
      localStorage.setItem(DELETED_CELLS_KEY, JSON.stringify(map || {}));
    } catch {}
  }

  function recordCellDeletion(year, month, cellKey) {
    const mKey = `${year}-${String(month).padStart(2, '0')}`;
    const map = readDeletedCellsMap();
    map[`${mKey}:${cellKey}`] = Date.now();
    writeDeletedCellsMap(map);
  }

  function clearCellDeletion(year, month, cellKey) {
    const mKey = `${year}-${String(month).padStart(2, '0')}`;
    const map = readDeletedCellsMap();
    if (map[`${mKey}:${cellKey}`]) {
      delete map[`${mKey}:${cellKey}`];
      writeDeletedCellsMap(map);
    }
  }

  function getCellTimestampMs(cell) {
    if (!cell || !cell.updatedAt) return 0;
    const t = Date.parse(cell.updatedAt);
    return Number.isFinite(t) ? t : 0;
  }

  function mergeMonthClient(serverMonth, localMonth, mKey, deletedMap = {}, serverUpdatedAt = 0) {
    const sMonth = serverMonth || { verse: '', versePinned: false, cells: {} };
    const lMonth = localMonth || { verse: '', versePinned: false, cells: {} };
    const outCells = {};
    const cellKeys = new Set([
      ...Object.keys(sMonth.cells || {}),
      ...Object.keys(lMonth.cells || {}),
    ]);

    for (const cKey of cellKeys) {
      const sCell = sMonth.cells?.[cKey] || null;
      const lCell = lMonth.cells?.[cKey] || null;
      const delTs = Number(deletedMap[`${mKey}:${cKey}`]) || 0;

      if (!sCell && lCell) {
        if (delTs > 0 && delTs >= getCellTimestampMs(lCell)) continue;
        outCells[cKey] = lCell;
        continue;
      }
      if (sCell && !lCell) {
        if (delTs > 0 && delTs >= getCellTimestampMs(sCell)) continue;
        outCells[cKey] = sCell;
        continue;
      }
      if (sCell && lCell) {
        const sSeed = isSeedPlaceholderCell(sCell);
        const lSeed = isSeedPlaceholderCell(lCell);
        if (sSeed && !lSeed) {
          outCells[cKey] = lCell;
        } else if (!sSeed && lSeed) {
          outCells[cKey] = sCell;
        } else {
          outCells[cKey] = getCellTimestampMs(lCell) >= getCellTimestampMs(sCell) ? lCell : sCell;
        }
      }
    }

    const useLocalVerse =
      (serverUpdatedAt === 0 && Boolean(lMonth.verse)) ||
      getCellTimestampMs(lMonth) > getCellTimestampMs(sMonth) ||
      (!sMonth.verse && Boolean(lMonth.verse));

    return {
      verse: useLocalVerse ? lMonth.verse || '' : sMonth.verse || '',
      versePinned: useLocalVerse ? Boolean(lMonth.versePinned) : Boolean(sMonth.versePinned),
      updatedBy: useLocalVerse ? lMonth.updatedBy || sMonth.updatedBy : sMonth.updatedBy,
      updatedAt: useLocalVerse ? lMonth.updatedAt || sMonth.updatedAt : sMonth.updatedAt,
      cells: outCells,
    };
  }

  function mergeMonthsClient(serverMonths, localMonths, deletedMap = {}, serverUpdatedAt = 0) {
    const merged = {};
    const allKeys = new Set([
      ...Object.keys(serverMonths || {}),
      ...Object.keys(localMonths || {}),
    ]);
    for (const mKey of allKeys) {
      merged[mKey] = mergeMonthClient(
        serverMonths?.[mKey],
        localMonths?.[mKey],
        mKey,
        deletedMap,
        serverUpdatedAt
      );
    }
    return merged;
  }

  function readCachedMonths() {
    try {
      const raw = localStorage.getItem(CACHE_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.months === 'object') return parsed;
    } catch {}
    return null;
  }

  function readVaultSnapshots() {
    try {
      const raw = localStorage.getItem(VAULT_SNAPSHOTS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveVaultSnapshot(months, updatedAt, birthdays, reason = 'Salvamento automático') {
    if (!months || typeof months !== 'object') return;
    const realCount = countRealUserCells(months);
    const allCount = countAllFilledCells(months);
    const snap = {
      id: `snap-${Date.now()}`,
      savedAt: Number(updatedAt) || Date.now(),
      reason,
      realCellsCount: realCount,
      allCellsCount: allCount,
      monthsCount: Object.keys(months).length,
      months: JSON.parse(JSON.stringify(months)),
      birthdays: Array.isArray(birthdays) ? JSON.parse(JSON.stringify(birthdays)) : [],
    };

    // Espelha no IndexedDB (sobrevive mesmo se LocalStorage ficar cheio)
    idbPutVault('latest', snap);
    idbGetVault('richest').then((prevRich) => {
      if (!prevRich || realCount >= (prevRich.realCellsCount || 0)) {
        idbPutVault('richest', snap);
      }
    });

    try {
      const existing = readVaultSnapshots();
      // Encontra o ponto mais completo anterior para nunca perdê-lo na rotação
      let richest = null;
      for (const s of existing) {
        if (!richest || (s.realCellsCount || 0) > (richest.realCellsCount || 0)) {
          richest = s;
        }
      }

      // Evita duplicar snapshots idênticos seguidos em menos de 3 segundos
      const filtered = existing.filter((s) => Math.abs((s.savedAt || 0) - snap.savedAt) > 2500 || s.realCellsCount !== snap.realCellsCount);
      filtered.unshift(snap);

      let trimmed = filtered.slice(0, 12);
      if (richest && (richest.realCellsCount || 0) > realCount && !trimmed.some((s) => s.id === richest.id)) {
        trimmed.push(richest);
      }
      localStorage.setItem(VAULT_SNAPSHOTS_KEY, JSON.stringify(trimmed));
    } catch {
      // Se estourar cota de localStorage (ex.: muitas imagens customizadas), mantém ao menos os 3 mais recentes + o mais completo
      try {
        localStorage.setItem(VAULT_SNAPSHOTS_KEY, JSON.stringify([snap]));
      } catch {}
    }
  }

  function writeCachedMonths(months, updatedAt, birthdays = null, { forceReplace = false, reason = '' } = {}) {
    if (!months || typeof months !== 'object') return;
    const prev = readCachedMonths() || { months: {}, birthdays: [], updatedAt: 0 };
    const prevReal = countRealUserCells(prev.months);
    const nextReal = countRealUserCells(months);

    // TRAVA ANTI-PERDA: nunca permite que uma resposta vazia/fria apague dados reais do cache local!
    if (!forceReplace && prevReal > 0 && nextReal === 0) {
      return;
    }

    const finalBirthdays = Array.isArray(birthdays) ? birthdays : prev.birthdays || [];
    const finalUpdatedAt = Number(updatedAt) || Date.now();
    try {
      localStorage.setItem(
        CACHE_STORAGE_KEY,
        JSON.stringify({
          months,
          birthdays: finalBirthdays,
          updatedAt: finalUpdatedAt,
        })
      );
    } catch {}

    if (reason || nextReal > 0) {
      saveVaultSnapshot(months, finalUpdatedAt, finalBirthdays, reason || 'Cópia automática do calendário');
    }
  }

  async function getBestLocalVaultData() {
    const lsMain = readCachedMonths();
    const lsSnaps = readVaultSnapshots();
    const idbLatest = await idbGetVault('latest');
    const idbRichest = await idbGetVault('richest');

    const candidates = [lsMain, ...lsSnaps, idbLatest, idbRichest].filter(
      (c) => c && c.months && typeof c.months === 'object'
    );
    if (!candidates.length) return null;

    // Prioriza o candidato que tem dados reais do usuário mais recentes (e nunca deixa um seed vazio vencer um cofre preenchido)
    candidates.sort((a, b) => {
      const aReal = countRealUserCells(a.months);
      const bReal = countRealUserCells(b.months);
      if (aReal > 0 && bReal === 0) return -1;
      if (bReal > 0 && aReal === 0) return 1;
      const aTs = Number(a.updatedAt || a.savedAt || 0);
      const bTs = Number(b.updatedAt || b.savedAt || 0);
      if (bTs !== aTs) return bTs - aTs;
      return bReal - aReal;
    });
    return candidates[0];
  }

  async function syncWithServer({ forceRestore = false, explicitData = null, silent = false } = {}) {
    try {
      const bestLocal = explicitData || (await getBestLocalVaultData());
      const deletedCells = readDeletedCellsMap();
      const localRealBefore = bestLocal ? countRealUserCells(bestLocal.months) : 0;
      const body =
        bestLocal && canEdit()
          ? {
              months: bestLocal.months,
              birthdays: bestLocal.birthdays || [],
              updatedAt: Number(bestLocal.updatedAt || bestLocal.savedAt || Date.now()),
              deletedCells,
              forceRestore,
            }
          : {};

      const res = await apiFetch('/api/calendar/sync', {
        method: 'POST',
        body: JSON.stringify(body),
      });

      if (res && typeof res.cloudDbConnected === 'boolean') {
        state.cloudDbConnected = res.cloudDbConnected;
      }
      if (res && typeof res.isServerless === 'boolean') {
        state.isServerless = res.isServerless;
      }

      if (res && res.months) {
        const serverReal = countRealUserCells(res.months);
        let finalMonths = res.months;
        let finalBirthdays = Array.isArray(res.birthdays) ? res.birthdays : [];

        // Se modo temporário sem banco na nuvem, mescla de forma segura para nunca perder nenhum dado local
        if (!forceRestore && !state.cloudDbConnected && bestLocal && localRealBefore > 0) {
          finalMonths = mergeMonthsClient(res.months, bestLocal.months, deletedCells, res.updatedAt || 0);
          if (finalBirthdays.length === 0 && Array.isArray(bestLocal.birthdays) && bestLocal.birthdays.length > 0) {
            finalBirthdays = bestLocal.birthdays;
          }
        }

        const mergedReal = countRealUserCells(finalMonths);
        writeCachedMonths(finalMonths, res.updatedAt || Date.now(), finalBirthdays, {
          forceReplace: forceRestore,
          reason: forceRestore ? 'Restauração manual do Cofre' : 'Sincronização protegida',
        });

        // Se o servidor estava frio/zerado e resgatamos dados locais, avisa o usuário!
        if (!silent && !forceRestore && localRealBefore > 0 && serverReal <= localRealBefore && mergedReal > 0 && state.isServerless && !state.cloudDbConnected) {
          if (state.serverWasColdOnBoot) {
            state.serverWasColdOnBoot = false;
            showToast(`Cofre Local: ${mergedReal} registro(s) preservados e sincronizados!`, 'success');
          }
        }
      }
    } catch {}
  }

  function updateLocalMonthCache(year, month, monthObj, updatedAt, reason = 'Edição salva no calendário') {
    const key = `${year}-${String(month).padStart(2, '0')}`;
    const cached = readCachedMonths() || { months: {}, birthdays: state.allBirthdays || [], updatedAt: 0 };
    cached.months[key] = JSON.parse(JSON.stringify(monthObj));
    writeCachedMonths(cached.months, updatedAt || Date.now(), cached.birthdays || state.allBirthdays || [], {
      forceReplace: true,
      reason,
    });
  }

  function updateCloudWarningBanner() {
    const banner = $('cloudWarningBanner');
    if (!banner) return;
    if (state.publicMode || !state.user || !state.isServerless || state.cloudDbConnected) {
      banner.classList.add('hidden');
      return;
    }
    try {
      if (sessionStorage.getItem(CLOUD_WARN_DISMISSED_KEY) === '1') {
        banner.classList.add('hidden');
        return;
      }
    } catch {}
    banner.classList.remove('hidden');
  }

  async function renderVaultSnapshotsList() {
    const listEl = $('vaultSnapshotsList');
    const summaryEl = $('vaultSummaryText');
    if (!listEl) return;

    const lsSnaps = readVaultSnapshots();
    const idbRichest = await idbGetVault('richest');
    const snaps = [...lsSnaps];
    if (idbRichest && idbRichest.id && !snaps.some((s) => s.id === idbRichest.id)) {
      snaps.push(idbRichest);
    }
    snaps.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));

    let maxReal = 0;
    snaps.forEach((s) => {
      if ((s.realCellsCount || 0) > maxReal) maxReal = s.realCellsCount || 0;
    });

    if (summaryEl) {
      summaryEl.textContent =
        snaps.length > 0
          ? `${snaps.length} ponto(s) de recuperação automáticos protegidos neste navegador (LocalStorage + IndexedDB).`
          : 'Cada alteração salva automaticamente uma cópia segura neste navegador (LocalStorage + IndexedDB).';
    }

    listEl.innerHTML = '';
    if (!snaps.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = 'Nenhum ponto de recuperação salvo ainda neste navegador.';
      listEl.appendChild(empty);
      return;
    }

    snaps.forEach((snap) => {
      const row = document.createElement('div');
      row.className = 'vault-row';

      const meta = document.createElement('div');
      meta.className = 'vault-row-meta';

      const title = document.createElement('div');
      title.className = 'vault-row-title';
      const dtStr = new Date(snap.savedAt || Date.now()).toLocaleString('pt-BR');
      const dtSpan = document.createElement('span');
      dtSpan.textContent = dtStr;
      title.appendChild(dtSpan);

      const pill = document.createElement('span');
      pill.className = `vault-pill${maxReal > 0 && (snap.realCellsCount || 0) === maxReal ? ' is-richest' : ''}`;
      pill.textContent =
        maxReal > 0 && (snap.realCellsCount || 0) === maxReal
          ? `${snap.realCellsCount} registro(s) • Mais completo`
          : `${snap.realCellsCount || 0} registro(s)`;
      title.appendChild(pill);

      const sub = document.createElement('div');
      sub.className = 'vault-row-sub';
      sub.textContent = `${snap.reason || 'Cópia automática'} • ${snap.monthsCount || 0} mês(es)`;

      meta.append(title, sub);

      const restoreBtn = document.createElement('button');
      restoreBtn.type = 'button';
      restoreBtn.className = 'btn btn-outline btn-xs';
      restoreBtn.textContent = 'Restaurar';
      restoreBtn.addEventListener('click', async () => {
        if (!window.confirm(`Restaurar o ponto salvo em ${dtStr} (${snap.realCellsCount || 0} registros)?`)) {
          return;
        }
        await syncWithServer({ forceRestore: true, explicitData: snap, silent: true });
        await loadMonth(state.viewYear, state.viewMonth);
        renderVaultSnapshotsList();
        showToast('Ponto de recuperação restaurado com sucesso!', 'success');
      });

      row.append(meta, restoreBtn);
      listEl.appendChild(row);
    });
  }

  async function apiFetch(url, options = {}) {
    const token = getStoredToken();
    const credProof = getStoredCredProof();
    const headers = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(credProof ? { 'X-Admin-Cred-Proof': credProof } : {}),
      ...(options.headers || {}),
    };
    const opts = {
      credentials: 'same-origin',
      ...options,
      headers,
    };
    const res = await fetch(url, opts);
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && url !== '/api/login' && url !== '/api/auth/setup' && url !== '/api/auth/status') {
      state.user = null;
      setStoredToken('');
      showLogin();
      throw new Error(data.error || 'Sessão expirada.');
    }
    if (!res.ok) {
      throw new Error(data.error || `Erro HTTP ${res.status}`);
    }
    return data;
  }

  function canEdit() {
    return !state.publicMode && Boolean(state.user && state.user.role === 'admin');
  }

  function evaluatePasswordRules(pw) {
    const val = pw || '';
    const rules = {
      len: val.length >= 8,
      upper: /[A-Z]/.test(val),
      lower: /[a-z]/.test(val),
      num: /[0-9]/.test(val),
      sym: /[^A-Za-z0-9\s]/.test(val),
    };
    const metCount = Object.values(rules).filter(Boolean).length;
    const allMet = metCount === 5;
    let level = 0;
    let label = 'Digite a senha';
    if (val.length > 0) {
      if (metCount <= 2) {
        level = 1;
        label = 'Fraca';
      } else if (metCount === 3) {
        level = 2;
        label = 'Regular';
      } else if (metCount === 4) {
        level = 3;
        label = 'Boa';
      } else {
        level = 4;
        label = val.length >= 12 ? 'Muito forte' : 'Forte';
      }
    }
    return { rules, allMet, level, label };
  }

  function updateStrengthUi(pw, fillId, labelId, checklistId) {
    const info = evaluatePasswordRules(pw);
    const fill = $(fillId);
    const lbl = $(labelId);
    const list = $(checklistId);
    if (fill) {
      fill.className = `pw-strength-fill${info.level ? ` level-${info.level}` : ''}`;
    }
    if (lbl) {
      lbl.textContent = info.label;
    }
    if (list) {
      list.querySelectorAll('li[data-rule]').forEach((li) => {
        li.classList.toggle('ok', Boolean(info.rules[li.dataset.rule]));
      });
    }
    return info;
  }

  // =========================
  // AUTENTICAÇÃO (EXCLUSIVO ADMIN)
  // =========================
  function showSetup() {
    stopVerseRotation();
    $('appView').classList.add('hidden');
    $('loginView').classList.add('hidden');
    $('setupView').classList.remove('hidden');
    $('setupError').classList.add('hidden');
    updateStrengthUi('', 'setupStrengthFill', 'setupStrengthLabel', 'setupPwChecklist');
    setTimeout(() => $('setupPassword').focus(), 50);
  }

  function showLogin() {
    stopVerseRotation();
    $('appView').classList.add('hidden');
    $('setupView').classList.add('hidden');
    $('loginView').classList.remove('hidden');
    $('loginError').classList.add('hidden');
    const setupBtn = $('goToSetupBtn');
    if (setupBtn) {
      setupBtn.classList.toggle('hidden', !state.setupRequired);
    }
    setTimeout(() => $('loginUsername').focus(), 50);
  }

  function showApp() {
    $('setupView').classList.add('hidden');
    $('loginView').classList.add('hidden');
    $('appView').classList.remove('hidden');

    const isPublic = state.publicMode;
    document.querySelectorAll('.admin-only').forEach((el) => {
      el.classList.toggle('hidden', isPublic);
    });
    document.querySelectorAll('.public-only').forEach((el) => {
      el.classList.toggle('hidden', !isPublic);
    });

    if (!isPublic && state.user) {
      $('userBadge').textContent = `${state.user.displayName} (@${state.user.username})`;
      $('editModeTip').textContent = 'Clique para editar ou arraste um dia para mover';
      $('verseEditBadge').classList.remove('hidden');
      $('calVerseBox').classList.remove('readonly');
    } else {
      $('editModeTip').textContent = 'Programação da Comunidade (somente visualização)';
      $('verseEditBadge').classList.add('hidden');
      $('calVerseBox').classList.add('readonly');
    }

    $('todayBanner').textContent = `Hoje: ${state.today.day} de ${MONTHS_CAP[state.today.month - 1]} de ${state.today.year}`;
    updateUndoButtonUi();

    // No celular (<= 768px), abre automaticamente no modo Lista / Agenda para leitura mais confortável
    if (!state.userPickedView && window.innerWidth <= 768) {
      setViewMode('list');
    } else {
      setViewMode(state.viewMode);
    }

    loadMonth(state.viewYear, state.viewMonth).then(() => {
      checkTomorrowReminder({ autoPopup: true });
      checkBusinessDayReportBanner();
      updateCloudWarningBanner();
    });
  }

  // =========================
  // FOLHA DE BLOCO DE NOTAS: ALERTA PARA AMANHÃ & PRÓXIMOS 7 DIAS
  // =========================
  function getCalendarApiPrefix() {
    return state.publicMode ? '/api/public/calendar' : '/api/calendar';
  }

  function getDayInfoOffset(offsetDays) {
    const dt = new Date(state.today.year, state.today.month - 1, state.today.day + offsetDays);
    const year = dt.getFullYear();
    const month = dt.getMonth() + 1;
    const day = dt.getDate();
    const dow = dt.getDay();
    const holidays = getBrazilianHolidays(year);
    const holidayName = holidays[`${month}-${day}`] || null;
    return {
      year,
      month,
      day,
      dow,
      cellKey: `day-${day}`,
      holidayName,
      dateLabel: `${WEEKDAYS_CAP[dow]}, ${day} de ${MONTHS_CAP[month - 1]} de ${year}`,
      shortLabel: `${WEEKDAYS_CAP[dow].split('-')[0]}, ${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}`,
    };
  }

  function getTomorrowInfo() {
    return getDayInfoOffset(1);
  }

  async function fetchMonthBundleCached(year, month, cacheObj) {
    const key = `${year}-${month}`;
    if (cacheObj[key]) return cacheObj[key];
    if (state.viewYear === year && state.viewMonth === month) {
      cacheObj[key] = {
        cells: state.monthData.cells || {},
        birthdays: state.monthBirthdays || [],
      };
      return cacheObj[key];
    }
    try {
      const res = await apiFetch(`${getCalendarApiPrefix()}/${year}/${month}`);
      cacheObj[key] = {
        cells: res.cells || {},
        birthdays: Array.isArray(res.birthdays) ? res.birthdays : [],
      };
      return cacheObj[key];
    } catch {
      cacheObj[key] = { cells: {}, birthdays: [] };
      return cacheObj[key];
    }
  }

  function cellHasRealAppointment(cellData, holidayName, dayBirthdays = []) {
    const hasCustom = Boolean(
      cellData &&
        (cellData.title ||
          cellData.notes ||
          cellData.tag ||
          (Array.isArray(cellData.schedule) && cellData.schedule.length > 0) ||
          (Array.isArray(cellData.team) && cellData.team.length > 0))
    );
    return Boolean(hasCustom || holidayName || (Array.isArray(dayBirthdays) && dayBirthdays.length > 0));
  }

  async function checkTomorrowReminder({ autoPopup = false } = {}) {
    const info = getTomorrowInfo();
    const monthCache = {};
    const bundle = await fetchMonthBundleCached(info.year, info.month, monthCache);
    const cellData = bundle.cells[info.cellKey] || null;
    const dayBirthdays = bundle.birthdays.filter((b) => Number(b.day) === info.day);
    const hasAppointment = cellHasRealAppointment(cellData, info.holidayName, dayBirthdays);

    state.tomorrowReminder = { info, cellData, dayBirthdays, hasAppointment };

    const btn = $('tomorrowBtn');
    const dot = $('tomorrowDot');
    if (btn) btn.classList.toggle('has-alert', hasAppointment);
    if (dot) dot.classList.toggle('hidden', !hasAppointment);

    // Atualiza também o contador do painel rápido dos próximos 7 dias
    loadUpcomingWeekItems()
      .then((weekItems) => {
        const badge = $('weekCountBadge');
        if (badge) {
          badge.textContent = String(weekItems.length);
          badge.classList.toggle('hidden', weekItems.length === 0);
        }
      })
      .catch(() => {});

    if (autoPopup && hasAppointment && !state.tomorrowAlertShown) {
      state.tomorrowAlertShown = true;
      showTomorrowNotepad('tomorrow');
    }
  }

  async function loadUpcomingWeekItems() {
    const monthCache = {};
    const items = [];
    for (let offset = 1; offset <= 7; offset++) {
      const info = getDayInfoOffset(offset);
      const bundle = await fetchMonthBundleCached(info.year, info.month, monthCache);
      const cellData = bundle.cells[info.cellKey] || null;
      const dayBirthdays = bundle.birthdays.filter((b) => Number(b.day) === info.day);
      if (cellHasRealAppointment(cellData, info.holidayName, dayBirthdays)) {
        items.push({ info, cellData, dayBirthdays, offset });
      }
    }
    return items;
  }

  async function showTomorrowNotepad(tab = 'tomorrow') {
    state.notepadTab = tab;
    $('notepadTabTomorrow').classList.toggle('active', tab === 'tomorrow');
    $('notepadTabWeek').classList.toggle('active', tab === 'week');
    $('notepadGoDayBtn').classList.toggle('hidden', tab !== 'tomorrow');

    const content = $('notepadContent');
    content.innerHTML = '';

    if (tab === 'week') {
      $('notepadAlertTitle').textContent = 'Próximos 7 Dias';
      const d1 = getDayInfoOffset(1);
      const d7 = getDayInfoOffset(7);
      $('notepadDateLabel').textContent = `${d1.shortLabel} até ${d7.shortLabel}`;
      content.innerHTML = '<div class="notepad-empty">Carregando compromissos da semana...</div>';
      openModal('tomorrowAlertModal');

      const items = await loadUpcomingWeekItems();
      content.innerHTML = '';
      if (!items.length) {
        const empty = document.createElement('div');
        empty.className = 'notepad-empty';
        empty.textContent = 'Nenhum compromisso agendado para os próximos 7 dias.';
        content.appendChild(empty);
        return;
      }

      const list = document.createElement('div');
      list.className = 'notepad-week-list';
      for (const item of items) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'notepad-week-item';

        const head = document.createElement('div');
        head.className = 'notepad-week-head';

        const dt = document.createElement('div');
        dt.className = 'notepad-week-date';
        dt.textContent = item.offset === 1 ? `Amanhã • ${item.info.shortLabel}` : item.info.shortLabel;
        head.appendChild(dt);

        if (item.cellData && item.cellData.liturgicalColor && LIT_LABELS[item.cellData.liturgicalColor]) {
          const lit = document.createElement('span');
          lit.className = `lit-badge lit-${item.cellData.liturgicalColor}`;
          lit.textContent = LIT_LABELS[item.cellData.liturgicalColor];
          head.appendChild(lit);
        }

        const titleRow = document.createElement('div');
        titleRow.className = 'notepad-title-row';

        const title = document.createElement('div');
        title.className = 'notepad-week-title';
        const bdayLabel =
          item.dayBirthdays && item.dayBirthdays.length > 0
            ? `Aniversariante(s): ${item.dayBirthdays.map((b) => b.name).join(', ')}`
            : '';
        title.textContent =
          item.cellData?.title ||
          item.info.holidayName ||
          bdayLabel ||
          item.cellData?.tag ||
          'Compromisso agendado';
        titleRow.appendChild(title);

        const themeImg = resolveThemeImage(
          item.cellData,
          item.cellData?.title ? '' : item.info.holidayName || (bdayLabel ? 'aniversario' : '')
        );
        if (themeImg) {
          const img = document.createElement('img');
          img.className = 'theme-thumb theme-thumb-sm';
          img.src = themeImg.src;
          img.alt = themeImg.alt;
          titleRow.appendChild(img);
        }

        btn.append(head, titleRow);

        if (item.cellData && Array.isArray(item.cellData.schedule) && item.cellData.schedule.length > 0) {
          const sub = document.createElement('div');
          sub.className = 'notepad-week-sub';
          sub.textContent = item.cellData.schedule
            .map((s) => `${s.time ? `${s.time} ` : ''}${s.text}`)
            .join(' • ');
          btn.appendChild(sub);
        } else if (item.cellData && item.cellData.notes) {
          const sub = document.createElement('div');
          sub.className = 'notepad-week-sub';
          sub.textContent = item.cellData.notes.slice(0, 90);
          btn.appendChild(sub);
        }

        btn.addEventListener('click', async () => {
          closeModal('tomorrowAlertModal', true);
          state.flashCellKey = item.info.cellKey;
          await loadMonth(item.info.year, item.info.month);
        });
        list.appendChild(btn);
      }
      content.appendChild(list);
      return;
    }

    $('notepadAlertTitle').textContent = 'Lembrete para Amanhã';
    const reminder = state.tomorrowReminder;
    if (!reminder) return;
    const { info, cellData, hasAppointment } = reminder;

    $('notepadDateLabel').textContent = info.dateLabel;

    if (!hasAppointment) {
      const empty = document.createElement('div');
      empty.className = 'notepad-empty';
      empty.textContent = 'Nenhum compromisso agendado para amanhã. Clique em "Ir para o dia" se desejar adicionar um lembrete.';
      content.appendChild(empty);
      openModal('tomorrowAlertModal');
      return;
    }

    const hasTitle = Boolean(cellData && cellData.title);
    const themeImg = resolveThemeImage(cellData, hasTitle ? '' : info.holidayName);

    if (cellData && (cellData.tag || (cellData.liturgicalColor && LIT_LABELS[cellData.liturgicalColor]))) {
      const badges = document.createElement('div');
      badges.className = 'notepad-badges';
      if (cellData.tag) {
        const tagEl = document.createElement('span');
        tagEl.className = `cell-tag ${normalizeTagClass(cellData.tag)}`;
        tagEl.textContent = cellData.tag;
        badges.appendChild(tagEl);
      }
      if (cellData.liturgicalColor && LIT_LABELS[cellData.liturgicalColor]) {
        const litEl = document.createElement('span');
        litEl.className = `lit-badge lit-${cellData.liturgicalColor}`;
        litEl.textContent = LIT_LABELS[cellData.liturgicalColor];
        badges.appendChild(litEl);
      }
      content.appendChild(badges);
    }

    if (hasTitle) {
      const titleRow = document.createElement('div');
      titleRow.className = 'notepad-title-row';

      const titleEl = document.createElement('div');
      titleEl.className = 'notepad-event-title';
      titleEl.textContent = cellData.title;
      titleRow.appendChild(titleEl);

      if (themeImg) {
        const imgEl = document.createElement('img');
        imgEl.className = 'theme-thumb';
        imgEl.src = themeImg.src;
        imgEl.alt = themeImg.alt;
        titleRow.appendChild(imgEl);
      }

      content.appendChild(titleRow);
    }

    if (cellData && Array.isArray(cellData.schedule) && cellData.schedule.length > 0) {
      const schedWrap = document.createElement('div');
      schedWrap.className = 'cell-schedule';
      for (const s of cellData.schedule) {
        const row = document.createElement('div');
        row.className = 'cell-sched-row';
        if (s.time) {
          const t = document.createElement('span');
          t.className = 'cell-sched-time';
          t.textContent = s.time;
          row.appendChild(t);
        }
        const tx = document.createElement('span');
        tx.className = 'cell-sched-text';
        tx.textContent = s.text;
        row.appendChild(tx);
        schedWrap.appendChild(row);
      }
      content.appendChild(schedWrap);
    }

    if (cellData && (cellData.notes || cellData.notesHtml)) {
      const notesEl = document.createElement('p');
      notesEl.className = 'notepad-event-notes';
      renderRichNotesInto(notesEl, cellData);
      content.appendChild(notesEl);
    }

    if (cellData && Array.isArray(cellData.team) && cellData.team.length > 0) {
      const teamWrap = document.createElement('div');
      teamWrap.className = 'cell-team';
      for (const t of cellData.team) {
        const row = document.createElement('div');
        row.className = 'cell-team-row';
        row.innerHTML = `<span class="cell-team-role"></span>`;
        row.querySelector('.cell-team-role').textContent = t.role ? `${t.role}: ` : '';
        row.appendChild(document.createTextNode(t.person || ''));
        teamWrap.appendChild(row);
      }
      content.appendChild(teamWrap);
    }

    const dayBirthdays = reminder.dayBirthdays || [];
    if (dayBirthdays.length > 0) {
      const bEl = document.createElement('div');
      bEl.className = 'cell-birthday-line';
      const bTxt = document.createElement('span');
      bTxt.className = 'cell-birthday-text';
      bTxt.textContent = `Aniversariante(s): ${dayBirthdays.map((b) => b.name).join(', ')}`;
      bEl.appendChild(bTxt);
      const bImg = document.createElement('img');
      bImg.className = 'theme-thumb theme-thumb-sm';
      bImg.src = '/images/themes/aniversario.svg';
      bImg.alt = 'Aniversário';
      bEl.appendChild(bImg);
      content.appendChild(bEl);
    }

    if (info.holidayName && !hasTitle) {
      const holEl = document.createElement('div');
      holEl.className = 'notepad-holiday-line';

      const holText = document.createElement('span');
      holText.textContent = `Feriado: ${info.holidayName}`;
      holEl.appendChild(holText);

      if (themeImg) {
        const imgEl = document.createElement('img');
        imgEl.className = 'theme-thumb theme-thumb-sm';
        imgEl.src = themeImg.src;
        imgEl.alt = themeImg.alt;
        holEl.appendChild(imgEl);
      }
      content.appendChild(holEl);
    }

    openModal('tomorrowAlertModal');
  }

  async function initSession() {
    if (state.publicMode) {
      try {
        const meta = await apiFetch('/api/public/meta');
        if (meta.serverToday) {
          state.today = meta.serverToday;
          state.viewYear = meta.serverToday.year;
          state.viewMonth = meta.serverToday.month;
        }
      } catch {}
      showApp();
      return;
    }

    state.setupRequired = false;
    try {
      const status = await apiFetch('/api/auth/status');
      state.setupRequired = Boolean(status.setupRequired);
    } catch {}

    if (!state.setupRequired) {
      try {
        const data = await apiFetch('/api/me');
        state.user = data.user;
        state.passwordUpdatedAt = data.passwordUpdatedAt || null;
        state.cloudDbConnected = Boolean(data.cloudDbConnected);
        state.isServerless = Boolean(data.isServerless);
        state.serverWasColdOnBoot = Number(data.updatedAt || 0) === 0;
        if (data.serverToday) {
          state.today = data.serverToday;
          state.viewYear = data.serverToday.year;
          state.viewMonth = data.serverToday.month;
        }
        await syncWithServer();
        showApp();
        return;
      } catch {}
    }

    showLogin();
  }

  const BIBLICAL_VERSES = [
    'Põe-se vinho novo em odres novos (Marcos 2. 22)',
    'Tudo o que fizerdes, fazei-o de todo o coração (Colossenses 3. 23)',
    'O Senhor é o meu pastor; nada me faltará (Salmos 23. 1)',
    'Lâmpada para os meus pés é a tua palavra e luz para o meu caminho (Salmos 119. 105)',
    'Tudo posso naquele que me fortalece (Filipenses 4. 13)',
    'Entrega o teu caminho ao Senhor; confia nele, e ele tudo fará (Salmos 37. 5)',
    'Sê forte e corajoso; não temas, nem te espantes, porque o Senhor teu Deus é contigo (Josué 1. 9)',
    'Deixo-vos a paz, a minha paz vos dou (João 14. 27)',
    'O Senhor te abençoe e te guarde (Números 6. 24)',
    'Alegrai-vos na esperança, sede pacientes na tribulação, perseverai na oração (Romanos 12. 12)',
    'Confia no Senhor de todo o teu coração e não te estribes no teu próprio entendimento (Provérbios 3. 5)',
    'Mas os que esperam no Senhor renovam as suas forças (Isaías 40. 31)',
    'Sabemos que todas as coisas cooperam para o bem daqueles que amam a Deus (Romanos 8. 28)',
    'Vinde a mim, todos os que estais cansados e oprimidos, e eu vos aliviarei (Mateus 11. 28)',
    'Deus é o nosso refúgio e fortaleza, socorro bem presente na angústia (Salmos 46. 1)',
    'Porque Deus amou o mundo de tal maneira que deu o seu Filho unigênito (João 3. 16)',
    'Eu sou o caminho, a verdade e a vida (João 14. 6)',
    'Aquele que habita no esconderijo do Altíssimo, à sombra do Onipotente descansará (Salmos 91. 1)',
    'Em tudo dai graças, porque esta é a vontade de Deus em Cristo Jesus (1 Tessalonicenses 5. 18)',
    'O choro pode durar uma noite, mas a alegria vem pela manhã (Salmos 30. 5)',
    'Buscai primeiro o Reino de Deus e a sua justiça, e todas estas coisas vos serão acrescentadas (Mateus 6. 33)',
    'A minha graça te basta, porque o meu poder se aperfeiçoa na fraqueza (2 Coríntios 12. 9)',
    'Porque onde estiverem dois ou três reunidos em meu nome, ali estou no meio deles (Mateus 18. 20)',
    'O amor é paciente, o amor é bondoso (1 Coríntios 13. 4)',
    'Lançando sobre ele toda a vossa ansiedade, porque ele tem cuidado de vós (1 Pedro 5. 7)',
    'Não temas, porque eu sou contigo; não te assombres, porque eu sou o teu Deus (Isaías 41. 10)',
    'Ensina-nos a contar os nossos dias, para que alcancemos coração sábio (Salmos 90. 12)',
    'Este é o dia que fez o Senhor; regozijemo-nos e alegremo-nos nele (Salmos 118. 24)',
    'Bendize, ó minha alma, ao Senhor, e não te esqueças de nenhum de seus benefícios (Salmos 103. 2)',
    'Porque eu bem sei os pensamentos que penso de vós, diz o Senhor; pensamentos de paz (Jeremias 29. 11)',
    'Se Deus é por nós, quem será contra nós? (Romanos 8. 31)',
    'A fé é o firme fundamento das coisas que se esperam (Hebreus 11. 1)',
    'Sede misericordiosos, como também vosso Pai é misericordioso (Lucas 6. 36)',
    'O Senhor é a minha luz e a minha salvação; de quem terei medo? (Salmos 27. 1)',
    'Bem-aventurados os pacificadores, porque serão chamados filhos de Deus (Mateus 5. 9)',
    'Clama a mim, e responder-te-ei, e anunciar-te-ei coisas grandes e firmes (Jeremias 33. 3)',
    'Sede firmes e constantes, sempre abundantes na obra do Senhor (1 Coríntios 15. 58)',
    'O coração alegre aformoseia o rosto (Provérbios 15. 13)',
    'Permanecei em mim, e eu permanecerei em vós (João 15. 4)',
    'A paz de Deus, que excede todo o entendimento, guardará os vossos corações (Filipenses 4. 7)',
  ];

  let verseRotateTimer = null;
  let verseFadeTimer = null;
  let lastVerseText = '';

  function getVersePool() {
    const custom = (state.monthData?.verse || '').trim();
    if (custom && !BIBLICAL_VERSES.includes(custom)) {
      return [custom, ...BIBLICAL_VERSES];
    }
    return BIBLICAL_VERSES;
  }

  function pickRandomVerse(excludeText) {
    const pool = getVersePool();
    if (pool.length <= 1) return pool[0] || '';
    let candidate = pool[Math.floor(Math.random() * pool.length)];
    let tries = 0;
    while (candidate === excludeText && tries < 8) {
      candidate = pool[Math.floor(Math.random() * pool.length)];
      tries += 1;
    }
    return candidate;
  }

  function stopVerseRotation() {
    if (verseRotateTimer) {
      clearInterval(verseRotateTimer);
      verseRotateTimer = null;
    }
    if (verseFadeTimer) {
      clearTimeout(verseFadeTimer);
      verseFadeTimer = null;
    }
    const verseEl = $('calVerseText');
    if (verseEl) verseEl.classList.remove('fading');
  }

  function startVerseRotation() {
    stopVerseRotation();
    const verseEl = $('calVerseText');
    if (!verseEl) return;

    if (state.monthData.versePinned && state.monthData.verse) {
      verseEl.textContent = state.monthData.verse;
      verseEl.classList.remove('placeholder', 'fading');
      lastVerseText = state.monthData.verse;
      return;
    }

    const initialVerse = state.monthData.verse || pickRandomVerse(lastVerseText);
    verseEl.textContent = initialVerse;
    verseEl.classList.remove('placeholder', 'fading');
    lastVerseText = initialVerse;

    verseRotateTimer = setInterval(() => {
      if (document.hidden) return;
      const nextVerse = pickRandomVerse(lastVerseText);
      verseEl.classList.add('fading');
      verseFadeTimer = setTimeout(() => {
        verseEl.textContent = nextVerse;
        verseEl.classList.remove('fading');
        lastVerseText = nextVerse;
      }, 280);
    }, 5000);
  }

  // =========================
  // CARREGAMENTO & RENDERIZAÇÃO DO CALENDÁRIO
  // =========================
  async function loadMonth(year, month) {
    const safeYear = Math.max(1900, Math.min(2200, Number(year) || state.today.year));
    const safeMonth = Math.max(1, Math.min(12, Number(month) || state.today.month));
    state.viewYear = safeYear;
    state.viewMonth = safeMonth;

    $('monthSelect').value = String(safeMonth);
    $('yearInput').value = String(safeYear);
    $('calMonthLabel').textContent = MONTHS_PT[safeMonth - 1];
    $('calYearLabel').textContent = String(safeYear);

    try {
      const data = await apiFetch(`${getCalendarApiPrefix()}/${safeYear}/${safeMonth}`);
      if (typeof data.cloudDbConnected === 'boolean') state.cloudDbConnected = data.cloudDbConnected;
      if (typeof data.isServerless === 'boolean') state.isServerless = data.isServerless;

      let resolvedMonth = {
        verse: data.verse || '',
        versePinned: Boolean(data.versePinned),
        cells: data.cells || {},
      };
      let resolvedBirthdays = Array.isArray(data.birthdays) ? data.birthdays : [];

      // Proteção anti-perda para servidor sem banco na nuvem (ex.: container serverless frio/rotacionado)
      if (canEdit() && !state.cloudDbConnected) {
        const monthKey = `${safeYear}-${String(safeMonth).padStart(2, '0')}`;
        const cached = readCachedMonths();
        const localMonth = cached?.months?.[monthKey] || null;
        if (localMonth) {
          const deletedMap = readDeletedCellsMap();
          const serverReal = countRealUserCells({ [monthKey]: resolvedMonth });
          const localReal = countRealUserCells({ [monthKey]: localMonth });
          const mergedMonth = mergeMonthClient(
            resolvedMonth,
            localMonth,
            monthKey,
            deletedMap,
            Number(data.updatedAt || 0)
          );
          const mergedReal = countRealUserCells({ [monthKey]: mergedMonth });
          if (Number(data.updatedAt || 0) === 0 || mergedReal > serverReal || localReal > serverReal) {
            resolvedMonth = {
              verse: mergedMonth.verse || '',
              versePinned: Boolean(mergedMonth.versePinned),
              cells: mergedMonth.cells || {},
            };
            // Re-envia silenciosamente o cofre local para curar a instância do servidor
            syncWithServer({ silent: true });
          }
        }
        if (resolvedBirthdays.length === 0 && Array.isArray(cached?.birthdays)) {
          resolvedBirthdays = cached.birthdays.filter((b) => Number(b.month) === safeMonth);
        }
      }

      state.monthData = resolvedMonth;
      state.monthBirthdays = resolvedBirthdays;
      renderCalendar();
    } catch (err) {
      // Fallback de emergência: se houver falha temporária de rede, exibe o Cofre Local
      const monthKey = `${safeYear}-${String(safeMonth).padStart(2, '0')}`;
      const cached = readCachedMonths();
      if (canEdit() && cached?.months?.[monthKey]) {
        const localMonth = cached.months[monthKey];
        state.monthData = {
          verse: localMonth.verse || '',
          versePinned: Boolean(localMonth.versePinned),
          cells: localMonth.cells || {},
        };
        renderCalendar();
        showToast('Sem conexão momentânea — exibindo cópia protegida do Cofre Local.', 'info');
      } else {
        showToast(err.message, 'error');
      }
    }
  }

  function getBirthdaysOnDay(dayNum) {
    if (dayNum === null || dayNum === undefined) return [];
    return (state.monthBirthdays || []).filter((b) => Number(b.day) === Number(dayNum));
  }

  function createTeamElement(teamArr) {
    if (!Array.isArray(teamArr) || teamArr.length === 0) return null;
    const wrap = document.createElement('div');
    wrap.className = 'cell-team';
    for (const item of teamArr) {
      const row = document.createElement('div');
      row.className = 'cell-team-row';
      if (item.role) {
        const r = document.createElement('span');
        r.className = 'cell-team-role';
        r.textContent = `${item.role}: `;
        row.appendChild(r);
      }
      row.appendChild(document.createTextNode(item.person || ''));
      wrap.appendChild(row);
    }
    return wrap;
  }

  function createBirthdayElement(bdayList) {
    if (!Array.isArray(bdayList) || bdayList.length === 0) return null;
    const el = document.createElement('div');
    el.className = 'cell-birthday-line';
    const txt = document.createElement('span');
    txt.className = 'cell-birthday-text';
    txt.textContent =
      bdayList.length === 1
        ? `Aniv.: ${bdayList[0].name}`
        : `Aniv. (${bdayList.length}): ${bdayList.map((b) => b.name.split(' ')[0]).join(', ')}`;
    el.appendChild(txt);
    const img = document.createElement('img');
    img.className = 'theme-thumb theme-thumb-sm';
    img.src = '/images/themes/aniversario.svg';
    img.alt = 'Aniversário';
    img.loading = 'lazy';
    el.appendChild(img);
    return el;
  }

  function setViewMode(mode) {
    state.viewMode = mode === 'list' ? 'list' : 'grid';
    $('viewGridBtn').classList.toggle('active', state.viewMode === 'grid');
    $('viewListBtn').classList.toggle('active', state.viewMode === 'list');
    $('calWeekdays').classList.toggle('hidden', state.viewMode === 'list');
    $('calGrid').classList.toggle('hidden', state.viewMode === 'list');
    $('agendaListView').classList.toggle('hidden', state.viewMode !== 'list');
    const frame = document.querySelector('.calendar-frame');
    if (frame) frame.classList.toggle('agenda-mode', state.viewMode === 'list');
    if (state.viewMode === 'grid') {
      requestAnimationFrame(() => fitAllCellTexts());
    }
  }

  function renderAgendaListView(year, month, daysInMonth, firstDayDow, holidays) {
    const container = $('agendaListView');
    container.innerHTML = '';
    const editable = canEdit();
    let count = 0;

    for (let day = 1; day <= daysInMonth; day++) {
      const dow = (firstDayDow + day - 1) % 7;
      const cellKey = `day-${day}`;
      const cellData = state.monthData.cells[cellKey] || null;
      const holidayName = holidays[`${month}-${day}`] || null;
      const dayBdays = getBirthdaysOnDay(day);
      const hasAny = Boolean(
        cellHasRealAppointment(cellData, holidayName, dayBdays) ||
          (cellData && cellData.liturgicalColor)
      );
      if (!hasAny) continue;
      count += 1;

      const card = document.createElement('div');
      card.className = 'agenda-card';
      if (!editable) card.classList.add('readonly');
      const isToday =
        year === state.today.year && month === state.today.month && day === state.today.day;
      if (isToday) card.classList.add('is-today');

      const dateCol = document.createElement('div');
      dateCol.className = 'agenda-date-col';
      const dNum = document.createElement('div');
      dNum.className = 'agenda-day-num';
      dNum.textContent = String(day).padStart(2, '0');
      const dWd = document.createElement('div');
      dWd.className = 'agenda-weekday';
      dWd.textContent = WEEKDAYS_CAP[dow].slice(0, 3);
      dateCol.append(dNum, dWd);

      const mainCol = document.createElement('div');
      mainCol.className = 'agenda-main-col';

      const badges = document.createElement('div');
      badges.className = 'notepad-badges';
      if (isToday) {
        const tp = document.createElement('span');
        tp.className = 'today-pill';
        tp.textContent = 'HOJE';
        badges.appendChild(tp);
      }
      if (cellData && cellData.tag) {
        const tg = document.createElement('span');
        tg.className = `cell-tag ${normalizeTagClass(cellData.tag)}`;
        tg.textContent = cellData.tag;
        badges.appendChild(tg);
      }
      if (cellData && cellData.liturgicalColor && LIT_LABELS[cellData.liturgicalColor]) {
        const lt = document.createElement('span');
        lt.className = `lit-badge lit-${cellData.liturgicalColor}`;
        lt.textContent = LIT_LABELS[cellData.liturgicalColor];
        badges.appendChild(lt);
      }
      if (badges.childElementCount) mainCol.appendChild(badges);

      const hasCustomTitle = Boolean(cellData && cellData.title);
      const themeImg = resolveThemeImage(cellData, hasCustomTitle ? '' : holidayName);

      if (hasCustomTitle) {
        const titleRow = document.createElement('div');
        titleRow.className = 'cell-title-row';
        const titleEl = document.createElement('div');
        titleEl.className = 'cell-title';
        titleEl.textContent = cellData.title;
        titleRow.appendChild(titleEl);
        if (themeImg) {
          const img = document.createElement('img');
          img.className = 'theme-thumb';
          img.src = themeImg.src;
          img.alt = themeImg.alt;
          titleRow.appendChild(img);
        }
        mainCol.appendChild(titleRow);
      }

      if (cellData && Array.isArray(cellData.schedule) && cellData.schedule.length > 0) {
        const sched = document.createElement('div');
        sched.className = 'cell-schedule';
        for (const s of cellData.schedule) {
          const r = document.createElement('div');
          r.className = 'cell-sched-row';
          if (s.time) {
            const tm = document.createElement('span');
            tm.className = 'cell-sched-time';
            tm.textContent = s.time;
            r.appendChild(tm);
          }
          const tx = document.createElement('span');
          tx.className = 'cell-sched-text';
          tx.textContent = s.text;
          r.appendChild(tx);
          sched.appendChild(r);
        }
        mainCol.appendChild(sched);
      }

      if (cellData && (cellData.notes || cellData.notesHtml)) {
        const notesEl = document.createElement('div');
        notesEl.className = 'cell-notes';
        renderRichNotesInto(notesEl, cellData);
        mainCol.appendChild(notesEl);
      }

      if (cellData && Array.isArray(cellData.team) && cellData.team.length > 0) {
        const teamEl = createTeamElement(cellData.team);
        if (teamEl) mainCol.appendChild(teamEl);
      }

      if (dayBdays.length > 0) {
        const bEl = createBirthdayElement(dayBdays);
        if (bEl) mainCol.appendChild(bEl);
      }

      if (holidayName && !hasCustomTitle) {
        const holEl = document.createElement('div');
        holEl.className = 'cell-holiday-auto';
        const holText = document.createElement('span');
        holText.className = 'cell-holiday-name';
        holText.textContent = holidayName;
        holEl.appendChild(holText);
        if (themeImg) {
          const img = document.createElement('img');
          img.className = 'theme-thumb theme-thumb-sm';
          img.src = themeImg.src;
          img.alt = themeImg.alt;
          holEl.appendChild(img);
        }
        mainCol.appendChild(holEl);
      }

      card.append(dateCol, mainCol);
      if (editable) {
        card.addEventListener('click', () => openCellModal(cellKey, dow, day, false, holidayName));
      }
      container.appendChild(card);
    }

    if (count === 0) {
      const empty = document.createElement('div');
      empty.className = 'agenda-empty';
      empty.textContent = `Nenhum compromisso cadastrado em ${MONTHS_CAP[month - 1]} de ${year}.`;
      container.appendChild(empty);
    }
  }

  function padCellHasContent(cellData) {
    if (!cellData) return false;
    return Boolean(
      (cellData.title && String(cellData.title).trim()) ||
        (cellData.notes && String(cellData.notes).trim()) ||
        (cellData.notesHtml && String(cellData.notesHtml).trim()) ||
        (cellData.tag && String(cellData.tag).trim()) ||
        (cellData.liturgicalColor && String(cellData.liturgicalColor).trim()) ||
        (Array.isArray(cellData.schedules) && cellData.schedules.length > 0) ||
        (Array.isArray(cellData.team) && cellData.team.length > 0)
    );
  }

  // Agrupa os quadrados sem datas (antes do dia 1 ou após o último dia) em um único quadrado sem divisórias
  function buildPadRuns(prefix, count, startDow, cellsMap) {
    if (!count || count <= 0) return [];
    const filledIndices = [];
    for (let k = 0; k < count; k++) {
      if (padCellHasContent(cellsMap[`${prefix}${k}`])) {
        filledIndices.push(k);
      }
    }
    if (filledIndices.length <= 1) {
      const key = filledIndices.length === 1 ? `${prefix}${filledIndices[0]}` : `${prefix}0`;
      return [
        {
          cellKey: key,
          dow: startDow,
          endDow: startDow + count - 1,
          colSpan: count,
          isMerged: count > 1,
          cellData: cellsMap[key] || null,
        },
      ];
    }
    const runs = [];
    let idx = 0;
    while (idx < count) {
      const key = `${prefix}${idx}`;
      if (padCellHasContent(cellsMap[key])) {
        runs.push({
          cellKey: key,
          dow: startDow + idx,
          endDow: startDow + idx,
          colSpan: 1,
          isMerged: false,
          cellData: cellsMap[key] || null,
        });
        idx += 1;
      } else {
        const runStart = idx;
        while (idx < count && !padCellHasContent(cellsMap[`${prefix}${idx}`])) {
          idx += 1;
        }
        const span = idx - runStart;
        const runKey = `${prefix}${runStart}`;
        runs.push({
          cellKey: runKey,
          dow: startDow + runStart,
          endDow: startDow + idx - 1,
          colSpan: span,
          isMerged: span > 1,
          cellData: cellsMap[runKey] || null,
        });
      }
    }
    return runs;
  }

  function renderCalendar() {
    const year = state.viewYear;
    const month = state.viewMonth;

    // Versículo / Lema mensal com rotação aleatória a cada 5 segundos (ou fixo se marcado)
    startVerseRotation();

    const firstDayDow = new Date(year, month - 1, 1).getDay(); // 0=Dom .. 6=Sab
    const daysInMonth = new Date(year, month, 0).getDate();
    const totalUsed = firstDayDow + daysInMonth;
    const trailingPads = (7 - (totalUsed % 7)) % 7;
    const totalRows = Math.ceil((totalUsed + trailingPads) / 7);
    const holidays = getBrazilianHolidays(year);

    const grid = $('calGrid');
    grid.innerHTML = '';
    grid.dataset.rows = String(totalRows);

    // 1. Quadrados iniciais antes do dia 1 (unificados sem divisórias em um único quadrado)
    const startPadRuns = buildPadRuns('pad-start-', firstDayDow, 0, state.monthData.cells);
    startPadRuns.forEach((run) => {
      grid.appendChild(
        buildCellElement({
          cellKey: run.cellKey,
          dow: run.dow,
          endDow: run.endDow,
          colSpan: run.colSpan,
          isMerged: run.isMerged,
          isLastRow: totalRows === 1,
          dayNum: null,
          isPad: true,
          holidayName: null,
          cellData: run.cellData,
        })
      );
    });

    // 2. Quadrados dos dias reais do mês (1 até daysInMonth)
    for (let day = 1; day <= daysInMonth; day++) {
      const slot = firstDayDow + day - 1;
      const dow = slot % 7;
      const rowIdx = Math.floor(slot / 7);
      const cellKey = `day-${day}`;
      const holidayName = holidays[`${month}-${day}`] || null;
      grid.appendChild(
        buildCellElement({
          cellKey,
          dow,
          endDow: dow,
          colSpan: 1,
          isMerged: false,
          isLastRow: rowIdx === totalRows - 1,
          dayNum: day,
          isPad: false,
          holidayName,
          cellData: state.monthData.cells[cellKey] || null,
        })
      );
    }

    // 3. Quadrados finais após o último dia do mês (unificados sem divisórias em um único quadrado)
    const endStartDow = (firstDayDow + daysInMonth) % 7;
    const endPadRuns = buildPadRuns('pad-end-', trailingPads, endStartDow, state.monthData.cells);
    endPadRuns.forEach((run) => {
      grid.appendChild(
        buildCellElement({
          cellKey: run.cellKey,
          dow: run.dow,
          endDow: run.endDow,
          colSpan: run.colSpan,
          isMerged: run.isMerged,
          isLastRow: true,
          dayNum: null,
          isPad: true,
          holidayName: null,
          cellData: run.cellData,
        })
      );
    });

    if (state.flashCellKey) {
      const target = grid.querySelector(`[data-cell-key="${state.flashCellKey}"]`);
      if (target) {
        target.classList.add('search-flash');
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      state.flashCellKey = null;
    }

    renderAgendaListView(year, month, daysInMonth, firstDayDow, holidays);
    requestAnimationFrame(() => fitAllCellTexts());
  }

  function fitCellInContainer(cellEl, opts = {}) {
    if (!cellEl) return;
    const {
      topRowSel = '.cell-top-row',
      topTitleSel = '.cell-top-title',
      bodySel = '.cell-body',
      minTopScale = 0.48,
      minBodyScale = 0.34,
      isAutoHeight = false,
    } = opts;

    const topRow = cellEl.querySelector(topRowSel);
    const topTitle = cellEl.querySelector(topTitleSel);
    const bodyEl = cellEl.querySelector(bodySel);

    cellEl.style.setProperty('--top-scale', '1');
    if (topTitle) {
      topTitle.style.fontSize = '';
      topTitle.style.lineHeight = '';
      topTitle.classList.remove('allow-word-wrap');
    }
    if (bodyEl) {
      bodyEl.style.setProperty('--fit-scale', '1');
      bodyEl.classList.remove('allow-word-wrap');
      bodyEl.querySelectorAll('.allow-word-wrap').forEach((el) => el.classList.remove('allow-word-wrap'));
    }

    const topHasOverflow = () => {
      if (!topRow) return false;
      if (topTitle && topTitle.scrollWidth > topTitle.clientWidth + 1) return true;
      if (topRow.scrollWidth > topRow.clientWidth + 1) return true;
      if (
        !isAutoHeight &&
        topTitle &&
        bodyEl &&
        bodyEl.childElementCount > 0 &&
        cellEl.clientHeight > 0 &&
        topRow.offsetHeight > cellEl.clientHeight * 0.38
      ) {
        return true;
      }
      return false;
    };

    let currentTopScale = 1.0;
    if (topRow && topHasOverflow()) {
      let lo = minTopScale;
      let hi = 1.0;
      let best = lo;
      for (let i = 0; i < 12; i++) {
        const mid = (lo + hi) / 2;
        cellEl.style.setProperty('--top-scale', mid.toFixed(3));
        if (!topHasOverflow()) {
          best = mid;
          lo = mid;
        } else {
          hi = mid;
        }
      }
      currentTopScale = !isAutoHeight && best < 1 ? Math.max(minTopScale, best * 0.97) : best;
      cellEl.style.setProperty('--top-scale', currentTopScale.toFixed(3));
    }

    const bodyFits = () => {
      if (!bodyEl || !bodyEl.childElementCount) return true;
      if (bodyEl.scrollWidth > bodyEl.clientWidth + 1) return false;
      if (!isAutoHeight && bodyEl.clientHeight > 0 && bodyEl.scrollHeight > bodyEl.clientHeight + 1) {
        return false;
      }
      return true;
    };

    const fitBody = () => {
      if (!bodyEl || !bodyEl.childElementCount) return true;
      bodyEl.style.setProperty('--fit-scale', '1');
      if (bodyFits()) return true;
      let lo = minBodyScale;
      let hi = 1.0;
      let best = lo;
      for (let i = 0; i < 12; i++) {
        const mid = (lo + hi) / 2;
        bodyEl.style.setProperty('--fit-scale', mid.toFixed(3));
        if (bodyFits()) {
          best = mid;
          lo = mid;
        } else {
          hi = mid;
        }
      }
      const safeScale = !isAutoHeight && best < 1 ? Math.max(minBodyScale, best * 0.96) : best;
      bodyEl.style.setProperty('--fit-scale', safeScale.toFixed(3));
      return bodyFits();
    };

    let ok = fitBody();

    // Se a célula de impressão ainda estiver muito cheia verticalmente, reduz suavemente o topo para liberar espaço
    if (!ok && !isAutoHeight && topRow && bodyEl && bodyEl.scrollHeight > bodyEl.clientHeight + 1) {
      for (const stepScale of [0.85, 0.72, 0.6, minTopScale]) {
        if (stepScale >= currentTopScale) continue;
        currentTopScale = stepScale;
        cellEl.style.setProperty('--top-scale', stepScale.toFixed(3));
        ok = fitBody();
        if (ok) break;
      }
    }

    // Rede de segurança final para palavras/URLs gigantes sem espaços
    if (topTitle && topTitle.scrollWidth > topTitle.clientWidth + 1) {
      topTitle.classList.add('allow-word-wrap');
    }
    if (bodyEl && bodyEl.scrollWidth > bodyEl.clientWidth + 1) {
      bodyEl.classList.add('allow-word-wrap');
      fitBody();
    }
  }

  function fitCellText(bodyEl, minScale = 0.36) {
    if (!bodyEl || !bodyEl.childElementCount) return;
    bodyEl.style.setProperty('--fit-scale', '1');
    if (bodyEl.scrollHeight <= bodyEl.clientHeight + 1 && bodyEl.scrollWidth <= bodyEl.clientWidth + 1) {
      return;
    }
    let low = minScale;
    let high = 1.0;
    let best = low;
    for (let i = 0; i < 12; i++) {
      const mid = (low + high) / 2;
      bodyEl.style.setProperty('--fit-scale', mid.toFixed(3));
      if (bodyEl.scrollHeight <= bodyEl.clientHeight + 1 && bodyEl.scrollWidth <= bodyEl.clientWidth + 1) {
        best = mid;
        low = mid;
      } else {
        high = mid;
      }
    }
    bodyEl.style.setProperty('--fit-scale', best.toFixed(3));
  }

  // Escala UNIFORME para toda a tabela: garante a mesma letra padrão em TODOS os quadrados, sem nenhum corte
  function fitUniformGridScale(gridEl, opts = {}) {
    if (!gridEl) return;
    const {
      cellSel = '.cal-cell',
      topRowSel = '.cell-top-row',
      topTitleSel = '.cell-top-title',
      bodySel = '.cell-body',
      minGridScale = 0.76,
      isAutoHeight = false,
    } = opts;

    const cells = Array.from(gridEl.querySelectorAll(cellSel));
    if (!cells.length) return;

    gridEl.style.setProperty('--grid-scale', '1');
    cells.forEach((cellEl) => {
      cellEl.style.setProperty('--top-scale', '1');
      const topTitle = cellEl.querySelector(topTitleSel);
      if (topTitle) {
        topTitle.style.fontSize = '';
        topTitle.style.lineHeight = '';
        topTitle.classList.remove('allow-word-wrap');
      }
      const bodyEl = cellEl.querySelector(bodySel);
      if (bodyEl) {
        bodyEl.style.setProperty('--fit-scale', '1');
        bodyEl.classList.remove('allow-word-wrap');
        bodyEl.querySelectorAll('.allow-word-wrap').forEach((el) => el.classList.remove('allow-word-wrap'));
      }
    });

    const cellFits = (cellEl) => {
      const topRow = cellEl.querySelector(topRowSel);
      const topTitle = cellEl.querySelector(topTitleSel);
      const bodyEl = cellEl.querySelector(bodySel);
      if (topTitle && topTitle.scrollWidth > topTitle.clientWidth + 1) return false;
      if (topRow && topRow.scrollWidth > topRow.clientWidth + 1) return false;
      if (bodyEl && bodyEl.childElementCount > 0) {
        if (bodyEl.scrollWidth > bodyEl.clientWidth + 1) return false;
        if (!isAutoHeight && bodyEl.clientHeight > 0 && bodyEl.scrollHeight > bodyEl.clientHeight + 1) {
          return false;
        }
      }
      if (!isAutoHeight && cellEl.clientHeight > 0 && cellEl.scrollHeight > cellEl.clientHeight + 1) {
        return false;
      }
      return true;
    };

    const allCellsFit = () => cells.every(cellFits);

    if (!allCellsFit()) {
      let lo = minGridScale;
      let hi = 1.0;
      let best = lo;
      for (let i = 0; i < 12; i++) {
        const mid = (lo + hi) / 2;
        gridEl.style.setProperty('--grid-scale', mid.toFixed(3));
        if (allCellsFit()) {
          best = mid;
          lo = mid;
        } else {
          hi = mid;
        }
      }
      const safeGridScale = !isAutoHeight && best < 1 ? Math.max(minGridScale, best * 0.97) : best;
      gridEl.style.setProperty('--grid-scale', safeGridScale.toFixed(3));
    }

    // Rede de segurança apenas se algum quadrado excepcional (ex.: texto muito extenso) ainda exceder o limite
    cells.forEach((cellEl) => {
      if (!cellFits(cellEl)) {
        fitCellInContainer(cellEl, {
          topRowSel,
          topTitleSel,
          bodySel,
          minTopScale: 0.65,
          minBodyScale: 0.55,
          isAutoHeight,
        });
      }
    });
  }

  function fitAllCellTextsInRoot(rootEl, isPrint = false) {
    if (!rootEl) return;
    const gridEl = rootEl.matches?.('.cal-grid') ? rootEl : rootEl.querySelector?.('.cal-grid') || rootEl;
    fitUniformGridScale(gridEl, {
      cellSel: '.cal-cell',
      topRowSel: '.cell-top-row',
      topTitleSel: '.cell-top-title',
      bodySel: '.cell-body',
      minGridScale: isPrint ? 0.76 : 0.86,
      isAutoHeight: !isPrint,
    });
  }

  function fitAllCellTexts() {
    const grid = $('calGrid');
    if (!grid) return;
    fitAllCellTextsInRoot(grid, document.body.classList.contains('calendar-print-doc'));
  }

  async function printCalendarClean() {
    stopVerseRotation();
    const frame = document.querySelector('.calendar-frame');
    if (!frame) {
      window.print();
      return;
    }

    const [logoDataUrl, bannerDataUrl] = await Promise.all([
      getParishLogoDataUrl(),
      getThemeBannerDataUrl(),
    ]);
    const clone = frame.cloneNode(true);
    clone.classList.remove('agenda-mode');
    const cloneWd = clone.querySelector('#calWeekdays');
    const cloneGrid = clone.querySelector('#calGrid');
    const cloneAgenda = clone.querySelector('#agendaListView');
    const cloneParishHead = clone.querySelector('.print-parish-header');
    if (cloneWd) cloneWd.classList.remove('hidden');
    if (cloneGrid) cloneGrid.classList.remove('hidden');
    if (cloneAgenda) cloneAgenda.remove();
    if (cloneParishHead) cloneParishHead.remove();

    const logoImg = clone.querySelector('.print-parish-logo');
    if (logoImg) logoImg.setAttribute('src', logoDataUrl);
    const bannerImg = clone.querySelector('.cal-theme-banner img');
    if (bannerImg && bannerDataUrl) bannerImg.setAttribute('src', bannerDataUrl);

    // Garante carregamento imediato (sem lazy) de todas as miniaturas escolhidas pelo usuário
    const origin = window.location.origin;
    clone.querySelectorAll('img').forEach((imgEl) => {
      imgEl.removeAttribute('loading');
      const srcVal = imgEl.getAttribute('src') || '';
      if (srcVal.startsWith('/')) {
        imgEl.setAttribute('src', `${origin}${srcVal}`);
      }
    });

    const prevFrame = $('calendarPrintFrame');
    if (prevFrame) prevFrame.remove();

    // Iframe com dimensões exatas da folha A4 Paisagem com margens de 2,5mm nos 4 lados (292mm × 205mm = 1104px × 774px)
    const iframe = document.createElement('iframe');
    iframe.id = 'calendarPrintFrame';
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.left = '-9999px';
    iframe.style.top = '0';
    iframe.style.width = '1104px';
    iframe.style.height = '774px';
    iframe.style.border = '0';
    iframe.style.visibility = 'hidden';
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentWindow?.document;
    if (!frameDoc) {
      iframe.remove();
      document.body.classList.add('calendar-print-doc');
      fitAllCellTexts();
      window.print();
      return;
    }

    let inlinedCss = '';
    try {
      const cssRes = await fetch('/styles.css');
      if (cssRes.ok) inlinedCss = await cssRes.text();
    } catch {}
    const cssTag = inlinedCss
      ? `<style>${inlinedCss}</style>`
      : `<link rel="stylesheet" href="${origin}/styles.css" />`;

    const monthNameCap = MONTHS_CAP[state.viewMonth - 1];
    const printHtml = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<title>Calendário — ${monthNameCap} ${state.viewYear} — Paróquia Martim Lutero</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700&display=swap" rel="stylesheet" />
${cssTag}
<style>
  @page { size: A4 landscape; margin: 2.5mm; }
  html, body {
    width: 100% !important;
    height: 100vh !important;
    max-height: 100vh !important;
    margin: 0 !important;
    padding: 0 !important;
    background: #ffffff !important;
    overflow: hidden !important;
  }
</style>
</head>
<body class="calendar-print-doc">
${clone.outerHTML}
</body>
</html>`;

    let printed = false;
    const finishAndPrint = () => {
      if (printed) return;
      printed = true;
      try {
        const iWin = iframe.contentWindow;
        const iDoc = iWin.document;
        iWin.addEventListener('beforeprint', () => {
          fitAllCellTextsInRoot(iDoc.querySelector('#calGrid'), true);
        });
        fitAllCellTextsInRoot(iDoc.querySelector('#calGrid'), true);
        // Segunda passada após ajuste de títulos longos
        setTimeout(() => {
          fitAllCellTextsInRoot(iDoc.querySelector('#calGrid'), true);
          iWin.focus();
          iWin.print();
          startVerseRotation();
        }, 80);
      } catch {
        startVerseRotation();
        window.print();
      }
    };

    iframe.onload = () => {
      const iDoc = iframe.contentWindow?.document;
      const imgs = iDoc ? Array.from(iDoc.querySelectorAll('img')) : [];
      const imgPromises = imgs.map(
        (img) =>
          img.complete
            ? Promise.resolve()
            : new Promise((res) => {
                img.addEventListener('load', res, { once: true });
                img.addEventListener('error', res, { once: true });
              })
      );
      const fontsReady = iDoc?.fonts?.ready || Promise.resolve();
      Promise.all([fontsReady, ...imgPromises])
        .then(() => setTimeout(finishAndPrint, 90))
        .catch(() => finishAndPrint());
    };

    frameDoc.open();
    frameDoc.write(printHtml);
    frameDoc.close();
    // Fallback caso onload não dispare em algum navegador
    setTimeout(finishAndPrint, 1000);
  }

  function buildCellElement({ cellKey, dow, endDow = dow, colSpan = 1, isMerged = false, isLastRow = false, dayNum, isPad, holidayName, cellData }) {
    const editable = canEdit();
    const cell = document.createElement('div');
    cell.className = 'cal-cell';
    cell.dataset.cellKey = cellKey;
    cell.setAttribute('role', 'gridcell');

    if (colSpan > 1) {
      cell.style.gridColumn = `span ${colSpan}`;
    }
    if (dow === 0 && !isPad) cell.classList.add('col-sun');
    if (dow === 6 && !isPad) cell.classList.add('col-sat');
    if (endDow === 6) cell.classList.add('is-row-end');
    if (isLastRow) cell.classList.add('is-last-row');
    if (isPad) cell.classList.add('is-pad');
    if (isMerged) cell.classList.add('is-pad-merged');
    if (!editable) cell.classList.add('readonly');

    const isToday =
      dayNum !== null &&
      state.viewYear === state.today.year &&
      state.viewMonth === state.today.month &&
      dayNum === state.today.day;

    if (isToday) cell.classList.add('is-today');

    if (cellData && cellData.cellColor) {
      cell.classList.add(`theme-${cellData.cellColor}`);
    }
    if (cellData && cellData.isQuote) {
      cell.classList.add('is-quote');
    }

    const hasCustomTitle = Boolean(cellData && cellData.title);
    const putTitleNextToDate = Boolean(dayNum !== null && hasCustomTitle && !cellData.isQuote);
    const themeImg = resolveThemeImage(cellData, hasCustomTitle ? '' : holidayName);

    // Linha superior: Número do dia + Título/Evento principal ao lado da data + Miniatura / Cor Litúrgica
    const topRow = document.createElement('div');
    topRow.className = `cell-top-row${putTitleNextToDate ? ' has-top-title' : ''}`;

    const dayWrap = document.createElement('div');
    dayWrap.className = 'cell-day-wrap';

    if (dayNum !== null) {
      const numSpan = document.createElement('span');
      numSpan.className = 'cell-day-num';
      numSpan.textContent = `${dayNum}.`;
      dayWrap.appendChild(numSpan);
    }

    if (isToday && !putTitleNextToDate) {
      const todayBadge = document.createElement('span');
      todayBadge.className = 'today-pill';
      todayBadge.textContent = 'HOJE';
      dayWrap.appendChild(todayBadge);
    }

    topRow.appendChild(dayWrap);

    if (putTitleNextToDate) {
      const topTitleEl = document.createElement('div');
      topTitleEl.className = 'cell-top-title';
      topTitleEl.textContent = cellData.title;
      topRow.appendChild(topTitleEl);

      if (themeImg) {
        const imgEl = document.createElement('img');
        imgEl.className = 'theme-thumb theme-thumb-top';
        imgEl.src = themeImg.src;
        imgEl.alt = themeImg.alt;
        imgEl.title = themeImg.alt;
        imgEl.loading = 'lazy';
        topRow.appendChild(imgEl);
      }
    } else if (cellData && cellData.liturgicalColor && LIT_LABELS[cellData.liturgicalColor]) {
      const litBadge = document.createElement('span');
      litBadge.className = `lit-badge lit-${cellData.liturgicalColor}`;
      litBadge.textContent = LIT_LABELS[cellData.liturgicalColor];
      topRow.appendChild(litBadge);
    }

    if (dayNum !== null || (cellData && cellData.liturgicalColor)) {
      cell.appendChild(topRow);
    }

    // Corpo do quadrado
    const body = document.createElement('div');
    body.className = 'cell-body';

    if (cellData) {
      const hasLitInBody = Boolean(
        putTitleNextToDate && cellData.liturgicalColor && LIT_LABELS[cellData.liturgicalColor]
      );
      const hasTodayInBody = Boolean(isToday && putTitleNextToDate);
      if (hasTodayInBody || cellData.tag || hasLitInBody) {
        const badgesRow = document.createElement('div');
        badgesRow.className = 'cell-badges-row';
        if (hasTodayInBody) {
          const todayBadge = document.createElement('span');
          todayBadge.className = 'today-pill';
          todayBadge.textContent = 'HOJE';
          badgesRow.appendChild(todayBadge);
        }
        if (cellData.tag) {
          const tagEl = document.createElement('span');
          tagEl.className = `cell-tag ${normalizeTagClass(cellData.tag)}`;
          tagEl.textContent = cellData.tag;
          badgesRow.appendChild(tagEl);
        }
        if (hasLitInBody) {
          const litBadge = document.createElement('span');
          litBadge.className = `lit-badge lit-${cellData.liturgicalColor}`;
          litBadge.textContent = LIT_LABELS[cellData.liturgicalColor];
          badgesRow.appendChild(litBadge);
        }
        body.appendChild(badgesRow);
      }

      if (cellData.title && !putTitleNextToDate) {
        const titleRow = document.createElement('div');
        titleRow.className = 'cell-title-row';

        const titleEl = document.createElement('div');
        titleEl.className = 'cell-title';
        titleEl.textContent = cellData.title;
        titleRow.appendChild(titleEl);

        if (themeImg) {
          const imgEl = document.createElement('img');
          imgEl.className = 'theme-thumb';
          imgEl.src = themeImg.src;
          imgEl.alt = themeImg.alt;
          imgEl.title = themeImg.alt;
          imgEl.loading = 'lazy';
          titleRow.appendChild(imgEl);
        }

        body.appendChild(titleRow);
      }
      if (Array.isArray(cellData.schedule) && cellData.schedule.length > 0) {
        const schedWrap = document.createElement('div');
        schedWrap.className = 'cell-schedule';
        for (const item of cellData.schedule) {
          const row = document.createElement('div');
          row.className = 'cell-sched-row';
          if (item.time) {
            const tm = document.createElement('span');
            tm.className = 'cell-sched-time';
            tm.textContent = item.time;
            row.appendChild(tm);
          }
          const tx = document.createElement('span');
          tx.className = 'cell-sched-text';
          tx.textContent = item.text;
          row.appendChild(tx);
          schedWrap.appendChild(row);
        }
        body.appendChild(schedWrap);
      }
      if (cellData.notes || cellData.notesHtml) {
        const notesEl = document.createElement('div');
        notesEl.className = cellData.isQuote ? 'quote-text' : 'cell-notes';
        renderRichNotesInto(notesEl, cellData);
        body.appendChild(notesEl);
      }
      if (Array.isArray(cellData.team) && cellData.team.length > 0) {
        const teamEl = createTeamElement(cellData.team);
        if (teamEl) body.appendChild(teamEl);
      }
    }

    const dayBdays = getBirthdaysOnDay(dayNum);
    if (dayBdays.length > 0) {
      const bEl = createBirthdayElement(dayBdays);
      if (bEl) body.appendChild(bEl);
    }

    // Se houver feriado nacional e o usuário ainda não preencheu um título
    if (holidayName && !hasCustomTitle) {
      const holEl = document.createElement('div');
      holEl.className = 'cell-holiday-auto';

      const holText = document.createElement('span');
      holText.className = 'cell-holiday-name';
      holText.textContent = holidayName;
      holEl.appendChild(holText);

      if (themeImg) {
        const imgEl = document.createElement('img');
        imgEl.className = 'theme-thumb theme-thumb-sm';
        imgEl.src = themeImg.src;
        imgEl.alt = themeImg.alt;
        imgEl.title = themeImg.alt;
        imgEl.loading = 'lazy';
        holEl.appendChild(imgEl);
      }

      body.appendChild(holEl);
    }

    cell.appendChild(body);

    if (editable) {
      const hint = document.createElement('span');
      hint.className = 'cell-hover-hint no-print';
      hint.textContent = isPad ? '+ Nota / Citação' : 'Editar';
      cell.appendChild(hint);

      cell.tabIndex = 0;
      cell.addEventListener('click', () => openCellModal(cellKey, dow, dayNum, isPad, holidayName));
      cell.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openCellModal(cellKey, dow, dayNum, isPad, holidayName);
        }
      });

      // Arrastar e soltar entre dias reais do mês (segurar Ctrl/Alt para copiar)
      if (!isPad) {
        if (cellData) {
          cell.draggable = true;
          cell.addEventListener('dragstart', (e) => {
            state.dragSourceKey = cellKey;
            cell.classList.add('is-dragging');
            e.dataTransfer.effectAllowed = 'copyMove';
            e.dataTransfer.setData('text/plain', cellKey);
          });
          cell.addEventListener('dragend', () => {
            state.dragSourceKey = null;
            cell.classList.remove('is-dragging');
            document.querySelectorAll('.cal-cell.drop-target').forEach((el) => el.classList.remove('drop-target'));
          });
        }
        cell.addEventListener('dragover', (e) => {
          if (!state.dragSourceKey || state.dragSourceKey === cellKey) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = e.ctrlKey || e.altKey ? 'copy' : 'move';
          cell.classList.add('drop-target');
        });
        cell.addEventListener('dragleave', () => {
          cell.classList.remove('drop-target');
        });
        cell.addEventListener('drop', (e) => {
          e.preventDefault();
          cell.classList.remove('drop-target');
          const srcKey = state.dragSourceKey || e.dataTransfer.getData('text/plain');
          if (!srcKey || srcKey === cellKey) return;
          const isCopy = Boolean(e.ctrlKey || e.altKey);
          transferCellKey(srcKey, cellKey, isCopy ? 'copy' : 'move');
        });
      }
    }

    return cell;
  }

  // =========================
  // MODAL: EDITAR QUADRADO + HORÁRIOS + REPETIÇÃO + MOVER/COPIAR + CORES LITÚRGICAS AUTO + WHATSAPP PNG
  // =========================
  function openModal(id) {
    $(id).classList.remove('hidden');
  }

  function closeModal(id, force = false) {
    if (!force && id === 'cellModal' && state.cellModalDirty) {
      if (!window.confirm('Você tem alterações não salvas neste quadrado. Deseja sair sem salvar?')) {
        return false;
      }
    }
    if (!force && id === 'verseModal' && state.verseModalDirty) {
      if (!window.confirm('Você tem alterações não salvas no versículo/lema. Deseja sair sem salvar?')) {
        return false;
      }
    }
    if (id === 'cellModal') state.cellModalDirty = false;
    if (id === 'verseModal') state.verseModalDirty = false;
    $(id).classList.add('hidden');
    return true;
  }

  function markCellDirty() {
    state.cellModalDirty = true;
  }

  function cloneCell(c) {
    return c ? JSON.parse(JSON.stringify(c)) : null;
  }

  async function applyBatchUpdates(year, month, updates, successMsg, previousSnapshot = null) {
    try {
      const res = await apiFetch(`/api/calendar/${year}/${month}/batch-cells`, {
        method: 'POST',
        body: JSON.stringify({ updates }),
      });
      for (const [uKey, uVal] of Object.entries(updates || {})) {
        if (uVal && typeof uVal === 'object' && Object.values(uVal).some(Boolean)) {
          clearCellDeletion(year, month, uKey);
        } else {
          recordCellDeletion(year, month, uKey);
        }
      }
      if (state.viewYear === year && state.viewMonth === month) {
        state.monthData.cells = res.cells || {};
        updateLocalMonthCache(year, month, state.monthData, res.updatedAt, 'Atualização em lote no calendário');
        renderCalendar();
      }
      const tInfo = getTomorrowInfo();
      if (year === tInfo.year && month === tInfo.month && Object.prototype.hasOwnProperty.call(updates, tInfo.cellKey)) {
        checkTomorrowReminder({ autoPopup: false });
      }
      const undoFn = previousSnapshot
        ? async () => {
            await applyBatchUpdates(year, month, previousSnapshot, 'Alteração desfeita!', null);
          }
        : null;
      if (successMsg) showToast(successMsg, 'success', undoFn);
      return true;
    } catch (err) {
      showToast(err.message, 'error');
      return false;
    }
  }

  // Cálculo automático das Cores Litúrgicas (IECLB / Calendário Eclesiástico Luterano)
  function dateDiffDays(a, b) {
    const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
    const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((utcA - utcB) / 86400000);
  }

  function getFirstAdventSunday(year) {
    // 4º domingo antes de 25 de dezembro (entre 27/nov e 03/dez)
    const dec25 = new Date(year, 11, 25);
    const dow = dec25.getDay(); // 0=Dom..6=Sab
    const daysBackTo4thAdvent = dow === 0 ? 7 : dow;
    const fourthAdvent = addDays(dec25, -daysBackTo4thAdvent);
    return addDays(fourthAdvent, -21);
  }

  function getLiturgicalColorForSunday(year, month, day) {
    const dt = new Date(year, month - 1, day);
    const easter = getEasterDate(year);
    const diffEaster = dateDiffDays(dt, easter);
    const firstAdvent = getFirstAdventSunday(year);
    const diffAdvent = dateDiffDays(dt, firstAdvent);

    // Advento (4 domingos antes do Natal)
    if (diffAdvent >= 0 && dt < new Date(year, 11, 25)) return 'roxo';
    // Último domingo do Ano Eclesiástico / Cristo Rei (1 semana antes do 1º Advento)
    if (diffAdvent === -7) return 'branco';
    // Tempo do Natal e Epifania (25/dez até 1º domingo após 6/jan)
    if ((month === 12 && day >= 25) || (month === 1 && day <= 13)) return 'branco';
    // Transfiguração (domingo antes da Quarta-Feira de Cinzas = Páscoa - 49 dias)
    if (diffEaster === -49) return 'branco';
    // Quaresma e Domingo de Ramos (Páscoa - 42 até Páscoa - 7)
    if (diffEaster >= -42 && diffEaster <= -7) return 'roxo';
    // Tempo da Páscoa (Páscoa até 6 domingos depois)
    if (diffEaster >= 0 && diffEaster <= 42) return 'branco';
    // Pentecostes (Páscoa + 49)
    if (diffEaster === 49) return 'vermelho';
    // Santíssima Trindade (Páscoa + 56)
    if (diffEaster === 56) return 'branco';
    // Dia da Reforma (último domingo de outubro)
    if (month === 10 && day >= 25) return 'vermelho';
    // Demais domingos do Tempo Comum / após Epifania / após Pentecostes
    return 'verde';
  }

  async function applyAutoLiturgicalColors() {
    if (!canEdit()) return;
    const year = state.viewYear;
    const month = state.viewMonth;
    const daysInMonth = new Date(year, month, 0).getDate();
    const updates = {};
    const prevSnapshot = {};
    let count = 0;

    for (let d = 1; d <= daysInMonth; d++) {
      const dow = new Date(year, month - 1, d).getDay();
      if (dow !== 0) continue;
      const key = `day-${d}`;
      const existing = state.monthData.cells[key] || null;
      prevSnapshot[key] = cloneCell(existing);
      const color = getLiturgicalColorForSunday(year, month, d);
      updates[key] = {
        ...(existing || {}),
        liturgicalColor: color,
      };
      count += 1;
    }

    if (!count) return;
    await applyBatchUpdates(
      year,
      month,
      updates,
      `Cores litúrgicas aplicadas nos ${count} domingos de ${MONTHS_CAP[month - 1]}!`,
      prevSnapshot
    );
  }

  async function transferCellKey(srcKey, destKey, mode = 'move') {
    if (!canEdit() || !srcKey || !destKey || srcKey === destKey) return;
    const srcCell = state.monthData.cells[srcKey];
    if (!srcCell) {
      showToast('Este quadrado não possui conteúdo para copiar ou mover.', 'error');
      return;
    }
    const destPrev = state.monthData.cells[destKey] || null;
    if (destPrev) {
      const dLabel = destKey.replace('day-', 'dia ');
      if (!window.confirm(`O ${dLabel} já possui informações. Deseja substituir?`)) return;
    }

    const prevSnapshot = {
      [srcKey]: cloneCell(srcCell),
      [destKey]: cloneCell(destPrev),
    };
    const updates = {
      [destKey]: cloneCell(srcCell),
    };
    if (mode === 'move') {
      updates[srcKey] = null;
    }

    const destNum = destKey.replace('day-', '');
    const msg =
      mode === 'copy'
        ? `Compromisso copiado para o dia ${destNum}!`
        : `Compromisso movido para o dia ${destNum}!`;

    const ok = await applyBatchUpdates(state.viewYear, state.viewMonth, updates, msg, prevSnapshot);
    if (ok) {
      state.cellModalDirty = false;
      closeModal('cellModal', true);
    }
  }

  function addScheduleRow(time = '', text = '') {
    const list = $('scheduleEditorList');
    const row = document.createElement('div');
    row.className = 'schedule-editor-row';

    const timeInput = document.createElement('input');
    timeInput.type = 'time';
    timeInput.value = time || '';
    timeInput.addEventListener('input', markCellDirty);

    const textInput = document.createElement('input');
    textInput.type = 'text';
    textInput.maxLength = 140;
    textInput.placeholder = 'Ex.: Culto Dominical, Ensaio do Coral...';
    textInput.value = text || '';
    textInput.addEventListener('input', markCellDirty);

    const rmBtn = document.createElement('button');
    rmBtn.type = 'button';
    rmBtn.className = 'schedule-remove-btn';
    rmBtn.title = 'Remover horário';
    rmBtn.textContent = '✕';
    rmBtn.addEventListener('click', () => {
      row.remove();
      markCellDirty();
    });

    row.append(timeInput, textInput, rmBtn);
    list.appendChild(row);
    return textInput;
  }

  function renderScheduleEditor(items) {
    const list = $('scheduleEditorList');
    list.innerHTML = '';
    if (Array.isArray(items) && items.length > 0) {
      for (const item of items) {
        addScheduleRow(item.time || '', item.text || '');
      }
    }
  }

  function collectScheduleEditor() {
    const rows = $('scheduleEditorList').querySelectorAll('.schedule-editor-row');
    const list = [];
    rows.forEach((row) => {
      const time = row.querySelector('input[type="time"]')?.value?.trim() || '';
      const text = row.querySelector('input[type="text"]')?.value?.trim() || '';
      if (time || text) {
        list.push({ time, text });
      }
    });
    list.sort((a, b) => {
      if (a.time && b.time) return a.time.localeCompare(b.time);
      if (a.time) return -1;
      if (b.time) return 1;
      return 0;
    });
    return list;
  }

  function addTeamRow(role = '', person = '') {
    const list = $('teamEditorList');
    const row = document.createElement('div');
    row.className = 'schedule-editor-row';

    const roleInput = document.createElement('input');
    roleInput.type = 'text';
    roleInput.maxLength = 45;
    roleInput.placeholder = 'Função (ex.: Pregação)';
    roleInput.value = role || '';
    roleInput.style.flex = '0.85';
    roleInput.addEventListener('input', markCellDirty);

    const personInput = document.createElement('input');
    personInput.type = 'text';
    personInput.maxLength = 80;
    personInput.placeholder = 'Responsável (ex.: Pr. João)';
    personInput.value = person || '';
    personInput.style.flex = '1.15';
    personInput.addEventListener('input', markCellDirty);

    const rmBtn = document.createElement('button');
    rmBtn.type = 'button';
    rmBtn.className = 'schedule-remove-btn';
    rmBtn.title = 'Remover função';
    rmBtn.textContent = '✕';
    rmBtn.addEventListener('click', () => {
      row.remove();
      markCellDirty();
    });

    row.append(roleInput, personInput, rmBtn);
    list.appendChild(row);
    return role ? personInput : roleInput;
  }

  function renderTeamEditor(items) {
    const list = $('teamEditorList');
    list.innerHTML = '';
    if (Array.isArray(items) && items.length > 0) {
      for (const item of items) {
        addTeamRow(item.role || '', item.person || '');
      }
    }
  }

  function collectTeamEditor() {
    const rows = $('teamEditorList').querySelectorAll('.schedule-editor-row');
    const list = [];
    rows.forEach((row) => {
      const inputs = row.querySelectorAll('input[type="text"]');
      const role = inputs[0]?.value?.trim() || '';
      const person = inputs[1]?.value?.trim() || '';
      if (role || person) {
        list.push({ role, person });
      }
    });
    return list;
  }

  function setSelectedLit(val) {
    state.selectedLitColor = val || '';
    document.querySelectorAll('#litColorPicker .lit-opt').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.lit === state.selectedLitColor);
    });
  }

  function setSelectedCellColor(val) {
    state.selectedCellColor = val || '';
    document.querySelectorAll('#cellColorPicker .swatch-opt').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.color === state.selectedCellColor);
    });
  }

  function setSelectedThemeImage(val) {
    state.selectedThemeImage = val === 'none' ? '' : val || '';
    document.querySelectorAll('#themeImagePicker .theme-opt').forEach((btn) => {
      btn.classList.toggle('selected', !state.customImageData && btn.dataset.theme === state.selectedThemeImage);
    });
  }

  function setCustomImagePreview(dataUrl) {
    state.customImageData = dataUrl || '';
    const wrap = $('customImagePreviewWrap');
    const img = $('customImagePreview');
    if (state.customImageData) {
      img.src = state.customImageData;
      wrap.classList.remove('hidden');
      document.querySelectorAll('#themeImagePicker .theme-opt').forEach((b) => b.classList.remove('selected'));
    } else {
      img.src = '';
      wrap.classList.add('hidden');
      setSelectedThemeImage(state.selectedThemeImage);
    }
  }

  function resizeImageToDataUrl(file, size = 96) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
        img.src = reader.result;
      };
      reader.onerror = () => reject(new Error('Erro ao carregar o arquivo.'));
      reader.readAsDataURL(file);
    });
  }

  function openCellModal(cellKey, dow, dayNum, isPad, holidayName) {
    if (!canEdit()) return;
    state.editingCellKey = cellKey;
    state.editingCellInfo = { cellKey, dow, dayNum, isPad, holidayName };
    const existing = state.monthData.cells[cellKey] || {};

    if (dayNum !== null) {
      $('cellModalTitle').textContent = `${WEEKDAYS_CAP[dow]}, ${dayNum} de ${MONTHS_CAP[state.viewMonth - 1]} de ${state.viewYear}`;
      $('cellModalSub').textContent = holidayName
        ? `Feriado nacional nesta data: ${holidayName}`
        : 'Personalize horários, informações, cor litúrgica, destaque e miniatura deste quadrado.';
    } else {
      $('cellModalTitle').textContent = `Quadrado Extra (${WEEKDAYS_CAP[dow]})`;
      $('cellModalSub').textContent = `Espaço complementar de ${MONTHS_CAP[state.viewMonth - 1]}/${state.viewYear} — ideal para citações, reflexões ou avisos gerais.`;
    }

    $('cellTitle').value = existing.title || '';
    $('cellTag').value = existing.tag || '';
    setRichEditorContent($('cellNotes'), existing);
    savedRichRange = null;
    activeRichColor = '';
    updateRichToolbarState();
    $('cellIsQuote').checked = Boolean(existing.isQuote);
    $('cellTeamPublic').checked = Boolean(existing.teamPublic);
    $('cellCustomImageInput').value = '';
    renderScheduleEditor(existing.schedule || []);
    renderTeamEditor(existing.team || []);

    setSelectedLit(existing.liturgicalColor || '');
    setSelectedCellColor(existing.cellColor || '');
    state.selectedThemeImage = existing.themeImage || '';
    setCustomImagePreview(existing.customImage || '');

    // Produtividade (repetição e copiar/mover disponíveis para dias reais)
    const prodBox = $('dayProductivityBox');
    if (dayNum !== null && !isPad) {
      prodBox.classList.remove('hidden');
      $('cellRepeatSelect').value = 'none';
      const pluralWd =
        dow === 0
          ? 'todos os Domingos'
          : dow === 6
          ? 'todos os Sábados'
          : `todas as ${WEEKDAYS_CAP[dow].replace('-feira', 's-feiras')}`;
      $('repeatWeekdayOption').textContent = `Repetir em ${pluralWd} deste mês`;

      const sel = $('transferDaySelect');
      sel.innerHTML = '';
      const daysInMonth = new Date(state.viewYear, state.viewMonth, 0).getDate();
      for (let d = 1; d <= daysInMonth; d++) {
        if (d === dayNum) continue;
        const opt = document.createElement('option');
        opt.value = `day-${d}`;
        opt.textContent = `Dia ${String(d).padStart(2, '0')}`;
        sel.appendChild(opt);
      }
      const hasExisting = Boolean(state.monthData.cells[cellKey]);
      $('copyToDayBtn').disabled = !hasExisting;
      $('moveToDayBtn').disabled = !hasExisting;
    } else {
      prodBox.classList.add('hidden');
    }

    if (existing.updatedBy && existing.updatedAt) {
      $('cellMetaInfo').textContent = `Última edição por ${existing.updatedBy} em ${formatDateTimePt(existing.updatedAt)}`;
    } else {
      $('cellMetaInfo').textContent = '';
    }

    state.cellModalDirty = false;
    openModal('cellModal');
    setTimeout(() => $('cellTitle').focus(), 40);
  }

  async function saveCurrentCell(clearAll = false) {
    const key = state.editingCellKey;
    if (!key) return;
    const info = state.editingCellInfo;
    const repeatMode =
      !clearAll && info && !info.isPad && info.dayNum !== null
        ? $('cellRepeatSelect').value
        : 'none';

    const serializedNotes = clearAll ? { plain: '', html: '' } : serializeRichEditor($('cellNotes'));
    const payload = clearAll
      ? {
          title: '',
          notes: '',
          notesHtml: '',
          schedule: [],
          team: [],
          teamPublic: false,
          liturgicalColor: '',
          cellColor: '',
          tag: '',
          themeImage: '',
          customImage: '',
          isQuote: false,
        }
      : {
          title: $('cellTitle').value,
          notes: serializedNotes.plain,
          notesHtml: serializedNotes.html,
          schedule: collectScheduleEditor(),
          team: collectTeamEditor(),
          teamPublic: $('cellTeamPublic').checked,
          liturgicalColor: state.selectedLitColor,
          cellColor: state.selectedCellColor,
          tag: $('cellTag').value,
          themeImage: state.selectedThemeImage,
          customImage: state.customImageData,
          isQuote: $('cellIsQuote').checked,
        };

    // Repetição semanal em todos os dias iguais do mês
    if (repeatMode === 'weekday' && info && info.dow !== undefined) {
      const year = state.viewYear;
      const month = state.viewMonth;
      const daysInMonth = new Date(year, month, 0).getDate();
      const updates = {};
      const prevSnapshot = {};
      let count = 0;

      for (let d = 1; d <= daysInMonth; d++) {
        if (new Date(year, month - 1, d).getDay() !== info.dow) continue;
        const dKey = `day-${d}`;
        prevSnapshot[dKey] = cloneCell(state.monthData.cells[dKey] || null);
        updates[dKey] = { ...payload };
        count += 1;
      }

      const ok = await applyBatchUpdates(
        year,
        month,
        updates,
        `Compromisso aplicado em ${count} dias deste mês!`,
        prevSnapshot
      );
      if (ok) {
        state.cellModalDirty = false;
        closeModal('cellModal', true);
      }
      return;
    }

    const prevCell = cloneCell(state.monthData.cells[key] || null);
    try {
      const res = await apiFetch(`/api/calendar/${state.viewYear}/${state.viewMonth}/cell/${key}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      if (res.cell) {
        state.monthData.cells[key] = res.cell;
        clearCellDeletion(state.viewYear, state.viewMonth, key);
      } else {
        delete state.monthData.cells[key];
        recordCellDeletion(state.viewYear, state.viewMonth, key);
      }
      updateLocalMonthCache(
        state.viewYear,
        state.viewMonth,
        state.monthData,
        res.updatedAt,
        clearAll ? `Limpeza de quadrado (${key})` : `Edição salva (${key})`
      );
      renderCalendar();
      state.cellModalDirty = false;
      closeModal('cellModal', true);

      const undoYear = state.viewYear;
      const undoMonth = state.viewMonth;
      const undoFn = clearAll
        ? async () => {
            await applyBatchUpdates(undoYear, undoMonth, { [key]: prevCell }, 'Quadrado restaurado!', null);
          }
        : null;
      showToast(clearAll ? 'Quadrado limpo com sucesso!' : 'Alterações salvas!', 'success', undoFn);

      const tInfo = getTomorrowInfo();
      if (state.viewYear === tInfo.year && state.viewMonth === tInfo.month && key === tInfo.cellKey) {
        checkTomorrowReminder({ autoPopup: false });
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // =========================
  // EXPORTAR IMAGEM PRONTA PARA WHATSAPP (PNG HD COM LOGO DA PARÓQUIA)
  // =========================
  function loadImageAsset(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function wrapCanvasLines(ctx, text, maxWidth, maxLines = 10) {
    const result = [];
    const paragraphs = String(text || '').split(/\r?\n/);
    for (const para of paragraphs) {
      const words = para.split(/\s+/).filter(Boolean);
      if (!words.length) continue;
      let line = words[0];
      for (let i = 1; i < words.length; i++) {
        const test = `${line} ${words[i]}`;
        if (ctx.measureText(test).width <= maxWidth) {
          line = test;
        } else {
          result.push(line);
          line = words[i];
          if (result.length >= maxLines) break;
        }
      }
      if (result.length < maxLines) result.push(line);
      if (result.length >= maxLines) break;
    }
    return result;
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  async function exportCalendarWhatsAppPng() {
    showToast('Gerando imagem em alta definição para WhatsApp...', 'info');
    const year = state.viewYear;
    const month = state.viewMonth;
    const firstDayDow = new Date(year, month - 1, 1).getDay();
    const daysInMonth = new Date(year, month, 0).getDate();
    const totalSlots = firstDayDow + daysInMonth;
    const rows = Math.ceil(totalSlots / 7);
    const holidays = getBrazilianHolidays(year);

    const W = 1920;
    const pad = 28;
    const parishBarH = 74;
    const topHeaderH = 70;
    const wdHeaderH = 44;
    const rowH = rows <= 5 ? 202 : 172;
    const H = pad * 2 + parishBarH + topHeaderH + wdHeaderH + rows * rowH + 34;

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Fundo limpo
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, W, H);

    const frameX = pad;
    const frameY = pad;
    const frameW = W - pad * 2;
    const frameH = H - pad * 2 - 24;

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, frameX, frameY, frameW, frameH, 12);
    ctx.fill();
    ctx.stroke();

    // Cabeçalho oficial com Logo da Paróquia
    const logoImg = await loadImageAsset('/images/logo-paroquia.png');
    if (logoImg) {
      ctx.drawImage(logoImg, frameX + 20, frameY + 11, 52, 52);
    }
    ctx.fillStyle = '#1e3a5f';
    ctx.font = '500 24px Inter, Segoe UI, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Paróquia Evangélica de Confissão Luterana — Martim Lutero', frameX + 86, frameY + 28);
    ctx.fillStyle = '#64748b';
    ctx.font = '400 16px Inter, Segoe UI, sans-serif';
    ctx.fillText('IECLB • Cacoal – RO • Programação Mensal', frameX + 86, frameY + 53);

    const colW = frameW / 7;
    let y = frameY + parishBarH;

    // Faixa tripla: Mês | Versículo | Ano
    ctx.fillStyle = '#1e3a5f';
    ctx.fillRect(frameX, y, colW, topHeaderH);
    ctx.fillRect(frameX + colW * 6, y, colW, topHeaderH);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(frameX + colW, y, colW * 5, topHeaderH);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.strokeRect(frameX, y, frameW, topHeaderH);

    ctx.fillStyle = '#ffffff';
    ctx.font = '500 28px Inter, Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(MONTHS_PT[month - 1], frameX + colW / 2, y + topHeaderH / 2);
    ctx.fillText(String(year), frameX + colW * 6.5, y + topHeaderH / 2);

    const activeVerse =
      $('calVerseText')?.textContent?.trim() ||
      state.monthData.verse ||
      BIBLICAL_VERSES[0];
    ctx.fillStyle = '#0f172a';
    ctx.font = '400 21px Inter, Segoe UI, sans-serif';
    const verseLines = wrapCanvasLines(ctx, activeVerse, colW * 5 - 48, 2);
    if (verseLines.length === 1) {
      ctx.fillText(verseLines[0], frameX + frameW / 2, y + topHeaderH / 2);
    } else {
      ctx.fillText(verseLines[0], frameX + frameW / 2, y + topHeaderH / 2 - 13);
      ctx.fillText(verseLines[1], frameX + frameW / 2, y + topHeaderH / 2 + 13);
    }

    y += topHeaderH;

    // 7 dias da semana em azul profissional
    const wdNames = ['DOMINGO', 'SEGUNDA', 'TERÇA', 'QUARTA', 'QUINTA', 'SEXTA', 'SÁBADO'];
    for (let c = 0; c < 7; c++) {
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(frameX + c * colW, y, colW, wdHeaderH);
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.strokeRect(frameX + c * colW, y, colW, wdHeaderH);
      ctx.fillStyle = '#ffffff';
      ctx.font = '500 16px Inter, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(wdNames[c], frameX + c * colW + colW / 2, y + wdHeaderH / 2);
    }

    y += wdHeaderH;

    const LIT_STYLES = {
      branco: { bg: '#ffffff', fg: '#78350f', bd: '#d97706' },
      verde: { bg: '#ecfdf5', fg: '#065f46', bd: '#34d399' },
      vermelho: { bg: '#fef2f2', fg: '#991b1b', bd: '#f87171' },
      roxo: { bg: '#f5f3ff', fg: '#5b21b6', bd: '#a78bfa' },
      rosa: { bg: '#fdf2f8', fg: '#9d174d', bd: '#f472b6' },
      dourado: { bg: '#fffbeb', fg: '#92400e', bd: '#fbbf24' },
      preto: { bg: '#f1f5f9', fg: '#0f172a', bd: '#475569' },
    };

    const THEME_BG = {
      azul: { bg: '#eff6ff', bar: '#2563eb' },
      verde: { bg: '#ecfdf5', bar: '#059669' },
      amarelo: { bg: '#fffbeb', bar: '#d97706' },
      laranja: { bg: '#fff7ed', bar: '#ea580c' },
      vermelho: { bg: '#fef2f2', bar: '#dc2626' },
      roxo: { bg: '#f5f3ff', bar: '#7c3aed' },
      rosa: { bg: '#fdf2f8', bar: '#db2777' },
      teal: { bg: '#f0fdfa', bar: '#0d9488' },
      indigo: { bg: '#eef2ff', bar: '#1e3a8a' },
    };

    const canvasCells = [];
    const pngStartRuns = buildPadRuns('pad-start-', firstDayDow, 0, state.monthData.cells);
    pngStartRuns.forEach((run) => {
      canvasCells.push({
        r: 0,
        c: run.dow,
        colSpan: run.colSpan,
        cellKey: run.cellKey,
        dayNum: null,
        isPad: true,
        cellData: run.cellData,
        holidayName: null,
      });
    });
    for (let day = 1; day <= daysInMonth; day++) {
      const slot = firstDayDow + day - 1;
      canvasCells.push({
        r: Math.floor(slot / 7),
        c: slot % 7,
        colSpan: 1,
        cellKey: `day-${day}`,
        dayNum: day,
        isPad: false,
        cellData: state.monthData.cells[`day-${day}`] || null,
        holidayName: holidays[`${month}-${day}`] || null,
      });
    }
    const pngTrailing = (7 - ((firstDayDow + daysInMonth) % 7)) % 7;
    const pngEndStartDow = (firstDayDow + daysInMonth) % 7;
    const pngEndRuns = buildPadRuns('pad-end-', pngTrailing, pngEndStartDow, state.monthData.cells);
    pngEndRuns.forEach((run) => {
      canvasCells.push({
        r: rows - 1,
        c: run.dow,
        colSpan: run.colSpan,
        cellKey: run.cellKey,
        dayNum: null,
        isPad: true,
        cellData: run.cellData,
        holidayName: null,
      });
    });

    for (const item of canvasCells) {
      const { r, c, colSpan, dayNum, isPad, cellData, holidayName } = item;
      const cx = frameX + c * colW;
      const cy = y + r * rowH;
      const cellW = colW * colSpan;

      // Fundo da célula
      let bg = !isPad && c === 0 ? '#eff6ff' : isPad || c === 6 ? '#f8fafc' : '#ffffff';
      let accentBar = !isPad && c === 0 ? '#2563eb' : null;
      if (cellData && cellData.cellColor && THEME_BG[cellData.cellColor]) {
        bg = THEME_BG[cellData.cellColor].bg;
        accentBar = THEME_BG[cellData.cellColor].bar;
      }

      ctx.fillStyle = bg;
      ctx.fillRect(cx, cy, cellW, rowH);
      if (accentBar) {
        ctx.fillStyle = accentBar;
        ctx.fillRect(cx, cy, 4, rowH);
      }
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx, cy, cellW, rowH);

      // Linha superior: número do dia + Título ao lado da data + cor litúrgica
      let curY = cy + 12;
      const hasInlineTitle = Boolean(dayNum !== null && cellData && cellData.title && !cellData.isQuote);
      let dayNumEndX = cx + 12;
      if (dayNum !== null) {
        const dayStr = `${dayNum}.`;
        ctx.fillStyle = c === 0 ? '#1e40af' : '#0f172a';
        ctx.font = '500 20px Inter, Segoe UI, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(dayStr, cx + 12, curY);
        dayNumEndX = cx + 12 + ctx.measureText(dayStr).width + 8;
      }

      let litPillW = 0;
      if (cellData && cellData.liturgicalColor && LIT_STYLES[cellData.liturgicalColor]) {
        const st = LIT_STYLES[cellData.liturgicalColor];
        const lbl = LIT_LABELS[cellData.liturgicalColor];
        ctx.font = '500 12px Inter, Segoe UI, sans-serif';
        const tw = ctx.measureText(lbl).width;
        litPillW = tw + 14;
        const px = cx + cellW - litPillW - 10;
        ctx.fillStyle = st.bg;
        ctx.strokeStyle = st.bd;
        drawRoundedRect(ctx, px, curY + 1, litPillW, 21, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = st.fg;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lbl, px + litPillW / 2, curY + 11.5);
      }

      let headerBottomY = curY + 26;
      if (hasInlineTitle) {
        const availTitleW = cellW - (dayNumEndX - cx) - (litPillW ? litPillW + 16 : 12);
        ctx.fillStyle = '#0f172a';
        ctx.font = '500 14px Inter, Segoe UI, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        const tLines = wrapCanvasLines(ctx, cellData.title, Math.max(60, availTitleW), 2);
        let ty = curY + 2;
        for (const ln of tLines) {
          ctx.fillText(ln, dayNumEndX, ty);
          ty += 17;
        }
        headerBottomY = Math.max(headerBottomY, ty + 3);
      }

      if (dayNum !== null) {
        curY = headerBottomY + 4;
      }

      const maxTextW = cellW - 22;
      const bottomLimit = cy + rowH - 10;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';

      // Título (apenas para quadrados extras ou citações onde não há data)
      if (cellData && cellData.title && !hasInlineTitle) {
        ctx.fillStyle = '#0f172a';
        ctx.font = '500 15px Inter, Segoe UI, sans-serif';
        const tLines = wrapCanvasLines(ctx, cellData.title, maxTextW, 2);
        for (const ln of tLines) {
          if (curY + 18 > bottomLimit) break;
          ctx.fillText(ln, cx + 12, curY);
          curY += 19;
        }
        curY += 2;
      }

      // Horários estruturados
      if (cellData && Array.isArray(cellData.schedule) && cellData.schedule.length > 0) {
        ctx.font = '400 13px Inter, Segoe UI, sans-serif';
        for (const s of cellData.schedule) {
          const txt = s.time ? `${s.time}  ${s.text}` : s.text;
          const sLines = wrapCanvasLines(ctx, txt, maxTextW, 2);
          ctx.fillStyle = '#1e3a8a';
          for (const ln of sLines) {
            if (curY + 16 > bottomLimit) break;
            ctx.fillText(ln, cx + 12, curY);
            curY += 17;
          }
        }
        curY += 2;
      }

      // Notas
      if (cellData && cellData.notes) {
        ctx.fillStyle = '#334155';
        ctx.font = cellData.isQuote ? 'italic 400 13px Inter, Segoe UI, sans-serif' : '400 13px Inter, Segoe UI, sans-serif';
        const remainLines = Math.max(1, Math.floor((bottomLimit - curY) / 17));
        const nLines = wrapCanvasLines(ctx, cellData.notes, maxTextW, remainLines);
        for (const ln of nLines) {
          if (curY + 16 > bottomLimit) break;
          ctx.fillText(ln, cx + 12, curY);
          curY += 17;
        }
      }

      // Feriado automático
      if (holidayName && (!cellData || !cellData.title)) {
        ctx.font = '400 12px Inter, Segoe UI, sans-serif';
        const hLines = wrapCanvasLines(ctx, holidayName, maxTextW - 12, 2);
        const boxH = hLines.length * 15 + 8;
        const hy = cy + rowH - boxH - 8;
        ctx.fillStyle = '#fef2f2';
        ctx.strokeStyle = '#fecaca';
        drawRoundedRect(ctx, cx + 10, hy, colW - 20, boxH, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#991b1b';
        hLines.forEach((ln, i) => ctx.fillText(ln, cx + 16, hy + 5 + i * 15));
      }
    }

    // Rodapé discreto
    ctx.fillStyle = '#64748b';
    ctx.font = '400 13px Inter, Segoe UI, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Calendário Mensal • ${MONTHS_CAP[month - 1]} ${year}`, W - pad, H - 14);

    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    const slugMonth = MONTHS_CAP[month - 1].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    a.href = dataUrl;
    a.download = `calendario-${slugMonth}-${year}-whatsapp.png`;
    a.click();
    showToast('Imagem pronta para WhatsApp baixada!', 'success');
  }

  // =========================
  // MODAL: VERSÍCULO / LEMA DO MÊS
  // =========================
  function openVerseModal() {
    if (!canEdit()) return;
    $('verseModalSub').textContent = `${MONTHS_CAP[state.viewMonth - 1]} de ${state.viewYear} • Rotação automática a cada 5s`;
    $('verseInput').value = state.monthData.verse || '';
    $('versePinCheckbox').checked = Boolean(state.monthData.versePinned);
    state.verseModalDirty = false;
    openModal('verseModal');
    setTimeout(() => $('verseInput').focus(), 40);
  }

  async function saveVerse(verseText, versePinned = false) {
    try {
      const res = await apiFetch(`/api/calendar/${state.viewYear}/${state.viewMonth}/verse`, {
        method: 'PUT',
        body: JSON.stringify({ verse: verseText, versePinned: Boolean(versePinned) }),
      });
      state.monthData.verse = res.verse;
      state.monthData.versePinned = Boolean(res.versePinned);
      updateLocalMonthCache(state.viewYear, state.viewMonth, state.monthData, res.updatedAt);
      renderCalendar();
      state.verseModalDirty = false;
      closeModal('verseModal', true);
      showToast(
        state.monthData.versePinned
          ? 'Versículo fixado neste mês!'
          : 'Rotação automática de versículos (5s) ativada!',
        'success'
      );
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // =========================
  // BUSCA GLOBAL
  // =========================
  async function performSearch() {
    const q = $('searchInput').value.trim();
    const container = $('searchResults');
    if (!q) {
      container.innerHTML = '<div class="empty-state">Digite um termo para pesquisar.</div>';
      return;
    }
    container.innerHTML = '<div class="empty-state">Pesquisando...</div>';
    try {
      const data = await apiFetch(`/api/calendar/search?q=${encodeURIComponent(q)}`);
      if (!data.results.length) {
        container.innerHTML = '<div class="empty-state">Nenhum resultado encontrado.</div>';
        return;
      }
      container.innerHTML = '';
      for (const item of data.results) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'search-item';
        const dayText = item.cellKey.startsWith('day-')
          ? `Dia ${item.cellKey.replace('day-', '')}`
          : item.cellKey === 'verse'
          ? 'Lema do Mês'
          : 'Quadrado Extra';

        const head = document.createElement('div');
        head.className = 'search-item-head';
        head.textContent = `${MONTHS_PT[item.month - 1]} ${item.year} • ${dayText}`;

        const title = document.createElement('div');
        title.className = 'search-item-title';
        title.textContent = item.title;

        const snippet = document.createElement('div');
        snippet.className = 'search-item-snippet';
        snippet.textContent = item.snippet;

        btn.append(head, title);
        if (item.snippet) btn.append(snippet);

        btn.addEventListener('click', () => {
          closeModal('searchModal');
          if (item.cellKey !== 'verse') {
            state.flashCellKey = item.cellKey;
          }
          loadMonth(item.year, item.month);
        });
        container.appendChild(btn);
      }
    } catch (err) {
      container.innerHTML = `<div class="empty-state">${err.message}</div>`;
    }
  }

  // =========================
  // ANIVERSARIANTES DA COMUNIDADE (REPETIÇÃO ANUAL)
  // =========================
  async function openBirthdaysModal() {
    if (!canEdit()) return;
    $('bdayMonth').value = String(state.viewMonth);
    $('bdayFilterInput').value = '';
    openModal('birthdaysModal');
    const listEl = $('birthdaysList');
    listEl.innerHTML = '<div class="empty-state">Carregando aniversariantes...</div>';
    try {
      const data = await apiFetch('/api/birthdays');
      state.allBirthdays = Array.isArray(data.birthdays) ? data.birthdays : [];
      renderBirthdaysList();
    } catch (err) {
      listEl.innerHTML = `<div class="empty-state">${err.message}</div>`;
    }
  }

  function renderBirthdaysList() {
    const listEl = $('birthdaysList');
    const q = normalizeTextForMatch($('bdayFilterInput').value.trim());
    const items = (state.allBirthdays || []).filter((b) => {
      if (!q) return true;
      const hay = normalizeTextForMatch(`${b.name} ${b.note || ''} ${MONTHS_CAP[b.month - 1] || ''}`);
      return hay.includes(q);
    });

    if (!items.length) {
      listEl.innerHTML = '<div class="empty-state">Nenhum aniversariante cadastrado.</div>';
      return;
    }

    listEl.innerHTML = '';
    for (const b of items) {
      const row = document.createElement('div');
      row.className = 'bday-row';

      const left = document.createElement('div');
      left.className = 'bday-row-left';

      const pill = document.createElement('span');
      pill.className = 'bday-date-pill';
      pill.textContent = `${String(b.day).padStart(2, '0')}/${String(b.month).padStart(2, '0')}`;

      const txtWrap = document.createElement('div');
      const nm = document.createElement('div');
      nm.className = 'bday-name';
      nm.textContent = b.name;
      txtWrap.appendChild(nm);
      if (b.note) {
        const nt = document.createElement('div');
        nt.className = 'bday-note';
        nt.textContent = b.note;
        txtWrap.appendChild(nt);
      }

      left.append(pill, txtWrap);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger-outline btn-xs';
      delBtn.textContent = 'Remover';
      delBtn.addEventListener('click', async () => {
        if (!window.confirm(`Remover "${b.name}" da lista de aniversariantes?`)) return;
        try {
          const res = await apiFetch(`/api/birthdays/${encodeURIComponent(b.id)}`, { method: 'DELETE' });
          state.allBirthdays = res.birthdays || [];
          renderBirthdaysList();
          await loadMonth(state.viewYear, state.viewMonth);
          checkTomorrowReminder({ autoPopup: false });
          showToast('Aniversariante removido.', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });

      row.append(left, delBtn);
      listEl.appendChild(row);
    }
  }

  // =========================
  // VISÃO ANUAL (12 MESES)
  // =========================
  async function openYearOverviewModal(year = state.viewYear) {
    state.yearOverviewYear = Math.max(1900, Math.min(2200, Number(year) || state.today.year));
    $('yearOverviewLabel').textContent = String(state.yearOverviewYear);
    const grid = $('yearOverviewGrid');
    grid.innerHTML = '<div class="empty-state">Carregando visão anual...</div>';
    openModal('yearOverviewModal');

    try {
      const prefix = state.publicMode ? '/api/public/calendar/year' : '/api/calendar/year';
      const data = await apiFetch(`${prefix}/${state.yearOverviewYear}`);
      renderYearOverview(state.yearOverviewYear, data.months || {});
    } catch (err) {
      grid.innerHTML = `<div class="empty-state">${err.message}</div>`;
    }
  }

  function renderYearOverview(year, monthsSummary) {
    const grid = $('yearOverviewGrid');
    grid.innerHTML = '';
    const holidays = getBrazilianHolidays(year);
    const wdShort = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

    for (let m = 1; m <= 12; m++) {
      const mInfo = monthsSummary[m] || { eventDays: [], birthdayDays: [] };
      const eventSet = new Set(mInfo.eventDays || []);
      const bdaySet = new Set(mInfo.birthdayDays || []);
      const firstDow = new Date(year, m - 1, 1).getDay();
      const daysInMonth = new Date(year, m, 0).getDate();

      const card = document.createElement('div');
      card.className = 'mini-month-card';
      if (year === state.viewYear && m === state.viewMonth) {
        card.classList.add('is-current-month');
      }

      const head = document.createElement('button');
      head.type = 'button';
      head.className = 'mini-month-head';
      head.innerHTML = `<span>${MONTHS_PT[m - 1]}</span><span class="mini-month-count">${eventSet.size}</span>`;
      head.addEventListener('click', async () => {
        closeModal('yearOverviewModal', true);
        await loadMonth(year, m);
      });

      const wdRow = document.createElement('div');
      wdRow.className = 'mini-month-wd';
      for (const ch of wdShort) {
        const s = document.createElement('span');
        s.textContent = ch;
        wdRow.appendChild(s);
      }

      const daysGrid = document.createElement('div');
      daysGrid.className = 'mini-month-days';

      for (let i = 0; i < firstDow; i++) {
        daysGrid.appendChild(document.createElement('span'));
      }

      for (let d = 1; d <= daysInMonth; d++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mini-day';
        btn.textContent = String(d);
        if (eventSet.has(d)) btn.classList.add('has-event');
        if (holidays[`${m}-${d}`]) btn.classList.add('has-holiday');
        if (bdaySet.has(d)) btn.classList.add('has-bday');
        if (year === state.today.year && m === state.today.month && d === state.today.day) {
          btn.classList.add('is-today');
        }
        btn.addEventListener('click', async () => {
          closeModal('yearOverviewModal', true);
          state.flashCellKey = `day-${d}`;
          await loadMonth(year, m);
        });
        daysGrid.appendChild(btn);
      }

      card.append(head, wdRow, daysGrid);
      grid.appendChild(card);
    }
  }

  // =========================
  // SEGURANÇA DO ADMIN & BACKUP
  // =========================
  function switchTab(tabId) {
    document.querySelectorAll('.tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tabId);
    });
    document.querySelectorAll('.tab-panel').forEach((p) => {
      p.classList.toggle('active', p.id === tabId);
    });
  }

  function showEnvHashHint(hashVal) {
    if (!hashVal) return;
    $('envHashInput').value = hashVal;
    $('envHashBox').classList.remove('hidden');
  }

  function openSecurityModal(initialTab = 'tabPassword') {
    $('secUsername').value = state.user?.username || 'admin';
    $('secDisplayName').value = state.user?.displayName || 'Administrador';
    $('curPass').value = '';
    $('newPass').value = '';
    $('confirmPass').value = '';
    $('changePassError').classList.add('hidden');
    updateStrengthUi('', 'changeStrengthFill', 'changeStrengthLabel', 'changePwChecklist');
    $('passwordUpdatedMeta').textContent = state.passwordUpdatedAt
      ? `Última alteração de senha em ${formatDateTimePt(state.passwordUpdatedAt)}`
      : '';

    const cloudBox = $('cloudDbStatusBox');
    if (cloudBox) {
      cloudBox.classList.toggle('connected', Boolean(state.cloudDbConnected));
      $('cloudStatusTitle').textContent = state.cloudDbConnected
        ? 'Banco na Nuvem Conectado (Sincronização em Tempo Real)'
        : 'Banco na Nuvem Pronto para Conectar (Upstash Redis / Vercel KV)';
      $('cloudStatusDesc').textContent = state.cloudDbConnected
        ? 'Todos os meses, aniversariantes, escalas e a senha do administrador estão sincronizados automaticamente entre computador, celular e link da comunidade.'
        : 'O código já está 100% pronto! Para salvar permanentemente na nuvem em todos os aparelhos: abra o projeto calendario-web na Vercel → aba Storage → Create Database → Upstash Redis (gratuito) e clique em Connect Project.';
    }

    renderVaultSnapshotsList();
    switchTab(initialTab === 'tabBackup' ? 'tabBackup' : 'tabPassword');
    openModal('securityModal');
  }

  // =========================
  // RELATÓRIO MENSAL DETALHADO (DIAS ÚTEIS)
  // =========================
  const REPORT_FREQ_KEY = 'calendario_report_freq';
  const REPORT_DISMISSED_KEY = 'calendario_report_dismissed_date';
  const REPORT_GENERATED_KEY = 'calendario_report_generated_date';
  const REPORT_NOTES_PREFIX = 'calendario_report_notes_';

  function getTodayIsoKey() {
    return `${state.today.year}-${String(state.today.month).padStart(2, '0')}-${String(state.today.day).padStart(2, '0')}`;
  }

  function getReportFreq() {
    try {
      const saved = localStorage.getItem(REPORT_FREQ_KEY);
      if (saved === 'every_business_day' || saved === 'last_business_day' || saved === 'manual') {
        return saved;
      }
    } catch {}
    return 'every_business_day';
  }

  function setReportFreq(val) {
    try {
      localStorage.setItem(REPORT_FREQ_KEY, val);
    } catch {}
  }

  function getReportSavedNotes(year, month) {
    try {
      return localStorage.getItem(`${REPORT_NOTES_PREFIX}${year}-${month}`) || '';
    } catch {
      return '';
    }
  }

  function saveReportNotes(year, month, text) {
    try {
      localStorage.setItem(`${REPORT_NOTES_PREFIX}${year}-${month}`, text || '');
    } catch {}
  }

  function getBusinessDaysInfo(year, month) {
    const daysInMonth = new Date(year, month, 0).getDate();
    const holidays = getBrazilianHolidays(year);
    const businessDays = [];
    const holidayDays = [];
    const weekendDays = [];

    for (let d = 1; d <= daysInMonth; d++) {
      const dow = new Date(year, month - 1, d).getDay();
      const isWeekend = dow === 0 || dow === 6;
      const isHoliday = Boolean(holidays[`${month}-${d}`]);
      if (isWeekend) {
        weekendDays.push(d);
      } else if (isHoliday) {
        holidayDays.push(d);
      } else {
        businessDays.push(d);
      }
    }

    const lastBusinessDay = businessDays.length ? businessDays[businessDays.length - 1] : daysInMonth;
    return {
      daysInMonth,
      businessDays,
      totalBusinessDays: businessDays.length,
      lastBusinessDay,
      holidayDays,
      weekendDays,
      isBusinessDay(day) {
        return businessDays.includes(Number(day));
      },
      getBusinessDayOrdinal(day) {
        const idx = businessDays.indexOf(Number(day));
        return idx >= 0 ? idx + 1 : null;
      },
    };
  }

  function checkBusinessDayReportBanner() {
    const banner = $('businessDayBanner');
    if (!banner) return;
    if (state.publicMode || !state.user) {
      banner.classList.add('hidden');
      return;
    }

    const freq = getReportFreq();
    if (freq === 'manual') {
      banner.classList.add('hidden');
      return;
    }

    const todayIso = getTodayIsoKey();
    try {
      if (localStorage.getItem(REPORT_DISMISSED_KEY) === todayIso) {
        banner.classList.add('hidden');
        return;
      }
      if (localStorage.getItem(REPORT_GENERATED_KEY) === todayIso) {
        banner.classList.add('hidden');
        return;
      }
    } catch {}

    const { year, month, day } = state.today;
    const bInfo = getBusinessDaysInfo(year, month);
    const isTodayBday = bInfo.isBusinessDay(day);
    const isLastBday = day === bInfo.lastBusinessDay;

    const shouldShow =
      (freq === 'every_business_day' && isTodayBday) ||
      (freq === 'last_business_day' && isLastBday);

    if (!shouldShow) {
      banner.classList.add('hidden');
      return;
    }

    const ord = bInfo.getBusinessDayOrdinal(day);
    const monthLabel = MONTHS_CAP[month - 1];
    const msgEl = $('businessDayBannerText');
    if (msgEl) {
      if (isLastBday) {
        msgEl.textContent = `Último dia útil de ${monthLabel}/${year} (${ord}º de ${bInfo.totalBusinessDays} dias úteis) — gere o relatório mensal detalhado oficial.`;
      } else {
        msgEl.textContent = `${ord}º dia útil de ${monthLabel}/${year} (${bInfo.totalBusinessDays} dias úteis no mês) — relatório mensal detalhado pronto para emissão.`;
      }
    }
    banner.classList.remove('hidden');
  }

  function markReportGeneratedToday() {
    try {
      localStorage.setItem(REPORT_GENERATED_KEY, getTodayIsoKey());
    } catch {}
    const banner = $('businessDayBanner');
    if (banner) banner.classList.add('hidden');
  }

  function inferReportCategory(cellData, holidayName) {
    const rawTag = (cellData?.tag || '').trim();
    if (rawTag) return rawTag;
    const text = normalizeTextForMatch(`${cellData?.title || ''} ${cellData?.notes || ''}`);
    if (/(culto|santa ceia|batismo|confirmacao|celebracao|vigilia)/.test(text)) return 'Culto';
    if (/(reuniao|presbiterio|conselho|diretoria|assembleia)/.test(text)) return 'Reunião';
    if (/(formacao|estudo|curso|teologic|escola|ensino|palestra|seminario)/.test(text)) return 'Formação';
    if (/(citacao|reflexao|lutero|meditacao)/.test(text)) return 'Citação';
    if (cellData?.title || cellData?.notes || (cellData?.schedule && cellData.schedule.length)) {
      return 'Evento / Atividade';
    }
    if (holidayName) return 'Feriado Nacional';
    return 'Atividades Gerais';
  }

  function isServiceActivity(cellData, category) {
    const combined = normalizeTextForMatch(`${category} ${cellData?.title || ''} ${(cellData?.schedule || []).map((s) => s.text).join(' ')}`);
    return /(culto|santa ceia|batismo|confirmacao|celebracao|vigilia)/.test(combined);
  }

  function extractDayNamedActivities(cell, holidayName, category) {
    const schedList = Array.isArray(cell?.schedule) ? cell.schedule : [];
    const hasCustom = Boolean(
      cell &&
        (cell.title ||
          cell.notes ||
          cell.tag ||
          schedList.length > 0 ||
          (Array.isArray(cell.team) && cell.team.length > 0))
    );

    if (schedList.length > 0) {
      return schedList.map((item) => {
        const schedText = (item.text || '').trim();
        const fallbackTitle = (cell?.title || '').trim();
        const actName = schedText || fallbackTitle || category;
        return {
          name: actName,
          category: inferReportCategory({ title: actName, tag: cell?.tag, notes: cell?.notes }, holidayName),
          time: (item.time || '').trim(),
          isCustom: true,
        };
      });
    }

    if (hasCustom) {
      const firstNoteLine = (cell?.notes || '').trim().split(/\r?\n/)[0]?.slice(0, 72) || '';
      const actName = (cell?.title || '').trim() || (cell?.tag || '').trim() || firstNoteLine || category;
      return [
        {
          name: actName,
          category,
          time: '',
          isCustom: true,
        },
      ];
    }

    if (holidayName) {
      return [
        {
          name: holidayName,
          category: 'Feriado Nacional',
          time: '',
          isCustom: false,
        },
      ];
    }

    return [];
  }

  async function fetchYearDetailedForReport(year) {
    try {
      const res = await apiFetch(`/api/calendar/year/${year}?detailed=1`);
      const months = res.months || {};
      const cached = !state.cloudDbConnected ? readCachedMonths() : null;
      const deletedMap = !state.cloudDbConnected ? readDeletedCellsMap() : {};
      if (cached && cached.months) {
        for (let m = 1; m <= 12; m++) {
          const mKey = `${year}-${String(m).padStart(2, '0')}`;
          if (cached.months[mKey]) {
            months[m] = mergeMonthClient(months[m], cached.months[mKey], mKey, deletedMap, 0);
          }
        }
      }
      if (state.viewYear === year) {
        months[state.viewMonth] = {
          verse: state.monthData.verse || '',
          versePinned: Boolean(state.monthData.versePinned),
          cells: state.monthData.cells || {},
        };
      }
      state.reportYearCache = {
        year,
        months,
        birthdays:
          Array.isArray(res.birthdays) && res.birthdays.length > 0
            ? res.birthdays
            : cached?.birthdays || state.allBirthdays || [],
      };
      return state.reportYearCache;
    } catch {
      const fallbackMonths = {};
      for (let m = 1; m <= 12; m++) {
        fallbackMonths[m] =
          state.viewYear === year && state.viewMonth === m
            ? {
                verse: state.monthData.verse || '',
                versePinned: Boolean(state.monthData.versePinned),
                cells: state.monthData.cells || {},
              }
            : { verse: '', versePinned: false, cells: {} };
      }
      state.reportYearCache = {
        year,
        months: fallbackMonths,
        birthdays: state.monthBirthdays || [],
      };
      return state.reportYearCache;
    }
  }

  function buildAnnualActivitiesSummary(year, yearMonths, holidays) {
    const byNameMap = new Map();
    const byMonth = [];
    let totalActivitiesYear = 0;
    let customActivitiesYear = 0;
    let holidayOnlyYear = 0;
    let totalDaysWithWorkYear = 0;
    let activeMonthsCount = 0;

    for (let m = 1; m <= 12; m++) {
      const mData = yearMonths?.[m] || { verse: '', cells: {} };
      const cells = mData.cells || {};
      const daysInMonth = new Date(year, m, 0).getDate();
      const monthShort = MONTHS_CAP[m - 1].slice(0, 3);
      let monthCount = 0;
      let monthCustomCount = 0;
      const monthNamesMap = new Map();

      for (let d = 1; d <= daysInMonth; d++) {
        const cell = cells[`day-${d}`] || null;
        const holidayName = holidays[`${m}-${d}`] || '';
        const category = inferReportCategory(cell, holidayName);
        const namedList = extractDayNamedActivities(cell, holidayName, category);
        if (namedList.length === 0) continue;

        totalDaysWithWorkYear += 1;
        namedList.forEach((entry) => {
          totalActivitiesYear += 1;
          monthCount += 1;
          if (entry.isCustom) {
            customActivitiesYear += 1;
            monthCustomCount += 1;
          } else {
            holidayOnlyYear += 1;
          }

          const normKey = normalizeTextForMatch(entry.name).replace(/\s+/g, ' ').trim();
          const dateLabel = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
          if (!byNameMap.has(normKey)) {
            byNameMap.set(normKey, {
              name: entry.name,
              category: entry.category,
              count: 0,
              isCustom: entry.isCustom,
              dates: [],
            });
          }
          const rec = byNameMap.get(normKey);
          rec.count += 1;
          if (entry.isCustom) rec.isCustom = true;
          rec.dates.push({ month: m, day: d, label: dateLabel, monthShort });

          monthNamesMap.set(entry.name, (monthNamesMap.get(entry.name) || 0) + 1);
        });
      }

      if (monthCount > 0) activeMonthsCount += 1;
      byMonth.push({
        month: m,
        name: MONTHS_CAP[m - 1],
        short: monthShort,
        count: monthCount,
        customCount: monthCustomCount,
        names: Array.from(monthNamesMap.entries()).map(([nm, ct]) => (ct > 1 ? `${nm} (${ct}x)` : nm)),
      });
    }

    const sortedByName = Array.from(byNameMap.values()).sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name, 'pt-BR')
    );

    return {
      totalActivitiesYear,
      customActivitiesYear,
      holidayOnlyYear,
      distinctActivitiesCount: sortedByName.length,
      totalDaysWithWorkYear,
      activeMonthsCount,
      byName: sortedByName,
      byMonth,
    };
  }

  function renderAnnualSectionInReport(year, yearMonths, holidays) {
    const annual = buildAnnualActivitiesSummary(year, yearMonths, holidays);
    const titleEl = $('rsAnnualTitle');
    if (titleEl) {
      titleEl.textContent = `3. Consolidado Anual (${year}) — Quantidade e Nome de Cada Atividade Apresentada`;
    }

    // 4 Cartões de Resumo Anual
    const kpiWrap = $('rsAnnualKpiGrid');
    if (kpiWrap) {
      kpiWrap.innerHTML = '';
      const cards = [
        {
          num: String(annual.totalActivitiesYear),
          label: `Atividades no ano (${annual.customActivitiesYear} cadastradas + ${annual.holidayOnlyYear} feriados)`,
        },
        {
          num: String(annual.distinctActivitiesCount),
          label: 'Nomes de atividades distintas no ano',
        },
        {
          num: String(annual.totalDaysWithWorkYear),
          label: 'Dias com atividades registradas no ano',
        },
        {
          num: `${annual.activeMonthsCount}/12`,
          label: 'Meses com atividades no ano',
        },
      ];
      cards.forEach((c) => {
        const card = document.createElement('div');
        card.className = 'rs-annual-kpi-card';
        const n = document.createElement('div');
        n.className = 'rs-annual-kpi-num';
        n.textContent = c.num;
        const l = document.createElement('div');
        l.className = 'rs-annual-kpi-label';
        l.textContent = c.label;
        card.append(n, l);
        kpiWrap.appendChild(card);
      });
    }

    // Tabela detalhada com o nome de cada atividade e a quantidade apresentada no ano
    const byNameWrap = $('rsAnnualByNameWrap');
    if (byNameWrap) {
      byNameWrap.innerHTML = '';
      if (annual.byName.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'rs-empty-box';
        empty.textContent = `Nenhuma atividade registrada no ano de ${year}.`;
        byNameWrap.appendChild(empty);
      } else {
        const table = document.createElement('table');
        table.className = 'rs-table';

        const thead = document.createElement('thead');
        thead.innerHTML =
          '<tr><th class="rs-annual-rank-col">#</th><th>Nome da Atividade</th><th>Área / Categoria</th><th class="rs-annual-qty-col">Qtd. no Ano</th><th>Datas Realizadas no Ano</th></tr>';

        const tbody = document.createElement('tbody');
        const total = annual.totalActivitiesYear || 1;
        const maxCount = annual.byName[0]?.count || 1;

        annual.byName.forEach((item, idx) => {
          const tr = document.createElement('tr');

          const tdRank = document.createElement('td');
          tdRank.className = 'rs-annual-rank-col';
          tdRank.textContent = String(idx + 1);

          const tdName = document.createElement('td');
          const nameDiv = document.createElement('div');
          nameDiv.className = 'rs-act-title';
          nameDiv.style.marginBottom = '0';
          nameDiv.textContent = item.name;
          tdName.appendChild(nameDiv);

          const tdCat = document.createElement('td');
          tdCat.className = 'rs-cat-col';
          const tag = document.createElement('span');
          tag.className = `cell-tag ${normalizeTagClass(item.category)}`;
          tag.textContent = item.category;
          tdCat.appendChild(tag);

          const tdQty = document.createElement('td');
          tdQty.className = 'rs-annual-qty-col';
          const pct = Math.round((item.count / total) * 100);
          const qtyWrap = document.createElement('div');
          qtyWrap.className = 'rs-qty-wrap';
          const pill = document.createElement('span');
          pill.className = 'rs-qty-pill';
          pill.textContent = `${item.count}x`;
          const pctEl = document.createElement('span');
          pctEl.className = 'rs-qty-pct';
          pctEl.textContent = `${pct}%`;
          qtyWrap.append(pill, pctEl);

          const barTrack = document.createElement('div');
          barTrack.className = 'rs-qty-bar-track';
          const barFill = document.createElement('div');
          barFill.className = 'rs-qty-bar-fill';
          barFill.style.width = `${Math.max(6, Math.round((item.count / maxCount) * 100))}%`;
          barTrack.appendChild(barFill);
          tdQty.append(qtyWrap, barTrack);

          const tdDates = document.createElement('td');
          tdDates.className = 'rs-annual-dates';
          tdDates.textContent = item.dates.map((dt) => dt.label).join(', ');

          tr.append(tdRank, tdName, tdCat, tdQty, tdDates);
          tbody.appendChild(tr);
        });

        const tfoot = document.createElement('tfoot');
        const footTr = document.createElement('tr');
        const tdTotalLabel = document.createElement('td');
        tdTotalLabel.colSpan = 3;
        tdTotalLabel.textContent = `TOTAL GERAL DE ATIVIDADES APRESENTADAS EM ${year} (${annual.distinctActivitiesCount} nomes distintos)`;
        const tdTotalQty = document.createElement('td');
        tdTotalQty.textContent = `${annual.totalActivitiesYear} atividade(s) (100%)`;
        const tdTotalExtra = document.createElement('td');
        tdTotalExtra.textContent = `${annual.activeMonthsCount} de 12 meses com registros`;
        footTr.append(tdTotalLabel, tdTotalQty, tdTotalExtra);
        tfoot.appendChild(footTr);

        table.append(thead, tbody, tfoot);
        byNameWrap.appendChild(table);
      }
    }

    // Grade Mensal (Jan a Dez)
    const byMonthWrap = $('rsAnnualByMonthWrap');
    if (byMonthWrap) {
      byMonthWrap.innerHTML = '';
      const maxMonthCount = Math.max(1, ...annual.byMonth.map((m) => m.count));
      annual.byMonth.forEach((mObj) => {
        const card = document.createElement('div');
        card.className = `rs-annual-month-card${mObj.count > 0 ? ' has-items' : ''}`;

        const head = document.createElement('div');
        head.className = 'rs-annual-month-head';
        const mName = document.createElement('span');
        mName.className = 'rs-annual-month-name';
        mName.textContent = mObj.name;
        const mCount = document.createElement('span');
        mCount.className = 'rs-annual-month-count';
        mCount.textContent = `${mObj.count} ativ.`;
        head.append(mName, mCount);

        const bar = document.createElement('div');
        bar.className = 'rs-annual-month-bar';
        const fill = document.createElement('div');
        fill.className = 'rs-annual-month-bar-fill';
        fill.style.width = mObj.count > 0 ? `${Math.max(8, Math.round((mObj.count / maxMonthCount) * 100))}%` : '0%';
        bar.appendChild(fill);

        const list = document.createElement('div');
        list.className = 'rs-annual-month-list';
        if (mObj.names.length === 0) {
          list.textContent = 'Sem registros';
        } else {
          const preview = mObj.names.slice(0, 4).join(' • ');
          list.textContent =
            mObj.names.length > 4 ? `${preview} (+${mObj.names.length - 4})` : preview;
        }

        card.append(head, bar, list);
        byMonthWrap.appendChild(card);
      });
    }

    return annual;
  }

  async function openReportModal() {
    const freqSelect = $('reportAutoFreqSelect');
    if (freqSelect) freqSelect.value = getReportFreq();
    const notesInput = $('reportNotesInput');
    if (notesInput) notesInput.value = getReportSavedNotes(state.viewYear, state.viewMonth);
    openModal('reportModal');
    const annualWrap = $('rsAnnualByNameWrap');
    if (annualWrap) {
      annualWrap.innerHTML = '<div class="rs-empty-box">Carregando consolidado de atividades do ano...</div>';
    }
    await fetchYearDetailedForReport(state.viewYear);
    renderMonthlyReport();
  }

  function renderMonthlyReport() {
    const year = state.viewYear;
    const month = state.viewMonth;
    const monthNameCap = MONTHS_CAP[month - 1];
    const scope = $('reportScopeSelect')?.value || 'full';
    const isAnnualScope = scope === 'annual_full';
    const freq = $('reportAutoFreqSelect')?.value || getReportFreq();
    const adminNotes = ($('reportNotesInput')?.value || '').trim();
    const holidays = getBrazilianHolidays(year);
    const bInfo = getBusinessDaysInfo(year, month);

    const yearCache =
      state.reportYearCache && state.reportYearCache.year === year
        ? state.reportYearCache
        : {
            year,
            months: {
              [month]: {
                verse: state.monthData.verse || '',
                versePinned: Boolean(state.monthData.versePinned),
                cells: state.monthData.cells || {},
              },
            },
            birthdays: state.monthBirthdays || [],
          };
    if (yearCache.months) {
      yearCache.months[month] = {
        verse: state.monthData.verse || '',
        versePinned: Boolean(state.monthData.versePinned),
        cells: state.monthData.cells || {},
      };
    }

    // Títulos dinâmicos conforme escopo (Mensal ou Anual)
    const docTitleEl = $('rsDocTitle');
    if (docTitleEl) {
      docTitleEl.textContent = isAnnualScope
        ? `Relatório Anual Detalhado de Atividades e Trabalhos Realizados (${year})`
        : 'Relatório Mensal Detalhado de Atividades e Trabalhos Realizados';
    }
    const sec1TitleEl = $('rsSection1Title');
    if (sec1TitleEl) {
      sec1TitleEl.textContent = isAnnualScope
        ? `1. Resumo Executivo do Ano (${year})`
        : `1. Resumo Executivo de ${monthNameCap}/${year}`;
    }
    const sec3TitleEl = $('rsSection3Title');
    if (sec3TitleEl) {
      sec3TitleEl.textContent = isAnnualScope
        ? `4. Detalhamento Cronológico das Atividades Realizadas no Ano (${year})`
        : `4. Detalhamento Cronológico das Atividades Realizadas em ${monthNameCap}/${year}`;
    }

    // Atualiza resumo de dias úteis na barra de controles
    const todayBInfo = getBusinessDaysInfo(state.today.year, state.today.month);
    const todayIsBday = todayBInfo.isBusinessDay(state.today.day);
    const todayOrd = todayBInfo.getBusinessDayOrdinal(state.today.day);
    let generatedToday = false;
    try {
      generatedToday = localStorage.getItem(REPORT_GENERATED_KEY) === getTodayIsoKey();
    } catch {}

    const bdayMetaEl = $('reportBusinessDayMeta');
    if (bdayMetaEl) {
      const todayPart = todayIsBday
        ? `Hoje é o ${todayOrd}º dia útil de ${MONTHS_CAP[state.today.month - 1]}/${state.today.year}`
        : `Hoje (${String(state.today.day).padStart(2, '0')}/${String(state.today.month).padStart(2, '0')}) não é dia útil`;
      const monthPart = `${monthNameCap}/${year}: ${bInfo.totalBusinessDays} dias úteis (último dia útil: ${String(bInfo.lastBusinessDay).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year})`;
      const statusPart = generatedToday ? ' • Relatório já emitido hoje' : '';
      bdayMetaEl.textContent = `${todayPart} • ${monthPart}${statusPart}`;
    }

    // Meses a incluir no recorte principal
    const monthsToScan = isAnnualScope ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] : [month];
    let totalDaysAnalyzed = 0;
    let totalBusinessDaysScope = 0;
    let totalHolidayWeekdaysScope = 0;

    const activities = [];
    const categoryCounts = new Map();
    const teamParticipation = new Map();
    const extraNotes = [];
    let totalSchedulesCount = 0;
    let cultosCount = 0;
    let businessDaysWithWork = 0;
    let teamAssignmentsCount = 0;

    monthsToScan.forEach((m) => {
      const mBInfo = getBusinessDaysInfo(year, m);
      const mData = yearCache.months?.[m] || { verse: '', cells: {} };
      const mCells = mData.cells || {};
      totalBusinessDaysScope += mBInfo.totalBusinessDays;
      totalHolidayWeekdaysScope += mBInfo.holidayDays.length;

      let maxDay = mBInfo.daysInMonth;
      if (scope === 'upto_today') {
        if (year === state.today.year && m === state.today.month) {
          maxDay = state.today.day;
        } else if (year > state.today.year || (year === state.today.year && m > state.today.month)) {
          maxDay = 0;
        }
      }
      totalDaysAnalyzed += maxDay;

      for (let d = 1; d <= maxDay; d++) {
        const isBday = mBInfo.isBusinessDay(d);
        if (scope === 'business_only' && !isBday) continue;

        const key = `day-${d}`;
        const cell = mCells[key] || null;
        const holidayName = holidays[`${m}-${d}`] || '';
        const hasCustom = Boolean(
          cell &&
            (cell.title ||
              cell.notes ||
              cell.tag ||
              (Array.isArray(cell.schedule) && cell.schedule.length > 0) ||
              (Array.isArray(cell.team) && cell.team.length > 0))
        );

        if (!hasCustom && !holidayName) continue;

        const dow = new Date(year, m - 1, d).getDay();
        const category = inferReportCategory(cell, holidayName);
        categoryCounts.set(category, (categoryCounts.get(category) || 0) + 1);

        const schedList = Array.isArray(cell?.schedule) ? cell.schedule : [];
        totalSchedulesCount += schedList.length > 0 ? schedList.length : 1;

        if (isServiceActivity(cell, category)) cultosCount += 1;
        if (isBday) businessDaysWithWork += 1;

        const teamList = Array.isArray(cell?.team) ? cell.team : [];
        teamList.forEach((member) => {
          teamAssignmentsCount += 1;
          const person = (member.person || '').trim();
          const role = (member.role || '').trim();
          const mapKey = person && role ? `${person} (${role})` : person || role;
          if (mapKey) {
            teamParticipation.set(mapKey, (teamParticipation.get(mapKey) || 0) + 1);
          }
        });

        activities.push({
          month: m,
          day: d,
          dow,
          isBday,
          bdayOrdinal: mBInfo.getBusinessDayOrdinal(d),
          holidayName,
          category,
          cell,
          schedList,
          teamList,
        });
      }

      // Notas extras dos quadrados complementares (pad-start / pad-end)
      Object.entries(mCells).forEach(([key, cell]) => {
        if (!key.startsWith('pad-')) return;
        if (!cell || (!cell.title && !cell.notes)) return;
        extraNotes.push({
          title: isAnnualScope
            ? `${MONTHS_CAP[m - 1]}: ${cell.title || cell.tag || 'Nota complementar'}`
            : cell.title || cell.tag || 'Nota complementar',
          notes: cell.notes || '',
          notesHtml: cell.notesHtml || '',
          tag: cell.tag || '',
        });
      });
    });

    // Aniversariantes do período (ordenados por mês e dia)
    const rawBirthdays = isAnnualScope ? yearCache.birthdays || [] : state.monthBirthdays || [];
    const birthdays = [...rawBirthdays]
      .filter((b) => {
        if (isAnnualScope) return true;
        if (scope === 'upto_today' && year === state.today.year && month === state.today.month) {
          return Number(b.day) <= state.today.day;
        }
        if (scope === 'business_only') {
          return bInfo.isBusinessDay(Number(b.day));
        }
        return true;
      })
      .sort(
        (a, b) =>
          (Number(a.month) || month) - (Number(b.month) || month) ||
          Number(a.day) - Number(b.day) ||
          (a.name || '').localeCompare(b.name || '')
      );

    // 1) Cabeçalho de Metadados (#rsMetaGrid)
    const scopeLabels = {
      full: 'Mês completo + Consolidado Anual',
      upto_today:
        year === state.today.year && month === state.today.month
          ? `Acompanhamento acumulado (01 a ${String(state.today.day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year})`
          : 'Acompanhamento até a data atual',
      business_only: 'Somente atividades em dias úteis (seg–sex)',
      annual_full: `Consolidado anual completo (Janeiro a Dezembro de ${year})`,
    };
    const freqLabels = {
      every_business_day: 'Todo dia útil do mês',
      last_business_day: 'Último dia útil do mês',
      manual: 'Emissão manual',
    };
    const now = new Date();
    const nowTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const todayDateStr = `${String(state.today.day).padStart(2, '0')}/${String(state.today.month).padStart(2, '0')}/${state.today.year}`;
    const emissionSuffix = todayIsBday ? ` (${todayOrd}º dia útil)` : ' (fim de semana / feriado)';

    const metaGrid = $('rsMetaGrid');
    metaGrid.innerHTML = '';
    const metaItems = [
      { label: 'Competência', val: isAnnualScope ? `Ano completo de ${year}` : `${monthNameCap} de ${year}` },
      { label: 'Data de Emissão', val: `${todayDateStr} às ${nowTimeStr}${emissionSuffix}` },
      { label: 'Abrangência', val: scopeLabels[scope] || scopeLabels.full },
      {
        label: isAnnualScope ? `Dias Úteis em ${year}` : 'Dias Úteis no Mês',
        val: isAnnualScope
          ? `${totalBusinessDaysScope} dias úteis no ano`
          : `${bInfo.totalBusinessDays} dias úteis (último: ${String(bInfo.lastBusinessDay).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year})`,
      },
      { label: 'Responsável pela Emissão', val: state.user?.displayName || 'Administração Paroquial' },
      { label: 'Regime de Emissão', val: freqLabels[freq] || freqLabels.every_business_day },
    ];
    if (!isAnnualScope && state.monthData.verse) {
      metaItems.push({ label: 'Versículo / Lema do Mês', val: state.monthData.verse, full: true });
    }
    metaItems.forEach((item) => {
      const box = document.createElement('div');
      box.className = `rs-meta-item${item.full ? ' rs-meta-full' : ''}`;
      const lbl = document.createElement('span');
      lbl.className = 'rs-meta-label';
      lbl.textContent = item.label;
      const val = document.createElement('span');
      val.className = 'rs-meta-val';
      val.textContent = item.val;
      box.append(lbl, val);
      metaGrid.appendChild(box);
    });

    // 2) KPIs Executivos (#rsKpiGrid)
    const kpiGrid = $('rsKpiGrid');
    kpiGrid.innerHTML = '';
    const kpis = [
      {
        num: String(activities.length),
        label: 'Dias com Trabalhos / Registros',
        sub: `de ${totalDaysAnalyzed} dia(s) analisado(s)`,
      },
      {
        num: String(totalSchedulesCount),
        label: 'Atividades e Horários Previstos',
        sub: 'soma de compromissos e horários',
      },
      {
        num: String(cultosCount),
        label: 'Cultos e Celebrações',
        sub: 'atos litúrgicos identificados',
      },
      {
        num: `${businessDaysWithWork}/${totalBusinessDaysScope}`,
        label: 'Dias Úteis com Atividades',
        sub: `${totalHolidayWeekdaysScope} feriado(s) nacional(is) em dia útil`,
      },
      {
        num: String(teamAssignmentsCount),
        label: 'Participações de Equipe',
        sub: `${teamParticipation.size} função/membro(s) escalado(s)`,
      },
      {
        num: String(birthdays.length),
        label: 'Aniversariantes da Comunidade',
        sub: 'celebrados no período',
      },
    ];
    kpis.forEach((k) => {
      const card = document.createElement('div');
      card.className = 'rs-kpi-card';
      const num = document.createElement('div');
      num.className = 'rs-kpi-num';
      num.textContent = k.num;
      const lbl = document.createElement('div');
      lbl.className = 'rs-kpi-label';
      lbl.textContent = k.label;
      const sub = document.createElement('div');
      sub.className = 'rs-kpi-sub';
      sub.textContent = k.sub;
      card.append(num, lbl, sub);
      kpiGrid.appendChild(card);
    });

    // 3) Distribuição por Área / Categoria (#rsCategoriesSection)
    const catSec = $('rsCategoriesSection');
    const catWrap = $('rsCategoriesWrap');
    catWrap.innerHTML = '';
    const sortedCats = Array.from(categoryCounts.entries()).sort((a, b) => b[1] - a[1]);
    if (sortedCats.length === 0) {
      catSec.classList.add('hidden');
    } else {
      catSec.classList.remove('hidden');
      const totalAct = activities.length || 1;
      sortedCats.forEach(([catName, count]) => {
        const pct = Math.round((count / totalAct) * 100);
        const row = document.createElement('div');
        row.className = 'rs-cat-row';

        const head = document.createElement('div');
        head.className = 'rs-cat-head';
        const nm = document.createElement('span');
        nm.textContent = catName;
        const ct = document.createElement('span');
        ct.className = 'rs-cat-count';
        ct.textContent = `${count} registro(s) (${pct}%)`;
        head.append(nm, ct);

        const track = document.createElement('div');
        track.className = 'rs-cat-bar-track';
        const fill = document.createElement('div');
        fill.className = 'rs-cat-bar-fill';
        fill.style.width = `${Math.max(4, pct)}%`;
        track.appendChild(fill);

        row.append(head, track);
        catWrap.appendChild(row);
      });
    }

    // 3.5) Consolidado Anual Detalhado (quantidade e nome de cada atividade no ano)
    renderAnnualSectionInReport(year, yearCache.months, holidays);

    // 4) Detalhamento Cronológico das Atividades (#rsActivitiesWrap)
    const actWrap = $('rsActivitiesWrap');
    actWrap.innerHTML = '';
    if (activities.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'rs-empty-box';
      empty.textContent = 'Nenhuma atividade registrada para o recorte selecionado.';
      actWrap.appendChild(empty);
    } else {
      const table = document.createElement('table');
      table.className = 'rs-table';
      const thead = document.createElement('thead');
      thead.innerHTML =
        '<tr><th>Data / Dia</th><th>Área / Liturgia</th><th>Detalhamento dos Trabalhos Realizados</th></tr>';
      const tbody = document.createElement('tbody');

      activities.forEach((act) => {
        const tr = document.createElement('tr');

        // Coluna Data
        const tdDate = document.createElement('td');
        tdDate.className = 'rs-date-col';
        const dtMain = document.createElement('div');
        dtMain.className = 'rs-date-main';
        dtMain.textContent = `${String(act.day).padStart(2, '0')}/${String(act.month).padStart(2, '0')}/${year}`;
        const dtSub = document.createElement('div');
        dtSub.className = 'rs-day-sub';
        dtSub.textContent = WEEKDAYS_CAP[act.dow];
        const dtBadge = document.createElement('span');
        if (act.isBday) {
          dtBadge.className = 'rs-day-type is-bday';
          dtBadge.textContent = `${act.bdayOrdinal}º dia útil`;
        } else if (act.holidayName && act.dow >= 1 && act.dow <= 5) {
          dtBadge.className = 'rs-day-type is-hol';
          dtBadge.textContent = 'Feriado';
        } else {
          dtBadge.className = 'rs-day-type is-wknd';
          dtBadge.textContent = 'Fim de semana';
        }
        tdDate.append(dtMain, dtSub, dtBadge);

        // Coluna Área / Liturgia
        const tdCat = document.createElement('td');
        tdCat.className = 'rs-cat-col';
        const tagBadge = document.createElement('span');
        tagBadge.className = `cell-tag ${normalizeTagClass(act.category)}`;
        tagBadge.textContent = act.category;
        tdCat.appendChild(tagBadge);

        if (act.cell?.liturgicalColor && LIT_LABELS[act.cell.liturgicalColor]) {
          const litWrap = document.createElement('div');
          litWrap.style.marginTop = '5px';
          const lit = document.createElement('span');
          lit.className = `lit-badge lit-${act.cell.liturgicalColor}`;
          lit.textContent = LIT_LABELS[act.cell.liturgicalColor];
          litWrap.appendChild(lit);
          tdCat.appendChild(litWrap);
        }

        // Coluna Detalhamento
        const tdDet = document.createElement('td');
        const mainTitle = act.cell?.title || act.holidayName || act.category;
        const titleEl = document.createElement('div');
        titleEl.className = 'rs-act-title';
        titleEl.textContent = mainTitle;
        tdDet.appendChild(titleEl);

        if (act.holidayName && act.cell?.title && act.cell.title !== act.holidayName) {
          const holNote = document.createElement('div');
          holNote.className = 'rs-act-holiday';
          holNote.textContent = `Feriado nacional: ${act.holidayName}`;
          tdDet.appendChild(holNote);
        }

        if (act.schedList.length > 0) {
          const ul = document.createElement('ul');
          ul.className = 'rs-act-schedules';
          act.schedList.forEach((item) => {
            const li = document.createElement('li');
            li.textContent = item.time
              ? `${item.time} — ${item.text || 'Atividade programada'}`
              : item.text;
            ul.appendChild(li);
          });
          tdDet.appendChild(ul);
        }

        if (act.cell?.notes || act.cell?.notesHtml) {
          const notesEl = document.createElement('div');
          notesEl.className = 'rs-act-notes';
          renderRichNotesInto(notesEl, act.cell);
          tdDet.appendChild(notesEl);
        }

        if (act.teamList.length > 0) {
          const teamEl = document.createElement('div');
          teamEl.className = 'rs-act-team';
          const formatted = act.teamList
            .map((m) => (m.role && m.person ? `${m.role}: ${m.person}` : m.person || m.role))
            .filter(Boolean)
            .join(' • ');
          teamEl.textContent = `Equipe / Responsáveis: ${formatted}`;
          tdDet.appendChild(teamEl);
        }

        tr.append(tdDate, tdCat, tdDet);
        tbody.appendChild(tr);
      });

      table.append(thead, tbody);
      actWrap.appendChild(table);
    }

    // 5) Reflexões e Notas Complementares (#rsExtraNotesSection)
    const extraSec = $('rsExtraNotesSection');
    const extraWrap = $('rsExtraNotesWrap');
    extraWrap.innerHTML = '';
    if (extraNotes.length === 0) {
      extraSec.classList.add('hidden');
    } else {
      extraSec.classList.remove('hidden');
      const list = document.createElement('div');
      list.className = 'rs-extra-list';
      extraNotes.forEach((en) => {
        const card = document.createElement('div');
        card.className = 'rs-extra-card';
        const t = document.createElement('div');
        t.className = 'rs-extra-title';
        t.textContent = en.tag ? `${en.title} (${en.tag})` : en.title;
        card.appendChild(t);
        if (en.notes || en.notesHtml) {
          const b = document.createElement('div');
          b.className = 'rs-extra-body';
          renderRichNotesInto(b, en);
          card.appendChild(b);
        }
        list.appendChild(card);
      });
      extraWrap.appendChild(list);
    }

    // 6) Resumo de Participação da Equipe (#rsTeamSection)
    const teamSec = $('rsTeamSection');
    const teamWrap = $('rsTeamWrap');
    teamWrap.innerHTML = '';
    const sortedTeam = Array.from(teamParticipation.entries()).sort((a, b) => b[1] - a[1]);
    if (sortedTeam.length === 0) {
      teamSec.classList.add('hidden');
    } else {
      teamSec.classList.remove('hidden');
      const grid = document.createElement('div');
      grid.className = 'rs-team-grid';
      sortedTeam.forEach(([label, count]) => {
        const chip = document.createElement('div');
        chip.className = 'rs-chip-card';
        const m = document.createElement('span');
        m.className = 'rs-chip-main';
        m.textContent = label;
        const s = document.createElement('span');
        s.className = 'rs-chip-sub';
        s.textContent = `${count} participação(ões)`;
        chip.append(m, s);
        grid.appendChild(chip);
      });
      teamWrap.appendChild(grid);
    }

    // 7) Aniversariantes da Comunidade (#rsBirthdaysSection)
    const bdaySec = $('rsBirthdaysSection');
    const bdayWrap = $('rsBirthdaysWrap');
    bdayWrap.innerHTML = '';
    if (birthdays.length === 0) {
      bdaySec.classList.add('hidden');
    } else {
      bdaySec.classList.remove('hidden');
      const grid = document.createElement('div');
      grid.className = 'rs-bday-grid';
      birthdays.forEach((b) => {
        const chip = document.createElement('div');
        chip.className = 'rs-chip-card';
        const left = document.createElement('div');
        const m = document.createElement('div');
        m.className = 'rs-chip-main';
        m.textContent = b.name;
        left.appendChild(m);
        if (b.note) {
          const n = document.createElement('div');
          n.className = 'rs-chip-sub';
          n.textContent = b.note;
          left.appendChild(n);
        }
        const right = document.createElement('span');
        right.className = 'rs-chip-sub';
        const bMonth = Number(b.month) || month;
        right.textContent = `Dia ${String(b.day).padStart(2, '0')}/${String(bMonth).padStart(2, '0')}`;
        chip.append(left, right);
        grid.appendChild(chip);
      });
      bdayWrap.appendChild(grid);
    }

    // 8) Considerações da Administração (#rsAdminNotesSection)
    const adminNotesSec = $('rsAdminNotesSection');
    const adminNotesText = $('rsAdminNotesText');
    if (adminNotes) {
      adminNotesSec.classList.remove('hidden');
      adminNotesText.textContent = adminNotes;
    } else {
      adminNotesSec.classList.add('hidden');
      adminNotesText.textContent = '';
    }

    // 9) Rodapé Oficial & Assinaturas
    $('rsCityDate').textContent = `Cacoal – RO, ${state.today.day} de ${MONTHS_CAP[state.today.month - 1]} de ${state.today.year}.`;
    $('rsDocFooterNote').textContent = `Documento oficial gerado pelo Calendário Mensal — Paróquia Evangélica de Confissão Luterana Martim Lutero (IECLB) • Emitido em ${todayDateStr} às ${nowTimeStr}.`;
  }

  async function buildReportDocumentHtml() {
    renderMonthlyReport();
    const sheetEl = $('reportSheet');
    if (!sheetEl) return null;

    const logoDataUrl = await getParishLogoDataUrl();
    const clone = sheetEl.cloneNode(true);
    const logoImg = clone.querySelector('.rs-logo');
    if (logoImg) logoImg.setAttribute('src', logoDataUrl);

    const scope = $('reportScopeSelect')?.value || 'full';
    const isAnnualScope = scope === 'annual_full';
    const monthSlug = normalizeTextForMatch(MONTHS_CAP[state.viewMonth - 1]).replace(/[^a-z0-9]+/g, '-');
    const titleText = isAnnualScope
      ? `Relatório Anual — ${state.viewYear} — Paróquia Martim Lutero`
      : `Relatório Mensal — ${MONTHS_CAP[state.viewMonth - 1]} ${state.viewYear} — Paróquia Martim Lutero`;

    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${titleText}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700&display=swap" rel="stylesheet" />
<style>
  @page { size: A4 portrait; margin: 12mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  html, body { margin: 0; padding: 0; background: #eef2f7; font-family: 'Inter', 'Segoe UI', Roboto, Arial, sans-serif; color: #1e293b; font-size: 12px; line-height: 1.42; }
  body { padding: 20px; }
  .hidden { display: none !important; }

  .report-sheet {
    display: block;
    width: 100%;
    max-width: 790px;
    margin: 0 auto;
    background: #ffffff;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    padding: 24px 28px;
  }

  .rs-header {
    display: flex;
    align-items: center;
    gap: 16px;
    padding-bottom: 14px;
    margin-bottom: 14px;
    border-bottom: 2px solid #1e3a5f;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .rs-logo { width: 70px; height: 70px; object-fit: contain; flex-shrink: 0; }
  .rs-org { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; }
  .rs-church-name { font-size: 17px; font-weight: 500; color: #1e3a5f; line-height: 1.25; }
  .rs-church-sub { font-size: 11.5px; color: #475569; }
  .rs-doc-title { margin-top: 4px; font-size: 13px; font-weight: 500; color: #1d4ed8; text-transform: uppercase; letter-spacing: 0.03em; }

  .rs-meta-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px 12px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    padding: 10px 12px;
    margin-bottom: 14px;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .rs-meta-item { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .rs-meta-item.rs-meta-full { grid-column: 1 / -1; padding-top: 6px; border-top: 1px dashed #cbd5e1; }
  .rs-meta-label { font-size: 9.5px; font-weight: 500; color: #64748b; text-transform: uppercase; letter-spacing: 0.04em; }
  .rs-meta-val { font-size: 11.5px; color: #0f172a; overflow-wrap: break-word; }

  .rs-section { display: block; margin-top: 16px; }
  .rs-section-title {
    margin: 0 0 9px 0;
    font-size: 13px;
    font-weight: 500;
    color: #1e3a5f;
    padding-bottom: 4px;
    border-bottom: 1px solid #cbd5e1;
    break-after: avoid;
    page-break-after: avoid;
  }

  .rs-kpi-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .rs-kpi-card {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-left: 3px solid #2563eb;
    border-radius: 6px;
    padding: 8px 10px;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .rs-kpi-num { font-size: 17px; font-weight: 500; color: #0f172a; line-height: 1.15; }
  .rs-kpi-label { font-size: 11px; color: #334155; margin-top: 2px; }
  .rs-kpi-sub { font-size: 10px; color: #64748b; margin-top: 1px; }

  .rs-categories-wrap {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px 16px;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .rs-cat-row { display: block; }
  .rs-cat-head { display: flex; justify-content: space-between; font-size: 11.5px; margin-bottom: 3px; }
  .rs-cat-count { font-size: 11px; color: #475569; }
  .rs-cat-bar-track { height: 6px; background: #e2e8f0; border-radius: 999px; overflow: hidden; }
  .rs-cat-bar-fill { height: 100%; background: #2563eb; border-radius: 999px; }

  .rs-annual-kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
    margin-bottom: 10px;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .rs-annual-kpi-card {
    background: #eff6ff;
    border: 1px solid #bfdbfe;
    border-radius: 6px;
    padding: 8px 9px;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .rs-annual-kpi-num { font-size: 16px; font-weight: 500; color: #1e3a8a; line-height: 1.15; }
  .rs-annual-kpi-label { font-size: 10px; color: #334155; margin-top: 2px; line-height: 1.3; }

  .rs-table { width: 100%; border-collapse: collapse; font-size: 11.5px; margin-top: 6px; table-layout: auto; }
  .rs-table thead { display: table-header-group; }
  .rs-table tfoot { display: table-row-group; }
  .rs-table tr { break-inside: avoid; page-break-inside: avoid; }
  .rs-table th {
    background: #1e3a5f;
    color: #ffffff;
    font-weight: 500;
    text-align: left;
    padding: 6px 8px;
    border: 1px solid #1e3a5f;
    font-size: 10.5px;
    letter-spacing: 0.02em;
  }
  .rs-table td {
    padding: 6px 8px;
    border: 1px solid #cbd5e1;
    vertical-align: top;
    line-height: 1.38;
    color: #1e293b;
    overflow-wrap: break-word;
  }
  .rs-table tbody tr:nth-child(even) { background: #f8fafc; }
  .rs-table tfoot td { background: #eff6ff; color: #1e3a5f; font-weight: 500; border-top: 2px solid #1e3a5f; font-size: 11px; }

  .rs-annual-rank-col { width: 28px; text-align: center; color: #64748b; }
  .rs-annual-qty-col { width: 108px; }
  .rs-qty-wrap { display: flex; align-items: center; gap: 5px; }
  .rs-qty-pill { display: inline-block; padding: 1px 6px; border-radius: 999px; background: #dbeafe; color: #1e40af; font-size: 10.5px; font-weight: 500; }
  .rs-qty-pct { font-size: 10px; color: #64748b; }
  .rs-qty-bar-track { margin-top: 4px; height: 4px; background: #e2e8f0; border-radius: 999px; overflow: hidden; }
  .rs-qty-bar-fill { height: 100%; background: #2563eb; border-radius: 999px; }
  .rs-annual-dates { font-size: 10.5px; color: #475569; line-height: 1.38; }

  .rs-annual-subhead {
    margin: 12px 0 7px 0;
    font-size: 11.5px;
    font-weight: 500;
    color: #334155;
    break-after: avoid;
    page-break-after: avoid;
  }
  .rs-annual-month-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 7px;
  }
  .rs-annual-month-card {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 5px;
    padding: 7px 8px;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .rs-annual-month-card.has-items { background: #ffffff; border-color: #bfdbfe; }
  .rs-annual-month-head { display: flex; align-items: center; justify-content: space-between; gap: 4px; margin-bottom: 4px; }
  .rs-annual-month-name { font-size: 11px; font-weight: 500; color: #1e3a5f; }
  .rs-annual-month-count { font-size: 9.5px; font-weight: 500; padding: 1px 6px; border-radius: 999px; background: #e2e8f0; color: #475569; }
  .rs-annual-month-card.has-items .rs-annual-month-count { background: #dbeafe; color: #1e40af; }
  .rs-annual-month-bar { height: 4px; background: #e2e8f0; border-radius: 999px; overflow: hidden; margin-bottom: 5px; }
  .rs-annual-month-bar-fill { height: 100%; background: #2563eb; border-radius: 999px; }
  .rs-annual-month-list { font-size: 10px; color: #475569; line-height: 1.32; }

  .rs-date-col { width: 102px; white-space: nowrap; }
  .rs-cat-col { width: 118px; }
  .rs-date-main { font-weight: 500; color: #0f172a; font-size: 11.5px; }
  .rs-day-sub { font-size: 10px; color: #64748b; margin-top: 1px; }
  .rs-day-type { display: inline-block; margin-top: 3px; padding: 1px 5px; border-radius: 4px; font-size: 9.5px; font-weight: 500; }
  .rs-day-type.is-bday { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; }
  .rs-day-type.is-wknd { background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1; }
  .rs-day-type.is-hol { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; }

  .cell-tag { display: inline-block; white-space: nowrap; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: 500; background: #e2e8f0; color: #1e293b; }
  .cell-tag.tag-feriado { background: #fee2e2; color: #991b1b; }
  .cell-tag.tag-culto { background: #dbeafe; color: #1e40af; }
  .cell-tag.tag-reuniao { background: #ede9fe; color: #5b21b6; }
  .cell-tag.tag-evento { background: #d1fae5; color: #065f46; }
  .cell-tag.tag-formacao { background: #cffafe; color: #155e75; }
  .cell-tag.tag-citacao { background: #fef3c7; color: #92400e; }
  .cell-tag.tag-aniversario { background: #fce7f3; color: #9d174d; }

  .lit-badge { display: inline-block; padding: 1px 6px; border-radius: 999px; font-size: 10px; border: 1px solid #cbd5e1; }
  .lit-branco { background: #ffffff; color: #78350f; border-color: #d97706; }
  .lit-verde { background: #ecfdf5; color: #065f46; border-color: #34d399; }
  .lit-vermelho { background: #fef2f2; color: #991b1b; border-color: #f87171; }
  .lit-roxo { background: #f5f3ff; color: #5b21b6; border-color: #a78bfa; }
  .lit-rosa { background: #fdf2f8; color: #9d174d; border-color: #f472b6; }
  .lit-dourado { background: #fffbeb; color: #92400e; border-color: #fbbf24; }
  .lit-preto { background: #f1f5f9; color: #0f172a; border-color: #475569; }

  .rs-act-title { font-weight: 500; color: #0f172a; margin-bottom: 2px; font-size: 11.5px; }
  .rs-act-schedules { margin: 3px 0 0; padding-left: 15px; color: #334155; font-size: 11px; }
  .rs-act-schedules li { margin-bottom: 1px; }
  .rs-act-notes { margin-top: 3px; color: #475569; white-space: pre-line; font-size: 11px; }
  .rs-act-notes b, .rs-act-notes strong, .rs-extra-body b, .rs-extra-body strong { font-weight: 700; }
  .rs-act-notes i, .rs-act-notes em, .rs-extra-body i, .rs-extra-body em { font-style: italic; }
  .rs-act-notes u, .rs-extra-body u { text-decoration: underline; text-underline-offset: 2px; }
  .rs-act-team { margin-top: 4px; padding-top: 3px; border-top: 1px dashed #e2e8f0; font-size: 10.5px; color: #334155; }
  .rs-act-holiday { font-size: 10px; color: #991b1b; margin-top: 2px; }

  .rs-extra-list { display: block; }
  .rs-extra-card {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-left: 3px solid #64748b;
    border-radius: 5px;
    padding: 8px 10px;
    font-size: 11.5px;
    margin-bottom: 7px;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .rs-extra-title { font-weight: 500; color: #0f172a; margin-bottom: 2px; }
  .rs-extra-body { color: #475569; white-space: pre-line; }

  .rs-team-grid, .rs-bday-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px 10px; }
  .rs-chip-card {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 6px 9px;
    border: 1px solid #e2e8f0;
    border-radius: 5px;
    background: #f8fafc;
    font-size: 11px;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .rs-chip-main { color: #0f172a; font-weight: 500; }
  .rs-chip-sub { color: #64748b; font-size: 10px; }
  .rs-empty-box { padding: 10px 12px; border: 1px dashed #cbd5e1; border-radius: 6px; color: #64748b; font-size: 11.5px; }
  .rs-admin-notes-text {
    margin: 0;
    padding: 9px 12px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    font-size: 11.5px;
    line-height: 1.48;
    white-space: pre-line;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .rs-footer {
    margin-top: 18px;
    padding-top: 12px;
    border-top: 1px solid #cbd5e1;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .rs-city-date { text-align: right; font-size: 11.5px; color: #334155; margin-bottom: 22px; }
  .rs-signatures { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 36px; margin-bottom: 14px; }
  .rs-sig-col { display: flex; flex-direction: column; align-items: center; gap: 5px; }
  .rs-sig-line { width: 100%; max-width: 240px; border-bottom: 1px solid #475569; height: 22px; }
  .rs-sig-label { font-size: 11px; color: #475569; }
  .rs-doc-footer-note { text-align: center; font-size: 10px; color: #64748b; padding-top: 6px; border-top: 1px solid #e2e8f0; }

  @media print {
    html, body { background: #ffffff !important; padding: 0 !important; margin: 0 !important; }
    .report-sheet { border: none !important; border-radius: 0 !important; padding: 0 !important; max-width: none !important; width: 100% !important; box-shadow: none !important; }
  }
</style>
</head>
<body>
${clone.outerHTML}
</body>
</html>`;

    return {
      html,
      filename: isAnnualScope
        ? `relatorio-anual-${state.viewYear}.html`
        : `relatorio-mensal-${monthSlug}-${state.viewYear}.html`,
    };
  }

  async function printMonthlyReport() {
    const built = await buildReportDocumentHtml();
    if (!built) return;
    markReportGeneratedToday();

    // Remove qualquer iframe de impressão anterior
    const prevFrame = $('reportPrintFrame');
    if (prevFrame) prevFrame.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'reportPrintFrame';
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.visibility = 'hidden';
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentWindow?.document;
    if (!frameDoc) {
      iframe.remove();
      document.body.classList.add('printing-report');
      window.print();
      return;
    }

    frameDoc.open();
    frameDoc.write(built.html);
    frameDoc.close();

    const triggerPrint = () => {
      try {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      } catch {
        document.body.classList.add('printing-report');
        window.print();
      }
    };

    // Aguarda carregamento da logo embutida e fontes antes de abrir a caixa de impressão/PDF
    setTimeout(() => {
      const fontsReady = iframe.contentWindow?.document?.fonts?.ready;
      if (fontsReady && typeof fontsReady.then === 'function') {
        fontsReady.then(() => setTimeout(triggerPrint, 80)).catch(() => triggerPrint());
      } else {
        triggerPrint();
      }
    }, 120);
  }

  async function getParishLogoDataUrl() {
    const img = await loadImageAsset('/images/logo-paroquia.png');
    if (!img) return `${window.location.origin}/images/logo-paroquia.png`;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || 240;
      canvas.height = img.naturalHeight || 240;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      return canvas.toDataURL('image/png');
    } catch {
      return `${window.location.origin}/images/logo-paroquia.png`;
    }
  }

  async function getThemeBannerDataUrl() {
    const img = await loadImageAsset('/images/banner-ieclb-2027.png');
    if (!img) return `${window.location.origin}/images/banner-ieclb-2027.png`;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || 842;
      canvas.height = img.naturalHeight || 129;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      return canvas.toDataURL('image/png');
    } catch {
      return `${window.location.origin}/images/banner-ieclb-2027.png`;
    }
  }

  async function downloadMonthlyReportHtml() {
    const built = await buildReportDocumentHtml();
    if (!built) return;

    const blob = new Blob([built.html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = built.filename;
    a.click();
    URL.revokeObjectURL(url);
    markReportGeneratedToday();
    showToast('Relatório baixado com o consolidado anual e a logo da igreja!', 'success');
  }

  // =========================
  // CALENDÁRIO DE PAREDE (PADRÃO GRÁFICA — A3 / A4 • 1 OU 12 LÂMINAS)
  // =========================
  const WALL_FOOTER_KEY = 'calendario_wall_footer_v1';
  const WALL_PAPER_SPECS = {
    'a3-portrait': {
      cssSize: 'A3 portrait',
      wPx: 1122,
      hPx: 1587,
      wMm: '297mm',
      hMm: '420mm',
      isLandscape: false,
      label: 'A3 Retrato (297 × 420 mm)',
    },
    'a3-landscape': {
      cssSize: 'A3 landscape',
      wPx: 1587,
      hPx: 1122,
      wMm: '420mm',
      hMm: '297mm',
      isLandscape: true,
      label: 'A3 Paisagem (420 × 297 mm)',
    },
    'a4-portrait': {
      cssSize: 'A4 portrait',
      wPx: 794,
      hPx: 1123,
      wMm: '210mm',
      hMm: '297mm',
      isLandscape: false,
      label: 'A4 Retrato (210 × 297 mm)',
    },
    'a4-landscape': {
      cssSize: 'A4 landscape',
      wPx: 1123,
      hPx: 794,
      wMm: '297mm',
      hMm: '210mm',
      isLandscape: true,
      label: 'A4 Paisagem (297 × 210 mm)',
    },
  };

  function getWallCalendarOptions() {
    const paper = $('wallPaperSelect')?.value || 'a3-landscape';
    const scope = $('wallScopeSelect')?.value || 'current_month';
    const theme = $('wallThemeSelect')?.value || 'classic-gold';
    const fontScale = $('wallFontScaleSelect')?.value || 'pt12';
    const footerText =
      ($('wallFooterInput')?.value || '').trim() ||
      'Paróquia Evangélica de Confissão Luterana — Martim Lutero • IECLB • Cacoal – RO';
    const showBanner = $('wallShowBanner') ? Boolean($('wallShowBanner').checked) : true;
    const cropMarks = Boolean($('wallCropMarks')?.checked);
    const miniMonths = Boolean($('wallMiniMonths')?.checked);
    const includeCover = Boolean($('wallIncludeCover')?.checked);
    const spec = WALL_PAPER_SPECS[paper] || WALL_PAPER_SPECS['a3-landscape'];
    return { paper, scope, theme, fontScale, footerText, showBanner, cropMarks, miniMonths, includeCover, spec };
  }

  async function fetchYearDataForWallCalendar(year) {
    const prefix = state.publicMode ? '/api/public/calendar' : '/api/calendar';
    try {
      const res = await apiFetch(`${prefix}/year/${year}?detailed=1`);
      const months = res.months || {};
      if (!state.publicMode && !state.cloudDbConnected) {
        const cached = readCachedMonths();
        const deletedMap = readDeletedCellsMap();
        if (cached && cached.months) {
          for (let m = 1; m <= 12; m++) {
            const mKey = `${year}-${String(m).padStart(2, '0')}`;
            if (cached.months[mKey]) {
              months[m] = mergeMonthClient(months[m], cached.months[mKey], mKey, deletedMap, 0);
            }
          }
        }
      }
      if (state.viewYear === year) {
        months[state.viewMonth] = {
          verse: state.monthData.verse || '',
          versePinned: Boolean(state.monthData.versePinned),
          cells: state.monthData.cells || {},
        };
      }
      state.wallYearCache = {
        year,
        months,
        birthdays: Array.isArray(res.birthdays) ? res.birthdays : state.allBirthdays || [],
      };
      return state.wallYearCache;
    } catch {
      const fallbackMonths = {};
      for (let m = 1; m <= 12; m++) {
        fallbackMonths[m] =
          state.viewYear === year && state.viewMonth === m
            ? {
                verse: state.monthData.verse || '',
                versePinned: Boolean(state.monthData.versePinned),
                cells: state.monthData.cells || {},
              }
            : { verse: '', versePinned: false, cells: {} };
      }
      state.wallYearCache = {
        year,
        months: fallbackMonths,
        birthdays: state.monthBirthdays || [],
      };
      return state.wallYearCache;
    }
  }

  function buildWallMiniMonthEl(year, month) {
    let targetY = year;
    let targetM = month;
    if (targetM < 1) {
      targetM = 12;
      targetY -= 1;
    } else if (targetM > 12) {
      targetM = 1;
      targetY += 1;
    }

    const box = document.createElement('div');
    box.className = 'wc-mini-box';

    const title = document.createElement('div');
    title.className = 'wc-mini-title';
    title.textContent = `${MONTHS_CAP[targetM - 1].slice(0, 3)} ${targetY}`;
    box.appendChild(title);

    const grid = document.createElement('div');
    grid.className = 'wc-mini-grid';
    ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].forEach((w) => {
      const wd = document.createElement('span');
      wd.className = 'wc-mini-wd';
      wd.textContent = w;
      grid.appendChild(wd);
    });

    const firstDow = new Date(targetY, targetM - 1, 1).getDay();
    const daysCount = new Date(targetY, targetM, 0).getDate();
    for (let i = 0; i < firstDow; i++) {
      grid.appendChild(document.createElement('span'));
    }
    for (let d = 1; d <= daysCount; d++) {
      const sp = document.createElement('span');
      const dow = (firstDow + d - 1) % 7;
      if (dow === 0) sp.className = 'wc-mini-sun';
      sp.textContent = String(d);
      grid.appendChild(sp);
    }
    box.appendChild(grid);
    return box;
  }

  function appendWallPrintShopMarks(pageEl, opts) {
    if (!opts.cropMarks) return;
    ['tl', 'tr', 'bl', 'br'].forEach((pos) => {
      const mark = document.createElement('span');
      mark.className = `wc-crop wc-crop-${pos}`;
      mark.setAttribute('aria-hidden', 'true');
      pageEl.appendChild(mark);
    });
    const wireo = document.createElement('div');
    wireo.className = 'wc-wireo-zone';
    wireo.setAttribute('aria-hidden', 'true');
    const txtL = document.createElement('span');
    txtL.textContent = 'Margem superior gráfica';
    const eyelet = document.createElement('span');
    eyelet.className = 'wc-eyelet';
    const txtR = document.createElement('span');
    txtR.textContent = 'Furação / Wire-o';
    wireo.append(txtL, eyelet, txtR);
    pageEl.appendChild(wireo);
  }

  function buildWallCoverPageEl(year, opts, logoSrc, coverVerse, bannerSrc) {
    const page = document.createElement('section');
    page.className = `wc-page wc-size-${opts.paper} wc-theme-${opts.theme} wc-font-${opts.fontScale}${opts.spec.isLandscape ? ' wc-is-landscape' : ''}`;
    appendWallPrintShopMarks(page, opts);

    const inner = document.createElement('div');
    inner.className = 'wc-cover-inner';

    if (opts.showBanner && bannerSrc) {
      const bannerWrap = document.createElement('div');
      bannerWrap.className = 'wc-cover-banner';
      const bImg = document.createElement('img');
      bImg.src = bannerSrc;
      bImg.alt = '2027 — Celebrar o Amor de Deus — IECLB';
      bannerWrap.appendChild(bImg);
      inner.appendChild(bannerWrap);
    }

    const topTag = document.createElement('div');
    topTag.className = 'wc-cover-top-tag';
    topTag.textContent = 'Igreja Evangélica de Confissão Luterana no Brasil • IECLB';

    const center = document.createElement('div');
    center.className = 'wc-cover-center';

    const medallion = document.createElement('div');
    medallion.className = 'wc-cover-medallion';
    const img = document.createElement('img');
    img.src = logoSrc;
    img.alt = 'Logo Paróquia Martim Lutero';
    medallion.appendChild(img);

    const church = document.createElement('div');
    church.className = 'wc-cover-church';
    church.textContent = 'Paróquia Evangélica de Confissão Luterana — Martim Lutero';

    const sub = document.createElement('div');
    sub.className = 'wc-cover-sub';
    sub.textContent = 'Cacoal – Rondônia • Programação Litúrgica e Comunitária';

    const divider = document.createElement('div');
    divider.className = 'wc-cover-divider';

    const yLabel = document.createElement('div');
    yLabel.className = 'wc-cover-year-label';
    yLabel.textContent = 'Calendário de Parede';

    const yNum = document.createElement('div');
    yNum.className = 'wc-cover-year';
    yNum.textContent = String(year);

    center.append(medallion, church, sub, divider, yLabel, yNum);

    if (coverVerse) {
      const verse = document.createElement('div');
      verse.className = 'wc-cover-verse';
      verse.textContent = `“${coverVerse}”`;
      center.appendChild(verse);
    }

    const bottom = document.createElement('div');
    bottom.className = 'wc-cover-bottom';
    bottom.textContent = opts.footerText;

    inner.append(topTag, center, bottom);
    page.appendChild(inner);
    return page;
  }

  function buildWallMonthPageEl({ year, month, monthData, birthdays, sheetIndex, totalSheets, opts, logoSrc, bannerSrc }) {
    const page = document.createElement('section');
    page.className = `wc-page wc-size-${opts.paper} wc-theme-${opts.theme} wc-font-${opts.fontScale}${opts.spec.isLandscape ? ' wc-is-landscape' : ''}`;
    appendWallPrintShopMarks(page, opts);

    const inner = document.createElement('div');
    inner.className = 'wc-inner';

    // 0) Faixa Temática Superior IECLB (acima do cabeçalho superior)
    if (opts.showBanner && bannerSrc) {
      const bannerWrap = document.createElement('div');
      bannerWrap.className = 'wc-theme-banner';
      const bImg = document.createElement('img');
      bImg.src = bannerSrc;
      bImg.alt = '2027 — Celebrar o Amor de Deus — IECLB';
      bannerWrap.appendChild(bImg);
      inner.appendChild(bannerWrap);
    }

    // 1) Faixa compacta Mês | Versículo/Lema | Ano (sem a aba da paróquia, maximizando o espaço dos quadrados)
    const verseText =
      (monthData?.verse || '').trim() ||
      (state.viewYear === year && state.viewMonth === month ? ($('calVerseText')?.textContent || '').trim() : '') ||
      BIBLICAL_VERSES[(month - 1) % BIBLICAL_VERSES.length];

    const mvBar = document.createElement('header');
    mvBar.className = 'wc-month-verse-bar';

    const mvMonth = document.createElement('div');
    mvMonth.className = 'wc-mv-month';
    mvMonth.textContent = MONTHS_PT[month - 1];

    const mvVerse = document.createElement('div');
    mvVerse.className = 'wc-mv-verse';
    if (verseText) {
      const ornL = document.createElement('span');
      ornL.className = 'wc-verse-orn';
      const vTxt = document.createElement('span');
      vTxt.className = 'wc-mv-verse-text';
      vTxt.textContent = verseText;
      const ornR = document.createElement('span');
      ornR.className = 'wc-verse-orn';
      mvVerse.append(ornL, vTxt, ornR);
    }

    const mvYear = document.createElement('div');
    mvYear.className = 'wc-mv-year';
    mvYear.textContent = String(year);

    mvBar.append(mvMonth, mvVerse, mvYear);
    inner.appendChild(mvBar);

    // 3) Grade Completa do Mês (preservando 100% do conteúdo original sem alterar nada)
    const gridFrame = document.createElement('div');
    gridFrame.className = 'wc-grid-frame';

    const wdRow = document.createElement('div');
    wdRow.className = 'wc-weekdays';
    ['DOMINGO', 'SEGUNDA', 'TERÇA', 'QUARTA', 'QUINTA', 'SEXTA', 'SÁBADO'].forEach((w) => {
      const wd = document.createElement('div');
      wd.className = 'wc-weekday';
      wd.textContent = w;
      wdRow.appendChild(wd);
    });
    gridFrame.appendChild(wdRow);

    const grid = document.createElement('div');
    grid.className = 'wc-grid';

    const firstDayDow = new Date(year, month - 1, 1).getDay();
    const daysInMonth = new Date(year, month, 0).getDate();
    const totalUsed = firstDayDow + daysInMonth;
    const trailingPads = (7 - (totalUsed % 7)) % 7;
    const totalRows = Math.ceil((totalUsed + trailingPads) / 7);
    const holidays = getBrazilianHolidays(year);
    const cellsMap = monthData?.cells || {};

    const monthBirthdays = (birthdays || []).filter((b) => Number(b.month) === month);

    const buildWallCell = ({ cellKey, dow, endDow = dow, colSpan = 1, isMerged = false, isLastRow = false, dayNum, isPad, holidayName }) => {
      const cellData = cellsMap[cellKey] || null;
      const cell = document.createElement('div');
      cell.className = 'wc-cell';
      if (colSpan > 1) {
        cell.style.gridColumn = `span ${colSpan}`;
      }
      if (dow === 0 && !isPad) cell.classList.add('col-sun');
      if (dow === 6 && !isPad) cell.classList.add('col-sat');
      if (endDow === 6) cell.classList.add('is-row-end');
      if (isLastRow) cell.classList.add('is-last-row');
      if (isPad) cell.classList.add('is-pad');
      if (isMerged) cell.classList.add('is-pad-merged');
      if (cellData && cellData.cellColor) cell.classList.add(`theme-${cellData.cellColor}`);
      if (cellData && cellData.isQuote) cell.classList.add('is-quote');

      const hasCustomTitle = Boolean(cellData && cellData.title);
      const putTitleNextToDate = Boolean(dayNum !== null && hasCustomTitle && !cellData.isQuote);
      const themeImg = resolveThemeImage(cellData, hasCustomTitle ? '' : holidayName);

      // Topo da célula (sem selo HOJE pois é impresso para parede)
      if (dayNum !== null || (cellData && cellData.liturgicalColor)) {
        const top = document.createElement('div');
        top.className = `wc-cell-top${putTitleNextToDate ? ' has-top-title' : ''}`;

        if (dayNum !== null) {
          const numEl = document.createElement('span');
          numEl.className = 'wc-day-num';
          numEl.textContent = `${dayNum}.`;
          top.appendChild(numEl);
        }

        if (putTitleNextToDate) {
          const titleEl = document.createElement('div');
          titleEl.className = 'wc-top-title';
          titleEl.textContent = cellData.title;
          top.appendChild(titleEl);

          if (themeImg) {
            const img = document.createElement('img');
            img.className = 'wc-thumb';
            img.src = themeImg.src.startsWith('/') ? `${window.location.origin}${themeImg.src}` : themeImg.src;
            img.alt = themeImg.alt;
            top.appendChild(img);
          }
        } else if (cellData && cellData.liturgicalColor && LIT_LABELS[cellData.liturgicalColor]) {
          const lit = document.createElement('span');
          lit.className = `lit-badge lit-${cellData.liturgicalColor}`;
          lit.textContent = LIT_LABELS[cellData.liturgicalColor];
          top.appendChild(lit);
        }

        cell.appendChild(top);
      }

      const body = document.createElement('div');
      body.className = 'wc-cell-body';

      if (cellData) {
        const hasLitInBody = Boolean(
          putTitleNextToDate && cellData.liturgicalColor && LIT_LABELS[cellData.liturgicalColor]
        );
        if (cellData.tag || hasLitInBody) {
          const badges = document.createElement('div');
          badges.className = 'wc-badges-row';
          if (cellData.tag) {
            const tagEl = document.createElement('span');
            tagEl.className = `cell-tag ${normalizeTagClass(cellData.tag)}`;
            tagEl.textContent = cellData.tag;
            badges.appendChild(tagEl);
          }
          if (hasLitInBody) {
            const lit = document.createElement('span');
            lit.className = `lit-badge lit-${cellData.liturgicalColor}`;
            lit.textContent = LIT_LABELS[cellData.liturgicalColor];
            badges.appendChild(lit);
          }
          body.appendChild(badges);
        }

        if (cellData.title && !putTitleNextToDate) {
          const tEl = document.createElement('div');
          tEl.className = 'wc-cell-title';
          tEl.textContent = cellData.title;
          body.appendChild(tEl);
        }

        if (Array.isArray(cellData.schedule) && cellData.schedule.length > 0) {
          const schedWrap = document.createElement('div');
          schedWrap.className = 'cell-schedule';
          cellData.schedule.forEach((item) => {
            const row = document.createElement('div');
            row.className = 'cell-sched-row';
            if (item.time) {
              const tm = document.createElement('span');
              tm.className = 'cell-sched-time';
              tm.textContent = item.time;
              row.appendChild(tm);
            }
            const tx = document.createElement('span');
            tx.className = 'cell-sched-text';
            tx.textContent = item.text;
            row.appendChild(tx);
            schedWrap.appendChild(row);
          });
          body.appendChild(schedWrap);
        }

        if (cellData.notes || cellData.notesHtml) {
          const notesEl = document.createElement('div');
          notesEl.className = 'wc-cell-notes';
          renderRichNotesInto(notesEl, cellData);
          body.appendChild(notesEl);
        }

        if (Array.isArray(cellData.team) && cellData.team.length > 0) {
          const teamEl = createTeamElement(cellData.team);
          if (teamEl) body.appendChild(teamEl);
        }
      }

      if (dayNum !== null) {
        const dayBdays = monthBirthdays.filter((b) => Number(b.day) === dayNum);
        if (dayBdays.length > 0) {
          const bEl = document.createElement('div');
          bEl.className = 'cell-birthday-line';
          const bTxt = document.createElement('span');
          bTxt.className = 'cell-birthday-text';
          bTxt.textContent =
            dayBdays.length === 1
              ? `Aniv.: ${dayBdays[0].name}`
              : `Aniv. (${dayBdays.length}): ${dayBdays.map((b) => b.name.split(' ')[0]).join(', ')}`;
          bEl.appendChild(bTxt);
          body.appendChild(bEl);
        }
      }

      if (holidayName && !hasCustomTitle) {
        const holEl = document.createElement('div');
        holEl.className = 'wc-holiday-pill';
        holEl.textContent = holidayName;
        body.appendChild(holEl);
      }

      cell.appendChild(body);
      return cell;
    };

    const wallStartRuns = buildPadRuns('pad-start-', firstDayDow, 0, cellsMap);
    wallStartRuns.forEach((run) => {
      grid.appendChild(
        buildWallCell({
          cellKey: run.cellKey,
          dow: run.dow,
          endDow: run.endDow,
          colSpan: run.colSpan,
          isMerged: run.isMerged,
          isLastRow: totalRows === 1,
          dayNum: null,
          isPad: true,
          holidayName: null,
        })
      );
    });
    for (let d = 1; d <= daysInMonth; d++) {
      const slot = firstDayDow + d - 1;
      const dow = slot % 7;
      const rowIdx = Math.floor(slot / 7);
      grid.appendChild(
        buildWallCell({
          cellKey: `day-${d}`,
          dow,
          endDow: dow,
          colSpan: 1,
          isMerged: false,
          isLastRow: rowIdx === totalRows - 1,
          dayNum: d,
          isPad: false,
          holidayName: holidays[`${month}-${d}`] || null,
        })
      );
    }
    const wallEndStartDow = (firstDayDow + daysInMonth) % 7;
    const wallEndRuns = buildPadRuns('pad-end-', trailingPads, wallEndStartDow, cellsMap);
    wallEndRuns.forEach((run) => {
      grid.appendChild(
        buildWallCell({
          cellKey: run.cellKey,
          dow: run.dow,
          endDow: run.endDow,
          colSpan: run.colSpan,
          isMerged: run.isMerged,
          isLastRow: true,
          dayNum: null,
          isPad: true,
          holidayName: null,
        })
      );
    });

    gridFrame.appendChild(grid);
    inner.appendChild(gridFrame);

    // 4) Rodapé de Gráfica (Mini-meses + Legenda Litúrgica + Rodapé Institucional)
    const footer = document.createElement('footer');
    footer.className = 'wc-footer';

    if (opts.miniMonths) {
      const prevMini = buildWallMiniMonthEl(year, month - 1);
      footer.appendChild(prevMini);
    }

    const centerFoot = document.createElement('div');
    centerFoot.className = 'wc-footer-center';

    const litLegend = document.createElement('div');
    litLegend.className = 'wc-lit-legend';
    const litLbl = document.createElement('span');
    litLbl.textContent = 'Cores litúrgicas:';
    litLegend.appendChild(litLbl);
    Object.entries(LIT_LABELS).forEach(([key, label]) => {
      const p = document.createElement('span');
      p.className = `lit-pill lit-${key}`;
      p.textContent = label;
      litLegend.appendChild(p);
    });

    const contact = document.createElement('div');
    contact.className = 'wc-footer-contact';
    contact.textContent = opts.footerText;

    const sheetTag = document.createElement('div');
    sheetTag.className = 'wc-footer-sheet-tag';
    sheetTag.textContent =
      totalSheets > 1
        ? `Lâmina ${String(sheetIndex).padStart(2, '0')}/${String(totalSheets).padStart(2, '0')} • ${opts.spec.label} • Padrão Gráfica`
        : `${MONTHS_CAP[month - 1]} ${year} • ${opts.spec.label} • Padrão Gráfica`;

    centerFoot.append(litLegend, contact, sheetTag);
    footer.appendChild(centerFoot);

    if (opts.miniMonths) {
      const nextMini = buildWallMiniMonthEl(year, month + 1);
      footer.appendChild(nextMini);
    }

    inner.appendChild(footer);
    page.appendChild(inner);
    return page;
  }

  function fitWallCellsInRoot(rootEl) {
    if (!rootEl) return;
    const grids = rootEl.matches?.('.wc-grid')
      ? [rootEl]
      : Array.from(rootEl.querySelectorAll('.wc-grid'));
    grids.forEach((gridEl) => {
      fitUniformGridScale(gridEl, {
        cellSel: '.wc-cell',
        topRowSel: '.wc-cell-top',
        topTitleSel: '.wc-top-title',
        bodySel: '.wc-cell-body',
        minGridScale: 0.76,
        isAutoHeight: false,
      });
    });
  }

  function buildWallCalendarPagesList(year, opts, logoSrc, bannerSrc) {
    const pages = [];
    const yearCache =
      state.wallYearCache && state.wallYearCache.year === year
        ? state.wallYearCache
        : {
            year,
            months: {
              [state.viewMonth]: {
                verse: state.monthData.verse || '',
                versePinned: Boolean(state.monthData.versePinned),
                cells: state.monthData.cells || {},
              },
            },
            birthdays: state.monthBirthdays || [],
          };

    const monthsList = opts.scope === 'full_year' ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] : [state.viewMonth];
    const totalSheets = monthsList.length + (opts.includeCover ? 1 : 0);

    if (opts.includeCover) {
      const coverVerse =
        (yearCache.months?.[1]?.verse || '').trim() ||
        (state.monthData.verse || '').trim() ||
        'Tudo o que fizerdes, fazei-o de todo o coração (Colossenses 3. 23)';
      pages.push(buildWallCoverPageEl(year, opts, logoSrc, coverVerse, bannerSrc));
    }

    monthsList.forEach((m, idx) => {
      const mData =
        year === state.viewYear && m === state.viewMonth
          ? {
              verse: state.monthData.verse || '',
              versePinned: Boolean(state.monthData.versePinned),
              cells: state.monthData.cells || {},
            }
          : yearCache.months?.[m] || { verse: '', versePinned: false, cells: {} };

      const sheetIndex = idx + 1 + (opts.includeCover ? 1 : 0);
      pages.push(
        buildWallMonthPageEl({
          year,
          month: m,
          monthData: mData,
          birthdays: yearCache.birthdays || state.monthBirthdays || [],
          sheetIndex,
          totalSheets,
          opts,
          logoSrc,
          bannerSrc,
        })
      );
    });

    return pages;
  }

  function scaleWallPreviewShells() {
    const stage = $('wallPreviewStage');
    if (!stage) return;
    const availW = Math.max(260, stage.clientWidth - 12);
    stage.querySelectorAll('.wc-preview-shell').forEach((shell) => {
      const page = shell.querySelector('.wc-page');
      if (!page) return;
      const baseW = Number(shell.dataset.baseW) || 1587;
      const baseH = Number(shell.dataset.baseH) || 1122;
      const scale = Math.min(1, availW / baseW);
      page.style.transform = `scale(${scale.toFixed(4)})`;
      shell.style.height = `${Math.ceil(baseH * scale)}px`;
    });
  }

  async function renderWallCalendarPreview() {
    const stage = $('wallPreviewStage');
    if (!stage) return;
    const opts = getWallCalendarOptions();
    const year = state.viewYear;

    if (opts.scope === 'full_year' && (!state.wallYearCache || state.wallYearCache.year !== year)) {
      stage.innerHTML = '<div class="rs-empty-box">Carregando todos os 12 meses de ' + year + ' para pré-visualização...</div>';
      await fetchYearDataForWallCalendar(year);
    }

    const pages = buildWallCalendarPagesList(year, opts, '/images/logo-paroquia.png', '/images/banner-ieclb-2027.png');
    stage.innerHTML = '';

    const metaEl = $('wallPrintSpecMeta');
    if (metaEl) {
      const countTxt = pages.length === 1 ? '1 lâmina pronta' : `${pages.length} páginas prontas (1 lâmina por folha)`;
      metaEl.textContent = `${opts.spec.label} • Margens 2,5 mm (4 lados) • ${countTxt} • Impressão vetorial (300 DPI em PDF)`;
    }

    const previewLbl = $('wallPreviewLabel');
    if (previewLbl) {
      previewLbl.textContent =
        opts.scope === 'full_year'
          ? `Pré-visualização — Ano completo de ${year} (${pages.length} lâminas)`
          : `Pré-visualização — ${MONTHS_CAP[state.viewMonth - 1]} de ${year}`;
    }

    pages.forEach((pageEl) => {
      const shell = document.createElement('div');
      shell.className = 'wc-preview-shell';
      shell.dataset.baseW = String(opts.spec.wPx);
      shell.dataset.baseH = String(opts.spec.hPx);
      shell.appendChild(pageEl);
      stage.appendChild(shell);
    });

    // Ajusta fontes em tamanho real antes de aplicar o scale visual da prévia
    requestAnimationFrame(() => {
      fitWallCellsInRoot(stage);
      scaleWallPreviewShells();
    });
  }

  async function openWallCalendarModal() {
    const savedFooter = (() => {
      try {
        return localStorage.getItem(WALL_FOOTER_KEY) || '';
      } catch {
        return '';
      }
    })();
    if (savedFooter && $('wallFooterInput')) {
      $('wallFooterInput').value = savedFooter;
    }
    openModal('wallCalendarModal');
    await renderWallCalendarPreview();
  }

  async function buildWallCalendarPrintHtml() {
    const opts = getWallCalendarOptions();
    const year = state.viewYear;
    if (opts.scope === 'full_year') {
      await fetchYearDataForWallCalendar(year);
    }
    const [logoDataUrl, bannerDataUrl] = await Promise.all([
      getParishLogoDataUrl(),
      opts.showBanner ? getThemeBannerDataUrl() : Promise.resolve(''),
    ]);
    const pages = buildWallCalendarPagesList(year, opts, logoDataUrl, bannerDataUrl);

    const wrap = document.createElement('div');
    wrap.className = 'wc-doc-root';
    pages.forEach((p) => wrap.appendChild(p));

    const origin = window.location.origin;
    let inlinedCss = '';
    try {
      const cssRes = await fetch('/styles.css');
      if (cssRes.ok) inlinedCss = await cssRes.text();
    } catch {}
    const cssTag = inlinedCss
      ? `<style>${inlinedCss}</style>`
      : `<link rel="stylesheet" href="${origin}/styles.css" />`;

    const monthSlug = normalizeTextForMatch(MONTHS_CAP[state.viewMonth - 1]).replace(/[^a-z0-9]+/g, '-');
    const titleText =
      opts.scope === 'full_year'
        ? `Calendário de Parede ${year} — Paróquia Martim Lutero (Padrão Gráfica)`
        : `Calendário de Parede ${MONTHS_CAP[state.viewMonth - 1]} ${year} — Paróquia Martim Lutero (Padrão Gráfica)`;

    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${titleText}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700&display=swap" rel="stylesheet" />
${cssTag}
<style>
  @page {
    size: ${opts.spec.cssSize};
    margin: 0;
  }
  * {
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  html, body {
    margin: 0 !important;
    padding: 0 !important;
    background: #e5ebf3 !important;
  }
  .wc-doc-root {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 24px;
    padding: 20px;
  }
  .wc-page {
    transform: none !important;
    width: ${opts.spec.wPx}px !important;
    height: ${opts.spec.hPx}px !important;
  }
  @media print {
    html, body {
      background: #ffffff !important;
      margin: 0 !important;
      padding: 0 !important;
      width: 100% !important;
      ${pages.length === 1 ? 'height: 100vh !important; max-height: 100vh !important; overflow: hidden !important;' : ''}
    }
    .wc-doc-root {
      display: block !important;
      padding: 0 !important;
      margin: 0 !important;
      gap: 0 !important;
    }
    .wc-page {
      width: 100vw !important;
      max-width: 100% !important;
      height: calc(100vh - 1.5mm) !important;
      max-height: calc(100vh - 1.5mm) !important;
      margin: 0 !important;
      border: none !important;
      box-shadow: none !important;
      overflow: hidden !important;
      box-sizing: border-box !important;
      page-break-inside: avoid !important;
      break-inside: avoid !important;
      page-break-after: ${pages.length > 1 ? 'always' : 'auto'} !important;
      break-after: ${pages.length > 1 ? 'page' : 'auto'} !important;
    }
    .wc-page:last-child {
      page-break-after: auto !important;
      break-after: auto !important;
    }
  }
</style>
</head>
<body>
${wrap.outerHTML}
<script>
(function(){
  function fitAll(){
    document.querySelectorAll('.wc-grid').forEach(function(grid){
      var cells = Array.prototype.slice.call(grid.querySelectorAll('.wc-cell'));
      if (!cells.length) return;
      grid.style.setProperty('--grid-scale', '1');
      cells.forEach(function(cell){
        cell.style.setProperty('--top-scale', '1');
        var tt = cell.querySelector('.wc-top-title');
        if (tt) tt.classList.remove('allow-word-wrap');
        var b = cell.querySelector('.wc-cell-body');
        if (b) { b.style.setProperty('--fit-scale', '1'); b.classList.remove('allow-word-wrap'); }
      });
      function cellFits(cell){
        var tr = cell.querySelector('.wc-cell-top');
        var tt = cell.querySelector('.wc-top-title');
        var b = cell.querySelector('.wc-cell-body');
        if (tt && tt.scrollWidth > tt.clientWidth + 1) return false;
        if (tr && tr.scrollWidth > tr.clientWidth + 1) return false;
        if (b && b.childElementCount > 0) {
          if (b.scrollWidth > b.clientWidth + 1) return false;
          if (b.clientHeight > 0 && b.scrollHeight > b.clientHeight + 1) return false;
        }
        if (cell.clientHeight > 0 && cell.scrollHeight > cell.clientHeight + 1) return false;
        return true;
      }
      function allFit(){ return cells.every(cellFits); }
      if (!allFit()) {
        var lo = 0.76, hi = 1, best = lo;
        for (var i = 0; i < 12; i++) {
          var mid = (lo + hi) / 2;
          grid.style.setProperty('--grid-scale', mid.toFixed(3));
          if (allFit()) { best = mid; lo = mid; } else { hi = mid; }
        }
        var safe = best < 1 ? Math.max(0.76, best * 0.97) : best;
        grid.style.setProperty('--grid-scale', safe.toFixed(3));
      }
      cells.forEach(function(cell){
        if (cellFits(cell)) return;
        var b = cell.querySelector('.wc-cell-body');
        if (!b || !b.childElementCount) return;
        var loB = 0.55, hiB = 1, bestB = loB;
        for (var j = 0; j < 10; j++) {
          var midB = (loB + hiB) / 2;
          b.style.setProperty('--fit-scale', midB.toFixed(3));
          if (cellFits(cell)) { bestB = midB; loB = midB; } else { hiB = midB; }
        }
        b.style.setProperty('--fit-scale', Math.max(0.55, bestB * 0.96).toFixed(3));
        var tt = cell.querySelector('.wc-top-title');
        if (tt && tt.scrollWidth > tt.clientWidth + 1) tt.classList.add('allow-word-wrap');
        if (b.scrollWidth > b.clientWidth + 1) b.classList.add('allow-word-wrap');
      });
    });
  }
  window.addEventListener('load', function(){
    if (document.fonts && document.fonts.ready) { document.fonts.ready.then(fitAll); } else { fitAll(); }
  });
  window.addEventListener('beforeprint', fitAll);
})();
</script>
</body>
</html>`;

    return {
      html,
      opts,
      filename:
        opts.scope === 'full_year'
          ? `calendario-parede-grafica-${year}.html`
          : `calendario-parede-grafica-${monthSlug}-${year}.html`,
    };
  }

  async function printWallCalendar() {
    showToast('Preparando lâminas em padrão gráfica para impressão/PDF...', 'info');
    const built = await buildWallCalendarPrintHtml();
    if (!built) return;

    const prevFrame = $('wallCalendarPrintFrame');
    if (prevFrame) prevFrame.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'wallCalendarPrintFrame';
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.left = '-9999px';
    iframe.style.top = '0';
    iframe.style.width = `${built.opts.spec.wPx}px`;
    iframe.style.height = `${built.opts.spec.hPx}px`;
    iframe.style.border = '0';
    iframe.style.visibility = 'hidden';
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentWindow?.document;
    if (!frameDoc) {
      iframe.remove();
      showToast('Não foi possível abrir a impressão direta. Use "Baixar Arquivo p/ Gráfica".', 'error');
      return;
    }

    let printed = false;
    const finishAndPrint = () => {
      if (printed) return;
      printed = true;
      try {
        const iDoc = iframe.contentWindow.document;
        fitWallCellsInRoot(iDoc);
        setTimeout(() => {
          fitWallCellsInRoot(iDoc);
          iframe.contentWindow.focus();
          iframe.contentWindow.print();
        }, 100);
      } catch {
        showToast('Erro ao acionar a impressão. Tente baixar o arquivo para a gráfica.', 'error');
      }
    };

    iframe.onload = () => {
      const iDoc = iframe.contentWindow?.document;
      const imgs = iDoc ? Array.from(iDoc.querySelectorAll('img')) : [];
      const imgPromises = imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise((res) => {
              img.addEventListener('load', res, { once: true });
              img.addEventListener('error', res, { once: true });
            })
      );
      const fontsReady = iDoc?.fonts?.ready || Promise.resolve();
      Promise.all([fontsReady, ...imgPromises])
        .then(() => setTimeout(finishAndPrint, 120))
        .catch(() => finishAndPrint());
    };

    frameDoc.open();
    frameDoc.write(built.html);
    frameDoc.close();
    setTimeout(finishAndPrint, 1400);
  }

  async function downloadWallCalendarHtml() {
    showToast('Gerando arquivo pronto para enviar à gráfica...', 'info');
    const built = await buildWallCalendarPrintHtml();
    if (!built) return;

    const blob = new Blob([built.html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = built.filename;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Arquivo de Calendário de Parede baixado! Abra e salve como PDF ou envie à gráfica.', 'success');
  }

  // =========================
  // LISTENERS DE EVENTOS
  // =========================
  function bindEvents() {
    // Alternar visibilidade de qualquer campo de senha
    document.querySelectorAll('.toggle-pw-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inp = $(btn.dataset.target);
        if (inp) inp.type = inp.type === 'password' ? 'text' : 'password';
      });
    });

    // Medidores de força de senha ao vivo
    $('setupPassword').addEventListener('input', (e) => {
      updateStrengthUi(e.target.value, 'setupStrengthFill', 'setupStrengthLabel', 'setupPwChecklist');
    });
    $('newPass').addEventListener('input', (e) => {
      updateStrengthUi(e.target.value, 'changeStrengthFill', 'changeStrengthLabel', 'changePwChecklist');
    });

    // Configuração inicial — Criar Senha do Administrador
    $('setupForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = $('setupError');
      errBox.classList.add('hidden');

      const username = $('setupUsername').value.trim();
      const displayName = $('setupDisplayName').value.trim();
      const password = $('setupPassword').value;
      const confirm = $('setupPasswordConfirm').value;

      const check = evaluatePasswordRules(password);
      if (!check.allMet) {
        errBox.textContent = 'A senha precisa atender a todos os 5 requisitos de segurança listados acima.';
        errBox.classList.remove('hidden');
        return;
      }
      if (password !== confirm) {
        errBox.textContent = 'A confirmação da senha não confere.';
        errBox.classList.remove('hidden');
        return;
      }

      $('setupSubmitBtn').disabled = true;
      try {
        const res = await apiFetch('/api/auth/setup', {
          method: 'POST',
          body: JSON.stringify({ username, displayName, password }),
        });
        if (res.token) setStoredToken(res.token);
        if (res.credProof) setStoredCredProof(res.credProof);
        if (res.envHashHint) showEnvHashHint(res.envHashHint);
        state.setupRequired = false;
        $('setupPassword').value = '';
        $('setupPasswordConfirm').value = '';
        await initSession();
        showToast('Senha do administrador criada com segurança!', 'success');
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.remove('hidden');
      } finally {
        $('setupSubmitBtn').disabled = false;
      }
    });

    // Alternar entre Login e Configuração Inicial
    $('goToSetupBtn').addEventListener('click', () => {
      showSetup();
    });

    $('backToLoginBtn').addEventListener('click', () => {
      showLogin();
    });

    // Login exclusivo do Administrador
    $('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = $('loginError');
      errBox.classList.add('hidden');
      const username = $('loginUsername').value.trim();
      const password = $('loginPassword').value;
      const remember = $('loginRemember').checked;

      $('loginSubmitBtn').disabled = true;
      try {
        const res = await apiFetch('/api/login', {
          method: 'POST',
          body: JSON.stringify({
            username,
            password,
            remember,
            credProof: getStoredCredProof(),
          }),
        });
        if (res.token) setStoredToken(res.token);
        if (res.credProof) setStoredCredProof(res.credProof);
        state.setupRequired = false;
        $('loginPassword').value = '';
        await initSession();
        showToast('Acesso administrativo autorizado.', 'success');
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.remove('hidden');
      } finally {
        $('loginSubmitBtn').disabled = false;
      }
    });

    // Menu dropdown organizado
    function closeMoreMenu() {
      const panel = $('moreMenuPanel');
      const btn = $('moreMenuBtn');
      if (panel) panel.classList.add('hidden');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    }

    $('moreMenuBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      const panel = $('moreMenuPanel');
      const isHidden = panel.classList.toggle('hidden');
      $('moreMenuBtn').setAttribute('aria-expanded', String(!isHidden));
    });

    document.querySelectorAll('#moreMenuPanel .menu-item').forEach((item) => {
      item.addEventListener('click', () => closeMoreMenu());
    });

    document.addEventListener('click', (e) => {
      const wrap = document.querySelector('.menu-wrap');
      if (wrap && !wrap.contains(e.target)) {
        closeMoreMenu();
      }
    });

    // Logout
    $('logoutBtn').addEventListener('click', async () => {
      closeMoreMenu();
      await apiFetch('/api/logout', { method: 'POST' }).catch(() => {});
      setStoredToken('');
      state.user = null;
      state.tomorrowAlertShown = false;
      closeModal('tomorrowAlertModal');
      showLogin();
    });

    // Lembretes (Amanhã e Próximos 7 dias)
    $('tomorrowBtn').addEventListener('click', async () => {
      await checkTomorrowReminder({ autoPopup: false });
      showTomorrowNotepad('tomorrow');
    });

    $('weekPanelBtn').addEventListener('click', async () => {
      await checkTomorrowReminder({ autoPopup: false });
      showTomorrowNotepad('week');
    });

    // Visão Anual (12 meses)
    $('openYearViewBtn').addEventListener('click', () => openYearOverviewModal(state.viewYear));
    $('yearOverviewPrevBtn').addEventListener('click', () => openYearOverviewModal(state.yearOverviewYear - 1));
    $('yearOverviewNextBtn').addEventListener('click', () => openYearOverviewModal(state.yearOverviewYear + 1));

    // Aniversariantes da Comunidade
    $('openBirthdaysBtn').addEventListener('click', () => openBirthdaysModal());
    $('bdayFilterInput').addEventListener('input', () => renderBirthdaysList());
    $('birthdayForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await apiFetch('/api/birthdays', {
          method: 'POST',
          body: JSON.stringify({
            name: $('bdayName').value,
            day: Number($('bdayDay').value),
            month: Number($('bdayMonth').value),
            note: $('bdayNote').value,
          }),
        });
        state.allBirthdays = res.birthdays || [];
        $('bdayName').value = '';
        $('bdayDay').value = '';
        $('bdayNote').value = '';
        renderBirthdaysList();
        await loadMonth(state.viewYear, state.viewMonth);
        checkTomorrowReminder({ autoPopup: false });
        showToast('Aniversariante cadastrado com repetição anual!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Instalar como Aplicativo (PWA)
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      state.deferredInstallPrompt = e;
    });

    $('installPwaBtn').addEventListener('click', async () => {
      if (state.deferredInstallPrompt) {
        state.deferredInstallPrompt.prompt();
        const choice = await state.deferredInstallPrompt.userChoice.catch(() => null);
        state.deferredInstallPrompt = null;
        if (choice && choice.outcome === 'accepted') {
          showToast('Aplicativo instalado na tela inicial!', 'success');
        }
        return;
      }
      const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
      if (isIos) {
        showToast('No iPhone/Safari: toque em Compartilhar (⬆) e depois em "Adicionar à Tela de Início".', 'info');
      } else {
        showToast('No navegador do celular, toque no menu (⋮) e escolha "Instalar aplicativo" ou "Adicionar à tela inicial".', 'info');
      }
    });

    $('notepadTabTomorrow').addEventListener('click', () => showTomorrowNotepad('tomorrow'));
    $('notepadTabWeek').addEventListener('click', () => showTomorrowNotepad('week'));

    $('notepadGoDayBtn').addEventListener('click', async () => {
      const info = state.tomorrowReminder?.info || getTomorrowInfo();
      closeModal('tomorrowAlertModal', true);
      state.flashCellKey = info.cellKey;
      await loadMonth(info.year, info.month);
    });

    // Compartilhamento WhatsApp PNG + Link Comunidade + Área do Admin
    $('exportPngBtn').addEventListener('click', () => exportCalendarWhatsAppPng());

    $('shareLinkBtn').addEventListener('click', async () => {
      const publicUrl = `${window.location.origin}/comunidade`;
      try {
        await navigator.clipboard.writeText(publicUrl);
        showToast('Link público da comunidade copiado! Compartilhe no WhatsApp.', 'success');
      } catch {
        window.prompt('Copie o link público somente leitura para a comunidade:', publicUrl);
      }
    });

    $('enterAdminBtn').addEventListener('click', () => {
      window.location.href = '/';
    });

    // Relatório Mensal Detalhado (Dias Úteis)
    $('openReportBtn').addEventListener('click', () => openReportModal());
    $('bdbOpenReportBtn').addEventListener('click', () => openReportModal());
    $('bdbDismissBtn').addEventListener('click', () => {
      try {
        localStorage.setItem(REPORT_DISMISSED_KEY, getTodayIsoKey());
      } catch {}
      $('businessDayBanner')?.classList.add('hidden');
    });
    $('reportScopeSelect').addEventListener('change', () => renderMonthlyReport());
    $('reportAutoFreqSelect').addEventListener('change', (e) => {
      setReportFreq(e.target.value);
      renderMonthlyReport();
      checkBusinessDayReportBanner();
      showToast('Frequência automática de relatório em dias úteis atualizada!', 'success');
    });
    $('reportNotesInput').addEventListener('input', (e) => {
      saveReportNotes(state.viewYear, state.viewMonth, e.target.value);
      renderMonthlyReport();
    });
    $('printReportBtn').addEventListener('click', () => printMonthlyReport());
    $('downloadReportBtn').addEventListener('click', () => downloadMonthlyReportHtml());

    // Cores Litúrgicas Automáticas do Mês (IECLB) + Desfazer na barra
    $('autoLiturgicalBtn').addEventListener('click', () => applyAutoLiturgicalColors());
    $('undoToolbarBtn').addEventListener('click', () => runLastUndo());

    // Alternância Grade / Lista
    $('viewGridBtn').addEventListener('click', () => {
      state.userPickedView = true;
      setViewMode('grid');
    });
    $('viewListBtn').addEventListener('click', () => {
      state.userPickedView = true;
      setViewMode('list');
    });

    // Botão Desfazer dentro do Toast
    $('toastActionBtn').addEventListener('click', () => runLastUndo());

    // Navegação de Mês e Ano
    $('prevMonthBtn').addEventListener('click', () => {
      let m = state.viewMonth - 1;
      let y = state.viewYear;
      if (m < 1) {
        m = 12;
        y -= 1;
      }
      loadMonth(y, m);
    });

    $('nextMonthBtn').addEventListener('click', () => {
      let m = state.viewMonth + 1;
      let y = state.viewYear;
      if (m > 12) {
        m = 1;
        y += 1;
      }
      loadMonth(y, m);
    });

    $('monthSelect').addEventListener('change', (e) => {
      loadMonth(state.viewYear, Number(e.target.value));
    });

    $('yearInput').addEventListener('change', (e) => {
      loadMonth(Number(e.target.value), state.viewMonth);
    });

    $('todayBtn').addEventListener('click', () => {
      loadMonth(state.today.year, state.today.month);
    });

    $('sample2027Btn').addEventListener('click', () => {
      loadMonth(2027, 1);
    });

    // Versículo
    $('calVerseBox').addEventListener('click', openVerseModal);
    $('calVerseBox').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openVerseModal();
      }
    });

    $('verseInput').addEventListener('input', () => {
      state.verseModalDirty = true;
    });
    $('versePinCheckbox').addEventListener('change', () => {
      state.verseModalDirty = true;
    });

    $('verseForm').addEventListener('submit', (e) => {
      e.preventDefault();
      saveVerse($('verseInput').value, $('versePinCheckbox').checked);
    });

    $('clearVerseBtn').addEventListener('click', () => {
      saveVerse('', false);
    });

    // Modal de Célula + Horários + Copiar/Mover + Aviso de alteração não salva
    $('cellForm').addEventListener('submit', (e) => {
      e.preventDefault();
      saveCurrentCell(false);
    });

    $('clearCellBtn').addEventListener('click', () => {
      saveCurrentCell(true);
    });

    ['cellTitle', 'cellTag', 'cellNotes'].forEach((id) => {
      $(id).addEventListener('input', markCellDirty);
    });

    // Barra de formatação rica (negrito, itálico, sublinhado e cores) de Observações / Detalhes / Reflexão
    const richEditor = $('cellNotes');
    if (richEditor) {
      richEditor.addEventListener('keyup', () => {
        saveRichSelection();
        updateRichToolbarState();
      });
      richEditor.addEventListener('mouseup', () => {
        saveRichSelection();
        updateRichToolbarState();
      });
      richEditor.addEventListener('focus', () => updateRichToolbarState());
      richEditor.addEventListener('input', () => {
        saveRichSelection();
        updateRichToolbarState();
      });
      richEditor.addEventListener('paste', (e) => {
        e.preventDefault();
        const text = (e.clipboardData || window.clipboardData)?.getData('text/plain') || '';
        document.execCommand('insertText', false, text);
        markCellDirty();
      });
    }

    document.querySelectorAll('.rich-btn[data-cmd]').forEach((btn) => {
      btn.addEventListener('mousedown', (e) => e.preventDefault());
      btn.addEventListener('click', () => applyRichFormatCmd(btn.dataset.cmd));
    });

    document.querySelectorAll('.rich-color-dot[data-color]').forEach((btn) => {
      btn.addEventListener('mousedown', (e) => e.preventDefault());
      btn.addEventListener('click', () => applyRichTextColor(btn.dataset.color));
    });

    const customColorInput = $('richCustomColor');
    if (customColorInput) {
      customColorInput.addEventListener('mousedown', () => saveRichSelection());
      customColorInput.addEventListener('focus', () => saveRichSelection());
      customColorInput.addEventListener('input', (e) => {
        restoreRichSelection();
        applyRichTextColor(e.target.value);
      });
      customColorInput.addEventListener('change', (e) => {
        restoreRichSelection();
        applyRichTextColor(e.target.value);
      });
    }

    const clearFmtBtn = $('richClearFmtBtn');
    if (clearFmtBtn) {
      clearFmtBtn.addEventListener('mousedown', (e) => e.preventDefault());
      clearFmtBtn.addEventListener('click', () => {
        const editor = $('cellNotes');
        if (!editor) return;
        editor.focus();
        try {
          document.execCommand('removeFormat', false, null);
        } catch {}
        activeRichColor = '';
        updateRichToolbarState();
        markCellDirty();
      });
    }
    $('cellIsQuote').addEventListener('change', markCellDirty);
    $('cellRepeatSelect').addEventListener('change', markCellDirty);

    $('addScheduleBtn').addEventListener('click', () => {
      const input = addScheduleRow('', '');
      markCellDirty();
      input.focus();
    });

    $('addTeamBtn').addEventListener('click', () => {
      const input = addTeamRow('', '');
      markCellDirty();
      input.focus();
    });

    document.querySelectorAll('.qrole').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = addTeamRow(btn.dataset.role, '');
        markCellDirty();
        input.focus();
      });
    });

    $('cellTeamPublic').addEventListener('change', markCellDirty);

    $('copyToDayBtn').addEventListener('click', () => {
      const destKey = $('transferDaySelect').value;
      if (state.editingCellKey && destKey) {
        transferCellKey(state.editingCellKey, destKey, 'copy');
      }
    });

    $('moveToDayBtn').addEventListener('click', () => {
      const destKey = $('transferDaySelect').value;
      if (state.editingCellKey && destKey) {
        transferCellKey(state.editingCellKey, destKey, 'move');
      }
    });

    document.querySelectorAll('#litColorPicker .lit-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        setSelectedLit(btn.dataset.lit);
        markCellDirty();
      });
    });

    document.querySelectorAll('#cellColorPicker .swatch-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        setSelectedCellColor(btn.dataset.color);
        markCellDirty();
      });
    });

    document.querySelectorAll('#themeImagePicker .theme-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.customImageData = '';
        $('cellCustomImageInput').value = '';
        $('customImagePreviewWrap').classList.add('hidden');
        setSelectedThemeImage(btn.dataset.theme);
        markCellDirty();
      });
    });

    $('cellCustomImageInput').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await resizeImageToDataUrl(file, 96);
        setCustomImagePreview(dataUrl);
        markCellDirty();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    $('removeCustomImageBtn').addEventListener('click', () => {
      $('cellCustomImageInput').value = '';
      setCustomImagePreview('');
      markCellDirty();
    });

    document.querySelectorAll('.qtag').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('cellTag').value = btn.dataset.tag;
        markCellDirty();
      });
    });

    // Imprimir calendário (A4 paisagem limpo, 1 página completa sem cortes de texto)
    $('printBtn').addEventListener('click', () => {
      document.body.classList.remove('printing-report');
      printCalendarClean();
    });

    // Calendário de Parede — Padrão Gráfica
    $('openWallCalBtn')?.addEventListener('click', () => openWallCalendarModal());
    $('wallPaperSelect')?.addEventListener('change', () => renderWallCalendarPreview());
    $('wallFontScaleSelect')?.addEventListener('change', () => renderWallCalendarPreview());
    $('wallThemeSelect')?.addEventListener('change', () => renderWallCalendarPreview());
    $('wallShowBanner')?.addEventListener('change', () => renderWallCalendarPreview());
    $('wallCropMarks')?.addEventListener('change', () => renderWallCalendarPreview());
    $('wallMiniMonths')?.addEventListener('change', () => renderWallCalendarPreview());
    $('wallIncludeCover')?.addEventListener('change', () => renderWallCalendarPreview());
    $('wallScopeSelect')?.addEventListener('change', (e) => {
      if (e.target.value === 'full_year' && $('wallIncludeCover')) {
        $('wallIncludeCover').checked = true;
      }
      renderWallCalendarPreview();
    });
    let wallFooterTimer = null;
    $('wallFooterInput')?.addEventListener('input', (e) => {
      try {
        localStorage.setItem(WALL_FOOTER_KEY, e.target.value);
      } catch {}
      clearTimeout(wallFooterTimer);
      wallFooterTimer = setTimeout(() => renderWallCalendarPreview(), 160);
    });
    $('printWallCalBtn')?.addEventListener('click', () => printWallCalendar());
    $('downloadWallCalBtn')?.addEventListener('click', () => downloadWallCalendarHtml());

    // Busca
    $('openSearchBtn').addEventListener('click', () => {
      openModal('searchModal');
      setTimeout(() => $('searchInput').focus(), 40);
    });
    $('doSearchBtn').addEventListener('click', performSearch);
    $('searchInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') performSearch();
    });

    // Segurança do Administrador & Backup
    $('openSecurityBtn').addEventListener('click', () => openSecurityModal('tabPassword'));

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    $('changePasswordForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = $('changePassError');
      errBox.classList.add('hidden');

      const username = $('secUsername').value.trim();
      const displayName = $('secDisplayName').value.trim();
      const currentPassword = $('curPass').value;
      const newPassword = $('newPass').value;
      const confirmPass = $('confirmPass').value;

      const check = evaluatePasswordRules(newPassword);
      if (!check.allMet) {
        errBox.textContent = 'A nova senha precisa atender a todos os 5 requisitos de segurança.';
        errBox.classList.remove('hidden');
        return;
      }
      if (newPassword !== confirmPass) {
        errBox.textContent = 'A confirmação da nova senha não confere.';
        errBox.classList.remove('hidden');
        return;
      }

      try {
        const res = await apiFetch('/api/me/password', {
          method: 'PUT',
          body: JSON.stringify({ username, displayName, currentPassword, newPassword }),
        });
        if (res.token) setStoredToken(res.token);
        if (res.credProof) setStoredCredProof(res.credProof);
        if (res.user) {
          state.user = res.user;
          $('userBadge').textContent = `${state.user.displayName} (@${state.user.username})`;
        }
        if (res.passwordUpdatedAt) {
          state.passwordUpdatedAt = res.passwordUpdatedAt;
          $('passwordUpdatedMeta').textContent = `Última alteração de senha em ${formatDateTimePt(state.passwordUpdatedAt)}`;
        }
        if (res.envHashHint) showEnvHashHint(res.envHashHint);
        $('curPass').value = '';
        $('newPass').value = '';
        $('confirmPass').value = '';
        updateStrengthUi('', 'changeStrengthFill', 'changeStrengthLabel', 'changePwChecklist');
        showToast(res.message || 'Senha atualizada com segurança!', 'success');
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.remove('hidden');
      }
    });

    $('revokeAllBtn').addEventListener('click', async () => {
      if (!window.confirm('Encerrar todas as sessões ativas em todos os navegadores? Você precisará fazer login novamente.')) {
        return;
      }
      try {
        const res = await apiFetch('/api/auth/revoke-all', { method: 'POST' });
        if (res.credProof) setStoredCredProof(res.credProof);
        setStoredToken('');
        state.user = null;
        closeModal('securityModal');
        showLogin();
        showToast('Todas as sessões foram encerradas.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    $('copyEnvHashBtn').addEventListener('click', async () => {
      const val = $('envHashInput').value;
      if (!val) return;
      try {
        await navigator.clipboard.writeText(val);
        showToast('Hash copiado para a área de transferência!', 'success');
      } catch {
        $('envHashInput').select();
        document.execCommand('copy');
        showToast('Hash copiado!', 'success');
      }
    });

    async function triggerBackupDownload() {
      try {
        let data = await apiFetch('/api/backup').catch(() => ({
          exportedAt: new Date().toISOString(),
          exportedBy: state.user?.username || 'admin',
          months: {},
          birthdays: [],
        }));
        const bestLocal = await getBestLocalVaultData();
        if (bestLocal && bestLocal.months) {
          data.months = mergeMonthsClient(data.months || {}, bestLocal.months, readDeletedCellsMap(), 0);
          if ((!data.birthdays || data.birthdays.length === 0) && Array.isArray(bestLocal.birthdays)) {
            data.birthdays = bestLocal.birthdays;
          }
        }
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `backup-calendario-${state.today.year}-${String(state.today.month).padStart(2, '0')}-${String(state.today.day).padStart(2, '0')}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast('Backup completo baixado com sucesso!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    }

    $('exportBackupBtn').addEventListener('click', triggerBackupDownload);

    $('cwOpenVaultBtn')?.addEventListener('click', () => openSecurityModal('tabBackup'));
    $('cwDownloadBackupBtn')?.addEventListener('click', triggerBackupDownload);
    $('cwDismissBtn')?.addEventListener('click', () => {
      try {
        sessionStorage.setItem(CLOUD_WARN_DISMISSED_KEY, '1');
      } catch {}
      $('cloudWarningBanner')?.classList.add('hidden');
    });
    $('forceSyncVaultBtn')?.addEventListener('click', async () => {
      const best = await getBestLocalVaultData();
      if (!best) {
        showToast('Nenhum dado encontrado no Cofre Local deste navegador.', 'info');
        return;
      }
      await syncWithServer({ forceRestore: true, explicitData: best, silent: true });
      await loadMonth(state.viewYear, state.viewMonth);
      renderVaultSnapshotsList();
      showToast('Cofre Local reenviado e sincronizado com o servidor!', 'success');
    });

    $('restoreBackupBtn').addEventListener('click', async () => {
      const file = $('restoreFileInput').files[0];
      if (!file) {
        showToast('Selecione um arquivo .json primeiro.', 'error');
        return;
      }
      if (!window.confirm('Restaurar este backup substituirá os dados atuais dos meses. Deseja continuar?')) {
        return;
      }
      try {
        const text = await file.text();
        const json = JSON.parse(text);
        const res = await apiFetch('/api/restore', {
          method: 'POST',
          body: JSON.stringify(json),
        });
        if (json.months) {
          writeCachedMonths(json.months, res.updatedAt || Date.now(), json.birthdays || [], {
            forceReplace: true,
            reason: 'Backup .json restaurado',
          });
        }
        showToast('Backup restaurado com sucesso!', 'success');
        renderVaultSnapshotsList();
        loadMonth(state.viewYear, state.viewMonth);
      } catch (err) {
        showToast(err.message || 'Erro ao ler o arquivo de backup.', 'error');
      }
    });

    // Fechar modais (com proteção de alterações não salvas no editor de quadrado)
    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.close));
    });

    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModal(backdrop.id);
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const panel = $('moreMenuPanel');
        if (panel && !panel.classList.contains('hidden')) {
          panel.classList.add('hidden');
          $('moreMenuBtn')?.setAttribute('aria-expanded', 'false');
          return;
        }
      }
      const openModals = Array.from(document.querySelectorAll('.modal-backdrop:not(.hidden)'));
      if (e.key === 'Escape' && openModals.length > 0) {
        closeModal(openModals[openModals.length - 1].id);
        return;
      }

      const tag = (document.activeElement?.tagName || '').toLowerCase();
      const inInput =
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        Boolean(document.activeElement?.isContentEditable);
      if (inInput || openModals.length > 0 || $('appView').classList.contains('hidden')) return;

      // Ctrl+Z: Desfazer última ação
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && state.lastUndo && canEdit()) {
        e.preventDefault();
        runLastUndo();
        return;
      }

      // Setas esquerda/direita: trocar mês rapidamente
      if (e.key === 'ArrowLeft') {
        $('prevMonthBtn').click();
      } else if (e.key === 'ArrowRight') {
        $('nextMonthBtn').click();
      }
    });

    window.addEventListener('beforeunload', (e) => {
      if (state.cellModalDirty || state.verseModalDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    });

    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        fitAllCellTexts();
        scaleWallPreviewShells();
      }, 100);
    });
    window.addEventListener('beforeprint', () => {
      stopVerseRotation();
      if (!document.body.classList.contains('printing-report')) {
        document.body.classList.add('calendar-print-doc');
        fitAllCellTexts();
      }
    });
    window.addEventListener('afterprint', () => {
      document.body.classList.remove('printing-report', 'calendar-print-doc');
      startVerseRotation();
      fitAllCellTexts();
    });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => fitAllCellTexts());
    }
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }

  bindEvents();
  initSession();
})();
