(() => {
  'use strict';

  const STORAGE_KEY = 'gpr_flashcards_state_v2';

  const SURFACE_ORDER = ['ngoai', 'trong', 'gan', 'xa', 'can_nhai', 'hoc_tuy'];
  const SURFACE_LABELS_DEFAULT = {
    ngoai: 'Mặt ngoài',
    trong: 'Mặt trong',
    gan: 'Mặt gần',
    xa: 'Mặt xa',
    can_nhai: 'Mặt cắn / nhai',
    hoc_tuy: 'Hốc tủy',
  };

  /* =========================================================================
     Text Sanitization & Smart Dental Anatomy (GPR) Keyword Highlighter
     Pure DOM creation (createTextNode / <mark>) guarantees zero HTML entity
     escape errors (&gt;, &lt;, &amp;) and zero RegExp lookbehind for full iOS Safari support.
     ========================================================================= */

  function cleanText(raw) {
    if (typeof raw !== 'string') return '';
    return raw
      .replace(/&gt;/g, '>')
      .replace(/&lt;/g, '<')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/^\s*[-*•+]\s+/, '')
      .trim();
  }

  function formatNumberLabel(rawNum, fallbackIndex) {
    const cleaned = cleanText(rawNum || '');
    if (cleaned) return cleaned.endsWith('.') ? cleaned : `${cleaned}.`;
    return `${fallbackIndex}.`;
  }

  const FORMULA_REGEX = /(?:\b[A-Z]{1,3}(?:-[A-Z]{1,3})?(?:\s*[<>≥≤]\s*[A-Z]{1,3}(?:-[A-Z]{1,3})?)+(?![A-Za-zÀ-ỹ]))|(?:thùy\s+giữa\s*>\s*xa\s*>\s*gần)|(?:Răng\s+nanh\s+trên\s*>\s*răng\s+nanh\s+dưới)|(?:mẫu\s+Y5)|(?:hình\s+chữ\s+[A-Za-z](?![A-Za-zÀ-ỹ]))|(?:dạng\s+gọng\s+kiềm)|(?:núm\s+Carabelli|múi\s+Carabelli)/gi;

  const ANATOMY_PATTERNS = [
    /RCL\s+hàm\s+(?:trên|dưới)\s+lớn\s+nhất/i,
    /Thân\s+chung\s+của\s+các\s+chân\s+răng/i,
    /1\/2\s+chóp\s+chân\s+răng\s+(?:NG|NX|TG|TX|N|T|G|X)(?![A-Za-zÀ-ỹ])/i,
    /Chóp\s+chân\s+(?:răng\s+)?(?:(?:NG|NX|TG|TX|trong|ngoài|gần|xa|N|T|G|X)(?![A-Za-zÀ-ỹ]))?/i,
    /Thấy\s+\d+\s+chân\s+răng/i,
    /\d+\s+chân\s+(?:NG\s+và\s+NX|dang\s+rộng|lớn|răng)/i,
    /ĐLTĐ\s+(?:gần|xa|ngoài|trong|(?:G|X|N|T)(?![A-Za-zÀ-ỹ]))/i,
    /Điểm\s+lồi\s+tối\s+đa(?:\s+(?:gần|xa|ngoài|trong|(?:G|X|N|T)(?![A-Za-zÀ-ỹ])))?/i,
    /\d+\s+múi\s+(?:ngoài|trong|gần|xa|lớn)/i,
    /\d+\s+rãnh\s+(?:cạn|ngoài|trong|giữa|chính)/i,
    /Cổ\s+(?:R(?![A-Za-zÀ-ỹ])|răng)/i,
    /Đường\s+cổ\s+răng/i,
    /Đường\s+viền\s+(?:thân\s+răng|gần\s+và\s+đường\s+viền\s+xa|G\s+và\s+X(?![A-Za-zÀ-ỹ])|gần|xa|ngoài|trong|(?:N|T|G|X)(?![A-Za-zÀ-ỹ]))/i,
    /Đường\s+viền(?![A-Za-zÀ-ỹ])/i,
    /Gờ\s+(?:chéo|cổ\s+ngoài|tam\s+giác|bên(?:\s+[GX](?![A-Za-zÀ-ỹ]))?|múi\s+(?:gần|xa)|ngoài|trong)/i,
    /Góc\s+(?:cắn\s+(?:gần|xa)|NG\s+và\s+TX(?![A-Za-zÀ-ỹ])|NX\s+và\s+TG(?![A-Za-zÀ-ỹ])|gần|xa)/i,
    /Múi\s+(?:TG\s+và\s+NG(?![A-Za-zÀ-ỹ])|(?:TG|TX|NG|NX)(?![A-Za-zÀ-ỹ])|ngoài|trong|xa|gần)/i,
    /Rãnh\s+(?:giữa|trung\s+tâm|chính|NG\s+và\s+NX(?![A-Za-zÀ-ỹ])|ngoài|trong|(?:T|N|G|X)(?![A-Za-zÀ-ỹ]))/i,
    /(?:Thân\s+răng(?:\s+cửa)?|Chân\s+răng(?:\s+(?:NG|NX|G|X|T|N)(?![A-Za-zÀ-ỹ]))?|Rìa\s+cắn|Bờ\s+cắn|Đỉnh\s+múi|Đỉnh\s+chóp|Hõm\s+lưỡi|Hố\s+lưỡi|Cingulum|Talon|Buồng\s+tủy|Ống\s+tủy|\d+\s+sừng\s+tủy|Sừng\s+tủy|Mặt\s+(?:nhai|ngoài|trong|gần|xa|cắn|(?:G|X|N|T)(?![A-Za-zÀ-ỹ])))/i,
    /(?:Lõm\s+(?:gần\s+và\s+xa|gần|xa|dọc)|1\/3\s+(?:cổ|giữa|nhai|cắn|chóp)(?:\s*-\s*1\/3\s+(?:cổ|giữa|nhai|cắn|chóp))?)/i,
    /(?:hình\s+(?:thang|ngũ\s+giác|bình\s+hành|vuông|tam\s+giác|chóp|nón|bầu\s+dục|thoi|chữ\s+nhật|tròn))/i,
    /(?:Răng\s+(?:cối\s+lớn|cối\s+nhỏ|nanh|cửa\s+giữa|cửa\s+bên|cửa)(?:\s+[123])?(?:\s+hàm\s+(?:trên|dưới))?)/i,
  ];

  function mergeRanges(ranges) {
    if (ranges.length <= 1) return ranges;
    const sorted = ranges.slice().sort((a, b) => a.start - b.start || b.end - a.end);
    const merged = [sorted[0]];
    for (let i = 1; i < sorted.length; i++) {
      const prev = merged[merged.length - 1];
      const curr = sorted[i];
      if (curr.start <= prev.end) {
        if (curr.end > prev.end) prev.end = curr.end;
      } else {
        merged.push(curr);
      }
    }
    return merged;
  }

  function findHighlightRanges(text) {
    const ranges = [];
    if (!text) return ranges;

    FORMULA_REGEX.lastIndex = 0;
    let m;
    while ((m = FORMULA_REGEX.exec(text)) !== null) {
      ranges.push({ start: m.index, end: m.index + m[0].length });
    }

    const colonIdx = text.indexOf(':');
    if (colonIdx >= 2 && colonIdx <= 42) {
      const prefix = text.slice(0, colonIdx).trim();
      const isGeneric = /^(?:Có|Là|Gồm|Thấy)$/i.test(prefix);
      if (!isGeneric && prefix.length >= 2) {
        const start = text.indexOf(prefix);
        ranges.push({ start, end: start + prefix.length });
        return mergeRanges(ranges);
      }
    }

    for (const pattern of ANATOMY_PATTERNS) {
      const match = pattern.exec(text);
      if (match) {
        const cand = { start: match.index, end: match.index + match[0].length };
        const overlapsFormula = ranges.some(
          (r) => !(cand.end <= r.start || cand.start >= r.end)
        );
        if (!overlapsFormula) {
          ranges.push(cand);
        }
        break;
      }
    }

    return mergeRanges(ranges);
  }

  function buildHighlightedFragment(text) {
    const clean = cleanText(text);
    const frag = document.createDocumentFragment();
    const ranges = findHighlightRanges(clean);

    if (ranges.length === 0) {
      frag.appendChild(document.createTextNode(clean));
      return frag;
    }

    let cursor = 0;
    for (const r of ranges) {
      if (r.start > cursor) {
        frag.appendChild(document.createTextNode(clean.slice(cursor, r.start)));
      }
      const mark = document.createElement('mark');
      mark.className = 'kw';
      mark.textContent = clean.slice(r.start, r.end);
      frag.appendChild(mark);
      cursor = r.end;
    }

    if (cursor < clean.length) {
      frag.appendChild(document.createTextNode(clean.slice(cursor)));
    }
    return frag;
  }

  /* =========================================================================
     State Management & localStorage Persistence
     ========================================================================= */

  const state = {
    manifest: null,
    cards: [],
    groups: [],
    groupMetaMap: new Map(),

    // Selection Mode: 'scope' (cascading topbar filter) OR 'multi' (sidebar checkboxes)
    selectionMode: 'scope',
    scope: {
      group: 'all',
      section: 'all',
      tooth: 'all',
      surface: 'all',
    },
    // Multi-select checkbox sets (pendingCheckedIds in sidebar, activeMultiIds currently studied)
    pendingCheckedIds: new Set(),
    activeMultiIds: new Set(),

    statusFilter: 'all', // 'all' | 'unseen' | 'review' | 'known'
    searchQuery: '',

    // Study Deck State
    deck: [],
    currentIndex: 0,
    isFlipped: false,
    shuffled: false,
    shuffledOrderIds: [],

    // Overlay Drawer States
    isTopOpen: false,
    isSidebarOpen: false,
    isAnimatingCard: false,

    // Persisted Preferences & Progress
    theme: 'light',
    highlightEnabled: true,
    statusMap: {},

    expandedNodes: new Set(['group:rcl', 'group:rang_nanh', 'group:rang_coi_nho', 'group:rang_cua']),
  };

  function loadPersistedState() {
    try {
      const raw =
        window.localStorage.getItem(STORAGE_KEY) ||
        window.localStorage.getItem('gpr_flashcards_state_v1');
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== 'object') return;

      if (saved.theme === 'dark' || saved.theme === 'light') state.theme = saved.theme;
      if (typeof saved.highlightEnabled === 'boolean') state.highlightEnabled = saved.highlightEnabled;
      if (saved.statusMap && typeof saved.statusMap === 'object') state.statusMap = saved.statusMap;
      if (typeof saved.shuffled === 'boolean') state.shuffled = saved.shuffled;

      if (saved.selectionMode === 'multi' && Array.isArray(saved.activeMultiIds) && saved.activeMultiIds.length) {
        state.selectionMode = 'multi';
        state.activeMultiIds = new Set(saved.activeMultiIds);
      } else if (saved.scope && typeof saved.scope === 'object') {
        state.selectionMode = 'scope';
        state.scope = {
          group: saved.scope.group || 'all',
          section: saved.scope.section || 'all',
          tooth: saved.scope.tooth || 'all',
          surface: saved.scope.surface || 'all',
        };
      }
    } catch (_err) {
      // Ignore storage errors in private mode
    }
  }

  function savePersistedState() {
    try {
      const payload = {
        theme: state.theme,
        highlightEnabled: state.highlightEnabled,
        statusMap: state.statusMap,
        shuffled: state.shuffled,
        selectionMode: state.selectionMode,
        scope: state.scope,
        activeMultiIds: state.selectionMode === 'multi' ? Array.from(state.activeMultiIds) : [],
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (_err) {
      // Ignore storage errors
    }
  }

  /* =========================================================================
     DOM References
     ========================================================================= */

  const dom = {
    html: document.documentElement,
    metaThemeColor: document.getElementById('meta-theme-color'),
    appShell: document.getElementById('app-shell'),
    studyViewport: document.getElementById('study-viewport'),

    topEdgeHandle: document.getElementById('top-edge-handle'),
    leftEdgeHandle: document.getElementById('left-edge-handle'),

    topbarBackdrop: document.getElementById('topbar-backdrop'),
    topSheet: document.getElementById('top-sheet'),
    topSheetInner: document.getElementById('top-sheet-inner'),
    topSheetGrabber: document.getElementById('top-sheet-grabber'),
    btnOpenSidebarFromTop: document.getElementById('btn-open-sidebar-from-top'),
    btnCloseTopbar: document.getElementById('btn-close-topbar'),
    topSelectionSummary: document.getElementById('top-selection-summary'),
    btnShuffle: document.getElementById('btn-shuffle'),
    btnDeckList: document.getElementById('btn-deck-list'),
    btnToggleHighlight: document.getElementById('btn-toggle-highlight'),
    btnToggleTheme: document.getElementById('btn-toggle-theme'),
    themeLabel: document.getElementById('theme-label'),

    filterGroup: document.getElementById('filter-group'),
    filterSection: document.getElementById('filter-section'),
    filterTooth: document.getElementById('filter-tooth'),
    filterSurface: document.getElementById('filter-surface'),
    statusPills: Array.from(document.querySelectorAll('.status-pill')),
    countFilterAll: document.getElementById('count-filter-all'),
    countFilterUnseen: document.getElementById('count-filter-unseen'),
    countFilterReview: document.getElementById('count-filter-review'),
    countFilterKnown: document.getElementById('count-filter-known'),
    btnStudySelected: document.getElementById('btn-study-selected'),
    studyScopeBtnText: document.getElementById('study-scope-btn-text'),
    scopeNote: document.getElementById('scope-note'),
    deckListPanel: document.getElementById('deck-list-panel'),
    deckListGrid: document.getElementById('deck-list-grid'),

    sidebarBackdrop: document.getElementById('sidebar-backdrop'),
    sidebar: document.getElementById('sidebar'),
    btnCloseSidebar: document.getElementById('btn-close-sidebar'),
    overallSummaryText: document.getElementById('overall-summary-text'),
    overallBarKnown: document.getElementById('overall-bar-known'),
    overallBarReview: document.getElementById('overall-bar-review'),
    overallKnownCount: document.getElementById('overall-known-count'),
    overallReviewCount: document.getElementById('overall-review-count'),
    btnResetProgress: document.getElementById('btn-reset-progress'),
    searchInput: document.getElementById('search-input'),
    sidebarCheckedCount: document.getElementById('sidebar-checked-count'),
    btnCheckAll: document.getElementById('btn-check-all'),
    btnUncheckAll: document.getElementById('btn-uncheck-all'),
    treeContainer: document.getElementById('tree-container'),
    btnStudySelectedSidebar: document.getElementById('btn-study-selected-sidebar'),
    sidebarCtaText: document.getElementById('sidebar-cta-text'),

    deckScopeTitle: document.getElementById('deck-scope-title'),
    deckKnownMini: document.getElementById('deck-known-mini'),
    deckReviewMini: document.getElementById('deck-review-mini'),
    deckCounterBadge: document.getElementById('deck-counter-badge'),
    deckProgressBar: document.getElementById('deck-progress-bar'),
    deckBarKnown: document.getElementById('deck-bar-known'),
    deckBarReview: document.getElementById('deck-bar-review'),

    emptyState: document.getElementById('empty-state'),
    emptyTitle: document.getElementById('empty-title'),
    emptyDesc: document.getElementById('empty-desc'),
    btnEmptyShowAll: document.getElementById('btn-empty-show-all'),

    cardScene: document.getElementById('card-scene'),
    swipeStampKnown: document.getElementById('swipe-stamp-known'),
    swipeStampReview: document.getElementById('swipe-stamp-review'),
    cardFlipper: document.getElementById('card-flipper'),
    frontTitle: document.getElementById('front-title'),
    frontQuestion: document.getElementById('front-question'),
    frontStatusBadge: document.getElementById('front-status-badge'),
    backContextTitle: document.getElementById('back-context-title'),
    backStatusBadge: document.getElementById('back-status-badge'),
    backScrollArea: document.getElementById('back-scroll-area'),
    backAnswerList: document.getElementById('back-answer-list'),

    toast: document.getElementById('toast'),
  };

  /* =========================================================================
     Toast & Theme Helpers
     ========================================================================= */

  let toastTimer = null;
  function showToast(message) {
    dom.toast.textContent = message;
    dom.toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.toast.hidden = true;
    }, 2000);
  }

  function applyTheme() {
    const isDark = state.theme === 'dark';
    dom.html.setAttribute('data-theme', state.theme);
    dom.themeLabel.textContent = isDark ? 'Tối' : 'Sáng';
    if (dom.metaThemeColor) {
      dom.metaThemeColor.setAttribute('content', isDark ? '#1B1A18' : '#F2EDE1');
    }
  }

  function applyHighlightPref() {
    dom.btnToggleHighlight.setAttribute('aria-pressed', String(state.highlightEnabled));
    dom.cardScene.classList.toggle('highlights-off', !state.highlightEnabled);
  }

  function updateHandlesVisibility() {
    const hideHandles = state.isTopOpen || state.isSidebarOpen;
    dom.topEdgeHandle.classList.toggle('is-hidden', hideHandles);
    dom.leftEdgeHandle.classList.toggle('is-hidden', hideHandles);
  }

  /* =========================================================================
     Overlay Drawer Open / Close Controls
     ========================================================================= */

  function openTopSheet() {
    if (state.isSidebarOpen) closeSidebar();
    state.isTopOpen = true;
    dom.topSheet.style.transform = '';
    dom.topSheet.classList.remove('is-dragging');
    dom.topSheet.classList.add('is-open');
    dom.topSheet.setAttribute('aria-hidden', 'false');
    dom.topbarBackdrop.classList.add('is-open');
    dom.topEdgeHandle.setAttribute('aria-expanded', 'true');
    updateHandlesVisibility();
  }

  function closeTopSheet() {
    state.isTopOpen = false;
    dom.topSheet.style.transform = '';
    dom.topSheet.classList.remove('is-dragging', 'is-open');
    dom.topSheet.setAttribute('aria-hidden', 'true');
    dom.topbarBackdrop.classList.remove('is-open');
    dom.topEdgeHandle.setAttribute('aria-expanded', 'false');
    updateHandlesVisibility();
  }

  function openSidebar() {
    if (state.isTopOpen) closeTopSheet();
    state.isSidebarOpen = true;
    // Sync pending checkboxes with currently studied base set when opening
    syncPendingFromActive();
    renderTree();
    dom.sidebar.style.transform = '';
    dom.sidebar.classList.remove('is-dragging');
    dom.sidebar.classList.add('is-open');
    dom.sidebar.setAttribute('aria-hidden', 'false');
    dom.sidebarBackdrop.classList.add('is-open');
    dom.leftEdgeHandle.setAttribute('aria-expanded', 'true');
    updateHandlesVisibility();
  }

  function closeSidebar() {
    state.isSidebarOpen = false;
    dom.sidebar.style.transform = '';
    dom.sidebar.classList.remove('is-dragging', 'is-open');
    dom.sidebar.setAttribute('aria-hidden', 'true');
    dom.sidebarBackdrop.classList.remove('is-open');
    dom.leftEdgeHandle.setAttribute('aria-expanded', 'false');
    updateHandlesVisibility();
  }

  /* =========================================================================
     Data Hierarchy Indexing
     ========================================================================= */

  function normalizeVi(str) {
    return (str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd');
  }

  function buildHierarchyIndex(manifest) {
    state.manifest = manifest;
    state.groupMetaMap.clear();

    const summaryList = (manifest.summary_by_group || [])
      .slice()
      .sort((a, b) => (a.priority || 99) - (b.priority || 99));

    for (const g of summaryList) {
      state.groupMetaMap.set(g.group_key, {
        key: g.group_key,
        name: cleanText(g.group_name),
        priority: g.priority || 99,
        note: g.note ? cleanText(g.note) : '',
      });
    }

    state.cards = (manifest.cards || []).map((c, idx) => {
      const meta = state.groupMetaMap.get(c.group_key);
      const canonicalGroupName = meta ? meta.name : cleanText(c.group_name);
      const frontLines =
        Array.isArray(c.front?.title_lines) && c.front.title_lines.length
          ? c.front.title_lines.map(cleanText)
          : [cleanText(c.front?.title_full || c.tooth_name)];

      const items = (c.back?.items || []).map((item, i) => ({
        index: item.index || i + 1,
        number: formatNumberLabel(item.number, i + 1),
        text: cleanText(item.text || ''),
        sub_items: (item.sub_items || []).map((sub, j) => ({
          number: formatNumberLabel(sub.number, `${i + 1}.${j + 1}`),
          text: cleanText(sub.text || ''),
        })),
      }));

      const searchParts = [
        canonicalGroupName,
        cleanText(c.tooth_name),
        cleanText(c.tooth_code),
        cleanText(c.arch),
        cleanText(c.surface_label),
        cleanText(c.front?.title_full || ''),
        cleanText(c.front?.question || ''),
        ...items.map((it) => it.text + ' ' + it.sub_items.map((s) => s.text).join(' ')),
      ];

      return {
        ...c,
        _order: idx,
        canonicalGroupName,
        toothNameClean: cleanText(c.tooth_name),
        toothCodeClean: cleanText(c.tooth_code),
        archClean: cleanText(c.arch),
        surfaceLabelClean: cleanText(c.surface_label),
        frontTitleLines: frontLines,
        frontTitleFull: cleanText(c.front?.title_full || frontLines.join(' ')),
        frontQuestion: cleanText(c.front?.question || `${c.surface_label}?`),
        backItems: items,
        searchBlob: normalizeVi(searchParts.join(' ')),
      };
    });

    state.groups = summaryList.map((g) => {
      const groupCards = state.cards.filter((c) => c.group_key === g.group_key);
      const arches = ['Hàm trên', 'Hàm dưới']
        .map((archName) => {
          const archCards = groupCards.filter((c) => c.archClean === archName);
          const cungCard = archCards.find((c) => c.card_type === 'dac_diem_cung') || null;

          const toothMap = new Map();
          for (const card of archCards) {
            if (card.card_type === 'surface' || card.card_type === 'extra_pulp') {
              if (!toothMap.has(card.toothCodeClean)) {
                toothMap.set(card.toothCodeClean, {
                  code: card.toothCodeClean,
                  name: card.toothNameClean,
                  cards: [],
                });
              }
              toothMap.get(card.toothCodeClean).cards.push(card);
            }
          }

          const teeth = Array.from(toothMap.values()).map((t) => {
            t.cards.sort((a, b) => {
              const ia = SURFACE_ORDER.indexOf(a.surface_key);
              const ib = SURFACE_ORDER.indexOf(b.surface_key);
              return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
            });
            return t;
          });

          return {
            name: archName,
            cards: archCards,
            cungCard,
            teeth,
          };
        })
        .filter((a) => a.cards.length > 0);

      return {
        key: g.group_key,
        name: cleanText(g.group_name),
        note: g.note ? cleanText(g.note) : '',
        cards: groupCards,
        introCard: groupCards.find((c) => c.card_type === 'gioi_thieu') || null,
        groupFeatureCard: groupCards.find((c) => c.card_type === 'dac_diem_nhom') || null,
        arches,
      };
    });

    // Validate persisted selection
    const allIdSet = new Set(state.cards.map((c) => c.id));
    if (state.selectionMode === 'multi') {
      state.activeMultiIds = new Set(
        Array.from(state.activeMultiIds).filter((id) => allIdSet.has(id))
      );
      if (state.activeMultiIds.size === 0) {
        state.selectionMode = 'scope';
        state.scope = { group: 'all', section: 'all', tooth: 'all', surface: 'all' };
      }
    } else if (getCardsInScope(state.scope).length === 0) {
      state.scope = { group: 'all', section: 'all', tooth: 'all', surface: 'all' };
    }

    syncPendingFromActive();
  }

  function syncPendingFromActive() {
    const base = getActiveBaseCards();
    state.pendingCheckedIds = new Set(base.map((c) => c.id));
  }

  /* =========================================================================
     Filtering & Deck Construction
     ========================================================================= */

  function getCardsInScope(scope) {
    return state.cards.filter((c) => {
      if (scope.group !== 'all' && c.group_key !== scope.group) return false;

      if (scope.section !== 'all') {
        if (scope.section === 'gioi_thieu') {
          if (c.card_type !== 'gioi_thieu') return false;
        } else if (scope.section === 'dac_diem_nhom') {
          if (c.card_type !== 'dac_diem_nhom') return false;
        } else if (scope.section === 'Hàm trên' || scope.section === 'Hàm dưới') {
          if (c.archClean !== scope.section) return false;
        }
      }

      if (scope.tooth !== 'all') {
        if (scope.tooth === '__dac_diem_cung__') {
          if (c.card_type !== 'dac_diem_cung') return false;
        } else {
          if (
            c.card_type === 'dac_diem_cung' ||
            c.card_type === 'gioi_thieu' ||
            c.card_type === 'dac_diem_nhom'
          ) {
            return false;
          }
          if (c.toothCodeClean !== scope.tooth) return false;
        }
      }

      if (scope.surface !== 'all') {
        if (c.surface_key !== scope.surface) return false;
      }

      return true;
    });
  }

  function getActiveBaseCards() {
    if (state.selectionMode === 'multi') {
      return state.cards.filter((c) => state.activeMultiIds.has(c.id));
    }
    return getCardsInScope(state.scope);
  }

  function getCardStatus(cardId) {
    return state.statusMap[cardId] || 'unseen';
  }

  function fisherYates(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function describeCurrentSelection() {
    if (state.selectionMode === 'multi') {
      const activeSet = state.activeMultiIds;
      if (activeSet.size === state.cards.length) return 'Tất cả thẻ';

      const fullGroups = [];
      const partialGroups = [];
      for (const g of state.groups) {
        const hitCount = g.cards.filter((c) => activeSet.has(c.id)).length;
        if (hitCount === g.cards.length) fullGroups.push(g.name);
        else if (hitCount > 0) partialGroups.push(g.name);
      }
      if (fullGroups.length > 0 && partialGroups.length === 0) {
        return fullGroups.join(' + ');
      }
      if (fullGroups.length + partialGroups.length === 1) {
        return `${(fullGroups[0] || partialGroups[0])} (tùy chọn)`;
      }
      return `${fullGroups.length + partialGroups.length} nhóm đã chọn`;
    }

    const parts = [];
    if (state.scope.group === 'all') {
      parts.push('Tất cả thẻ');
    } else {
      const gMeta = state.groupMetaMap.get(state.scope.group);
      parts.push(gMeta ? gMeta.name : state.scope.group);
    }

    if (state.scope.section !== 'all') {
      const secMap = { gioi_thieu: 'Giới thiệu', dac_diem_nhom: 'Đặc điểm nhóm' };
      parts.push(secMap[state.scope.section] || state.scope.section);
    }

    if (state.scope.tooth !== 'all') {
      if (state.scope.tooth === '__dac_diem_cung__') {
        parts.push('Đặc điểm cung');
      } else {
        const sample = state.cards.find((c) => c.toothCodeClean === state.scope.tooth);
        parts.push(sample ? sample.toothNameClean : state.scope.tooth);
      }
    }

    if (state.scope.surface !== 'all') {
      const sample = getCardsInScope(state.scope)[0];
      parts.push(
        sample
          ? sample.surfaceLabelClean
          : SURFACE_LABELS_DEFAULT[state.scope.surface] || state.scope.surface
      );
    }

    return parts.join(' › ');
  }

  function rebuildDeck({ preserveCardId = null, reshuffle = false } = {}) {
    const baseCards = getActiveBaseCards();
    const queryNorm = normalizeVi(state.searchQuery.trim());

    const searchedCards = queryNorm
      ? baseCards.filter((c) => c.searchBlob.includes(queryNorm))
      : baseCards;

    let cUnseen = 0;
    let cReview = 0;
    let cKnown = 0;
    for (const c of searchedCards) {
      const st = getCardStatus(c.id);
      if (st === 'known') cKnown++;
      else if (st === 'review') cReview++;
      else cUnseen++;
    }
    dom.countFilterAll.textContent = searchedCards.length;
    dom.countFilterUnseen.textContent = cUnseen;
    dom.countFilterReview.textContent = cReview;
    dom.countFilterKnown.textContent = cKnown;

    let finalCards = searchedCards.filter((c) => {
      if (state.statusFilter === 'all') return true;
      return getCardStatus(c.id) === state.statusFilter;
    });

    if (state.shuffled) {
      if (reshuffle || state.shuffledOrderIds.length === 0) {
        finalCards = fisherYates(finalCards);
        state.shuffledOrderIds = finalCards.map((c) => c.id);
      } else {
        const orderPos = new Map(state.shuffledOrderIds.map((id, i) => [id, i]));
        const inOrder = [];
        const extras = [];
        for (const c of finalCards) {
          if (orderPos.has(c.id)) inOrder.push(c);
          else extras.push(c);
        }
        inOrder.sort((a, b) => orderPos.get(a.id) - orderPos.get(b.id));
        finalCards = inOrder.concat(fisherYates(extras));
        state.shuffledOrderIds = finalCards.map((c) => c.id);
      }
    } else {
      finalCards.sort((a, b) => a._order - b._order);
    }

    state.deck = finalCards;

    if (preserveCardId) {
      const foundIdx = state.deck.findIndex((c) => c.id === preserveCardId);
      if (foundIdx !== -1) {
        state.currentIndex = foundIdx;
      } else {
        state.currentIndex = Math.min(state.currentIndex, Math.max(0, state.deck.length - 1));
        state.isFlipped = false;
      }
    } else {
      state.currentIndex = 0;
      state.isFlipped = false;
    }

    renderAll();
  }

  /* =========================================================================
     Rendering: Overall Progress, Multi-Select Tree, Topbar Filters, Card
     ========================================================================= */

  function renderOverallProgress() {
    const total = state.cards.length;
    let known = 0;
    let review = 0;
    for (const c of state.cards) {
      const st = getCardStatus(c.id);
      if (st === 'known') known++;
      else if (st === 'review') review++;
    }

    dom.overallSummaryText.textContent = `${known} / ${total} thẻ đã thuộc`;
    dom.overallKnownCount.textContent = known;
    dom.overallReviewCount.textContent = review;

    dom.overallBarKnown.style.width = `${total ? (known / total) * 100 : 0}%`;
    dom.overallBarReview.style.width = `${total ? (review / total) * 100 : 0}%`;
  }

  function countMastered(cards) {
    let k = 0;
    for (const c of cards) {
      if (getCardStatus(c.id) === 'known') k++;
    }
    return k;
  }

  function getCheckState(cards) {
    let checked = 0;
    for (const c of cards) {
      if (state.pendingCheckedIds.has(c.id)) checked++;
    }
    if (checked === 0) return 'none';
    if (checked === cards.length) return 'all';
    return 'partial';
  }

  function toggleCardsChecked(cards) {
    const st = getCheckState(cards);
    const shouldCheck = st !== 'all';
    for (const c of cards) {
      if (shouldCheck) state.pendingCheckedIds.add(c.id);
      else state.pendingCheckedIds.delete(c.id);
    }
    renderTree();
  }

  function makeChevronSvg() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '14');
    svg.setAttribute('height', '14');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2.4');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    poly.setAttribute('points', '9 18 15 12 9 6');
    svg.appendChild(poly);
    return svg;
  }

  function createCheckTreeRow({ label, cards, nodeKey, hasChildren, extraClass = '' }) {
    const row = document.createElement('div');
    row.className = `tree-row ${extraClass}`.trim();

    if (hasChildren) {
      const chevBtn = document.createElement('button');
      chevBtn.type = 'button';
      chevBtn.className = 'tree-chevron';
      const isOpen = state.expandedNodes.has(nodeKey);
      if (isOpen) chevBtn.classList.add('is-open');
      chevBtn.setAttribute('aria-label', isOpen ? `Thu gọn ${label}` : `Mở rộng ${label}`);
      chevBtn.appendChild(makeChevronSvg());
      chevBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.expandedNodes.has(nodeKey)) state.expandedNodes.delete(nodeKey);
        else state.expandedNodes.add(nodeKey);
        renderTree();
      });
      row.appendChild(chevBtn);
    } else {
      const spacer = document.createElement('span');
      spacer.className = 'tree-spacer';
      row.appendChild(spacer);
    }

    // Tri-State Checkbox
    const checkWrap = document.createElement('span');
    checkWrap.className = 'tree-check-wrap';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.className = 'tree-checkbox';
    cb.setAttribute('aria-label', `Chọn ${label}`);

    const checkState = getCheckState(cards);
    cb.checked = checkState === 'all';
    cb.indeterminate = checkState === 'partial';

    cb.addEventListener('change', (e) => {
      e.stopPropagation();
      toggleCardsChecked(cards);
    });
    checkWrap.appendChild(cb);
    row.appendChild(checkWrap);

    // Label + Count Badge
    const labelBtn = document.createElement('button');
    labelBtn.type = 'button';
    labelBtn.className = 'tree-label-btn';

    const labelSpan = document.createElement('span');
    labelSpan.className = 'tree-label';
    labelSpan.textContent = label;

    const mastered = countMastered(cards);
    const badge = document.createElement('span');
    badge.className = 'tree-badge';
    if (cards.length > 0 && mastered === cards.length) {
      badge.classList.add('tree-badge--done');
      badge.textContent = `✓ ${cards.length}`;
    } else if (mastered > 0) {
      badge.textContent = `${mastered}/${cards.length}`;
    } else {
      badge.textContent = `${cards.length}`;
    }

    labelBtn.appendChild(labelSpan);
    labelBtn.appendChild(badge);
    labelBtn.addEventListener('click', () => {
      if (hasChildren) {
        if (state.expandedNodes.has(nodeKey)) state.expandedNodes.delete(nodeKey);
        else state.expandedNodes.add(nodeKey);
        renderTree();
      } else {
        toggleCardsChecked(cards);
      }
    });

    row.appendChild(labelBtn);
    return row;
  }

  function renderTree() {
    const queryNorm = normalizeVi(state.searchQuery.trim());
    const matchesQuery = (card) => !queryNorm || card.searchBlob.includes(queryNorm);

    const frag = document.createDocumentFragment();

    // Root checkbox row
    const rootNode = document.createElement('div');
    rootNode.className = 'tree-node';
    rootNode.appendChild(
      createCheckTreeRow({
        label: 'Tất cả nhóm răng',
        cards: state.cards,
        hasChildren: false,
        extraClass: 'tree-row--root',
      })
    );
    frag.appendChild(rootNode);

    for (const group of state.groups) {
      const visibleGroupCards = group.cards.filter(matchesQuery);
      if (queryNorm && visibleGroupCards.length === 0) continue;

      const groupKeyId = `group:${group.key}`;
      const isGroupOpen = Boolean(queryNorm) || state.expandedNodes.has(groupKeyId);

      const groupNode = document.createElement('div');
      groupNode.className = 'tree-node';
      groupNode.appendChild(
        createCheckTreeRow({
          label: group.name,
          cards: group.cards,
          nodeKey: groupKeyId,
          hasChildren: true,
          extraClass: 'tree-row--group',
        })
      );

      if (isGroupOpen) {
        const groupChildren = document.createElement('div');
        groupChildren.className = 'tree-children';

        if (group.introCard && matchesQuery(group.introCard)) {
          groupChildren.appendChild(
            createCheckTreeRow({
              label: 'Giới thiệu',
              cards: [group.introCard],
              hasChildren: false,
            })
          );
        }

        if (group.groupFeatureCard && matchesQuery(group.groupFeatureCard)) {
          groupChildren.appendChild(
            createCheckTreeRow({
              label: 'Đặc điểm nhóm',
              cards: [group.groupFeatureCard],
              hasChildren: false,
            })
          );
        }

        for (const arch of group.arches) {
          const visibleArchCards = arch.cards.filter(matchesQuery);
          if (queryNorm && visibleArchCards.length === 0) continue;

          const archKeyId = `arch:${group.key}:${arch.name}`;
          const archHasChildren = Boolean(arch.cungCard || arch.teeth.length > 0);
          const isArchOpen = Boolean(queryNorm) || state.expandedNodes.has(archKeyId);

          const archNode = document.createElement('div');
          archNode.className = 'tree-node';
          archNode.appendChild(
            createCheckTreeRow({
              label: arch.name,
              cards: arch.cards,
              nodeKey: archKeyId,
              hasChildren: archHasChildren,
            })
          );

          if (archHasChildren && isArchOpen) {
            const archChildren = document.createElement('div');
            archChildren.className = 'tree-children';

            if (arch.cungCard && matchesQuery(arch.cungCard)) {
              archChildren.appendChild(
                createCheckTreeRow({
                  label: 'Đặc điểm cung',
                  cards: [arch.cungCard],
                  hasChildren: false,
                })
              );
            }

            for (const tooth of arch.teeth) {
              const visibleToothCards = tooth.cards.filter(matchesQuery);
              if (queryNorm && visibleToothCards.length === 0) continue;

              const toothKeyId = `tooth:${group.key}:${arch.name}:${tooth.code}`;
              const isToothOpen = Boolean(queryNorm) || state.expandedNodes.has(toothKeyId);

              const toothNode = document.createElement('div');
              toothNode.className = 'tree-node';
              toothNode.appendChild(
                createCheckTreeRow({
                  label: tooth.name,
                  cards: tooth.cards,
                  nodeKey: toothKeyId,
                  hasChildren: tooth.cards.length > 0,
                })
              );

              if (isToothOpen) {
                const surfChildren = document.createElement('div');
                surfChildren.className = 'tree-children';
                for (const sc of visibleToothCards) {
                  surfChildren.appendChild(
                    createCheckTreeRow({
                      label: sc.surfaceLabelClean,
                      cards: [sc],
                      hasChildren: false,
                    })
                  );
                }
                toothNode.appendChild(surfChildren);
              }

              archChildren.appendChild(toothNode);
            }

            archNode.appendChild(archChildren);
          }

          groupChildren.appendChild(archNode);
        }

        if (group.note && !queryNorm) {
          const noteDiv = document.createElement('div');
          noteDiv.className = 'tree-note-mini';
          noteDiv.textContent = group.note;
          groupChildren.appendChild(noteDiv);
        }

        groupNode.appendChild(groupChildren);
      }

      frag.appendChild(groupNode);
    }

    dom.treeContainer.replaceChildren(frag);

    // Update Sidebar Selection Count & CTA
    const checkedCount = state.pendingCheckedIds.size;
    dom.sidebarCheckedCount.textContent = `Đã chọn ${checkedCount} / ${state.cards.length} thẻ`;
    dom.sidebarCtaText.textContent =
      checkedCount > 0 ? `Học các mục đã chọn (${checkedCount} thẻ)` : 'Chọn ít nhất 1 mục';
    dom.btnStudySelectedSidebar.disabled = checkedCount === 0;
  }

  function populateSelect(selectEl, options, selectedValue) {
    const frag = document.createDocumentFragment();
    for (const opt of options) {
      const el = document.createElement('option');
      el.value = opt.value;
      el.textContent = opt.label;
      if (opt.value === selectedValue) el.selected = true;
      frag.appendChild(el);
    }
    selectEl.replaceChildren(frag);
  }

  function renderFilterControls() {
    const effectiveScope =
      state.selectionMode === 'scope'
        ? state.scope
        : { group: 'all', section: 'all', tooth: 'all', surface: 'all' };

    const groupOpts = [
      { value: 'all', label: `Tất cả nhóm (${state.cards.length})` },
      ...state.groups.map((g) => ({
        value: g.key,
        label: `${g.name} (${g.cards.length})`,
      })),
    ];
    populateSelect(dom.filterGroup, groupOpts, effectiveScope.group);

    const groupCards = getCardsInScope({
      group: effectiveScope.group,
      section: 'all',
      tooth: 'all',
      surface: 'all',
    });
    const sectionOpts = [{ value: 'all', label: `Tất cả mục (${groupCards.length})` }];

    const introCount = groupCards.filter((c) => c.card_type === 'gioi_thieu').length;
    const nhomCount = groupCards.filter((c) => c.card_type === 'dac_diem_nhom').length;
    const htCount = groupCards.filter((c) => c.archClean === 'Hàm trên').length;
    const hdCount = groupCards.filter((c) => c.archClean === 'Hàm dưới').length;

    if (introCount) sectionOpts.push({ value: 'gioi_thieu', label: `Giới thiệu (${introCount})` });
    if (nhomCount) sectionOpts.push({ value: 'dac_diem_nhom', label: `Đặc điểm nhóm (${nhomCount})` });
    if (htCount) sectionOpts.push({ value: 'Hàm trên', label: `Hàm trên (${htCount})` });
    if (hdCount) sectionOpts.push({ value: 'Hàm dưới', label: `Hàm dưới (${hdCount})` });
    populateSelect(dom.filterSection, sectionOpts, effectiveScope.section);

    const isOverviewOnly =
      effectiveScope.section === 'gioi_thieu' || effectiveScope.section === 'dac_diem_nhom';
    const sectionCards = getCardsInScope({
      group: effectiveScope.group,
      section: effectiveScope.section,
      tooth: 'all',
      surface: 'all',
    });

    const cungCount = sectionCards.filter((c) => c.card_type === 'dac_diem_cung').length;
    const toothMap = new Map();
    for (const c of sectionCards) {
      if (c.card_type === 'surface' || c.card_type === 'extra_pulp') {
        if (!toothMap.has(c.toothCodeClean)) {
          toothMap.set(c.toothCodeClean, { name: c.toothNameClean, count: 0 });
        }
        toothMap.get(c.toothCodeClean).count++;
      }
    }

    const toothOpts = [{ value: 'all', label: `Tất cả răng (${sectionCards.length})` }];
    if (cungCount > 0 && !isOverviewOnly) {
      toothOpts.push({ value: '__dac_diem_cung__', label: `Đặc điểm cung (${cungCount})` });
    }
    for (const [code, info] of toothMap.entries()) {
      toothOpts.push({ value: code, label: `${info.name} (${info.count})` });
    }
    populateSelect(dom.filterTooth, toothOpts, effectiveScope.tooth);
    dom.filterTooth.disabled = isOverviewOnly || toothOpts.length <= 1;

    const toothCards = getCardsInScope({
      group: effectiveScope.group,
      section: effectiveScope.section,
      tooth: effectiveScope.tooth,
      surface: 'all',
    });
    const surfMap = new Map();
    for (const c of toothCards) {
      if (SURFACE_ORDER.includes(c.surface_key)) {
        if (!surfMap.has(c.surface_key)) {
          surfMap.set(c.surface_key, { label: c.surfaceLabelClean, count: 0 });
        }
        const entry = surfMap.get(c.surface_key);
        entry.count++;
        if (entry.label !== c.surfaceLabelClean) {
          entry.label = SURFACE_LABELS_DEFAULT[c.surface_key] || entry.label;
        }
      }
    }

    const surfOpts = [{ value: 'all', label: `Tất cả mặt (${toothCards.length})` }];
    for (const key of SURFACE_ORDER) {
      if (surfMap.has(key)) {
        const info = surfMap.get(key);
        surfOpts.push({ value: key, label: `${info.label} (${info.count})` });
      }
    }
    populateSelect(dom.filterSurface, surfOpts, effectiveScope.surface);
    dom.filterSurface.disabled =
      isOverviewOnly || effectiveScope.tooth === '__dac_diem_cung__' || surfOpts.length <= 1;

    for (const pill of dom.statusPills) {
      pill.classList.toggle('is-active', pill.dataset.statusFilter === state.statusFilter);
    }

    const activeBaseCount = getActiveBaseCards().length;
    dom.studyScopeBtnText.textContent = `Học tất cả trong mục đang chọn (${activeBaseCount} thẻ)`;

    const activeGroupMeta =
      state.selectionMode === 'scope' && state.scope.group !== 'all'
        ? state.groupMetaMap.get(state.scope.group)
        : null;
    if (activeGroupMeta && activeGroupMeta.note) {
      dom.scopeNote.textContent = `Ghi chú: ${activeGroupMeta.note}`;
      dom.scopeNote.hidden = false;
    } else {
      dom.scopeNote.hidden = true;
    }
  }

  function renderDeckProgress() {
    const total = state.deck.length;
    let known = 0;
    let review = 0;
    for (const c of state.deck) {
      const st = getCardStatus(c.id);
      if (st === 'known') known++;
      else if (st === 'review') review++;
    }

    const label = describeCurrentSelection();
    dom.deckScopeTitle.textContent = label;
    dom.topSelectionSummary.textContent = `${label} (${total} thẻ)`;
    dom.deckKnownMini.textContent = `✓ ${known}`;
    dom.deckReviewMini.textContent = `↻ ${review}`;
    dom.deckCounterBadge.textContent = total ? `${state.currentIndex + 1} / ${total}` : '0 / 0';

    const knownPct = total ? Math.round((known / total) * 100) : 0;
    dom.deckBarKnown.style.width = `${total ? (known / total) * 100 : 0}%`;
    dom.deckBarReview.style.width = `${total ? (review / total) * 100 : 0}%`;
    dom.deckProgressBar.setAttribute('aria-valuenow', String(knownPct));
    dom.btnShuffle.setAttribute('aria-pressed', String(state.shuffled));
  }

  function renderDeckList() {
    if (dom.deckListPanel.hidden) return;
    const frag = document.createDocumentFragment();
    state.deck.forEach((card, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'deck-list-item';
      if (idx === state.currentIndex) btn.classList.add('is-current');

      const st = getCardStatus(card.id);
      const dot = document.createElement('span');
      dot.className = 'deck-item-dot';
      if (st === 'known') dot.classList.add('deck-item-dot--known');
      else if (st === 'review') dot.classList.add('deck-item-dot--review');

      const textWrap = document.createElement('span');
      textWrap.className = 'deck-item-text';

      const title = document.createElement('span');
      title.className = 'deck-item-title';
      title.textContent = `${idx + 1}. ${card.frontTitleFull}`;

      const sub = document.createElement('span');
      sub.className = 'deck-item-sub';
      sub.textContent = card.surfaceLabelClean;

      textWrap.appendChild(title);
      textWrap.appendChild(sub);
      btn.appendChild(dot);
      btn.appendChild(textWrap);

      btn.addEventListener('click', () => {
        goToCard(idx);
        closeTopSheet();
      });

      frag.appendChild(btn);
    });
    dom.deckListGrid.replaceChildren(frag);
  }

  function applyStatusBadge(el, status) {
    el.className = 'card-status-badge';
    if (status === 'known') {
      el.textContent = '✓ Đã thuộc';
      el.classList.add('card-status-badge--known');
      el.hidden = false;
    } else if (status === 'review') {
      el.textContent = '↻ Cần ôn lại';
      el.classList.add('card-status-badge--review');
      el.hidden = false;
    } else {
      el.hidden = true;
    }
  }

  function resetSwipeVisuals() {
    dom.cardScene.style.transform = '';
    dom.cardScene.classList.remove('is-swiping', 'is-exiting-left', 'is-exiting-right', 'is-entering');
    dom.swipeStampKnown.style.opacity = '0';
    dom.swipeStampKnown.style.transform = 'scale(0.9)';
    dom.swipeStampReview.style.opacity = '0';
    dom.swipeStampReview.style.transform = 'scale(0.9)';
  }

  function renderCard() {
    const total = state.deck.length;

    if (total === 0) {
      dom.emptyState.hidden = false;
      dom.cardScene.hidden = true;

      if (state.searchQuery.trim()) {
        dom.emptyTitle.textContent = 'Không tìm thấy thẻ khớp từ khóa';
        dom.emptyDesc.textContent = `Không có thẻ nào khớp "${state.searchQuery.trim()}".`;
      } else if (state.statusFilter === 'review') {
        dom.emptyTitle.textContent = 'Không có thẻ cần ôn lại';
        dom.emptyDesc.textContent = 'Tuyệt vời! Mục này chưa có thẻ nào được đánh dấu Cần ôn lại.';
      } else if (state.statusFilter === 'known') {
        dom.emptyTitle.textContent = 'Chưa có thẻ nào đã thuộc';
        dom.emptyDesc.textContent = 'Vuốt phải trên thẻ để đánh dấu Đã thuộc.';
      } else if (state.statusFilter === 'unseen') {
        dom.emptyTitle.textContent = 'Đã hoàn thành tất cả thẻ chưa học!';
        dom.emptyDesc.textContent = 'Mọi thẻ trong mục này đã được đánh dấu Đã thuộc hoặc Cần ôn lại.';
      } else {
        dom.emptyTitle.textContent = 'Chưa có thẻ nào trong mục chọn';
        dom.emptyDesc.textContent = 'Mở thanh bên trái để chọn nhóm răng muốn ôn tập.';
      }
      return;
    }

    dom.emptyState.hidden = true;
    dom.cardScene.hidden = false;

    const card = state.deck[state.currentIndex];
    const status = getCardStatus(card.id);

    dom.cardFlipper.classList.toggle('is-flipped', state.isFlipped);
    dom.cardFlipper.setAttribute('aria-pressed', String(state.isFlipped));

    // FRONT FACE
    const titleFrag = document.createDocumentFragment();
    card.frontTitleLines.forEach((line, idx) => {
      const p = document.createElement('p');
      p.className = idx > 0 ? 'plaque-line plaque-line--arch' : 'plaque-line';
      p.textContent = line;
      titleFrag.appendChild(p);
    });
    dom.frontTitle.replaceChildren(titleFrag);
    dom.frontQuestion.textContent = card.frontQuestion;

    applyStatusBadge(dom.frontStatusBadge, status);
    applyStatusBadge(dom.backStatusBadge, status);

    // BACK FACE (strict numbering 1., 2., 3., ... + sub_items, zero bullets)
    dom.backContextTitle.textContent = `${card.frontTitleFull} · ${card.surfaceLabelClean}`;

    const listFrag = document.createDocumentFragment();
    let totalVisualLines = 0;

    card.backItems.forEach((item, idx) => {
      totalVisualLines += 1 + item.sub_items.length;

      const li = document.createElement('li');
      li.className = 'answer-item';

      const row = document.createElement('div');
      row.className = 'answer-row';

      const numSpan = document.createElement('span');
      numSpan.className = 'answer-num';
      numSpan.textContent = item.number || `${idx + 1}.`;

      const textSpan = document.createElement('span');
      textSpan.className = 'answer-text';
      textSpan.appendChild(buildHighlightedFragment(item.text));

      row.appendChild(numSpan);
      row.appendChild(textSpan);
      li.appendChild(row);

      if (item.sub_items && item.sub_items.length > 0) {
        const subOl = document.createElement('ol');
        subOl.className = 'sub-answer-list';

        item.sub_items.forEach((sub, sIdx) => {
          const subLi = document.createElement('li');
          subLi.className = 'sub-answer-item';

          const subNum = document.createElement('span');
          subNum.className = 'sub-answer-num';
          subNum.textContent = sub.number || `${idx + 1}.${sIdx + 1}.`;

          const subText = document.createElement('span');
          subText.className = 'answer-text';
          subText.appendChild(buildHighlightedFragment(sub.text));

          subLi.appendChild(subNum);
          subLi.appendChild(subText);
          subOl.appendChild(subLi);
        });

        li.appendChild(subOl);
      }

      listFrag.appendChild(li);
    });

    dom.backAnswerList.classList.remove('answer-list--compact', 'answer-list--spacious');
    if (totalVisualLines >= 10) {
      dom.backAnswerList.classList.add('answer-list--compact');
    } else if (totalVisualLines <= 4) {
      dom.backAnswerList.classList.add('answer-list--spacious');
    }

    dom.backAnswerList.replaceChildren(listFrag);
    dom.backScrollArea.scrollTop = 0;
  }

  function renderAll() {
    renderOverallProgress();
    renderTree();
    renderFilterControls();
    renderDeckProgress();
    renderDeckList();
    renderCard();
  }

  /* =========================================================================
     Study Actions (Selection, Flip, Swipe Commit, Navigation)
     ========================================================================= */

  function selectScope(newScope) {
    state.selectionMode = 'scope';
    state.scope = {
      group: newScope.group || 'all',
      section: newScope.section || 'all',
      tooth: newScope.tooth || 'all',
      surface: newScope.surface || 'all',
    };
    state.shuffledOrderIds = [];
    syncPendingFromActive();
    savePersistedState();
    rebuildDeck({ reshuffle: state.shuffled });
  }

  function applyMultiSelectionFromSidebar() {
    if (state.pendingCheckedIds.size === 0) {
      showToast('Vui lòng chọn ít nhất 1 mục');
      return;
    }
    state.selectionMode = 'multi';
    state.activeMultiIds = new Set(state.pendingCheckedIds);
    state.statusFilter = 'all';
    state.shuffledOrderIds = [];
    savePersistedState();
    rebuildDeck({ reshuffle: state.shuffled });
    closeSidebar();
    showToast(`Đang học ${state.deck.length} thẻ đã chọn`);
  }

  function studyAllInCurrentSelection() {
    state.statusFilter = 'all';
    state.searchQuery = '';
    dom.searchInput.value = '';
    state.currentIndex = 0;
    state.isFlipped = false;
    state.shuffledOrderIds = [];
    rebuildDeck({ reshuffle: state.shuffled });
    closeTopSheet();
    showToast(`Bắt đầu học ${state.deck.length} thẻ`);
  }

  function flipCard(forceState = null) {
    if (state.deck.length === 0 || state.isAnimatingCard) return;
    state.isFlipped = forceState !== null ? forceState : !state.isFlipped;
    dom.cardFlipper.classList.toggle('is-flipped', state.isFlipped);
    dom.cardFlipper.setAttribute('aria-pressed', String(state.isFlipped));
  }

  function snapToCardIndex(nextIndex) {
    state.currentIndex = nextIndex;
    state.isFlipped = false;
    dom.cardFlipper.classList.add('no-transition');
    renderOverallProgress();
    renderFilterControls();
    renderDeckProgress();
    renderDeckList();
    renderCard();
    void dom.cardFlipper.offsetWidth;
    dom.cardFlipper.classList.remove('no-transition');
  }

  function goToCard(targetIdx) {
    if (state.deck.length === 0 || state.isAnimatingCard) return;
    const clamped = Math.max(0, Math.min(state.deck.length - 1, targetIdx));
    if (clamped === state.currentIndex && !state.isFlipped) return;

    state.isAnimatingCard = true;
    dom.cardScene.classList.add('is-entering');
    setTimeout(() => {
      snapToCardIndex(clamped);
      requestAnimationFrame(() => {
        dom.cardScene.classList.remove('is-entering');
        state.isAnimatingCard = false;
      });
    }, 90);
  }

  // Commit swipe right ("known" = Đã thuộc) or swipe left ("review" = Cần ôn lại)
  function commitCardSwipe(targetStatus, direction) {
    if (state.deck.length === 0 || state.isAnimatingCard) return;
    state.isAnimatingCard = true;

    const card = state.deck[state.currentIndex];
    state.statusMap[card.id] = targetStatus;
    savePersistedState();

    dom.cardScene.classList.remove('is-swiping');
    dom.cardScene.style.transform = '';
    dom.cardScene.classList.add(direction === 'right' ? 'is-exiting-right' : 'is-exiting-left');

    setTimeout(() => {
      const wasLast = state.currentIndex >= state.deck.length - 1;

      resetSwipeVisuals();
      dom.cardScene.classList.add('is-entering');
      dom.cardFlipper.classList.add('no-transition');
      state.isFlipped = false;

      if (state.statusFilter !== 'all') {
        // Card leaves current filtered status list; stay at clamped index
        const prevIdx = state.currentIndex;
        rebuildDeck();
        state.currentIndex = Math.min(prevIdx, Math.max(0, state.deck.length - 1));
        renderDeckProgress();
        renderCard();
      } else {
        const nextIdx = state.deck.length <= 1 ? 0 : wasLast ? 0 : state.currentIndex + 1;
        snapToCardIndex(nextIdx);
        // Update status pill counts cleanly
        const base = getActiveBaseCards();
        const qNorm = normalizeVi(state.searchQuery.trim());
        const searched = qNorm ? base.filter((c) => c.searchBlob.includes(qNorm)) : base;
        let u = 0, r = 0, k = 0;
        for (const c of searched) {
          const s = getCardStatus(c.id);
          if (s === 'known') k++;
          else if (s === 'review') r++;
          else u++;
        }
        dom.countFilterAll.textContent = searched.length;
        dom.countFilterUnseen.textContent = u;
        dom.countFilterReview.textContent = r;
        dom.countFilterKnown.textContent = k;

        if (wasLast && state.deck.length > 1) {
          showToast('Đã hết 1 lượt · Quay lại thẻ 1');
        }
      }

      void dom.cardFlipper.offsetWidth;
      dom.cardFlipper.classList.remove('no-transition');

      requestAnimationFrame(() => {
        dom.cardScene.classList.remove('is-entering');
        state.isAnimatingCard = false;
      });
    }, 220);
  }

  function toggleShuffle() {
    state.shuffled = !state.shuffled;
    state.shuffledOrderIds = [];
    savePersistedState();
    rebuildDeck({ reshuffle: state.shuffled });
    showToast(state.shuffled ? 'Đã xáo trộn thứ tự thẻ' : 'Đã khôi phục thứ tự bài học');
  }

  function toggleTheme() {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    savePersistedState();
    showToast(state.theme === 'dark' ? 'Chế độ Tối dịu mắt' : 'Chế độ Sáng giấy kem');
  }

  function toggleHighlight() {
    state.highlightEnabled = !state.highlightEnabled;
    applyHighlightPref();
    savePersistedState();
  }

  function resetAllProgress() {
    const count = Object.keys(state.statusMap).length;
    if (count === 0) {
      showToast('Chưa có tiến độ nào để đặt lại');
      return;
    }
    const ok = window.confirm(
      `Bạn có chắc muốn xóa toàn bộ trạng thái đã lưu của ${count} thẻ không?`
    );
    if (!ok) return;
    state.statusMap = {};
    savePersistedState();
    rebuildDeck();
    showToast('Đã đặt lại tiến độ học tập');
  }

  /* =========================================================================
     Touch Gesture Engine (iPhone / iPad Safari Friendly, Zero Conflict)
     - Top pull down (45-60px threshold) -> open Topbar/Filters; swipe up / tap outside -> close
     - Left pull right (50-70px threshold, prioritizing 24-56px cushion / upper-left zone) -> open Sidebar; swipe left / tap outside -> close
     - Card swipe left/right directly on card -> "Cần ôn lại" / "Đã thuộc"; light tap -> flip
     ========================================================================= */

  let suppressNextCardClick = false;

  function setupTouchGestures() {
    const TOP_OPEN_THRESHOLD = 50;      // 45-60px range
    const TOP_CLOSE_THRESHOLD = 45;
    const LEFT_OPEN_THRESHOLD = 58;     // 50-70px range
    const LEFT_CLOSE_THRESHOLD = 55;
    const CARD_SWIPE_THRESHOLD = 72;

    let gesture = null;

    document.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length !== 1) {
          gesture = null;
          return;
        }
        const t = e.touches[0];
        const target = e.target;
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const cardRect = dom.cardScene.hidden ? null : dom.cardScene.getBoundingClientRect();

        // Case A: Top sheet is currently open -> allow swipe up to close
        if (state.isTopOpen) {
          const inTopSheet = Boolean(target.closest('#top-sheet'));
          const inGrabber = Boolean(target.closest('#top-sheet-grabber'));
          gesture = {
            kind: 'top-close-candidate',
            startX: t.clientX,
            startY: t.clientY,
            lastX: t.clientX,
            lastY: t.clientY,
            inTopSheet,
            inGrabber,
            engaged: false,
          };
          return;
        }

        // Case B: Left sidebar is currently open -> allow swipe left to close
        if (state.isSidebarOpen) {
          const inSidebar = Boolean(target.closest('#sidebar'));
          gesture = {
            kind: 'left-close-candidate',
            startX: t.clientX,
            startY: t.clientY,
            lastX: t.clientX,
            lastY: t.clientY,
            inSidebar,
            engaged: false,
          };
          return;
        }

        // Case C: Main study screen (both panels closed)
        const onTopHandle = Boolean(target.closest('#top-edge-handle'));
        const onLeftHandle = Boolean(target.closest('#left-edge-handle'));
        const onCard = Boolean(target.closest('#card-scene')) && !onLeftHandle && !onTopHandle;
        const inBackScroll = Boolean(target.closest('#back-scroll-area')) && state.isFlipped;

        // Top pull-down zone: top ~95px or anywhere above the card top + slight margin
        const topZoneLimit = cardRect ? Math.max(92, cardRect.top + 26) : 110;
        const canTopPull = onTopHandle || t.clientY <= topZoneLimit;

        // Left pull-right zone (avoids iOS 0-20px edge while separating cleanly from card swipes):
        // 1) Directly on left edge handle
        // 2) Anywhere outside the card on the left / upper half (generous cushion on iPad/landscape)
        // 3) On narrow phones, the upper-left cushion strip (x in 16..58px, upper band y <= top+38% or above card)
        const inUpperHalf = t.clientY <= vh * 0.52;
        const inCushionX = t.clientX >= 16 && t.clientX <= 60;
        const inLeftMarginOutsideCard = !onCard && (t.clientX <= Math.max(76, cardRect ? cardRect.left + 12 : 76) || inUpperHalf);
        const inPhoneUpperLeftHandleZone = onCard && t.clientX <= 42 && t.clientY <= (cardRect ? cardRect.top + cardRect.height * 0.36 : vh * 0.42);
        const canLeftPull =
          onLeftHandle ||
          inLeftMarginOutsideCard ||
          (inCushionX && (!onCard || t.clientY <= topZoneLimit + 18)) ||
          inPhoneUpperLeftHandleZone;

        gesture = {
          kind: 'study-undecided',
          startX: t.clientX,
          startY: t.clientY,
          lastX: t.clientX,
          lastY: t.clientY,
          startTime: Date.now(),
          canTopPull,
          canLeftPull,
          onCard,
          inBackScroll,
          backScrollStartTop: inBackScroll ? dom.backScrollArea.scrollTop : 0,
        };
      },
      { passive: true }
    );

    document.addEventListener(
      'touchmove',
      (e) => {
        if (!gesture || e.touches.length !== 1) return;
        const t = e.touches[0];
        const dx = t.clientX - gesture.startX;
        const dy = t.clientY - gesture.startY;
        gesture.lastX = t.clientX;
        gesture.lastY = t.clientY;

        // 1. Closing open Top Sheet by swiping up
        if (gesture.kind === 'top-close-candidate') {
          if (!gesture.engaged) {
            const innerAtBottomOrGrabber =
              gesture.inGrabber ||
              !gesture.inTopSheet ||
              dom.topSheetInner.scrollTop + dom.topSheetInner.clientHeight >=
                dom.topSheetInner.scrollHeight - 2;
            if (dy < -12 && Math.abs(dy) > Math.abs(dx) * 1.25 && innerAtBottomOrGrabber) {
              gesture.engaged = true;
              dom.topSheet.classList.add('is-dragging');
            }
          }
          if (gesture.engaged) {
            e.preventDefault();
            const offset = Math.min(0, dy);
            dom.topSheet.style.transform = `translateY(${offset}px)`;
          }
          return;
        }

        // 2. Closing open Left Sidebar by swiping left
        if (gesture.kind === 'left-close-candidate') {
          if (!gesture.engaged) {
            if (dx < -14 && Math.abs(dx) > Math.abs(dy) * 1.25) {
              gesture.engaged = true;
              dom.sidebar.classList.add('is-dragging');
            }
          }
          if (gesture.engaged) {
            e.preventDefault();
            const offset = Math.min(0, dx);
            dom.sidebar.style.transform = `translateX(${offset}px)`;
          }
          return;
        }

        // 3. Decide intent on main study screen once finger moves > 10px
        if (gesture.kind === 'study-undecided') {
          const absX = Math.abs(dx);
          const absY = Math.abs(dy);
          if (absX < 10 && absY < 10) return;

          // Vertical pull down from top zone -> open Topbar/Filters
          if (dy > 10 && absY > absX * 1.25 && gesture.canTopPull && !(gesture.inBackScroll && gesture.backScrollStartTop > 0)) {
            gesture.kind = 'top-pull';
            dom.topEdgeHandle.classList.add('is-pulling');
          }
          // Horizontal pull right from left safe zone -> open Sidebar
          else if (dx > 12 && absX > absY * 1.3 && gesture.canLeftPull) {
            gesture.kind = 'left-pull';
            dom.leftEdgeHandle.classList.add('is-pulling');
          }
          // Horizontal swipe directly on Card -> Đã thuộc (right) / Cần ôn lại (left)
          else if (absX > 12 && absX > absY * 1.25 && gesture.onCard && !state.isAnimatingCard && state.deck.length > 0) {
            gesture.kind = 'card-swipe';
            dom.cardScene.classList.add('is-swiping');
          }
          // Vertical scroll on back face or idle motion -> let native scrolling happen
          else {
            gesture.kind = 'native-scroll';
            return;
          }
        }

        // Active Top Pull-Down visual feedback (and prevent Safari pull-to-refresh!)
        if (gesture.kind === 'top-pull') {
          e.preventDefault();
          const clamped = Math.max(0, Math.min(dy, 110));
          dom.topSheet.classList.add('is-dragging');
          dom.topSheet.style.transform = `translateY(calc(-100% + ${clamped}px))`;
          return;
        }

        // Active Left Pull-Right visual feedback
        if (gesture.kind === 'left-pull') {
          e.preventDefault();
          const clamped = Math.max(0, Math.min(dx, 140));
          dom.sidebar.classList.add('is-dragging');
          dom.sidebar.style.transform = `translateX(calc(-100% + ${clamped}px))`;
          return;
        }

        // Active Card Swipe Left ("Cần ôn lại") / Right ("Đã thuộc")
        if (gesture.kind === 'card-swipe') {
          e.preventDefault();
          const dampenedX = dx * 0.92;
          const rot = Math.max(-12, Math.min(12, dampenedX * 0.042));
          dom.cardScene.style.transform = `translateX(${dampenedX}px) rotate(${rot}deg)`;

          const ratio = Math.min(1, Math.abs(dx) / CARD_SWIPE_THRESHOLD);
          if (dx > 16) {
            dom.swipeStampKnown.style.opacity = String(ratio);
            dom.swipeStampKnown.style.transform = `scale(${0.9 + ratio * 0.12})`;
            dom.swipeStampReview.style.opacity = '0';
          } else if (dx < -16) {
            dom.swipeStampReview.style.opacity = String(ratio);
            dom.swipeStampReview.style.transform = `scale(${0.9 + ratio * 0.12})`;
            dom.swipeStampKnown.style.opacity = '0';
          } else {
            dom.swipeStampKnown.style.opacity = '0';
            dom.swipeStampReview.style.opacity = '0';
          }
        }
      },
      { passive: false }
    );

    const finishGesture = () => {
      if (!gesture) return;
      const g = gesture;
      gesture = null;

      const dx = g.lastX - g.startX;
      const dy = g.lastY - g.startY;

      dom.topEdgeHandle.classList.remove('is-pulling');
      dom.leftEdgeHandle.classList.remove('is-pulling');

      if (g.kind === 'top-close-candidate') {
        if (g.engaged) {
          dom.topSheet.classList.remove('is-dragging');
          if (dy <= -TOP_CLOSE_THRESHOLD) closeTopSheet();
          else dom.topSheet.style.transform = '';
        }
        return;
      }

      if (g.kind === 'left-close-candidate') {
        if (g.engaged) {
          dom.sidebar.classList.remove('is-dragging');
          if (dx <= -LEFT_CLOSE_THRESHOLD) closeSidebar();
          else dom.sidebar.style.transform = '';
        }
        return;
      }

      if (g.kind === 'top-pull') {
        suppressNextCardClick = true;
        setTimeout(() => { suppressNextCardClick = false; }, 260);
        dom.topSheet.classList.remove('is-dragging');
        if (dy >= TOP_OPEN_THRESHOLD) openTopSheet();
        else dom.topSheet.style.transform = '';
        return;
      }

      if (g.kind === 'left-pull') {
        suppressNextCardClick = true;
        setTimeout(() => { suppressNextCardClick = false; }, 260);
        dom.sidebar.classList.remove('is-dragging');
        if (dx >= LEFT_OPEN_THRESHOLD) openSidebar();
        else dom.sidebar.style.transform = '';
        return;
      }

      if (g.kind === 'card-swipe') {
        suppressNextCardClick = true;
        setTimeout(() => { suppressNextCardClick = false; }, 260);

        if (dx >= CARD_SWIPE_THRESHOLD) {
          commitCardSwipe('known', 'right');
        } else if (dx <= -CARD_SWIPE_THRESHOLD) {
          commitCardSwipe('review', 'left');
        } else {
          // Spring back smoothly
          resetSwipeVisuals();
        }
      }
    };

    document.addEventListener('touchend', finishGesture, { passive: true });
    document.addEventListener('touchcancel', finishGesture, { passive: true });
  }

  /* =========================================================================
     Event Binding (Handles, Overlays, Filters, Multi-Select, Keyboard)
     ========================================================================= */

  function bindEvents() {
    // Subtle Edge Handles (also tappable/clickable for PC & quick touch access)
    dom.topEdgeHandle.addEventListener('click', () => {
      if (state.isTopOpen) closeTopSheet();
      else openTopSheet();
    });

    dom.leftEdgeHandle.addEventListener('click', () => {
      if (state.isSidebarOpen) closeSidebar();
      else openSidebar();
    });

    // Top Sheet Controls & Dismiss
    dom.topbarBackdrop.addEventListener('click', closeTopSheet);
    dom.btnCloseTopbar.addEventListener('click', closeTopSheet);
    dom.topSheetGrabber.addEventListener('click', closeTopSheet);
    dom.btnOpenSidebarFromTop.addEventListener('click', openSidebar);

    // Sidebar Controls & Dismiss
    dom.sidebarBackdrop.addEventListener('click', closeSidebar);
    dom.btnCloseSidebar.addEventListener('click', closeSidebar);

    // Theme, Highlight, Shuffle, Deck List, Reset
    dom.btnToggleTheme.addEventListener('click', toggleTheme);
    dom.btnToggleHighlight.addEventListener('click', toggleHighlight);
    dom.btnShuffle.addEventListener('click', toggleShuffle);
    dom.btnResetProgress.addEventListener('click', resetAllProgress);

    dom.btnDeckList.addEventListener('click', () => {
      const willOpen = dom.deckListPanel.hidden;
      dom.deckListPanel.hidden = !willOpen;
      dom.btnDeckList.setAttribute('aria-expanded', String(willOpen));
      if (willOpen) renderDeckList();
    });

    // Sidebar Search (filters tree and active search)
    let searchTimer = null;
    dom.searchInput.addEventListener('input', (e) => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.searchQuery = e.target.value;
        renderTree();
        rebuildDeck();
      }, 150);
    });

    // Sidebar Bulk Select All / Uncheck All
    dom.btnCheckAll.addEventListener('click', () => {
      state.pendingCheckedIds = new Set(state.cards.map((c) => c.id));
      renderTree();
    });

    dom.btnUncheckAll.addEventListener('click', () => {
      state.pendingCheckedIds.clear();
      renderTree();
    });

    // Sidebar Multi-Group Apply CTA
    dom.btnStudySelectedSidebar.addEventListener('click', applyMultiSelectionFromSidebar);

    // Top Sheet Cascading Filters
    dom.filterGroup.addEventListener('change', (e) => {
      selectScope({ group: e.target.value, section: 'all', tooth: 'all', surface: 'all' });
    });

    dom.filterSection.addEventListener('change', (e) => {
      selectScope({
        group: state.selectionMode === 'scope' ? state.scope.group : 'all',
        section: e.target.value,
        tooth: 'all',
        surface: 'all',
      });
    });

    dom.filterTooth.addEventListener('change', (e) => {
      selectScope({
        group: state.selectionMode === 'scope' ? state.scope.group : 'all',
        section: state.selectionMode === 'scope' ? state.scope.section : 'all',
        tooth: e.target.value,
        surface: 'all',
      });
    });

    dom.filterSurface.addEventListener('change', (e) => {
      selectScope({
        group: state.selectionMode === 'scope' ? state.scope.group : 'all',
        section: state.selectionMode === 'scope' ? state.scope.section : 'all',
        tooth: state.selectionMode === 'scope' ? state.scope.tooth : 'all',
        surface: e.target.value,
      });
    });

    for (const pill of dom.statusPills) {
      pill.addEventListener('click', () => {
        state.statusFilter = pill.dataset.statusFilter;
        rebuildDeck();
      });
    }

    dom.btnStudySelected.addEventListener('click', studyAllInCurrentSelection);
    dom.btnEmptyShowAll.addEventListener('click', studyAllInCurrentSelection);

    // Light Tap / Click on Card to Flip
    dom.cardFlipper.addEventListener('click', () => {
      if (suppressNextCardClick) return;
      const sel = window.getSelection ? window.getSelection().toString() : '';
      if (sel && sel.length > 0) return;
      flipCard();
    });

    // Tapping outside the card on the study stage when topbar/sidebar is open is handled by backdrops,
    // and keyboard support remains intact for PC users
    document.addEventListener('keydown', (e) => {
      const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'Escape') {
        if (state.isTopOpen) closeTopSheet();
        if (state.isSidebarOpen) closeSidebar();
        return;
      }

      if (state.isTopOpen || state.isSidebarOpen) return;

      if (e.code === 'Space' || e.key === ' ' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        flipCard();
      } else if (e.key === 'Enter' && e.target === dom.cardFlipper) {
        e.preventDefault();
        flipCard();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToCard(state.currentIndex - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goToCard(state.currentIndex + 1);
      } else if (e.key === '1' || e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        commitCardSwipe('known', 'right');
      } else if (e.key === '2' || e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        commitCardSwipe('review', 'left');
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        toggleShuffle();
      } else if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        openTopSheet();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        openSidebar();
      }
    });

    setupTouchGestures();
  }

  /* =========================================================================
     Bootstrap (Offline-First via data.js, fetch fallback to manifest.json)
     ========================================================================= */

  async function init() {
    loadPersistedState();
    applyTheme();
    applyHighlightPref();
    updateHandlesVisibility();
    bindEvents();

    let manifest = window.GPR_MANIFEST || null;

    if (!manifest) {
      try {
        const res = await fetch('./manifest.json');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        manifest = await res.json();
      } catch (_err) {
        dom.emptyState.hidden = false;
        dom.cardScene.hidden = true;
        dom.emptyTitle.textContent = 'Không thể tải dữ liệu thẻ';
        dom.emptyDesc.textContent =
          'Vui lòng đảm bảo file data.js hoặc manifest.json nằm cùng thư mục với index.html.';
        return;
      }
    }

    buildHierarchyIndex(manifest);
    rebuildDeck({ reshuffle: state.shuffled });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
