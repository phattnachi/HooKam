const DEBOUNCE_MS = 400;
const STARRED_STORAGE_KEY = "hookam_starred_sentences_v1";
const HISTORY_STORAGE_KEY = "hookam_history_sentences_v1";
const THEME_STORAGE_KEY = "hookam_theme";
const API_KEY_STORAGE_KEY = "hookam_gemini_api_key";
const SPEECH_RATE_STORAGE_KEY = "hookam_speech_rate";
const MAX_HISTORY_ITEMS = 30;

const SAMPLE_KM_TO_TH = {
  "ทั่วไป (ล้านนา)": "วันนี้เปิ้นไค่ไปแอ่วกาด กิ๋นข้าวซอยลำแต๊ๆ เจ้า",
  "เชียงใหม่": "จะอี้ก่ได้ ขะเจ้าบ่จ่างยะก๋านอันนี้ ต๋ามสบายเน้อ",
  "เชียงราย": "เมื่อเจ๊าตั๋วกิ๋นข้าวงายละกา วันพูกเฮาจะปิ๊กบ้านตางใด",
  "ลำปาง": "ผ่อลอ กาดกองต้าคนนักขนาด เตียวจนอิด กั๊ดต๊องปอละ",
  "แพร่": "บ่จ้ายจะไดเน้อ บ่าหนัดตี้กาดน้ำทองวันนี้ถูกขนาด กิ๋นขนมจีนน้ำย้อยตวย",
  "น่าน": "กาดเจ๊ามีบ่าแขว่นกับบ่าเต้าปะล้ำปะเหลือ อู้ม่วนจ๊าดม่วนเน้อ",
};

const SAMPLE_TH_TO_KM = {
  "ทั่วไป (ล้านนา)": "วันนี้ฉันอยากไปเที่ยวตลาด กินข้าวซอยอร่อยมาก ค่ะ",
  "เชียงใหม่": "อย่างนี้ก็ได้ ดิฉันทำไม่เป็น ตามสบายนะ",
  "เชียงราย": "ตอนเช้าเธอกินข้าวเช้าแล้วหรือยัง พรุ่งนี้เราจะกลับบ้าน",
  "ลำปาง": "ลองดู ตลาดกองต้าคนเยอะมาก เดินจนเหนื่อย พอแล้ว",
  "แพร่": "ไม่ใช่แบบนี้ สับปะรดที่ตลาดวันนี้ราคาถูกมาก",
  "น่าน": "ตลาดเช้ามีแตงโมกับขนุนมากมายเหลือเกิน สนุกมากนะ",
};

const EXAMPLE_SENTENCES = [
  { km: "เปิ้นกึ๊ดเติงหาตั๋วขนาดเน้อ", th: "ฉันคิดถึงเธอมากนะ", province: "ทั่วไป (ล้านนา)" },
  { km: "วันนี้ไปแอ่วกาด กิ๋นข้าวซอยลำแต๊ๆ เจ้า", th: "วันนี้ไปเที่ยวตลาด กินข้าวซอยอร่อยจริงๆ ค่ะ", province: "ทั่วไป (ล้านนา)" },
  { km: "สุมาเต๊อะ อู้เล่นบ่ดาย บ่ต้องโขดเน้อ", th: "ขอโทษนะ พูดเล่นเฉยๆ ไม่ต้องโกรธนะ", province: "ทั่วไป (ล้านนา)" },
  { km: "จะอี้ก่ได้ ขะเจ้าบ่จ่างยะก๋านอันนี้ ต๋ามสบายเน้อ", th: "อย่างนี้ก็ได้ ดิฉันทำไม่เป็น ตามสบายนะ", province: "เชียงใหม่" },
  { km: "เมื่อเจ๊าตั๋วกิ๋นข้าวงายละกา วันพูกเฮาจะปิ๊กบ้าน", th: "ตอนเช้าเธอกินข้าวเช้าแล้วหรือยัง พรุ่งนี้เราจะกลับบ้าน", province: "เชียงราย" },
  { km: "ผ่อลอ กาดกองต้าคนนักขนาด เตียวจนอิด กั๊ดต๊องปอละ", th: "ลองดู ตลาดกองต้าคนเยอะมาก เดินจนเหนื่อย อิ่มแน่นท้องพอแล้ว", province: "ลำปาง" },
  { km: "บ่จ้ายจะไดเน้อ บ่าหนัดตี้กาดน้ำทองวันนี้ถูกขนาด", th: "ไม่ใช่อย่างไรนะ สับปะรดที่ตลาดน้ำทองวันนี้ถูกมาก", province: "แพร่" },
  { km: "กาดเจ๊ามีบ่าแขว่นกับบ่าเต้าปะล้ำปะเหลือ อู้ม่วนจ๊าดม่วน", th: "ตลาดเช้ามีมะแขว่นกับแตงโมมากมายเหลือเกิน พูดเพราะสนุกมาก", province: "น่าน" },
];

const state = {
  provinces: Object.keys(SAMPLE_KM_TO_TH),
  selectedProvince: "ทั่วไป (ล้านนา)",
  direction: "km_to_th",
  useAi: true,
  vocabCount: 0,
  geminiReady: false,
  geminiModel: "gemini-3.8-flash",
  userApiKey: (localStorage.getItem(API_KEY_STORAGE_KEY) || "").trim(),
  speechRate: parseFloat(localStorage.getItem(SPEECH_RATE_STORAGE_KEY) || "1.0") || 1.0,
  debounceTimer: null,
  suggestTimer: null,
  abortController: null,
  currentData: null, // full TranslateResponse
  showAllAlt: false,
  dictPanelOpen: false,
  dictPanelDismissed: false,
  activeDictTab: "definitions", // "definitions" | "examples" | "translations"
  starred: loadFromStorage(STARRED_STORAGE_KEY),
  history: loadFromStorage(HISTORY_STORAGE_KEY),
  activeDrawer: null, // "history" | "starred" | "menu" | null
};

const els = {
  headerInner: document.getElementById("headerInner"),
  mainLayout: document.getElementById("mainLayout"),
  workspaceGrid: document.getElementById("workspaceGrid"),
  btnThemeToggle: document.getElementById("btnThemeToggle"),
  btnOpenMenu: document.getElementById("btnOpenMenu"),
  statusText: document.getElementById("statusText"),
  provinceSelect: document.getElementById("provinceSelect"),
  provinceSelectBox: document.getElementById("provinceSelectBox"),
  provinceWrapLeft: document.getElementById("provinceWrapLeft"),
  provinceWrapRight: document.getElementById("provinceWrapRight"),
  sourceLangBadge: document.getElementById("sourceLangBadge"),
  targetLangBadge: document.getElementById("targetLangBadge"),
  btnSwapLang: document.getElementById("btnSwapLang"),
  inputText: document.getElementById("inputText"),
  btnClearTop: document.getElementById("btnClearTop"),
  suggestDropdown: document.getElementById("suggestDropdown"),
  charCount: document.getElementById("charCount"),
  btnClear: document.getElementById("btnClear"),
  btnSample: document.getElementById("btnSample"),
  btnMic: document.getElementById("btnMic"),
  modeSelect: document.getElementById("modeSelect"),
  btnSpeakOutput: document.getElementById("btnSpeakOutput"),
  btnCopy: document.getElementById("btnCopy"),
  btnStarSentence: document.getElementById("btnStarSentence"),
  starSentenceIcon: document.getElementById("starSentenceIcon"),
  liveStatus: document.getElementById("liveStatus"),
  outputText: document.getElementById("outputText"),
  quickChipsRow: document.getElementById("quickChipsRow"),
  modeBadge: document.getElementById("modeBadge"),
  metaStats: document.getElementById("metaStats"),
  btnOpenDictPanel: document.getElementById("btnOpenDictPanel"),
  baselineBox: document.getElementById("baselineBox"),
  baselineText: document.getElementById("baselineText"),
  aiNotice: document.getElementById("aiNotice"),
  // Alternatives
  alternativesBox: document.getElementById("alternativesBox"),
  alternativesList: document.getElementById("alternativesList"),
  btnExpandAlt: document.getElementById("btnExpandAlt"),
  // Right Side Dictionary Panel
  dictSidePanel: document.getElementById("dictSidePanel"),
  dictPanelContent: document.getElementById("dictPanelContent"),
  btnCloseDictPanel: document.getElementById("btnCloseDictPanel"),
  // Bottom circular buttons & drawer
  btnOpenHistory: document.getElementById("btnOpenHistory"),
  btnOpenConversation: document.getElementById("btnOpenConversation"),
  btnOpenStarred: document.getElementById("btnOpenStarred"),
  // Conversation Mode
  convModal: document.getElementById("convModal"),
  btnCloseConv: document.getElementById("btnCloseConv"),
  btnConvSideBySide: document.getElementById("btnConvSideBySide"),
  btnConvFaceToFace: document.getElementById("btnConvFaceToFace"),
  btnConvAutoSpeak: document.getElementById("btnConvAutoSpeak"),
  btnConvClear: document.getElementById("btnConvClear"),
  convSideBySideView: document.getElementById("convSideBySideView"),
  convFaceToFaceView: document.getElementById("convFaceToFaceView"),
  convBottomBar: document.getElementById("convBottomBar"),
  convMessages: document.getElementById("convMessages"),
  convTypeForm: document.getElementById("convTypeForm"),
  convTypeSide: document.getElementById("convTypeSide"),
  convTypeInput: document.getElementById("convTypeInput"),
  btnConvMicKm: document.getElementById("btnConvMicKm"),
  btnConvMicTh: document.getElementById("btnConvMicTh"),
  convMicKmLabel: document.getElementById("convMicKmLabel"),
  convMicThLabel: document.getElementById("convMicThLabel"),
  btnF2fMicKm: document.getElementById("btnF2fMicKm"),
  btnF2fMicTh: document.getElementById("btnF2fMicTh"),
  f2fProvLabel: document.getElementById("f2fProvLabel"),
  f2fTopContent: document.getElementById("f2fTopContent"),
  f2fBottomContent: document.getElementById("f2fBottomContent"),
  historyCountBadge: document.getElementById("historyCountBadge"),
  starredCountBadge: document.getElementById("starredCountBadge"),
  drawerBackdrop: document.getElementById("drawerBackdrop"),
  drawerPanel: document.getElementById("drawerPanel"),
  drawerTitle: document.getElementById("drawerTitle"),
  drawerCount: document.getElementById("drawerCount"),
  btnClearDrawer: document.getElementById("btnClearDrawer"),
  btnCloseDrawer: document.getElementById("btnCloseDrawer"),
  drawerEmpty: document.getElementById("drawerEmpty"),
  drawerEmptyIcon: document.getElementById("drawerEmptyIcon"),
  drawerEmptyTitle: document.getElementById("drawerEmptyTitle"),
  drawerEmptyDesc: document.getElementById("drawerEmptyDesc"),
  drawerList: document.getElementById("drawerList"),
};

function loadFromStorage(key) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveToStorage(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // ignore
  }
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function shortProv(prov) {
  return prov === "ทั่วไป (ล้านนา)" ? "ทั่วไป" : (prov || "ทั่วไป");
}

function splitMeanings(str) {
  return String(str || "")
    .split("/")
    .map((s) => s.replace(/\s*\([^)]*\)/g, "").trim())
    .filter(Boolean);
}

function toggleTheme() {
  const isDark = document.documentElement.classList.toggle("dark");
  localStorage.setItem(THEME_STORAGE_KEY, isDark ? "dark" : "light");
  if (state.activeDrawer === "menu") {
    renderDrawerContent();
  }
}

function sentenceKey(item) {
  return `${item.direction}::${item.province}::${item.original_text}`;
}

function isSentenceStarred(item) {
  if (!item || !item.original_text) return false;
  const key = sentenceKey(item);
  return state.starred.some((s) => sentenceKey(s) === key);
}

function updateBottomBadges() {
  if (state.history.length > 0) {
    els.historyCountBadge.textContent = String(state.history.length);
    els.historyCountBadge.classList.remove("hidden");
  } else {
    els.historyCountBadge.classList.add("hidden");
  }

  if (state.starred.length > 0) {
    els.starredCountBadge.textContent = String(state.starred.length);
    els.starredCountBadge.classList.remove("hidden");
  } else {
    els.starredCountBadge.classList.add("hidden");
  }
}

function recordHistory(item) {
  if (!item || !item.original_text || !item.translated_text) return;
  const key = sentenceKey(item);
  state.history = state.history.filter((h) => sentenceKey(h) !== key);
  state.history.unshift({
    original_text: item.original_text,
    translated_text: item.translated_text,
    province: item.province,
    direction: item.direction,
  });
  if (state.history.length > MAX_HISTORY_ITEMS) {
    state.history = state.history.slice(0, MAX_HISTORY_ITEMS);
  }
  saveToStorage(HISTORY_STORAGE_KEY, state.history);
  updateBottomBadges();
  if (state.activeDrawer === "history") {
    renderDrawerContent();
  }
}

function toggleStarItem(item) {
  if (!item || !item.original_text || !item.translated_text) return;
  const key = sentenceKey(item);
  const idx = state.starred.findIndex((s) => sentenceKey(s) === key);
  if (idx >= 0) {
    state.starred.splice(idx, 1);
  } else {
    state.starred.unshift({
      original_text: item.original_text,
      translated_text: item.translated_text,
      province: item.province,
      direction: item.direction,
    });
  }
  saveToStorage(STARRED_STORAGE_KEY, state.starred);
  updateBottomBadges();
  updateStarButtonUI();
  if (state.activeDrawer === "history" || state.activeDrawer === "starred") {
    renderDrawerContent();
  }
}

function updateStarButtonUI() {
  const curr = state.currentData;
  if (!curr || !curr.original_text || !curr.translated_text) {
    els.btnStarSentence.disabled = true;
    els.btnSpeakOutput.disabled = true;
    els.starSentenceIcon.textContent = "☆";
    els.btnStarSentence.className =
      "w-9 h-9 rounded-lg flex items-center justify-center text-lg text-zinc-300 dark:text-zinc-600 disabled:opacity-30 disabled:cursor-not-allowed transition";
    return;
  }

  els.btnStarSentence.disabled = false;
  els.btnSpeakOutput.disabled = !("speechSynthesis" in window);
  const starred = isSentenceStarred(curr);
  els.starSentenceIcon.textContent = starred ? "★" : "☆";
  els.btnStarSentence.title = starred ? "เอาดาวออก" : "ติดดาวประโยคนี้";
  els.btnStarSentence.className = starred
    ? "w-9 h-9 rounded-lg flex items-center justify-center text-lg text-amber-500 hover:bg-white dark:hover:bg-zinc-800 transition"
    : "w-9 h-9 rounded-lg flex items-center justify-center text-lg text-zinc-400 hover:bg-white dark:hover:bg-zinc-800 hover:text-amber-500 transition";
}

function setDictPanelOpen(open) {
  state.dictPanelOpen = open;
  if (open && state.currentData) {
    els.dictSidePanel.classList.remove("hidden");
    els.mainLayout.classList.remove("max-w-5xl");
    els.mainLayout.classList.add("max-w-7xl");
    els.headerInner.classList.remove("max-w-5xl");
    els.headerInner.classList.add("max-w-7xl");
    els.workspaceGrid.className = "grid grid-cols-1 xl:grid-cols-[1fr_370px] gap-6 items-start";
    renderDictPanel();
  } else {
    els.dictSidePanel.classList.add("hidden");
    els.mainLayout.classList.remove("max-w-7xl");
    els.mainLayout.classList.add("max-w-5xl");
    els.headerInner.classList.remove("max-w-7xl");
    els.headerInner.classList.add("max-w-5xl");
    els.workspaceGrid.className = "grid grid-cols-1 gap-6 items-start";
  }
}

function updateDictTabsUI() {
  document.querySelectorAll(".dict-tab").forEach((btn) => {
    const active = btn.dataset.dictTab === state.activeDictTab;
    btn.className = active
      ? "dict-tab px-3 py-1.5 rounded-lg font-medium text-lanna-700 dark:text-emerald-400 bg-lanna-50 dark:bg-emerald-950/60 transition"
      : "dict-tab px-3 py-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition";
  });
}

function renderDictPanel() {
  const data = state.currentData;
  if (!data) return;
  updateDictTabsUI();

  const matched = (data.breakdown || []).filter((b) => b.matched);
  const alts = data.alternatives || [];

  if (state.activeDictTab === "definitions") {
    if (matched.length === 0) {
      els.dictPanelContent.innerHTML = `
        <p class="text-zinc-400 dark:text-zinc-500 text-center py-10">ไม่พบคำนิยามเฉพาะในพจนานุกรมท้องถิ่นสำหรับข้อความนี้</p>
      `;
      return;
    }

    // Group matched words by category (Google Translate style)
    const grouped = {};
    const seenKeys = new Set();
    matched.forEach((m) => {
      const k = `${m.kam_mueang || m.token}::${m.province}`;
      if (seenKeys.has(k)) return;
      seenKeys.add(k);
      const cat = m.category || "ทั่วไป";
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(m);
    });

    const groupsHtml = Object.entries(grouped)
      .map(([cat, items]) => {
        const listHtml = items
          .map(
            (item, i) => `
          <div class="flex items-start gap-3">
            <span class="w-6 h-6 rounded-full border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-500 dark:text-zinc-400 flex items-center justify-center shrink-0 mt-0.5">${i + 1}</span>
            <div class="space-y-1 min-w-0">
              <div class="flex flex-wrap items-baseline gap-2">
                <span class="text-base font-medium text-zinc-900 dark:text-zinc-100">${escapeHtml(item.kam_mueang || item.token)}</span>
                <span class="text-xs text-zinc-400 dark:text-zinc-500">${escapeHtml(item.pronunciation || "")}</span>
                <span class="text-[11px] px-2 py-0.5 rounded-full bg-lanna-50 dark:bg-emerald-950/60 text-lanna-700 dark:text-emerald-300">${escapeHtml(shortProv(item.province))}</span>
              </div>
              <p class="text-sm text-zinc-600 dark:text-zinc-300">${escapeHtml(item.central_thai || "-")}</p>
            </div>
          </div>`
          )
          .join("");

        return `<div class="space-y-3">
          <h3 class="text-sm font-medium text-lanna-700 dark:text-emerald-400">${escapeHtml(cat)}</h3>
          <div class="space-y-3.5">${listHtml}</div>
        </div>`;
      })
      .join('<hr class="border-zinc-100 dark:border-zinc-800" />');

    els.dictPanelContent.innerHTML = `
      <p class="text-xs text-zinc-400 dark:text-zinc-500">คำจำกัดความของ <strong class="text-zinc-700 dark:text-zinc-200 font-medium">${escapeHtml(data.original_text)}</strong></p>
      <div class="space-y-5">${groupsHtml}</div>
    `;
    return;
  }

  if (state.activeDictTab === "examples") {
    const matchedWords = matched.map((m) => m.kam_mueang || m.token).filter(Boolean);
    const relevant = EXAMPLE_SENTENCES.filter(
      (ex) =>
        ex.province === data.province ||
        matchedWords.some((w) => ex.km.includes(w))
    );
    const list = relevant.length > 0 ? relevant : EXAMPLE_SENTENCES.slice(0, 4);

    els.dictPanelContent.innerHTML = `
      <p class="text-xs text-zinc-400 dark:text-zinc-500">ตัวอย่างประโยคในบริบทจริง</p>
      <div class="space-y-4">
        ${list
          .map(
            (ex) => `
          <div class="flex items-start gap-3">
            <span class="text-2xl leading-none text-zinc-300 dark:text-zinc-600 select-none">”</span>
            <div class="space-y-1 flex-1 min-w-0">
              <p class="text-base text-zinc-900 dark:text-zinc-100 leading-relaxed">${escapeHtml(ex.km)}</p>
              <p class="text-sm text-zinc-500 dark:text-zinc-400">${escapeHtml(ex.th)}</p>
              <span class="inline-block text-[11px] text-lanna-700/80 dark:text-emerald-400/80">${escapeHtml(shortProv(ex.province))}</span>
            </div>
          </div>`
          )
          .join('<hr class="border-zinc-100 dark:border-zinc-800" />')}
      </div>
    `;
    return;
  }

  // Tab 3: การแปล (Word-by-word breakdown + regional alternatives)
  const isKmToTh = data.direction === "km_to_th";
  const breakdownRows = (data.breakdown || [])
    .map((item) => {
      if (item.matched) {
        const targetCol = isKmToTh ? item.central_thai : item.kam_mueang;
        return `<div class="py-2.5 flex items-start justify-between gap-3">
          <div class="min-w-0">
            <div class="flex items-baseline gap-2">
              <span class="font-medium ${isKmToTh ? "text-lanna-800 dark:text-emerald-400" : "text-zinc-900 dark:text-zinc-100"}">${escapeHtml(item.token)}</span>
              <span class="text-xs text-zinc-400">${escapeHtml(item.pronunciation || "")}</span>
            </div>
            <p class="text-sm ${isKmToTh ? "text-zinc-600 dark:text-zinc-300" : "font-medium text-lanna-800 dark:text-emerald-400"}">${escapeHtml(targetCol || "-")}</p>
          </div>
          <span class="text-xs text-zinc-400 shrink-0">${escapeHtml(shortProv(item.province))}</span>
        </div>`;
      }
      return `<div class="py-2 flex items-center justify-between text-zinc-400 dark:text-zinc-500 text-xs">
        <span>${escapeHtml(item.token)}</span>
        <span>ใช้คำเดิม</span>
      </div>`;
    })
    .join("");

  els.dictPanelContent.innerHTML = `
    <div class="space-y-2">
      <div class="flex items-center justify-between text-xs text-zinc-400 dark:text-zinc-500">
        <span>แตกคำศัพท์รายคำ (PyThaiNLP)</span>
        <span>พบ ${matched.length}/${(data.breakdown || []).length} คำ</span>
      </div>
      <div class="divide-y divide-zinc-100 dark:divide-zinc-800">${breakdownRows}</div>
    </div>
    ${
      alts.length > 0
        ? `<hr class="border-zinc-100 dark:border-zinc-800" />
        <div class="space-y-2">
          <p class="text-xs text-zinc-400 dark:text-zinc-500">คำเทียบต่างถิ่น (${alts.length})</p>
          <div class="space-y-2">
            ${alts
              .map(
                (a) => `<div class="flex items-center justify-between gap-2 text-sm">
                <span class="font-medium text-lanna-800 dark:text-emerald-400">${escapeHtml(a.kam_mueang)}</span>
                <span class="text-zinc-500 dark:text-zinc-400 truncate flex-1 text-right">${escapeHtml(splitMeanings(a.central_thai).join(", "))}</span>
                <span class="text-[11px] px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 shrink-0">${escapeHtml(shortProv(a.province))}</span>
              </div>`
              )
              .join("")}
          </div>
        </div>`
        : ""
    }
  `;
}

function renderQuickChipsAndAlternatives(data) {
  const matched = (data.breakdown || []).filter((b) => b.matched);
  const alts = data.alternatives || [];

  // 1. Quick Chips Row (under main translation, like Google Translate)
  if (matched.length > 0) {
    const first = matched[0];
    const chips =
      data.direction === "th_to_km"
        ? alts.slice(0, 4).map((a) => `${a.kam_mueang} (${shortProv(a.province)})`)
        : splitMeanings(first.central_thai).slice(0, 4);

    els.quickChipsRow.innerHTML = `
      <span class="text-zinc-400 dark:text-zinc-500 mr-1">${escapeHtml(first.category || "คำศัพท์")}</span>
      ${chips
        .map(
          (c) =>
            `<span class="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">${escapeHtml(c)}</span>`
        )
        .join("")}
    `;
    els.quickChipsRow.classList.remove("hidden");
    els.btnOpenDictPanel.classList.remove("hidden");
  } else {
    els.quickChipsRow.classList.add("hidden");
    els.btnOpenDictPanel.classList.add("hidden");
  }

  // 2. "คำแปลเพิ่มเติม" section (Circle 1 in Google Translate screenshot)
  if (alts.length > 0) {
    const visible = state.showAllAlt ? alts : alts.slice(0, 4);
    els.alternativesBox.classList.remove("hidden");

    if (alts.length > 4) {
      els.btnExpandAlt.classList.remove("hidden");
      els.btnExpandAlt.textContent = state.showAllAlt ? "ย่อ" : `ขยายทั้งหมด (${alts.length})`;
    } else {
      els.btnExpandAlt.classList.add("hidden");
    }

    els.alternativesList.innerHTML = visible
      .map((a) => {
        const meanings = splitMeanings(a.central_thai).slice(0, 4);
        return `<div class="py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
          <span class="font-medium text-lanna-800 dark:text-emerald-400 min-w-[84px]">${escapeHtml(a.kam_mueang)}</span>
          <span class="text-xs text-zinc-400 dark:text-zinc-500 min-w-[64px]">${escapeHtml(shortProv(a.province))}</span>
          <div class="flex flex-wrap items-center gap-1.5 flex-1">
            ${meanings
              .map(
                (m) =>
                  `<span class="text-xs px-2 py-0.5 rounded-md bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300">${escapeHtml(m)}</span>`
              )
              .join("")}
          </div>
        </div>`;
      })
      .join("");
  } else {
    els.alternativesBox.classList.add("hidden");
  }
}

function renderProvinceSelect() {
  els.provinceSelect.innerHTML = state.provinces
    .map((prov) => {
      const selected = prov === state.selectedProvince ? "selected" : "";
      return `<option value="${escapeHtml(prov)}" ${selected}>${escapeHtml(shortProv(prov))}</option>`;
    })
    .join("");
}

function updateDirectionUI() {
  const isKmToTh = state.direction === "km_to_th";
  const isMobile = window.innerWidth < 640;
  const kmLabel = isMobile ? "คำเมือง" : "คำเมืองเหนือ";
  const thLabel = isMobile ? "ไทยกลาง" : "ภาษาไทยกลาง";

  els.sourceLangBadge.textContent = isKmToTh ? kmLabel : thLabel;
  els.targetLangBadge.textContent = isKmToTh ? thLabel : kmLabel;

  if (isKmToTh) {
    els.provinceWrapLeft.appendChild(els.provinceSelectBox);
    els.sourceLangBadge.className = "font-medium text-lanna-700 dark:text-emerald-400 whitespace-nowrap";
    els.targetLangBadge.className = "font-medium text-zinc-500 dark:text-zinc-400 whitespace-nowrap";
  } else {
    els.provinceWrapRight.appendChild(els.provinceSelectBox);
    els.sourceLangBadge.className = "font-medium text-zinc-500 dark:text-zinc-400 whitespace-nowrap";
    els.targetLangBadge.className = "font-medium text-lanna-700 dark:text-emerald-400 whitespace-nowrap";
  }

  els.inputText.placeholder = isKmToTh
    ? "พิมพ์ข้อความคำเมือง..."
    : "พิมพ์ข้อความภาษาไทยกลาง...";

  if (!els.inputText.value.trim()) {
    resetOutput();
  }
}

window.addEventListener("resize", () => {
  const isKmToTh = state.direction === "km_to_th";
  const isMobile = window.innerWidth < 640;
  els.sourceLangBadge.textContent = isKmToTh ? (isMobile ? "คำเมือง" : "คำเมืองเหนือ") : (isMobile ? "ไทยกลาง" : "ภาษาไทยกลาง");
  els.targetLangBadge.textContent = isKmToTh ? (isMobile ? "ไทยกลาง" : "ภาษาไทยกลาง") : (isMobile ? "คำเมือง" : "คำเมืองเหนือ");
});

function resetOutput() {
  state.currentData = null;
  state.showAllAlt = false;
  els.outputText.innerHTML = `<span class="text-zinc-300 dark:text-zinc-600 font-light">คำแปลจะแสดงที่นี่</span>`;
  els.quickChipsRow.classList.add("hidden");
  els.alternativesBox.classList.add("hidden");
  els.btnOpenDictPanel.classList.add("hidden");
  els.modeBadge.textContent = "";
  els.metaStats.textContent = "";
  els.baselineBox.classList.add("hidden");
  els.aiNotice.classList.add("hidden");
  setDictPanelOpen(false);
  updateStarButtonUI();
}

// Drawer Logic (History / Starred / Menu)
function openDrawer(type) {
  state.activeDrawer = type;
  renderDrawerContent();
  els.drawerBackdrop.classList.remove("hidden");
  requestAnimationFrame(() => {
    els.drawerPanel.classList.remove("translate-x-full");
  });
}

function closeDrawer() {
  state.activeDrawer = null;
  els.drawerPanel.classList.add("translate-x-full");
  setTimeout(() => {
    if (!state.activeDrawer) {
      els.drawerBackdrop.classList.add("hidden");
    }
  }, 200);
}

function updateFooterStatus() {
  const aiActive = Boolean(state.userApiKey) || state.geminiReady;
  if (state.vocabCount > 0) {
    els.statusText.textContent = aiActive
      ? `HooKam • คลัง ${state.vocabCount} คำ • Gemini พร้อมใช้งาน`
      : `HooKam • คลัง ${state.vocabCount} คำ • โหมดพจนานุกรม`;
  }
}

function renderMenuDrawer() {
  const isDark = document.documentElement.classList.contains("dark");
  const hasUserKey = Boolean(state.userApiKey);
  const aiActive = hasUserKey || state.geminiReady;

  els.drawerTitle.textContent = "เมนู";
  els.drawerCount.textContent = "";
  els.btnClearDrawer.classList.add("hidden");
  els.drawerEmpty.classList.add("hidden");
  els.drawerList.classList.remove("hidden");

  els.drawerList.innerHTML = `
    <div class="p-3 space-y-1">
      <button type="button" id="menuGoConv" class="w-full px-3.5 py-3 rounded-xl text-left text-base text-lanna-700 dark:text-emerald-400 font-medium hover:bg-lanna-50 dark:hover:bg-zinc-800 flex items-center justify-between transition">
        <span>โหมดการสนทนา</span>
        <span class="text-xs px-2 py-0.5 rounded-full bg-lanna-50 dark:bg-emerald-950/60">ใหม่</span>
      </button>
      <button type="button" id="menuGoHistory" class="w-full px-3.5 py-3 rounded-xl text-left text-base text-zinc-700 dark:text-zinc-200 hover:bg-lanna-50 dark:hover:bg-zinc-800 flex items-center justify-between transition">
        <span>ประวัติการแปล</span>
        <span class="text-sm text-zinc-400">${state.history.length}</span>
      </button>
      <button type="button" id="menuGoStarred" class="w-full px-3.5 py-3 rounded-xl text-left text-base text-zinc-700 dark:text-zinc-200 hover:bg-lanna-50 dark:hover:bg-zinc-800 flex items-center justify-between transition">
        <span>ประโยคที่ติดดาว</span>
        <span class="text-sm text-zinc-400">${state.starred.length}</span>
      </button>
      <button type="button" id="menuToggleTheme" class="w-full px-3.5 py-3 rounded-xl text-left text-base text-zinc-700 dark:text-zinc-200 hover:bg-lanna-50 dark:hover:bg-zinc-800 flex items-center justify-between transition">
        <span>ธีมหน้าจอ</span>
        <span class="text-sm text-lanna-700 dark:text-emerald-400 font-medium">${isDark ? "โหมดมืด" : "โหมดสว่าง"}</span>
      </button>
      <div class="px-3.5 py-3.5 space-y-3">
        <p class="text-sm font-medium text-zinc-500 dark:text-zinc-400">ความเร็วในการพูด</p>
        <div class="space-y-1">
          ${[
            { val: 1.0, label: "ปกติ" },
            { val: 0.75, label: "ช้า" },
            { val: 0.5, label: "ช้าลง" },
          ]
            .map((opt) => {
              const active = Math.abs(state.speechRate - opt.val) < 0.01;
              return `<div class="flex items-center justify-between py-2 px-1 rounded-xl hover:bg-lanna-50/50 dark:hover:bg-zinc-800/50 transition">
                <button type="button" data-speech-rate="${opt.val}" class="flex items-center gap-3 flex-1 text-left">
                  <span class="w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition ${
                    active
                      ? "border-lanna-700 dark:border-emerald-400"
                      : "border-zinc-400 dark:border-zinc-500"
                  }">
                    ${active ? '<span class="w-2.5 h-2.5 rounded-full bg-lanna-700 dark:bg-emerald-400"></span>' : ""}
                  </span>
                  <span class="text-base text-zinc-800 dark:text-zinc-100">${opt.label}</span>
                </button>
                <button
                  type="button"
                  data-test-rate="${opt.val}"
                  class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-sm font-medium text-lanna-700 dark:text-emerald-400 hover:bg-lanna-50 dark:hover:bg-emerald-950/60 transition"
                >
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                  </svg>
                  <span>ทดสอบ</span>
                </button>
              </div>`;
            })
            .join("")}
        </div>
      </div>
    </div>

    <div class="p-5 space-y-4">
      <div class="space-y-1">
        <div class="flex items-center justify-between">
          <label for="menuApiKeyInput" class="text-sm font-medium text-zinc-800 dark:text-zinc-200">Gemini API Key</label>
          <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" class="text-xs text-lanna-700 dark:text-emerald-400 hover:underline">
            ขอคีย์ฟรี ↗
          </a>
        </div>
        <p class="text-xs text-zinc-400 dark:text-zinc-500">บันทึกไว้เฉพาะในเบราว์เซอร์ของคุณเท่านั้น</p>
      </div>

      <div class="relative">
        <input
          id="menuApiKeyInput"
          type="password"
          value="${escapeHtml(state.userApiKey)}"
          placeholder="AIzaSy..."
          autocomplete="off"
          class="w-full pl-3.5 pr-14 py-2.5 rounded-xl text-sm bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-lanna-600 dark:focus:border-emerald-500 transition"
        />
        <button
          type="button"
          id="btnToggleKeyVisibility"
          class="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 px-1.5 py-1"
        >แสดง</button>
      </div>

      <div class="flex items-center gap-2">
        <button
          type="button"
          id="btnSaveApiKey"
          class="flex-1 py-2.5 px-4 rounded-xl text-sm font-medium bg-lanna-700 hover:bg-lanna-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white transition"
        >บันทึก API Key</button>
        ${hasUserKey ? `<button
          type="button"
          id="btnRemoveApiKey"
          class="py-2.5 px-3.5 rounded-xl text-sm text-zinc-500 hover:text-red-500 border border-zinc-200 dark:border-zinc-800 hover:border-red-300 dark:hover:border-red-900 transition"
        >ลบ</button>` : ""}
      </div>

      <p id="apiKeyFeedback" class="hidden text-xs text-emerald-600 dark:text-emerald-400"></p>

      <div class="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-2 text-xs text-zinc-500 dark:text-zinc-400">
        <div class="flex items-center justify-between">
          <span>คลังคำศัพท์ท้องถิ่น</span>
          <span class="font-medium text-zinc-800 dark:text-zinc-200">${state.vocabCount || "-"} คำ (6 ถิ่น)</span>
        </div>
        <div class="flex items-center justify-between">
          <span>สถานะ Gemini API</span>
          <span class="inline-flex items-center gap-1.5 font-medium ${aiActive ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}">
            <span class="w-2 h-2 rounded-full ${aiActive ? "bg-emerald-500" : "bg-amber-400"}"></span>
            ${hasUserKey ? "พร้อมใช้งาน (คีย์ในเว็บ)" : state.geminiReady ? "พร้อมใช้งาน (.env)" : "ยังไม่ตั้งค่า API Key"}
          </span>
        </div>
      </div>
    </div>
  `;

  document.getElementById("menuGoConv")?.addEventListener("click", () => {
    closeDrawer();
    openConversation();
  });
  document.getElementById("menuGoHistory")?.addEventListener("click", () => openDrawer("history"));
  document.getElementById("menuGoStarred")?.addEventListener("click", () => openDrawer("starred"));
  document.getElementById("menuToggleTheme")?.addEventListener("click", toggleTheme);

  els.drawerList.querySelectorAll("[data-speech-rate]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const rate = parseFloat(btn.dataset.speechRate);
      if (!Number.isNaN(rate)) {
        state.speechRate = rate;
        localStorage.setItem(SPEECH_RATE_STORAGE_KEY, String(rate));
        renderMenuDrawer();
      }
    });
  });

  els.drawerList.querySelectorAll("[data-test-rate]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const rate = parseFloat(btn.dataset.testRate);
      if (Number.isNaN(rate) || !("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance("สวัสดีเจ้า ยินดีต้อนรับสู่ฮู้กำ");
      utter.lang = "th-TH";
      utter.rate = rate;
      window.speechSynthesis.speak(utter);
    });
  });

  const keyInput = document.getElementById("menuApiKeyInput");
  const toggleBtn = document.getElementById("btnToggleKeyVisibility");
  const saveBtn = document.getElementById("btnSaveApiKey");
  const removeBtn = document.getElementById("btnRemoveApiKey");

  toggleBtn?.addEventListener("click", () => {
    if (!keyInput) return;
    const hidden = keyInput.type === "password";
    keyInput.type = hidden ? "text" : "password";
    toggleBtn.textContent = hidden ? "ซ่อน" : "แสดง";
  });

  saveBtn?.addEventListener("click", () => {
    const val = (keyInput?.value || "").trim();
    state.userApiKey = val;
    if (val) {
      localStorage.setItem(API_KEY_STORAGE_KEY, val);
    } else {
      localStorage.removeItem(API_KEY_STORAGE_KEY);
    }
    updateFooterStatus();
    renderMenuDrawer();
    const fb = document.getElementById("apiKeyFeedback");
    if (fb) {
      fb.textContent = val ? "บันทึก API Key เรียบร้อยแล้ว พร้อมใช้งานทันที" : "ลบ API Key ออกแล้ว";
      fb.classList.remove("hidden");
    }
    if (els.inputText.value.trim()) {
      triggerTranslateNow();
    }
  });

  removeBtn?.addEventListener("click", () => {
    state.userApiKey = "";
    localStorage.removeItem(API_KEY_STORAGE_KEY);
    updateFooterStatus();
    renderMenuDrawer();
    if (els.inputText.value.trim()) {
      triggerTranslateNow();
    }
  });
}

function renderDrawerContent() {
  if (state.activeDrawer === "menu") {
    renderMenuDrawer();
    return;
  }

  const isHistory = state.activeDrawer === "history";
  const items = isHistory ? state.history : state.starred;

  els.drawerTitle.textContent = isHistory ? "ประวัติการแปล" : "ประโยคที่ติดดาว";
  els.drawerCount.textContent = items.length > 0 ? `(${items.length})` : "";

  if (items.length === 0) {
    els.drawerEmpty.classList.remove("hidden");
    els.drawerList.classList.add("hidden");
    els.btnClearDrawer.classList.add("hidden");
    els.drawerEmptyIcon.textContent = isHistory ? "🕒" : "☆";
    els.drawerEmptyTitle.textContent = isHistory ? "ยังไม่มีประวัติการแปล" : "ยังไม่มีประโยคที่ติดดาว";
    els.drawerEmptyDesc.textContent = isHistory
      ? "ข้อความที่คุณแปลจะถูกบันทึกไว้อัตโนมัติที่นี่"
      : "กดปุ่ม ☆ มุมขวาบนของคำแปลเพื่อบันทึกไว้ดูภายหลัง";
    return;
  }

  els.drawerEmpty.classList.add("hidden");
  els.drawerList.classList.remove("hidden");
  els.btnClearDrawer.classList.remove("hidden");

  els.drawerList.innerHTML = items
    .map((item, idx) => {
      const dirLabel = item.direction === "th_to_km" ? "ไทยกลาง → คำเมือง" : "คำเมือง → ไทยกลาง";
      const starred = isSentenceStarred(item);
      return `<div class="px-5 py-4 hover:bg-lanna-50/30 dark:hover:bg-zinc-800/40 transition space-y-2">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 text-xs text-zinc-400 dark:text-zinc-500">
            <span>${dirLabel}</span>
            <span>•</span>
            <span class="text-lanna-700/80 dark:text-emerald-400/80">${escapeHtml(shortProv(item.province))}</span>
          </div>
          <div class="flex items-center gap-1 text-sm">
            <button type="button" data-open-idx="${idx}" class="px-2 py-0.5 text-lanna-700 dark:text-emerald-400 hover:underline">เปิด</button>
            <button type="button" data-copy-idx="${idx}" class="px-2 py-0.5 text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200">คัดลอก</button>
            <button
              type="button"
              data-star-idx="${idx}"
              title="${starred ? "เอาดาวออก" : "ติดดาว"}"
              class="w-8 h-8 rounded-lg text-lg flex items-center justify-center transition ${
                starred ? "text-amber-500 hover:bg-zinc-100 dark:hover:bg-zinc-800" : "text-zinc-300 dark:text-zinc-600 hover:text-amber-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }"
            >${starred ? "★" : "☆"}</button>
          </div>
        </div>
        <div class="space-y-1">
          <p class="text-base text-zinc-500 dark:text-zinc-400">${escapeHtml(item.original_text)}</p>
          <p class="text-lg font-medium text-zinc-900 dark:text-zinc-100">${escapeHtml(item.translated_text)}</p>
        </div>
      </div>`;
    })
    .join("");

  els.drawerList.querySelectorAll("[data-star-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = items[Number(btn.dataset.starIdx)];
      if (item) toggleStarItem(item);
    });
  });

  els.drawerList.querySelectorAll("[data-copy-idx]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const item = items[Number(btn.dataset.copyIdx)];
      if (!item) return;
      try {
        await navigator.clipboard.writeText(item.translated_text);
        btn.textContent = "แล้ว";
        setTimeout(() => (btn.textContent = "คัดลอก"), 1200);
      } catch {
        // ignore
      }
    });
  });

  els.drawerList.querySelectorAll("[data-open-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = items[Number(btn.dataset.openIdx)];
      if (!item) return;
      state.direction = item.direction || "km_to_th";
      if (item.province && state.provinces.includes(item.province)) {
        state.selectedProvince = item.province;
        renderProvinceSelect();
      }
      updateDirectionUI();
      closeDrawer();
      els.inputText.value = item.original_text;
      els.charCount.textContent = String(item.original_text.length);
      triggerTranslateNow();
    });
  });
}

function renderTranslation(data) {
  state.currentData = data;
  state.showAllAlt = false;
  els.outputText.textContent = data.translated_text || "";

  els.modeBadge.textContent = data.used_ai ? `Hybrid • ${data.ai_model}` : "Dictionary";
  els.metaStats.textContent = `พบ ${data.coverage_percent}% • ${data.elapsed_ms} ms`;

  if (data.used_ai && data.baseline_translation) {
    els.baselineText.textContent = data.baseline_translation;
    els.baselineBox.classList.remove("hidden");
  } else {
    els.baselineBox.classList.add("hidden");
  }

  if (data.ai_error) {
    els.aiNotice.textContent = data.ai_error;
    els.aiNotice.classList.remove("hidden");
  } else {
    els.aiNotice.classList.add("hidden");
  }

  recordHistory(data);
  updateStarButtonUI();
  renderQuickChipsAndAlternatives(data);

  const hasMatches = (data.breakdown || []).some((b) => b.matched);
  if (hasMatches && !state.dictPanelDismissed) {
    setDictPanelOpen(true);
  } else if (state.dictPanelOpen) {
    renderDictPanel();
  }
}

async function triggerTranslateNow() {
  const text = els.inputText.value.trim();
  if (!text) {
    resetOutput();
    els.liveStatus.textContent = "";
    return;
  }

  if (state.abortController) {
    state.abortController.abort();
  }
  state.abortController = new AbortController();
  els.liveStatus.textContent = "กำลังแปล...";

  try {
    const headers = { "Content-Type": "application/json" };
    if (state.userApiKey) {
      headers["X-Gemini-API-Key"] = state.userApiKey;
    }

    const res = await fetch("/api/translate", {
      method: "POST",
      headers,
      body: JSON.stringify({
        text,
        province: state.selectedProvince,
        direction: state.direction,
        use_ai: state.useAi,
      }),
      signal: state.abortController.signal,
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    renderTranslation(data);
    els.liveStatus.textContent = "";
  } catch (err) {
    if (err.name === "AbortError") return;
    els.liveStatus.textContent = "เชื่อมต่อไม่ได้";
  }
}

function hideSuggestions() {
  els.suggestDropdown.classList.add("hidden");
  els.suggestDropdown.innerHTML = "";
}

async function fetchSuggestions(text) {
  const q = text.trim();
  if (!q || q.length > 25 || q.includes("\n")) {
    hideSuggestions();
    return;
  }

  try {
    const params = new URLSearchParams({
      q,
      direction: state.direction,
      province: state.selectedProvince,
      limit: "5",
    });
    const res = await fetch(`/api/suggest?${params.toString()}`);
    if (!res.ok) return;
    const data = await res.json();
    const items = data.items || [];

    // Ignore if input changed while fetching
    if (els.inputText.value.trim() !== q) return;

    if (items.length === 0) {
      hideSuggestions();
      return;
    }

    els.suggestDropdown.innerHTML = items
      .map(
        (item, idx) => `
      <button
        type="button"
        data-suggest-idx="${idx}"
        class="w-full px-4 py-2.5 text-left hover:bg-lanna-50/70 dark:hover:bg-zinc-800/80 transition flex items-center justify-between gap-3"
      >
        <div class="min-w-0">
          <p class="text-base font-medium text-zinc-900 dark:text-zinc-100 truncate">${escapeHtml(item.source)}</p>
          <p class="text-sm text-zinc-500 dark:text-zinc-400 truncate">${escapeHtml(item.target)}</p>
        </div>
        <span class="text-xs text-zinc-400 dark:text-zinc-500 shrink-0">${escapeHtml(shortProv(item.province))}</span>
      </button>`
      )
      .join("");

    els.suggestDropdown.classList.remove("hidden");

    els.suggestDropdown.querySelectorAll("[data-suggest-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const picked = items[Number(btn.dataset.suggestIdx)];
        if (!picked) return;
        els.inputText.value = picked.source;
        els.charCount.textContent = String(picked.source.length);
        els.btnClearTop.classList.remove("hidden");
        hideSuggestions();
        triggerTranslateNow();
      });
    });
  } catch {
    hideSuggestions();
  }
}

function scheduleTranslate() {
  clearTimeout(state.debounceTimer);
  clearTimeout(state.suggestTimer);
  const text = els.inputText.value;
  els.charCount.textContent = String(text.length);

  if (text.length > 0) {
    els.btnClearTop.classList.remove("hidden");
  } else {
    els.btnClearTop.classList.add("hidden");
  }

  if (!text.trim()) {
    hideSuggestions();
    resetOutput();
    els.liveStatus.textContent = "";
    return;
  }

  els.liveStatus.textContent = "...";
  state.suggestTimer = setTimeout(() => fetchSuggestions(text), 150);
  state.debounceTimer = setTimeout(triggerTranslateNow, DEBOUNCE_MS);
}

async function loadHealth() {
  try {
    const res = await fetch("/api/health");
    const data = await res.json();
    state.vocabCount = data.vocab_count || 0;
    state.geminiReady = Boolean(data.gemini_ready);
    state.geminiModel = data.gemini_model || "gemini-3.8-flash";

    if (data.provinces && data.provinces.length) {
      state.provinces = data.provinces;
      renderProvinceSelect();
    }
    updateFooterStatus();
  } catch {
    els.statusText.textContent = "HooKam • ไม่สามารถเชื่อมต่อ Backend";
  }
}

// Events
els.btnThemeToggle.addEventListener("click", toggleTheme);
els.btnOpenMenu.addEventListener("click", () => openDrawer("menu"));

els.provinceSelect.addEventListener("change", () => {
  state.selectedProvince = els.provinceSelect.value;
  if (els.inputText.value.trim()) {
    triggerTranslateNow();
  }
});

els.modeSelect.addEventListener("change", () => {
  state.useAi = els.modeSelect.value === "ai";
  if (els.inputText.value.trim()) {
    triggerTranslateNow();
  }
});

els.btnSwapLang.addEventListener("click", () => {
  state.direction = state.direction === "km_to_th" ? "th_to_km" : "km_to_th";
  const prevOutput = state.currentData?.translated_text?.trim() || "";
  updateDirectionUI();

  if (prevOutput) {
    els.inputText.value = prevOutput;
    els.charCount.textContent = String(prevOutput.length);
    triggerTranslateNow();
  } else if (els.inputText.value.trim()) {
    triggerTranslateNow();
  }
});

els.btnStarSentence.addEventListener("click", () => toggleStarItem(state.currentData));
els.inputText.addEventListener("input", scheduleTranslate);

function clearInputAll() {
  els.inputText.value = "";
  els.charCount.textContent = "0";
  els.liveStatus.textContent = "";
  els.btnClearTop.classList.add("hidden");
  hideSuggestions();
  state.dictPanelDismissed = false;
  resetOutput();
  els.inputText.focus();
}

els.btnClear.addEventListener("click", clearInputAll);
els.btnClearTop.addEventListener("click", clearInputAll);

els.btnSample.addEventListener("click", () => {
  const map = state.direction === "th_to_km" ? SAMPLE_TH_TO_KM : SAMPLE_KM_TO_TH;
  const sample = map[state.selectedProvince] || map["ทั่วไป (ล้านนา)"];
  els.inputText.value = sample;
  els.charCount.textContent = String(sample.length);
  els.btnClearTop.classList.remove("hidden");
  hideSuggestions();
  triggerTranslateNow();
});

els.btnCopy.addEventListener("click", async () => {
  const txt = state.currentData?.translated_text || "";
  if (!txt) return;
  try {
    await navigator.clipboard.writeText(txt);
    els.btnCopy.textContent = "แล้ว";
    setTimeout(() => (els.btnCopy.textContent = "คัดลอก"), 1200);
  } catch {
    // ignore
  }
});

els.btnExpandAlt.addEventListener("click", () => {
  state.showAllAlt = !state.showAllAlt;
  if (state.currentData) renderQuickChipsAndAlternatives(state.currentData);
});

els.btnOpenDictPanel.addEventListener("click", () => {
  state.dictPanelDismissed = false;
  setDictPanelOpen(true);
});

els.btnCloseDictPanel.addEventListener("click", () => {
  state.dictPanelDismissed = true;
  setDictPanelOpen(false);
});

document.querySelectorAll(".dict-tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.activeDictTab = btn.dataset.dictTab;
    renderDictPanel();
  });
});

// Drawer Events
els.btnOpenHistory.addEventListener("click", () => openDrawer("history"));
els.btnOpenStarred.addEventListener("click", () => openDrawer("starred"));
els.btnCloseDrawer.addEventListener("click", closeDrawer);
els.drawerBackdrop.addEventListener("click", closeDrawer);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && state.activeDrawer) closeDrawer();
});

els.btnClearDrawer.addEventListener("click", () => {
  if (state.activeDrawer === "history") {
    state.history = [];
    saveToStorage(HISTORY_STORAGE_KEY, state.history);
  } else if (state.activeDrawer === "starred") {
    state.starred = [];
    saveToStorage(STARRED_STORAGE_KEY, state.starred);
    updateStarButtonUI();
  }
  updateBottomBadges();
  renderDrawerContent();
});

// Speech-to-Text (Web Speech API) & Text-to-Speech
const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let isListening = false;

function setMicUI(listening) {
  isListening = listening;
  if (listening) {
    els.btnMic.className =
      "w-9 h-9 rounded-full flex items-center justify-center bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 ring-2 ring-red-400/50 animate-pulse transition";
    els.btnMic.title = "กำลังฟัง... คลิกเพื่อหยุด";
    els.liveStatus.textContent = "กำลังฟังเสียง...";
  } else {
    els.btnMic.className =
      "w-9 h-9 rounded-full flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:bg-lanna-50 dark:hover:bg-zinc-800 hover:text-lanna-700 dark:hover:text-emerald-400 transition";
    els.btnMic.title = "พูดเพื่อพิมพ์ข้อความ (Web Speech API)";
    if (els.liveStatus.textContent === "กำลังฟังเสียง...") {
      els.liveStatus.textContent = "";
    }
  }
}

if (!SpeechRecognitionAPI) {
  els.btnMic.disabled = true;
  els.btnMic.classList.add("opacity-30", "cursor-not-allowed");
  els.btnMic.title = "เบราว์เซอร์นี้ไม่รองรับการรับเสียง (แนะนำ Chrome หรือ Edge)";
} else {
  els.btnMic.addEventListener("click", () => {
    if (isListening && recognition) {
      recognition.stop();
      return;
    }

    recognition = new SpeechRecognitionAPI();
    recognition.lang = "th-TH";
    recognition.interimResults = true;
    recognition.continuous = false;

    const baseText = els.inputText.value.trim();

    recognition.onstart = () => setMicUI(true);
    recognition.onend = () => {
      setMicUI(false);
      if (els.inputText.value.trim()) {
        triggerTranslateNow();
      }
    };
    recognition.onerror = (event) => {
      setMicUI(false);
      if (event.error === "not-allowed") {
        els.liveStatus.textContent = "กรุณาอนุญาตการใช้ไมโครโฟน";
      } else if (event.error !== "no-speech" && event.error !== "aborted") {
        els.liveStatus.textContent = "รับเสียงไม่สำเร็จ";
      }
    };
    recognition.onresult = (event) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      const combined = baseText ? `${baseText} ${transcript.trim()}` : transcript.trim();
      els.inputText.value = combined;
      els.charCount.textContent = String(combined.length);
      if (combined.length > 0) els.btnClearTop.classList.remove("hidden");
    };

    try {
      recognition.start();
    } catch {
      setMicUI(false);
    }
  });
}

els.btnSpeakOutput.addEventListener("click", () => {
  const txt = state.currentData?.translated_text || "";
  if (!txt || !("speechSynthesis" in window)) return;

  if (window.speechSynthesis.speaking) {
    window.speechSynthesis.cancel();
    return;
  }

  const utter = new SpeechSynthesisUtterance(txt);
  utter.lang = "th-TH";
  utter.rate = state.speechRate;
  utter.onstart = () => {
    els.btnSpeakOutput.classList.add("text-lanna-700", "dark:text-emerald-400");
  };
  utter.onend = () => {
    els.btnSpeakOutput.classList.remove("text-lanna-700", "dark:text-emerald-400");
  };
  window.speechSynthesis.speak(utter);
});

// =========================================================================
// Apple Translate-style Conversation Mode (Side-by-Side & Face-to-Face)
// =========================================================================
const convState = {
  open: false,
  layout: "side", // "side" | "f2f"
  autoSpeak: true,
  messages: [], // { side: "km"|"th", original, translated, province }
  listeningSide: null, // "km" | "th" | null
  recognition: null,
};

function speakThaiText(text) {
  if (!text || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = "th-TH";
  utter.rate = state.speechRate;
  window.speechSynthesis.speak(utter);
}

function updateConvLayoutUI() {
  const isSide = convState.layout === "side";
  els.convSideBySideView.classList.toggle("hidden", !isSide);
  els.convBottomBar.classList.toggle("hidden", !isSide);
  els.convFaceToFaceView.classList.toggle("hidden", isSide);

  els.btnConvSideBySide.className = isSide
    ? "px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 text-lanna-700 dark:text-emerald-400 shadow-sm transition"
    : "px-3 py-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition";

  els.btnConvFaceToFace.className = !isSide
    ? "px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 text-lanna-700 dark:text-emerald-400 shadow-sm transition"
    : "px-3 py-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition";

  els.f2fProvLabel.textContent = shortProv(state.selectedProvince);
  renderConvViews();
}

function renderConvViews() {
  // 1. Side-by-side chat bubbles
  if (convState.messages.length === 0) {
    els.convMessages.innerHTML = `
      <div class="h-full flex flex-col items-center justify-center text-center py-16 space-y-2">
        <p class="text-3xl text-zinc-200 dark:text-zinc-700">💬</p>
        <p class="text-base font-medium text-zinc-600 dark:text-zinc-300">เริ่มการสนทนา 2 ภาษา</p>
        <p class="text-sm text-zinc-400 dark:text-zinc-500">กดปุ่ม <strong>พูดคำเมือง</strong> หรือ <strong>พูดไทยกลาง</strong> ด้านล่าง หรือพิมพ์ข้อความเพื่อโต้ตอบ</p>
      </div>
    `;
  } else {
    els.convMessages.innerHTML = convState.messages
      .map((m, idx) => {
        const isKm = m.side === "km";
        return `
          <div class="flex ${isKm ? "justify-start" : "justify-end"}">
            <div class="max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3.5 space-y-1.5 shadow-sm border ${
              isKm
                ? "bg-lanna-50/90 dark:bg-emerald-950/50 border-lanna-100 dark:border-emerald-900/70 rounded-tl-sm"
                : "bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 rounded-tr-sm"
            }">
              <div class="flex items-center justify-between gap-4 text-xs">
                <span class="${isKm ? "text-lanna-700 dark:text-emerald-400 font-medium" : "text-zinc-400 dark:text-zinc-500"}">
                  ${isKm ? `คำเมือง (${escapeHtml(shortProv(m.province))})` : "ภาษาไทยกลาง"}
                </span>
                <button type="button" data-conv-speak="${idx}" title="ฟังเสียงคำแปล" class="text-zinc-400 hover:text-lanna-700 dark:hover:text-emerald-400 transition">
                  🔊
                </button>
              </div>
              <p class="text-base text-zinc-500 dark:text-zinc-400">${escapeHtml(m.original)}</p>
              <p class="text-xl font-medium text-zinc-900 dark:text-zinc-100 leading-snug">${escapeHtml(m.translated)}</p>
            </div>
          </div>
        `;
      })
      .join("");

    els.convMessages.querySelectorAll("[data-conv-speak]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const msg = convState.messages[Number(btn.dataset.convSpeak)];
        if (msg) speakThaiText(msg.translated);
      });
    });

    els.convMessages.scrollTop = els.convMessages.scrollHeight;
  }

  // 2. Face-to-Face view (latest message shown large on both halves)
  const latest = convState.messages[convState.messages.length - 1];
  if (!latest) {
    els.f2fTopContent.innerHTML = `<p class="text-xl sm:text-2xl text-zinc-400 dark:text-zinc-500 font-light">กดปุ่มไมค์เพื่อพูดคำเมือง</p>`;
    els.f2fBottomContent.innerHTML = `<p class="text-xl sm:text-2xl text-zinc-400 dark:text-zinc-500 font-light">กดปุ่มไมค์เพื่อพูดภาษาไทยกลาง</p>`;
  } else {
    const kmText = latest.side === "km" ? latest.original : latest.translated;
    const thText = latest.side === "th" ? latest.original : latest.translated;

    els.f2fTopContent.innerHTML = `
      <p class="text-2xl sm:text-3xl font-semibold text-lanna-800 dark:text-emerald-300 leading-snug">${escapeHtml(kmText)}</p>
      <p class="text-base text-zinc-500 dark:text-zinc-400">${escapeHtml(thText)}</p>
    `;
    els.f2fBottomContent.innerHTML = `
      <p class="text-2xl sm:text-3xl font-semibold text-zinc-900 dark:text-zinc-100 leading-snug">${escapeHtml(thText)}</p>
      <p class="text-base text-lanna-700/80 dark:text-emerald-400/80">${escapeHtml(kmText)}</p>
    `;
  }
}

async function sendConversationTurn(side, rawText) {
  const text = rawText.trim();
  if (!text) return;

  const direction = side === "km" ? "km_to_th" : "th_to_km";
  const headers = { "Content-Type": "application/json" };
  if (state.userApiKey) {
    headers["X-Gemini-API-Key"] = state.userApiKey;
  }

  try {
    const res = await fetch("/api/translate", {
      method: "POST",
      headers,
      body: JSON.stringify({
        text,
        province: state.selectedProvince,
        direction,
        use_ai: state.useAi,
      }),
    });
    if (!res.ok) return;
    const data = await res.json();
    const msg = {
      side,
      original: data.original_text,
      translated: data.translated_text || data.baseline_translation || text,
      province: data.province,
    };
    convState.messages.push(msg);
    renderConvViews();
    if (convState.autoSpeak) {
      speakThaiText(msg.translated);
    }
  } catch {
    // ignore
  }
}

function setConvMicActive(side) {
  convState.listeningSide = side;
  const kmActive = side === "km";
  const thActive = side === "th";

  els.convMicKmLabel.textContent = kmActive ? "กำลังฟัง..." : "พูดคำเมือง";
  els.convMicThLabel.textContent = thActive ? "กำลังฟัง..." : "พูดไทยกลาง";
  els.btnConvMicKm.classList.toggle("animate-pulse", kmActive);
  els.btnConvMicTh.classList.toggle("animate-pulse", thActive);

  els.btnF2fMicKm.textContent = kmActive ? "กำลังฟัง..." : "🎤 พูดคำเมือง";
  els.btnF2fMicTh.textContent = thActive ? "กำลังฟัง..." : "🎤 พูดไทยกลาง";
}

function startConvMic(side) {
  if (!SpeechRecognitionAPI) {
    alert("เบราว์เซอร์นี้ไม่รองรับการรับเสียง กรุณาใช้ Chrome หรือ Edge หรือพิมพ์ข้อความในช่องด้านล่างแทนครับ");
    return;
  }

  if (convState.listeningSide && convState.recognition) {
    const prevSide = convState.listeningSide;
    convState.recognition.stop();
    if (prevSide === side) return;
  }

  const rec = new SpeechRecognitionAPI();
  rec.lang = "th-TH";
  rec.interimResults = false;
  rec.continuous = false;
  convState.recognition = rec;

  rec.onstart = () => setConvMicActive(side);
  rec.onend = () => setConvMicActive(null);
  rec.onerror = () => setConvMicActive(null);
  rec.onresult = (event) => {
    const transcript = event.results[0]?.[0]?.transcript || "";
    if (transcript.trim()) {
      sendConversationTurn(side, transcript);
    }
  };

  try {
    rec.start();
  } catch {
    setConvMicActive(null);
  }
}

function openConversation() {
  convState.open = true;
  els.convModal.classList.remove("hidden");
  document.body.classList.add("overflow-hidden");
  updateConvLayoutUI();
}

function closeConversation() {
  convState.open = false;
  if (convState.recognition) {
    try { convState.recognition.stop(); } catch {}
  }
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  els.convModal.classList.add("hidden");
  document.body.classList.remove("overflow-hidden");
}

els.btnOpenConversation.addEventListener("click", openConversation);
els.btnCloseConv.addEventListener("click", closeConversation);
els.btnConvSideBySide.addEventListener("click", () => {
  convState.layout = "side";
  updateConvLayoutUI();
});
els.btnConvFaceToFace.addEventListener("click", () => {
  convState.layout = "f2f";
  updateConvLayoutUI();
});
els.btnConvAutoSpeak.addEventListener("click", () => {
  convState.autoSpeak = !convState.autoSpeak;
  els.btnConvAutoSpeak.textContent = convState.autoSpeak ? "🔊 อัตโนมัติ" : "🔇 ปิดเสียง";
  els.btnConvAutoSpeak.className = convState.autoSpeak
    ? "px-2.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium bg-lanna-50 dark:bg-emerald-950/60 text-lanna-700 dark:text-emerald-400 transition"
    : "px-2.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-500 transition";
});
els.btnConvClear.addEventListener("click", () => {
  convState.messages = [];
  renderConvViews();
});

els.convTypeForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const txt = els.convTypeInput.value.trim();
  if (!txt) return;
  const side = els.convTypeSide.value;
  els.convTypeInput.value = "";
  sendConversationTurn(side, txt);
});

els.btnConvMicKm.addEventListener("click", () => startConvMic("km"));
els.btnConvMicTh.addEventListener("click", () => startConvMic("th"));
els.btnF2fMicKm.addEventListener("click", () => startConvMic("km"));
els.btnF2fMicTh.addEventListener("click", () => startConvMic("th"));

// Init
renderProvinceSelect();
updateDirectionUI();
updateBottomBadges();
updateStarButtonUI();
loadHealth();
