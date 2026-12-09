(() => {
  'use strict';

  /* ========================================================================
     1. Configuration & Storage Keys
     ======================================================================== */
  const CONFIG = Object.assign(
    {
      formspreeFormId: '',
      formspreeEndpointBase: 'https://formspree.io/f/',
      sourceName: 'Почта Деда Мороза',
      letterNumberPrefix: 'NP-2027',
      enableLocalDraft: true
    },
    window.SANTA_POST_CONFIG || {}
  );

  const STORAGE_KEYS = {
    draftText: 'santa_post_draft_text_v1',
    draftName: 'santa_post_draft_name_v1',
    snowflakes: 'santa_post_snowflakes_v1',
    postcards: 'santa_post_postcards_v1',
    awards: 'santa_post_awards_v1',
    visitCount: 'santa_post_visits_v1',
    lastReceipt: 'santa_post_last_receipt_v1',
    letterSeq: 'santa_post_letter_seq_v1'
  };

  const DEFAULT_STARTER_TEXT =
    'Здравствуй, дорогой Дедушка Мороз!\n' +
    'Я решила написать тебе письмо и немного рассказать о себе, о прошедшем годе и о том, чего мне хотелось бы в наступающем году.\n';

  const PLACEHOLDER_IDS = new Set([
    '',
    'YOUR_FORMSPREE_FORM_ID',
    'YOUR_FORM_ID',
    'REPLACE_ME',
    'EXAMPLE'
  ]);

  /* ========================================================================
     2. Application State
     ======================================================================== */
  const state = {
    currentScene: 'exterior',
    isSubmitting: false,
    garlandMode: 1, // 0 = off, 1 = warm gold, 2 = festive twinkle
    fireplaceStoked: false,
    clearArmed: false,
    clearTimer: null,
    ceremonyTimers: [],
    deliveryTimers: [],
    elfIdleTimer: null,
    globeRafId: null,
    sorterTimerId: null,
    foundSnowflakes: loadJsonArray(STORAGE_KEYS.snowflakes),
    unlockedPostcards: loadJsonArray(STORAGE_KEYS.postcards),
    earnedAwards: loadJsonArray(STORAGE_KEYS.awards),
    audioEnabled: false
  };

  /* ========================================================================
     3. Storybook Content
     ======================================================================== */
  const SNOWFLAKE_LOCATIONS = [
    { id: '1', zone: 'крыльце резиденции' },
    { id: '2', zone: 'крыльце резиденции' },
    { id: '3', zone: 'почтовом зале' },
    { id: '4', zone: 'почтовом зале' },
    { id: '5', zone: 'письменном столе' }
  ];

  const ELF_LINES = [
    'Нажми на латунный глобус на полке — его можно покрутить прямо пальцем и увидеть северный маршрут саней!',
    'Попробуй переключить гирлянду на ёлке: у неё три уютных режима освещения.',
    'Поговаривают, в резиденции спрятались пять потерянных снежинок — нажми на счётчик наверху, если нужна подсказка.',
    'Не спеши: Дедушка Мороз любит читать письма с чашкой тёплого облепихового чая.',
    'Загляни в «Игры эльфов» — за помощь с почтой я подарю особые золотые значки на твой конверт!',
    'Рядом с почтовыми ячейками притаилась крошечная дверца в нашу тайную мастерскую.'
  ];

  const GLOBE_STOPS = [
    {
      name: 'Екатеринбург',
      lat: 56.84,
      lon: 60.61,
      region: 'Екатеринбург • 56°50′ с. ш., 60°36′ в. д.',
      text: 'Столица Урала на карте Деда Мороза: сквозь звёздное зимнее небо сюда ведёт прямой золотой маршрут почтовых саней, и каждое искреннее письмо обязательно доходит до цели.'
    }
  ];

  const DECORATIVE_SAMPLE_LETTERS = [
    {
      author: 'От бельчонка с сосновой опушки',
      text: 'Дорогой Дедушка Мороз! В этом году я научился делиться шишками с соседями и почти не путал свои кладовые. Очень мечтаю о тёплом шарфике цвета спелой рябины!'
    },
    {
      author: 'От маленькой смотрительницы фонарей',
      text: 'Здравствуй, Дедушка! Спасибо за мягкий декабрьский снег. Пусть в новом году у каждого, кто идёт домой поздним вечером, в окнах всегда горит уютный свет.'
    },
    {
      author: 'От полярной совы из северной башни',
      text: 'Передаю привет всем почтовым эльфам! Обещаю в январе не ухать под окном, пока вы сортируете конверты. Жду новых сказок на чердаке.'
    }
  ];

  const POSTCARDS_CATALOG = [
    {
      id: 'residence',
      title: 'Зимний терем на краю леса',
      hint: 'Открывается за любопытство у крыльца или после отправки письма',
      img: './assets/illustrations/postcard-1.jpg'
    },
    {
      id: 'cat',
      title: 'Тихий сон у почтового камина',
      hint: 'Погладь спящего котика около камина в почтовом зале',
      img: './assets/illustrations/postcard-2.jpg'
    },
    {
      id: 'workshop',
      title: 'Тайная мастерская эльфов',
      hint: 'Отыщи крошечную дверцу под полками или коробку с подарком',
      img: './assets/illustrations/postcard-3.jpg?v=6'
    },
    {
      id: 'aurora',
      title: 'Северное сияние и сани',
      hint: 'Найди все пять потерянных снежинок в резиденции',
      img: './assets/illustrations/postcard-4.jpg'
    }
  ];

  const AWARDS_CATALOG = {
    sorter: { id: 'sorter', title: 'Помощник Эльфа', short: 'Значок помощника' },
    memory: { id: 'memory', title: 'Орден Северной Звезды', short: 'Северная звезда' }
  };

  /* ========================================================================
     4. DOM Elements
     ======================================================================== */
  const els = {
    scenes: {
      exterior: document.getElementById('scene-exterior'),
      interior: document.getElementById('scene-interior'),
      editor: document.getElementById('scene-editor'),
      envelope: document.getElementById('scene-envelope'),
      delivery: document.getElementById('scene-delivery')
    },
    doorTransition: document.getElementById('door-transition'),
    btnHome: document.getElementById('btn-home'),
    btnEnterResidence: document.getElementById('btn-enter-residence'),
    btnBackExterior: document.getElementById('btn-back-exterior'),
    btnGoEditor: document.getElementById('btn-go-editor'),
    btnEditorToRoom: document.getElementById('btn-editor-to-room'),
    btnPeekMailbox: document.getElementById('btn-peek-mailbox'),
    btnGreetElf: document.getElementById('btn-greet-elf'),
    btnOpenGamesTop: document.getElementById('btn-open-games-top'),
    btnOpenGamesRoom: document.getElementById('btn-open-games-room'),
    exteriorMailbox: document.getElementById('exterior-mailbox'),
    exteriorElf: document.getElementById('exterior-elf'),
    exteriorDoorHotspot: document.getElementById('exterior-door-hotspot'),
    returnVisitorNote: document.getElementById('return-visitor-note'),
    roomStage: document.getElementById('room-stage'),
    elfBubbleText: document.getElementById('elf-bubble-text'),
    chipFireplace: document.getElementById('chip-fireplace'),
    chipTree: document.getElementById('chip-tree'),
    chipTreeLabel: document.getElementById('chip-tree-label'),

    senderName: document.getElementById('sender-name'),
    letterText: document.getElementById('letter-text'),
    charCounter: document.getElementById('char-counter'),
    draftStatus: document.getElementById('draft-status'),
    editorRewardsBar: document.getElementById('editor-rewards-bar'),
    editorAlert: document.getElementById('editor-alert'),
    btnClearLetter: document.getElementById('btn-clear-letter'),
    btnPreviewLetter: document.getElementById('btn-preview-letter'),
    btnSealLetter: document.getElementById('btn-seal-letter'),

    ceremonyStage: document.getElementById('ceremony-stage'),
    ceremonyCaption: document.getElementById('ceremony-caption'),
    envelopeFromLabel: document.getElementById('envelope-from-label'),
    envelopeAwardStamps: document.getElementById('envelope-award-stamps'),
    readyBadge: document.getElementById('ready-badge'),
    santaForm: document.getElementById('santa-letter-form'),
    hpGotcha: document.getElementById('hp-gotcha'),
    configWarningBanner: document.getElementById('config-warning-banner'),
    sendErrorBanner: document.getElementById('send-error-banner'),
    btnEditAgain: document.getElementById('btn-edit-again'),
    btnSendNorthPole: document.getElementById('btn-send-north-pole'),

    deliverySkyStage: document.getElementById('delivery-sky-stage'),
    stepSent: document.getElementById('step-sent'),
    stepAccepted: document.getElementById('step-accepted'),
    stepNorthPole: document.getElementById('step-north-pole'),
    receiptNumber: document.getElementById('receipt-number'),
    receiptDate: document.getElementById('receipt-date'),
    btnDeliveryToRoom: document.getElementById('btn-delivery-to-room'),
    btnWriteAnother: document.getElementById('btn-write-another'),

    snowflakeCounter: document.getElementById('snowflake-counter'),
    postcardsCounter: document.getElementById('postcards-counter'),
    gamesCounter: document.getElementById('games-counter'),
    btnSnowflakesStatus: document.getElementById('btn-snowflakes-status'),
    btnOpenPostcards: document.getElementById('btn-open-postcards'),
    btnAudioToggle: document.getElementById('btn-audio-toggle'),
    audioLabel: document.getElementById('audio-label'),
    audioWaveIcon: document.getElementById('audio-wave-icon'),

    modalBackdrop: document.getElementById('modal-backdrop'),
    modalCard: document.getElementById('modal-card'),
    modalTitle: document.getElementById('modal-title'),
    modalBody: document.getElementById('modal-body'),
    modalClose: document.getElementById('modal-close'),
    toast: document.getElementById('toast'),
    snowCanvas: document.getElementById('snow-canvas')
  };

  /* ========================================================================
     5. Safe LocalStorage Helpers
     ======================================================================== */
  function safeGet(key) {
    try { return window.localStorage.getItem(key); } catch (_) { return null; }
  }
  function safeSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (_) { /* ignore */ }
  }
  function safeRemove(key) {
    try { window.localStorage.removeItem(key); } catch (_) { /* ignore */ }
  }
  function loadJsonArray(key) {
    const raw = safeGet(key);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) { return []; }
  }

  /* ========================================================================
     6. Gentle Web Audio API Engine (Zero Autoplay)
     ======================================================================== */
  const soundEngine = (() => {
    let ctx = null;
    let ambientTimer = null;
    let melody = [392.0, 523.25, 659.25, 587.33, 523.25, 493.88, 440.0, 523.25];
    let configLoaded = false;

    function loadSoundConfigOnce() {
      if (configLoaded || window.location.protocol === 'file:') return;
      configLoaded = true;
      fetch('./assets/sounds/sound-config.json')
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data && Array.isArray(data.ambientMelody) && data.ambientMelody.length > 0) {
            const freqs = data.ambientMelody.map((n) => Number(n.freq)).filter((n) => n > 0);
            if (freqs.length > 0) melody = freqs;
          }
        })
        .catch(() => {});
    }
    let stepIndex = 0;

    function ensureContext() {
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }

    function playTone(freq, duration = 0.45, volume = 0.045, type = 'sine', delay = 0) {
      if (!state.audioEnabled) return;
      const audioCtx = ensureContext();
      if (!audioCtx) return;

      const now = audioCtx.currentTime + delay;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.04);
    }

    function startAmbient() {
      stopAmbient();
      ambientTimer = window.setInterval(() => {
        if (!state.audioEnabled || document.hidden) return;
        const note = melody[stepIndex % melody.length];
        stepIndex += 1;
        playTone(note, 1.3, 0.022, 'triangle', 0);
      }, 1500);
    }

    function stopAmbient() {
      if (ambientTimer) {
        window.clearInterval(ambientTimer);
        ambientTimer = null;
      }
    }

    return {
      toggle() {
        state.audioEnabled = !state.audioEnabled;
        els.btnAudioToggle.setAttribute('aria-pressed', String(state.audioEnabled));
        els.audioLabel.textContent = state.audioEnabled ? 'Звук: вкл' : 'Звук: выкл';
        if (els.audioWaveIcon) els.audioWaveIcon.setAttribute('opacity', state.audioEnabled ? '1' : '0.35');
        if (state.audioEnabled) {
          loadSoundConfigOnce();
          ensureContext();
          this.chime();
          startAmbient();
          showToast('Включена тихая зимняя мелодия');
        } else {
          stopAmbient();
          showToast('Звук выключен');
        }
      },
      chime() { [523.25, 659.25, 783.99].forEach((f, i) => playTone(f, 0.55, 0.04, 'triangle', i * 0.08)); },
      snowflake() { [880, 1174.66, 1318.51].forEach((f, i) => playTone(f, 0.4, 0.038, 'sine', i * 0.06)); },
      warmCrack() { [180, 240, 310].forEach((f, i) => playTone(f, 0.25, 0.03, 'triangle', i * 0.05)); },
      seal() { playTone(220, 0.25, 0.05, 'sine', 0); playTone(330, 0.35, 0.04, 'triangle', 0.1); },
      error() { playTone(210, 0.22, 0.04, 'sawtooth', 0); },
      celebrate() { [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((f, i) => playTone(f, 0.7, 0.045, 'triangle', i * 0.1)); }
    };
  })();

  /* ========================================================================
     7. Gentle Snowfall Canvas (Respects prefers-reduced-motion)
     ======================================================================== */
  function initSnowfall() {
    const canvas = els.snowCanvas;
    if (!canvas) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      canvas.style.display = 'none';
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let flakes = [];
    let rafId = null;

    function resize() {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      const count = Math.min(68, Math.max(28, Math.floor(width / 22)));
      flakes = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 1 + Math.random() * 2.4,
        speedY: 0.35 + Math.random() * 0.85,
        drift: (Math.random() - 0.5) * 0.45,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.28 + Math.random() * 0.52
      }));
    }

    function draw() {
      if (!document.hidden) {
        ctx.clearRect(0, 0, width, height);
        for (let i = 0; i < flakes.length; i += 1) {
          const f = flakes[i];
          f.y += f.speedY;
          f.phase += 0.012;
          f.x += f.drift + Math.sin(f.phase) * 0.35;
          if (f.y > height + 6) { f.y = -6; f.x = Math.random() * width; }
          if (f.x > width + 6) f.x = -6;
          if (f.x < -6) f.x = width + 6;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(251, 253, 255, ${f.alpha})`;
          ctx.fill();
        }
      }
      rafId = window.requestAnimationFrame(draw);
    }

    resize();
    window.addEventListener('resize', resize, { passive: true });
    draw();
    window.addEventListener('beforeunload', () => { if (rafId) window.cancelAnimationFrame(rafId); });
  }

  /* ========================================================================
     8. Scene Navigation & Modal Helpers
     ======================================================================== */
  function showScene(sceneName, withDoorTransition = false) {
    if (!els.scenes[sceneName]) return;
    const activate = () => {
      Object.entries(els.scenes).forEach(([key, node]) => {
        node.classList.toggle('is-active', key === sceneName);
      });
      state.currentScene = sceneName;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (sceneName === 'interior') startElfIdleChatter();
      else stopElfIdleChatter();
    };

    if (withDoorTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      els.doorTransition.classList.add('is-visible');
      soundEngine.chime();
      window.setTimeout(() => {
        activate();
        window.setTimeout(() => els.doorTransition.classList.remove('is-visible'), 320);
      }, 460);
    } else {
      activate();
    }
  }

  let toastTimer = null;
  function showToast(message) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.classList.add('is-visible');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => els.toast.classList.remove('is-visible'), 3800);
  }

  function stopModalBackgroundTasks() {
    if (state.globeRafId) {
      window.cancelAnimationFrame(state.globeRafId);
      state.globeRafId = null;
    }
    if (state.sorterTimerId) {
      window.clearInterval(state.sorterTimerId);
      state.sorterTimerId = null;
    }
  }

  function openModal({ title, htmlContent, paperTheme = false }) {
    stopModalBackgroundTasks();
    els.modalTitle.textContent = title;
    els.modalBody.innerHTML = htmlContent;
    els.modalCard.classList.toggle('modal-card--paper', paperTheme);
    els.modalBackdrop.hidden = false;
    els.modalClose.focus();
  }

  function closeModal() {
    stopModalBackgroundTasks();
    els.modalBackdrop.hidden = true;
    els.modalBody.innerHTML = '';
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ========================================================================
     9. Collectibles: Snowflakes (with Exact Location Hints), Postcards & Game Awards
     ======================================================================== */
  function updateCollectibleCounters() {
    els.snowflakeCounter.textContent = `${state.foundSnowflakes.length} / 5`;
    els.postcardsCounter.textContent = `${state.unlockedPostcards.length}/${POSTCARDS_CATALOG.length}`;
    if (els.gamesCounter) {
      els.gamesCounter.textContent = `${state.earnedAwards.length}/${Object.keys(AWARDS_CATALOG).length}`;
    }

    document.querySelectorAll('[data-snowflake]').forEach((btn) => {
      const id = btn.getAttribute('data-snowflake');
      btn.classList.toggle('is-found', state.foundSnowflakes.includes(id));
    });

    renderAwardsOnLetterAndEnvelope();
  }

  function renderAwardsOnLetterAndEnvelope() {
    if (els.editorRewardsBar) {
      els.editorRewardsBar.innerHTML = state.earnedAwards
        .map((id) => AWARDS_CATALOG[id])
        .filter(Boolean)
        .map((aw) => `<span class="reward-stamp-pill">★ ${escapeHtml(aw.title)}</span>`)
        .join('');
    }
    if (els.envelopeAwardStamps) {
      els.envelopeAwardStamps.innerHTML = state.earnedAwards
        .map((id) => AWARDS_CATALOG[id])
        .filter(Boolean)
        .map((aw) => `<span class="envelope-award-chip">★ ${escapeHtml(aw.short)}</span>`)
        .join('');
    }
  }

  function unlockAward(awardId) {
    if (!AWARDS_CATALOG[awardId] || state.earnedAwards.includes(awardId)) return;
    state.earnedAwards.push(awardId);
    safeSet(STORAGE_KEYS.awards, JSON.stringify(state.earnedAwards));
    updateCollectibleCounters();
    showToast(`Получена награда: «${AWARDS_CATALOG[awardId].title}» — значок добавлен на конверт!`);
  }

  function unlockPostcard(cardId, silent = false) {
    if (state.unlockedPostcards.includes(cardId)) return;
    state.unlockedPostcards.push(cardId);
    safeSet(STORAGE_KEYS.postcards, JSON.stringify(state.unlockedPostcards));
    updateCollectibleCounters();
    if (!silent) {
      const card = POSTCARDS_CATALOG.find((c) => c.id === cardId);
      if (card) showToast(`Открыта коллекционная открытка: «${card.title}»`);
    }
  }

  function collectSnowflake(id) {
    if (state.foundSnowflakes.includes(id)) return;
    state.foundSnowflakes.push(id);
    safeSet(STORAGE_KEYS.snowflakes, JSON.stringify(state.foundSnowflakes));
    soundEngine.snowflake();
    updateCollectibleCounters();

    const count = state.foundSnowflakes.length;
    if (count >= 5) {
      unlockPostcard('aurora', true);
      showToast('Все 5 потерянных снежинок найдены! В альбоме открылась редкая открытка с санями и сиянием.');
      setElfSpeech('Невероятно! Ты собрала все пять потерянных снежинок! Загляни в альбом открыток — там ждёт подарок.');
    } else {
      showToast(`Поймана потерянная снежинка (${count} из 5)!`);
    }
  }

  function showSnowflakeLocationHint() {
    const remaining = SNOWFLAKE_LOCATIONS.filter((item) => !state.foundSnowflakes.includes(item.id));
    if (remaining.length === 0) {
      showToast('Все 5 потерянных снежинок найдены! Редкая открытка уже в твоём альбоме.');
      return;
    }
    const countsByZone = {};
    remaining.forEach((r) => {
      countsByZone[r.zone] = (countsByZone[r.zone] || 0) + 1;
    });
    const parts = Object.entries(countsByZone).map(([zone, num]) => `на ${zone}: ${num}`).join(' • ');
    showToast(`Найдено ${state.foundSnowflakes.length} из 5. Ещё ждут (${parts.replace(/на почтовом зале/g, 'в почтовом зале')})`);
  }

  function openPostcardsModal() {
    const tiles = POSTCARDS_CATALOG.map((card) => {
      const unlocked = state.unlockedPostcards.includes(card.id);
      if (unlocked) {
        return `
          <div class="postcard-tile">
            <img src="${card.img}" alt="${escapeHtml(card.title)}">
            <div class="postcard-caption">
              <strong>${escapeHtml(card.title)}</strong>
              <span>Открытка в твоей коллекции</span>
            </div>
          </div>`;
      }
      return `
        <div class="postcard-tile is-locked">
          <div style="padding:36px 16px;text-align:center;color:#b8d8e8;font-style:italic;">
            Открытка пока закрыта
          </div>
          <div class="postcard-caption">
            <strong>Тайная открытка</strong>
            <span>Подсказка: ${escapeHtml(card.hint)}</span>
          </div>
        </div>`;
    }).join('');

    openModal({
      title: `Альбом новогодних открыток (${state.unlockedPostcards.length} из ${POSTCARDS_CATALOG.length})`,
      htmlContent: `<div class="postcards-grid">${tiles}</div>`
    });
  }

  function initReturningVisitorSurprise() {
    const prevVisits = parseInt(safeGet(STORAGE_KEYS.visitCount) || '0', 10) || 0;
    const currentVisits = prevVisits + 1;
    safeSet(STORAGE_KEYS.visitCount, String(currentVisits));

    if (currentVisits >= 2) {
      let extra = '';
      const lastReceiptRaw = safeGet(STORAGE_KEYS.lastReceipt);
      if (lastReceiptRaw) {
        try {
          const rec = JSON.parse(lastReceiptRaw);
          if (rec && rec.number) {
            extra = ` Последнее отправленное с этого устройства письмо: № ${escapeHtml(rec.number)} (${escapeHtml(rec.date || '')}).`;
          }
        } catch (_) { /* ignore */ }
      }
      els.returnVisitorNote.innerHTML =
        `<strong>С возвращением в резиденцию!</strong> Эльфы уже поставили свежий чайник и оставили на столе тёплый лист бумаги.${extra}`;
      els.returnVisitorNote.hidden = false;
    }
  }

  /* ========================================================================
     10. Interactive Magic Globe Modal (True 3D Vintage Antique Earth Globe)
     ======================================================================== */
  let cachedWorldMapData = null;

  function buildVintageWorldMapData() {
    if (cachedWorldMapData) return cachedWorldMapData;

    const W = 720;
    const H = 360;
    const off = document.createElement('canvas');
    off.width = W;
    off.height = H;
    const g = off.getContext('2d');

    // 1. Antique deep Prussian-teal ocean gradient
    const seaGrad = g.createLinearGradient(0, 0, 0, H);
    seaGrad.addColorStop(0.0, '#102e3a');
    seaGrad.addColorStop(0.18, '#174453');
    seaGrad.addColorStop(0.5, '#1d5364');
    seaGrad.addColorStop(0.82, '#174453');
    seaGrad.addColorStop(1.0, '#102e3a');
    g.fillStyle = seaGrad;
    g.fillRect(0, 0, W, H);

    // Subtle vintage cartography rhumb & graticule lines
    g.strokeStyle = 'rgba(235, 208, 144, 0.16)';
    g.lineWidth = 0.85;
    for (let lon = -150; lon <= 180; lon += 30) {
      const x = ((lon + 180) / 360) * W;
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, H);
      g.stroke();
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      const y = ((90 - lat) / 180) * H;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }

    // Dashed Golden Arctic Circle (66.5 N) & Equator (0)
    g.save();
    g.setLineDash([5, 5]);
    g.strokeStyle = 'rgba(245, 214, 134, 0.42)';
    g.lineWidth = 1.15;
    const yArctic = ((90 - 66.5) / 180) * H;
    g.beginPath();
    g.moveTo(0, yArctic);
    g.lineTo(W, yArctic);
    g.stroke();
    g.strokeStyle = 'rgba(235, 208, 144, 0.28)';
    g.beginPath();
    g.moveTo(0, H / 2);
    g.lineTo(W, H / 2);
    g.stroke();
    g.restore();

    // Real simplified Earth continent & major island polygons ([lon, lat] degrees)
    const CONTINENTS = [
      // Eurasia (Europe + Scandinavia + Russia + Siberia + Asia + India + Arabia)
      [
        [-9, 37], [-9, 43], [-2, 43], [-4, 48], [2, 51], [8, 54], [10, 58], [5, 60], [10, 64],
        [18, 69], [28, 71], [32, 69], [40, 67], [44, 66], [52, 68], [60, 69], [70, 72], [84, 74],
        [104, 77], [122, 73], [140, 72], [160, 70], [178, 66], [170, 60], [162, 58], [156, 51],
        [152, 59], [142, 54], [136, 44], [130, 41], [129, 35], [126, 37], [122, 40], [120, 35],
        [122, 30], [116, 23], [109, 20], [108, 12], [103, 10], [103, 2], [99, 8], [96, 16],
        [90, 22], [85, 19], [80, 9], [77, 8], [72, 21], [67, 25], [58, 25], [56, 22], [59, 22],
        [52, 16], [44, 13], [35, 28], [36, 36], [27, 36], [26, 41], [23, 37], [19, 40], [14, 45],
        [16, 41], [12, 42], [7, 44], [3, 42], [-5, 36]
      ],
      // Great Britain
      [[-5, 50], [-3, 55], [-6, 58], [-2, 58], [1, 53], [1, 51]],
      // Ireland
      [[-10, 52], [-9, 55], [-6, 55], [-6, 52]],
      // Iceland
      [[-24, 64], [-22, 66], [-14, 66], [-14, 64]],
      // Svalbard
      [[11, 77], [16, 80], [26, 79], [20, 77]],
      // Novaya Zemlya
      [[52, 71], [57, 74], [67, 77], [68, 76], [60, 73], [56, 70]],
      // Japan
      [[130, 32], [135, 35], [141, 38], [145, 44], [141, 44], [139, 36], [132, 33]],
      // Greenland
      [[-44, 60], [-52, 64], [-56, 72], [-70, 77], [-55, 82], [-30, 83], [-18, 80], [-20, 72], [-34, 66]],
      // North America (Alaska + Canada + USA + Mexico + Central America)
      [
        [-168, 65], [-162, 70], [-140, 70], [-125, 70], [-110, 68], [-94, 68], [-82, 65],
        [-92, 60], [-92, 55], [-80, 52], [-78, 62], [-64, 60], [-55, 52], [-66, 44],
        [-70, 41], [-76, 35], [-81, 25], [-83, 29], [-90, 29], [-97, 26], [-96, 19],
        [-88, 21], [-83, 15], [-80, 9], [-85, 10], [-93, 15], [-105, 20], [-110, 24],
        [-117, 32], [-124, 42], [-124, 49], [-136, 58], [-152, 60], [-162, 55], [-166, 61]
      ],
      // Baffin Island
      [[-80, 72], [-66, 70], [-62, 64], [-74, 64]],
      // Cuba
      [[-84, 22], [-75, 20], [-74, 21], [-82, 23]],
      // Africa
      [
        [-17, 15], [-15, 22], [-6, 35], [10, 37], [15, 32], [25, 32], [33, 31],
        [43, 12], [51, 11], [41, -2], [40, -15], [35, -24], [28, -33], [18, -34],
        [14, -22], [12, -6], [9, 4], [-5, 5], [-14, 10]
      ],
      // Madagascar
      [[44, -25], [47, -25], [50, -13], [48, -13], [44, -19]],
      // South America
      [
        [-80, 9], [-72, 12], [-62, 10], [-50, 1], [-35, -6], [-38, -15],
        [-42, -23], [-53, -34], [-65, -42], [-68, -54], [-74, -52],
        [-72, -36], [-71, -18], [-81, -5], [-78, 2]
      ],
      // Australia
      [
        [114, -22], [122, -18], [131, -12], [137, -15], [142, -11],
        [153, -27], [150, -37], [138, -35], [128, -32], [115, -34], [113, -26]
      ],
      // New Guinea & Borneo & Sumatra
      [[131, -2], [141, -3], [150, -10], [141, -8], [133, -4]],
      [[109, 2], [117, 6], [118, -3], [111, -3]],
      [[95, 5], [105, -5], [103, -6], [95, 2]],
      // New Zealand
      [[167, -46], [174, -41], [178, -37], [173, -35], [171, -43]],
      // Antarctica
      [[-180, -72], [-120, -74], [-60, -65], [0, -71], [70, -69], [140, -68], [180, -73], [180, -90], [-180, -90]]
    ];

    function tracePoly(pts) {
      g.beginPath();
      pts.forEach(([lon, lat], idx) => {
        const x = ((lon + 180) / 360) * W;
        const y = ((90 - lat) / 180) * H;
        if (idx === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      });
      g.closePath();
    }

    // 2. Soft coastal turquoise shallow-water aura
    g.save();
    g.shadowColor = 'rgba(116, 206, 214, 0.55)';
    g.shadowBlur = 9;
    g.fillStyle = '#256c7a';
    CONTINENTS.forEach((poly) => { tracePoly(poly); g.fill(); });
    g.restore();

    // 3. Vintage parchment-gold landmass fill with delicate winter snow at northern latitudes
    const landGrad = g.createLinearGradient(0, 0, 0, H);
    landGrad.addColorStop(0.0, '#eef6fa');
    landGrad.addColorStop(0.14, '#e5f0f4');
    landGrad.addColorStop(0.24, '#e8d9b4');
    landGrad.addColorStop(0.55, '#dfc896');
    landGrad.addColorStop(0.84, '#d9c18e');
    landGrad.addColorStop(0.92, '#edf5fa');
    landGrad.addColorStop(1.0, '#f5fbff');

    g.fillStyle = landGrad;
    g.strokeStyle = '#6c4d24';
    g.lineWidth = 1.35;
    g.lineJoin = 'round';
    CONTINENTS.forEach((poly) => {
      tracePoly(poly);
      g.fill();
      g.stroke();
    });

    // 4. Polar ice cap soft shimmer at North Pole
    const polarGrad = g.createLinearGradient(0, 0, 0, H * 0.14);
    polarGrad.addColorStop(0, 'rgba(244, 250, 255, 0.92)');
    polarGrad.addColorStop(0.65, 'rgba(224, 240, 249, 0.45)');
    polarGrad.addColorStop(1, 'rgba(224, 240, 249, 0)');
    g.fillStyle = polarGrad;
    g.fillRect(0, 0, W, H * 0.14);

    const imgData = g.getImageData(0, 0, W, H);
    cachedWorldMapData = { width: W, height: H, data: imgData.data };
    return cachedWorldMapData;
  }

  function openMagicGlobeModal() {
    soundEngine.snowflake();
    const city = GLOBE_STOPS[0];

    openModal({
      title: 'Волшебный глобус Северного полюса',
      htmlContent: `
        <div class="globe-modal-wrap">
          <div class="globe-stand-stage">
            <!-- Vintage Brass Meridian Ring & Carved Walnut Stand -->
            <svg class="globe-stand-svg" viewBox="0 0 300 334" fill="none" aria-hidden="true">
              <defs>
                <linearGradient id="brassRing" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#f3d896"/>
                  <stop offset="50%" stop-color="#c6963e"/>
                  <stop offset="100%" stop-color="#7c5618"/>
                </linearGradient>
                <linearGradient id="walnutBase" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#653b21"/>
                  <stop offset="55%" stop-color="#422413"/>
                  <stop offset="100%" stop-color="#271309"/>
                </linearGradient>
              </defs>
              <path d="M150 11 A131 131 0 1 1 150 273" stroke="url(#brassRing)" stroke-width="9" stroke-linecap="round"/>
              <path d="M150 16 A126 126 0 1 1 150 268" stroke="#472e0b" stroke-opacity="0.45" stroke-width="1.4" stroke-dasharray="3 5"/>
              <circle cx="150" cy="12" r="7" fill="url(#brassRing)" stroke="#5b3d0f" stroke-width="1.5"/>
              <rect x="145" y="18" width="10" height="9" rx="2" fill="url(#brassRing)"/>
              <rect x="144" y="261" width="12" height="14" rx="2" fill="url(#brassRing)"/>
              <path d="M138 274 L162 274 L158 296 L142 296 Z" fill="url(#brassRing)" stroke="#5b3d0f" stroke-width="1.2"/>
              <ellipse cx="150" cy="300" rx="52" ry="9" fill="#7c4b2b" stroke="#d4a853" stroke-width="1.2"/>
              <path d="M98 300 L86 318 C86 325 214 325 214 318 L202 300 Z" fill="url(#walnutBase)" stroke="#c89a45" stroke-width="1.4"/>
              <ellipse cx="150" cy="319" rx="64" ry="8" fill="#321a0d" stroke="#d4a853" stroke-opacity="0.55" stroke-width="1.2"/>
            </svg>

            <div class="globe-canvas-shell" id="globe-shell" title="Потяни пальцем или мышкой, чтобы покрутить глобус">
              <canvas id="magic-globe-canvas" width="240" height="240"></canvas>
            </div>
          </div>

          <p class="globe-drag-hint">Покрути глобус пальцем или нажми кнопку, чтобы проследить маршрут до Екатеринбурга</p>

          <div class="globe-route-card">
            <span class="globe-route-tag" id="globe-route-region">${escapeHtml(city.region)}</span>
            <p class="globe-route-text" id="globe-route-text">${escapeHtml(city.text)}</p>
          </div>

          <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;">
            <button type="button" class="btn-primary" id="btn-spin-globe-modal">Покрутить глобус</button>
            <button type="button" class="btn-secondary" id="btn-focus-ekb">Навести на Екатеринбург</button>
          </div>
        </div>
      `
    });

    const canvas = document.getElementById('magic-globe-canvas');
    const shell = document.getElementById('globe-shell');
    const spinBtn = document.getElementById('btn-spin-globe-modal');
    const focusBtn = document.getElementById('btn-focus-ekb');
    if (!canvas || !shell) return;

    const ctx = canvas.getContext('2d');
    const SIZE = canvas.width;
    const CX = SIZE / 2;
    const CY = SIZE / 2;
    const R = SIZE * 0.485;
    const TILT_RAD = (28 * Math.PI) / 180;
    const cosT = Math.cos(TILT_RAD);
    const sinT = Math.sin(TILT_RAD);

    const mapTex = buildVintageWorldMapData();
    const mapW = mapTex.width;
    const mapH = mapTex.height;
    const mapBytes = mapTex.data;

    const frameImg = ctx.createImageData(SIZE, SIZE);
    const frameBytes = frameImg.data;

    const pixIndices = [];
    const pixRowOff = [];
    const pixDLonU = [];
    const pixShade = [];
    const pixSpec = [];

    const lx = -0.46;
    const ly = 0.48;
    const lz = 0.746;

    for (let py = 0; py < SIZE; py += 1) {
      const sy = (CY - py) / R;
      for (let px = 0; px < SIZE; px += 1) {
        const sx = (px - CX) / R;
        const r2 = sx * sx + sy * sy;
        if (r2 > 1.0) continue;
        const sz = Math.sqrt(1.0 - r2);

        const wx = sx;
        const wy = sy * cosT + sz * sinT;
        const wz = -sy * sinT + sz * cosT;

        const lat = Math.asin(Math.max(-1, Math.min(1, wy)));
        const dLon = Math.atan2(wx, wz);

        const vRow = Math.min(mapH - 1, Math.max(0, Math.floor(((Math.PI / 2 - lat) / Math.PI) * mapH)));
        const uNorm = dLon / (Math.PI * 2);

        const ndl = Math.max(0, sx * lx + sy * ly + sz * lz);
        const limb = Math.pow(sz, 0.32);
        const shade = (0.34 + 0.78 * ndl) * (0.48 + 0.52 * limb);
        const spec = Math.pow(Math.max(0, sx * -0.35 + sy * 0.42 + sz * 0.837), 22) * 58;

        pixIndices.push((py * SIZE + px) * 4);
        pixRowOff.push(vRow * mapW);
        pixDLonU.push(uNorm);
        pixShade.push(shade);
        pixSpec.push(spec);
      }
    }

    const totalSpherePixels = pixIndices.length;

    function projectLatLon(latDeg, lonDeg, centerLonRad) {
      const lat = (latDeg * Math.PI) / 180;
      const lon = (lonDeg * Math.PI) / 180;
      const dLon = lon - centerLonRad;
      const wx = Math.cos(lat) * Math.sin(dLon);
      const wy = Math.sin(lat);
      const wz = Math.cos(lat) * Math.cos(dLon);
      const sx = wx;
      const sy = wy * cosT - wz * sinT;
      const sz = wy * sinT + wz * cosT;
      return { x: CX + sx * R, y: CY - sy * R, z: sz };
    }

    const ekbLonRad = (city.lon * Math.PI) / 180;
    let centerLon = ekbLonRad;
    let targetLon = ekbLonRad;
    let isSeekingTarget = false;
    let velocity = 0;
    let dragging = false;
    let lastX = 0;
    let sleighPhase = 0;

    function shortestAngleDelta(from, to) {
      let d = (to - from) % (Math.PI * 2);
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      return d;
    }

    if (spinBtn) {
      spinBtn.addEventListener('click', () => {
        soundEngine.chime();
        // Full scenic 360-degree spin landing smoothly right back on Yekaterinburg
        targetLon = centerLon + Math.PI * 2 + shortestAngleDelta(centerLon, ekbLonRad);
        isSeekingTarget = true;
        sleighPhase = 0;
        setElfSpeech('Глобус совершил круг и снова указал на Екатеринбург — маршрут почтовых саней проложен!');
      });
    }

    if (focusBtn) {
      focusBtn.addEventListener('click', () => {
        soundEngine.snowflake();
        targetLon = centerLon + shortestAngleDelta(centerLon, ekbLonRad);
        isSeekingTarget = true;
        sleighPhase = 0;
        setElfSpeech('Вот он — Екатеринбург! От Северного полюса сюда ведёт прямой золотой путь.');
      });
    }

    shell.addEventListener('pointerdown', (e) => {
      dragging = true;
      isSeekingTarget = false;
      lastX = e.clientX;
      velocity = 0;
      if (shell.setPointerCapture) shell.setPointerCapture(e.pointerId);
    });

    shell.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      centerLon -= dx * 0.014;
      velocity = -dx * 0.0045;
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
    };
    shell.addEventListener('pointerup', endDrag);
    shell.addEventListener('pointercancel', endDrag);

    function drawGeodesicArc(latA, lonA, latB, lonB) {
      const steps = 32;
      const pA = [
        Math.cos((latA * Math.PI) / 180) * Math.cos((lonA * Math.PI) / 180),
        Math.cos((latA * Math.PI) / 180) * Math.sin((lonA * Math.PI) / 180),
        Math.sin((latA * Math.PI) / 180)
      ];
      const pB = [
        Math.cos((latB * Math.PI) / 180) * Math.cos((lonB * Math.PI) / 180),
        Math.cos((latB * Math.PI) / 180) * Math.sin((lonB * Math.PI) / 180),
        Math.sin((latB * Math.PI) / 180)
      ];

      ctx.save();
      ctx.beginPath();
      let started = false;
      let sparkPt = null;
      const sparkStep = Math.floor(sleighPhase * steps);

      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        const ix = pA[0] * (1 - t) + pB[0] * t;
        const iy = pA[1] * (1 - t) + pB[1] * t;
        const iz = pA[2] * (1 - t) + pB[2] * t;
        const len = Math.sqrt(ix * ix + iy * iy + iz * iz) || 1;
        const lat = (Math.asin(iz / len) * 180) / Math.PI;
        const lon = (Math.atan2(iy / len, ix / len) * 180) / Math.PI;
        const proj = projectLatLon(lat, lon, centerLon);
        if (proj.z > 0.02) {
          if (!started) { ctx.moveTo(proj.x, proj.y); started = true; }
          else ctx.lineTo(proj.x, proj.y);
          if (i === sparkStep) sparkPt = proj;
        } else {
          started = false;
        }
      }

      ctx.setLineDash([5, 3]);
      ctx.strokeStyle = 'rgba(255, 232, 146, 0.96)';
      ctx.lineWidth = 2.3;
      ctx.stroke();
      ctx.restore();

      if (sparkPt) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(sparkPt.x, sparkPt.y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#fff9d6';
        ctx.shadowColor = '#ffd25a';
        ctx.shadowBlur = 12;
        ctx.fill();
        ctx.restore();
      }
    }

    function drawGlobe() {
      if (els.modalBackdrop.hidden) {
        state.globeRafId = null;
        return;
      }

      if (!dragging) {
        if (isSeekingTarget) {
          const delta = targetLon - centerLon;
          if (Math.abs(delta) < 0.008) {
            centerLon = ekbLonRad;
            isSeekingTarget = false;
            velocity = 0;
          } else {
            centerLon += delta * 0.085;
          }
        } else {
          centerLon += velocity;
          velocity *= 0.93;
          if (Math.abs(velocity) < 0.0002) velocity = 0;
        }
      }

      sleighPhase = (sleighPhase + 0.0085) % 1;

      const centerU = centerLon / (Math.PI * 2) + 0.5;
      for (let i = 0; i < totalSpherePixels; i += 1) {
        let u = pixDLonU[i] + centerU;
        u = u - Math.floor(u);
        const srcIdx = (pixRowOff[i] + ((u * mapW) | 0)) * 4;
        const dstIdx = pixIndices[i];
        const sh = pixShade[i];
        const sp = pixSpec[i];

        const r = mapBytes[srcIdx] * sh + sp;
        const g = mapBytes[srcIdx + 1] * sh + sp;
        const b = mapBytes[srcIdx + 2] * sh + sp * 0.85;

        frameBytes[dstIdx] = r > 255 ? 255 : r;
        frameBytes[dstIdx + 1] = g > 255 ? 255 : g;
        frameBytes[dstIdx + 2] = b > 255 ? 255 : b;
        frameBytes[dstIdx + 3] = 255;
      }

      ctx.putImageData(frameImg, 0, 0);

      ctx.save();
      ctx.beginPath();
      ctx.arc(CX, CY, R, 0, Math.PI * 2);
      ctx.clip();

      // Single Golden Route from North Pole to Yekaterinburg
      drawGeodesicArc(89.5, city.lon, city.lat, city.lon);

      // Glowing North Pole Star
      const pole = projectLatLon(90, 0, centerLon);
      if (pole.z > 0) {
        ctx.beginPath();
        ctx.arc(pole.x, pole.y, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = '#fff9d6';
        ctx.shadowColor = '#ffd56b';
        ctx.shadowBlur = 12;
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // Yekaterinburg Pin & Label (only city on the globe)
      const pt = projectLatLon(city.lat, city.lon, centerLon);
      if (pt.z > 0.05) {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = '#e63946';
        ctx.strokeStyle = '#fff8e2';
        ctx.lineWidth = 1.8;
        ctx.fill();
        ctx.stroke();

        ctx.font = '600 11.5px Georgia, serif';
        const label = city.name;
        const tw = ctx.measureText(label).width;
        const lxPos = Math.min(SIZE - tw - 12, Math.max(10, pt.x - tw / 2));
        const lyPos = Math.min(SIZE - 14, Math.max(22, pt.y + 19));
        ctx.fillStyle = 'rgba(12, 31, 25, 0.88)';
        ctx.fillRect(lxPos - 6, lyPos - 12, tw + 12, 16);
        ctx.strokeStyle = 'rgba(212, 168, 83, 0.65)';
        ctx.lineWidth = 1;
        ctx.strokeRect(lxPos - 6, lyPos - 12, tw + 12, 16);
        ctx.fillStyle = '#f8e3a8';
        ctx.fillText(label, lxPos, lyPos);
      }

      ctx.beginPath();
      ctx.arc(CX, CY, R - 0.8, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(235, 208, 144, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.restore();

      state.globeRafId = window.requestAnimationFrame(drawGlobe);
    }

    drawGlobe();
  }

  /* ========================================================================
     11. Optional Mini-Games Hub («Уголок игр эльфов»)
     ======================================================================== */
  function openGamesHubModal(initialTab = 'sorter') {
    soundEngine.chime();
    openModal({
      title: 'Уголок игр почтовых эльфов',
      htmlContent: `
        <p style="margin:0 0 12px;font-size:0.9rem;color:#b8d8e8;">
          Необязательные зимние мини-игры: помоги эльфам и получи золотые значки прямо на свой конверт!
        </p>
        <div class="games-tabs">
          <button type="button" class="game-tab-btn" id="tab-sorter">Сортировка писем</button>
          <button type="button" class="game-tab-btn" id="tab-memory">Волшебные пары</button>
        </div>
        <div id="game-stage-container"></div>
      `
    });

    const tabSorter = document.getElementById('tab-sorter');
    const tabMemory = document.getElementById('tab-memory');
    const container = document.getElementById('game-stage-container');

    function switchTab(tab) {
      stopModalBackgroundTasks();
      tabSorter.classList.toggle('is-active', tab === 'sorter');
      tabMemory.classList.toggle('is-active', tab === 'memory');
      if (tab === 'sorter') mountSorterGame(container);
      else mountMemoryGame(container);
    }

    tabSorter.addEventListener('click', () => switchTab('sorter'));
    tabMemory.addEventListener('click', () => switchTab('memory'));
    switchTab(initialTab);
  }

  function mountSorterGame(container) {
    const items = [
      { type: 'urgent', tag: 'Срочно', text: '«Нужен первый пушистый снег до полуночи!»' },
      { type: 'dream', tag: 'Мечта', text: '«Хочу увидеть настоящее Северное сияние»' },
      { type: 'gift', tag: 'Сюрприз', text: '«Тёплый свитер с оленями и кружка какао»' },
      { type: 'urgent', tag: 'Срочно', text: '«Пожалуйста, зажгите звёзды над ёлкой!»' },
      { type: 'dream', tag: 'Мечта', text: '«Пусть новый год принесёт много смеха и путешествий»' },
      { type: 'gift', tag: 'Сюрприз', text: '«Книга зимних сказок в золотом переплёте»' },
      { type: 'dream', tag: 'Мечта', text: '«Желаю, чтобы близкие всегда были рядом»' },
      { type: 'gift', tag: 'Сюрприз', text: '«Набор красок и альбом для зимних пейзажей»' },
      { type: 'urgent', tag: 'Срочно', text: '«Экспресс-привет от снегирей на Северный полюс!»' }
    ];

    let score = 0;
    let timeLeft = 30;
    let running = false;
    let currentItem = items[0];
    const targetScore = 12;

    const alreadyWon = state.earnedAwards.includes('sorter');

    container.innerHTML = `
      <div class="game-hud">
        <span>Отсортировано: <strong id="sorter-score">0</strong> / ${targetScore}</span>
        <span>Время: <strong id="sorter-time">30</strong> с</span>
      </div>
      <div class="sorter-letter-box" id="sorter-box">
        <span class="sorter-badge sorter-badge--dream" id="sorter-badge">Готовы?</span>
        <p class="sorter-letter-text" id="sorter-text">Разложи 12 писем по нужным мешкам за 30 секунд!</p>
      </div>
      <div class="sorter-bags">
        <button type="button" class="sorter-bag-btn" data-bag="urgent" disabled>Срочные<br>письма</button>
        <button type="button" class="sorter-bag-btn" data-bag="dream" disabled>Мечты и<br>желания</button>
        <button type="button" class="sorter-bag-btn" data-bag="gift" disabled>Посылки и<br>сюрпризы</button>
      </div>
      <div style="text-align:center;margin-top:14px;">
        <button type="button" class="btn-primary" id="btn-sorter-start">Начать сортировку</button>
      </div>
      <div class="game-reward-banner" id="sorter-reward-note">
        ${alreadyWon ? '★ Награда «Помощник Эльфа» уже на твоём конверте! Можно сыграть ещё раз.' : 'Награда за 12 писем: золотой значок «Помощник Эльфа» на конверт.'}
      </div>
    `;

    const scoreEl = document.getElementById('sorter-score');
    const timeEl = document.getElementById('sorter-time');
    const badgeEl = document.getElementById('sorter-badge');
    const textEl = document.getElementById('sorter-text');
    const startBtn = document.getElementById('btn-sorter-start');
    const rewardEl = document.getElementById('sorter-reward-note');
    const bagBtns = Array.from(container.querySelectorAll('[data-bag]'));

    function pickNext() {
      currentItem = items[Math.floor(Math.random() * items.length)];
      badgeEl.className = `sorter-badge sorter-badge--${currentItem.type}`;
      badgeEl.textContent = currentItem.tag;
      textEl.textContent = currentItem.text;
    }

    function finishGame(won) {
      running = false;
      stopModalBackgroundTasks();
      bagBtns.forEach((b) => { b.disabled = true; });
      startBtn.disabled = false;
      startBtn.textContent = 'Сыграть ещё раз';
      if (won) {
        soundEngine.celebrate();
        unlockAward('sorter');
        badgeEl.className = 'sorter-badge sorter-badge--gift';
        badgeEl.textContent = 'Победа!';
        textEl.textContent = 'Все письма разложены идеально! Эльфы в восторге!';
        rewardEl.textContent = '★ Награда «Помощник Эльфа» получена и украшает твой конверт!';
      } else {
        badgeEl.className = 'sorter-badge sorter-badge--urgent';
        badgeEl.textContent = 'Время вышло';
        textEl.textContent = `Успели разобрать ${score} из ${targetScore} писем. Попробуй ещё раз!`;
      }
    }

    startBtn.addEventListener('click', () => {
      score = 0;
      timeLeft = 30;
      running = true;
      scoreEl.textContent = '0';
      timeEl.textContent = '30';
      startBtn.disabled = true;
      bagBtns.forEach((b) => { b.disabled = false; });
      pickNext();
      soundEngine.chime();

      stopModalBackgroundTasks();
      state.sorterTimerId = window.setInterval(() => {
        timeLeft -= 1;
        timeEl.textContent = String(timeLeft);
        if (timeLeft <= 0) finishGame(score >= targetScore);
      }, 1000);
    });

    bagBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!running) return;
        const chosen = btn.getAttribute('data-bag');
        if (chosen === currentItem.type) {
          score += 1;
          scoreEl.textContent = String(score);
          soundEngine.snowflake();
          if (score >= targetScore) {
            finishGame(true);
            return;
          }
          pickNext();
        } else {
          soundEngine.error();
          score = Math.max(0, score - 1);
          scoreEl.textContent = String(score);
          showToast('Ой, этот конверт в другой мешок!');
        }
      });
    });
  }

  function mountMemoryGame(container) {
    const symbols = [
      { id: 'star', label: 'Звезда', svg: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z"/></svg>' },
      { id: 'tree', label: 'Ёлка', svg: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2L5 11h4l-3 7h5v4h2v-4h5l-3-7h4L12 2z"/></svg>' },
      { id: 'letter', label: 'Письмо', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>' },
      { id: 'flake', label: 'Снежинка', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="12" y1="2" x2="12" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="5" y1="5" x2="19" y2="19"/><line x1="19" y1="5" x2="5" y2="19"/></svg>' },
      { id: 'gift', label: 'Подарок', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="8" width="18" height="13" rx="2"/><line x1="12" y1="8" x2="12" y2="21"/><line x1="3" y1="13" x2="21" y2="13"/><path d="M12 8C9 4 6 5 8 8M12 8c3-4 6-3 4 0"/></svg>' },
      { id: 'bell', label: 'Колокол', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>' }
    ];

    let deck = [...symbols, ...symbols].sort(() => Math.random() - 0.5);
    let flipped = [];
    let matchedCount = 0;
    let moves = 0;
    let lockBoard = false;

    function renderBoard() {
      const alreadyWon = state.earnedAwards.includes('memory');
      container.innerHTML = `
        <div class="game-hud">
          <span>Найдено пар: <strong id="mem-pairs">${matchedCount}</strong> / 6</span>
          <span>Ходов: <strong id="mem-moves">${moves}</strong></span>
        </div>
        <div class="memory-grid" id="memory-grid"></div>
        <div style="text-align:center;">
          <button type="button" class="btn-secondary" id="btn-mem-restart">Перемешать марки</button>
        </div>
        <div class="game-reward-banner" id="mem-reward-note">
          ${alreadyWon ? '★ Награда «Орден Северной Звезды» уже на твоём конверте!' : 'Собери все 6 пар, чтобы получить «Орден Северной Звезды» на конверт.'}
        </div>
      `;

      const grid = document.getElementById('memory-grid');
      const pairsEl = document.getElementById('mem-pairs');
      const movesEl = document.getElementById('mem-moves');
      const rewardEl = document.getElementById('mem-reward-note');
      document.getElementById('btn-mem-restart').addEventListener('click', () => {
        deck = [...symbols, ...symbols].sort(() => Math.random() - 0.5);
        flipped = [];
        matchedCount = 0;
        moves = 0;
        lockBoard = false;
        renderBoard();
      });

      deck.forEach((card, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'memory-card';
        btn.dataset.index = String(idx);
        btn.innerHTML = '<span>❄</span>';
        btn.addEventListener('click', () => {
          if (lockBoard || btn.classList.contains('is-open') || btn.classList.contains('is-matched')) return;
          btn.classList.add('is-open');
          btn.innerHTML = `${card.svg}<span>${card.label}</span>`;
          soundEngine.chime();
          flipped.push({ btn, card });

          if (flipped.length === 2) {
            moves += 1;
            movesEl.textContent = String(moves);
            const [first, second] = flipped;
            if (first.card.id === second.card.id) {
              first.btn.classList.add('is-matched');
              second.btn.classList.add('is-matched');
              flipped = [];
              matchedCount += 1;
              pairsEl.textContent = String(matchedCount);
              soundEngine.snowflake();
              if (matchedCount === 6) {
                soundEngine.celebrate();
                unlockAward('memory');
                rewardEl.textContent = '★ Все 6 пар найдены! «Орден Северной Звезды» украшает твой конверт!';
              }
            } else {
              lockBoard = true;
              window.setTimeout(() => {
                first.btn.classList.remove('is-open');
                second.btn.classList.remove('is-open');
                first.btn.innerHTML = '<span>❄</span>';
                second.btn.innerHTML = '<span>❄</span>';
                flipped = [];
                lockBoard = false;
              }, 700);
            }
          }
        });
        grid.appendChild(btn);
      });
    }

    renderBoard();
  }

  /* ========================================================================
     12. Interior Room Interactions (3-Mode Garland, Fireplace, Globe, Easter Eggs)
     ======================================================================== */
  let elfLineCursor = 0;

  function setElfSpeech(text) {
    if (els.elfBubbleText) els.elfBubbleText.textContent = text;
  }

  function startElfIdleChatter() {
    stopElfIdleChatter();
    state.elfIdleTimer = window.setInterval(() => {
      if (state.currentScene !== 'interior' || document.hidden) return;
      elfLineCursor = (elfLineCursor + 1) % ELF_LINES.length;
      setElfSpeech(ELF_LINES[elfLineCursor]);
    }, 15000);
  }

  function stopElfIdleChatter() {
    if (state.elfIdleTimer) {
      window.clearInterval(state.elfIdleTimer);
      state.elfIdleTimer = null;
    }
  }

  function applyGarlandMode() {
    if (!els.roomStage) return;
    els.roomStage.classList.remove('garland-off', 'garland-warm', 'garland-festive');
    const modeClasses = ['garland-off', 'garland-warm', 'garland-festive'];
    const labels = ['Гирлянда: выкл', 'Гирлянда: золото', 'Гирлянда: сияние'];
    els.roomStage.classList.add(modeClasses[state.garlandMode]);
    if (els.chipTree) els.chipTree.classList.toggle('is-active-toggle', state.garlandMode > 0);
    if (els.chipTreeLabel) els.chipTreeLabel.textContent = labels[state.garlandMode];
  }

  function handleRoomAction(action) {
    switch (action) {
      case 'write':
        soundEngine.chime();
        showScene('editor');
        break;

      case 'fireplace':
        state.fireplaceStoked = !state.fireplaceStoked;
        els.roomStage.classList.toggle('is-fireplace-stoked', state.fireplaceStoked);
        if (els.chipFireplace) els.chipFireplace.classList.toggle('is-active-toggle', state.fireplaceStoked);
        soundEngine.warmCrack();
        setElfSpeech(
          state.fireplaceStoked
            ? 'Ох, как уютно затрещали поленья! В зале сразу стало теплее и светлее.'
            : 'Огонь в камине мягко потрескивает и согревает почтовый зал.'
        );
        break;

      case 'tree':
        state.garlandMode = (state.garlandMode + 1) % 3;
        applyGarlandMode();
        soundEngine.chime();
        if (state.garlandMode === 2) {
          setElfSpeech('Праздничное сияние включено! Огоньки переливаются на ёлке и под потолком.');
        } else if (state.garlandMode === 1) {
          setElfSpeech('Тёплое золотое свечение — идеально для спокойного написания письма.');
        } else {
          setElfSpeech('Гирлянда притихла, чтобы ярче сияло Северное сияние за окном.');
        }
        break;

      case 'globe':
        openMagicGlobeModal();
        break;

      case 'letters': {
        soundEngine.chime();
        const itemsHtml = DECORATIVE_SAMPLE_LETTERS.map(
          (item) => `
            <article class="sample-letter-item">
              <h4 class="sample-letter-author">${escapeHtml(item.author)}</h4>
              <p class="sample-letter-text">${escapeHtml(item.text)}</p>
            </article>`
        ).join('');
        openModal({
          title: 'Стопка сказочных писем',
          htmlContent:
            '<p style="margin-top:0;color:#b8d8e8;font-size:0.9rem;">Несколько декоративных посланий от лесных жителей — для вдохновения:</p>' +
            `<div class="sample-letters-grid">${itemsHtml}</div>`
        });
        break;
      }

      case 'cat':
        soundEngine.warmCrack();
        setElfSpeech('Мур-р-р… Почтовый кот Бублик жмурится от тепла камина и желает тебе самого доброго года!');
        unlockPostcard('cat');
        break;

      case 'gift':
        soundEngine.chime();
        unlockPostcard('workshop');
        openModal({
          title: 'Скрытая коробка с подарком',
          htmlContent: `
            <p style="margin-top:0;line-height:1.7;">Ты заметила нарядную коробку на верхней полке! Внутри — записка от эльфов-упаковщиков:</p>
            <blockquote style="margin:14px 0;padding:14px 16px;border-left:3px solid #d4a853;background:rgba(12,31,25,0.65);border-radius:8px;font-style:italic;">
              «Самые тёплые подарки — те, которые выбирают с любовью и без спешки. Не забудь написать о том, что искренне радует именно тебя!»
            </blockquote>
          `
        });
        break;

      case 'secret-room':
        soundEngine.chime();
        unlockPostcard('workshop');
        openModal({
          title: 'Тайная мастерская эльфов',
          htmlContent: `
            <img src="./assets/illustrations/elf-workshop.jpg?v=6" alt="Тайная мастерская почтовых эльфов" style="width:100%;border-radius:10px;margin-bottom:14px;border:1px solid rgba(212,168,83,0.45);">
            <p style="margin:0;line-height:1.7;">За крошечной дверцей под полками кипит весёлая ночная работа: три почтовых эльфа плавят бордовый сургуч для печатей, перевязывают подарки золотыми лентами и заваривают горячее какао с корицей рядом с латунными трубами пневмопочты.</p>
          `
        });
        break;

      case 'elf':
        soundEngine.chime();
        elfLineCursor = (elfLineCursor + 1) % ELF_LINES.length;
        setElfSpeech(ELF_LINES[elfLineCursor]);
        break;

      default:
        break;
    }
  }

  /* ========================================================================
     13. Letter Editor, Local Draft Recovery & Preview
     ======================================================================== */
  function initLetterEditor() {
    const savedText = CONFIG.enableLocalDraft ? safeGet(STORAGE_KEYS.draftText) : null;
    const savedName = CONFIG.enableLocalDraft ? safeGet(STORAGE_KEYS.draftName) : null;

    if (savedText !== null) {
      els.letterText.value = savedText;
      els.draftStatus.textContent = 'Восстановлен сохранённый локальный черновик';
    } else {
      els.letterText.value = DEFAULT_STARTER_TEXT;
    }

    if (savedName !== null) els.senderName.value = savedName;
    updateCharCounter();

    const onDraftInput = () => {
      updateCharCounter();
      hideEditorAlert();
      resetClearConfirm();
      if (CONFIG.enableLocalDraft) {
        safeSet(STORAGE_KEYS.draftText, els.letterText.value);
        safeSet(STORAGE_KEYS.draftName, els.senderName.value);
        els.draftStatus.textContent = 'Черновик сохранён локально';
      }
    };

    els.letterText.addEventListener('input', onDraftInput);
    els.senderName.addEventListener('input', onDraftInput);
  }

  function updateCharCounter() {
    els.charCounter.textContent = `Символов: ${els.letterText.value.length}`;
  }
  function showEditorAlert(msg) { els.editorAlert.textContent = msg; els.editorAlert.hidden = false; }
  function hideEditorAlert() { els.editorAlert.hidden = true; els.editorAlert.textContent = ''; }

  function resetClearConfirm() {
    state.clearArmed = false;
    if (state.clearTimer) { window.clearTimeout(state.clearTimer); state.clearTimer = null; }
    els.btnClearLetter.textContent = 'Очистить письмо';
  }

  function handleClearLetter() {
    if (!els.letterText.value.trim() && !els.senderName.value.trim()) {
      showToast('Лист уже чистый');
      return;
    }
    if (!state.clearArmed) {
      state.clearArmed = true;
      els.btnClearLetter.textContent = 'Точно очистить? Нажми ещё раз';
      state.clearTimer = window.setTimeout(resetClearConfirm, 4500);
      return;
    }
    els.letterText.value = '';
    els.senderName.value = '';
    safeRemove(STORAGE_KEYS.draftText);
    safeRemove(STORAGE_KEYS.draftName);
    updateCharCounter();
    els.draftStatus.textContent = 'Лист очищен';
    resetClearConfirm();
    els.letterText.focus();
  }

  function openLetterPreview() {
    const body = els.letterText.value.trim();
    const sender = els.senderName.value.trim();
    if (!body) {
      showEditorAlert('Сначала напиши хотя бы несколько слов, чтобы посмотреть предпросмотр письма.');
      return;
    }
    const todayStr = formatRussianDate(new Date());
    const signatureHtml = sender
      ? `<div class="preview-signature">С теплом, ${escapeHtml(sender)}</div>`
      : '<div class="preview-signature">С верой в чудо</div>';

    openModal({
      title: 'Дорогой Дедушка Мороз!',
      paperTheme: true,
      htmlContent: `
        <div style="font-size:0.84rem;color:#594738;margin-bottom:10px;">${escapeHtml(todayStr)}</div>
        <div class="preview-letter-body">${escapeHtml(body)}</div>
        ${signatureHtml}
      `
    });
  }

  /* ========================================================================
     14. Envelope Sealing Ceremony & Real Formspree Submission
     ======================================================================== */
  function clearCeremonyTimers() {
    state.ceremonyTimers.forEach((t) => window.clearTimeout(t));
    state.ceremonyTimers = [];
  }

  function startEnvelopeCeremony() {
    const letterBody = els.letterText.value.trim();
    if (!letterBody) {
      showEditorAlert('Письмо пока пустое. Напиши Дедушке Морозу хотя бы пару тёплых строк перед запечатыванием.');
      els.letterText.focus();
      return;
    }
    hideEditorAlert();

    const sender = els.senderName.value.trim();
    els.envelopeFromLabel.textContent = sender ? `От: ${sender}` : 'От: тайного мечтателя';
    renderAwardsOnLetterAndEnvelope();

    clearCeremonyTimers();
    els.ceremonyStage.className = 'ceremony-stage';
    els.readyBadge.classList.remove('is-visible');
    els.sendErrorBanner.hidden = true;
    els.sendErrorBanner.textContent = '';
    els.configWarningBanner.hidden = isFormspreeConfigured();

    showScene('envelope');

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      els.ceremonyStage.classList.add('stage-ready');
      els.readyBadge.classList.add('is-visible');
      els.ceremonyCaption.textContent = 'Письмо запечатано сургучом и проштамповано эльфом.';
      return;
    }

    els.ceremonyCaption.textContent = '1. Лист бумаги аккуратно складывается…';
    els.ceremonyStage.classList.add('stage-folding');

    state.ceremonyTimers.push(
      window.setTimeout(() => {
        els.ceremonyStage.classList.remove('stage-folding');
        els.ceremonyStage.classList.add('stage-envelope');
        els.ceremonyCaption.textContent = '2. Письмо укладывается в северный конверт…';
      }, 850),
      window.setTimeout(() => {
        els.ceremonyStage.classList.add('stage-sealed');
        els.ceremonyCaption.textContent = '3. Ставим горячую сургучную печать…';
        soundEngine.seal();
      }, 1600),
      window.setTimeout(() => {
        els.ceremonyStage.classList.add('stage-stamped');
        els.ceremonyCaption.textContent = '4. Эльф-почтальон ставит официальный штамп…';
        soundEngine.chime();
      }, 2350),
      window.setTimeout(() => {
        els.ceremonyStage.classList.add('stage-ready');
        els.readyBadge.classList.add('is-visible');
        els.ceremonyCaption.textContent = 'Конверт полностью готов к отправке на Северный полюс.';
      }, 3100)
    );
  }

  function getCleanFormId() { return String(CONFIG.formspreeFormId || '').trim(); }

  function isFormspreeConfigured() {
    const id = getCleanFormId();
    if (!id || PLACEHOLDER_IDS.has(id.toUpperCase())) return false;
    return /^[a-zA-Z0-9_-]{4,64}$/.test(id);
  }

  function generateLetterNumber() {
    const prev = parseInt(safeGet(STORAGE_KEYS.letterSeq) || '0', 10) || 0;
    const next = prev + 1;
    safeSet(STORAGE_KEYS.letterSeq, String(next));
    return `${CONFIG.letterNumberPrefix || 'NP-2027'}-${String(next).padStart(4, '0')}`;
  }

  function formatRussianDate(date) {
    try {
      return new Intl.DateTimeFormat('ru-RU', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }).format(date);
    } catch (_) {
      return date.toLocaleString();
    }
  }

  function showSendError(message) {
    els.sendErrorBanner.textContent = message;
    els.sendErrorBanner.hidden = false;
  }

  async function handleFormSubmit(event) {
    event.preventDefault();
    if (state.isSubmitting) return;
    els.sendErrorBanner.hidden = true;

    if (!isFormspreeConfigured()) {
      els.configWarningBanner.hidden = false;
      showSendError(
        'Отправка невозможна, пока в файле config.js не указан действующий Formspree Form ID. Письмо сохранено в редакторе.'
      );
      return;
    }

    const messageText = els.letterText.value.trim();
    const senderName = els.senderName.value.trim();
    if (!messageText) {
      showSendError('Нельзя отправить пустое письмо. Вернись к редактированию и напиши хотя бы несколько слов.');
      return;
    }

    if (els.hpGotcha && els.hpGotcha.value.trim() !== '') {
      showSendError('Проверка формы не пройдена. Попробуй обновить страницу и отправить письмо ещё раз.');
      return;
    }

    state.isSubmitting = true;
    els.btnSendNorthPole.disabled = true;
    els.btnEditAgain.disabled = true;
    const originalBtnText = els.btnSendNorthPole.textContent;
    els.btnSendNorthPole.textContent = 'Передаём письмо почтовой службе…';
    els.ceremonyCaption.textContent = 'Соединяемся с почтовым сервисом Formspree…';

    const now = new Date();
    const formattedDate = formatRussianDate(now);
    const letterNumber = generateLetterNumber();
    const endpoint = `${CONFIG.formspreeEndpointBase.replace(/\/+$/, '')}/${encodeURIComponent(getCleanFormId())}`;

    const formData = new FormData();
    formData.append('sender_name', senderName || 'Не указано');
    formData.append('message', messageText);
    formData.append('sent_date', `${formattedDate} (${now.toISOString()})`);
    formData.append('letter_number', letterNumber);
    formData.append('source', CONFIG.sourceName || 'Почта Деда Мороза');
    formData.append('_subject', `Новое письмо Деду Морозу — ${letterNumber}`);
    formData.append('_gotcha', els.hpGotcha ? els.hpGotcha.value : '');

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: formData
      });

      let payload = null;
      try { payload = await response.json(); } catch (_) { payload = null; }

      if (!response.ok) {
        let reason = 'Почтовый сервис не смог принять письмо.';
        if (payload && Array.isArray(payload.errors) && payload.errors.length > 0) {
          reason = payload.errors.map((e) => e.message).filter(Boolean).join(' ');
        } else if (response.status === 404) {
          reason = 'Форма Formspree не найдена (404). Проверь правильность Form ID в файле config.js.';
        } else if (response.status === 429) {
          reason = 'Слишком много отправок подряд. Подожди немного и попробуй снова.';
        }
        throw new Error(reason);
      }

      safeRemove(STORAGE_KEYS.draftText);
      safeRemove(STORAGE_KEYS.draftName);
      safeSet(STORAGE_KEYS.lastReceipt, JSON.stringify({ number: letterNumber, date: formattedDate }));

      unlockPostcard('residence', true);
      launchDeliveryAnimation(letterNumber, formattedDate);
    } catch (err) {
      if (CONFIG.enableLocalDraft) {
        safeSet(STORAGE_KEYS.draftText, els.letterText.value);
        safeSet(STORAGE_KEYS.draftName, els.senderName.value);
      }
      const isNetworkIssue = err instanceof TypeError || !navigator.onLine;
      const friendlyMsg = isNetworkIssue
        ? 'Не удалось связаться с почтовым сервисом. Проверь подключение к интернету и попробуй ещё раз — текст письма полностью сохранён.'
        : `${err.message} Текст письма полностью сохранён — ты можешь повторить отправку или вернуться к редактированию.`;
      showSendError(friendlyMsg);
      els.ceremonyCaption.textContent = 'Отправка не завершена. Конверт по-прежнему на столе.';
    } finally {
      state.isSubmitting = false;
      els.btnSendNorthPole.disabled = false;
      els.btnEditAgain.disabled = false;
      els.btnSendNorthPole.textContent = originalBtnText;
    }
  }

  /* ========================================================================
     15. Final Delivery Animation
     ======================================================================== */
  function clearDeliveryTimers() {
    state.deliveryTimers.forEach((t) => window.clearTimeout(t));
    state.deliveryTimers = [];
  }

  function launchDeliveryAnimation(letterNumber, formattedDate) {
    clearDeliveryTimers();
    els.receiptNumber.textContent = letterNumber;
    els.receiptDate.textContent = formattedDate;

    [els.stepSent, els.stepAccepted, els.stepNorthPole].forEach((li) => li.classList.remove('is-done'));
    els.deliverySkyStage.classList.remove('is-flying');

    showScene('delivery');
    soundEngine.celebrate();

    window.requestAnimationFrame(() => els.deliverySkyStage.classList.add('is-flying'));

    els.stepSent.classList.add('is-done');
    state.deliveryTimers.push(
      window.setTimeout(() => els.stepAccepted.classList.add('is-done'), 1100),
      window.setTimeout(() => els.stepNorthPole.classList.add('is-done'), 2200)
    );
  }

  /* ========================================================================
     16. Event Wiring & Bootstrap
     ======================================================================== */
  function bindEvents() {
    els.btnHome.addEventListener('click', () => showScene('exterior'));
    els.btnEnterResidence.addEventListener('click', () => showScene('interior', true));
    if (els.exteriorDoorHotspot) {
      els.exteriorDoorHotspot.addEventListener('click', () => showScene('interior', true));
    }
    els.btnBackExterior.addEventListener('click', () => showScene('exterior'));
    els.btnGoEditor.addEventListener('click', () => { soundEngine.chime(); showScene('editor'); });
    els.btnEditorToRoom.addEventListener('click', () => showScene('interior'));
    els.btnDeliveryToRoom.addEventListener('click', () => showScene('interior'));

    els.btnWriteAnother.addEventListener('click', () => {
      els.letterText.value = DEFAULT_STARTER_TEXT;
      els.senderName.value = '';
      updateCharCounter();
      els.draftStatus.textContent = 'Чистый лист готов для нового письма';
      showScene('editor');
    });

    const peekMailbox = () => {
      soundEngine.chime();
      unlockPostcard('residence');
      showToast('В уличном почтовом ящике пахнет хвоей и свежим снегом. Внутри резиденции тебя уже ждёт стол!');
    };
    const greetElf = () => {
      soundEngine.chime();
      showToast('Эльф-почтальон Тим улыбается и машет тебе варежкой: «Заходи скорее погреться!»');
    };
    els.btnPeekMailbox.addEventListener('click', peekMailbox);
    els.btnGreetElf.addEventListener('click', greetElf);
    if (els.exteriorMailbox) els.exteriorMailbox.addEventListener('click', peekMailbox);
    if (els.exteriorElf) els.exteriorElf.addEventListener('click', greetElf);

    document.querySelectorAll('[data-room-action]').forEach((node) => {
      const action = node.getAttribute('data-room-action');
      node.addEventListener('click', () => handleRoomAction(action));
    });

    document.querySelectorAll('[data-chip-action]').forEach((btn) => {
      btn.addEventListener('click', () => handleRoomAction(btn.getAttribute('data-chip-action')));
    });

    document.querySelectorAll('[data-snowflake]').forEach((btn) => {
      btn.addEventListener('click', () => collectSnowflake(btn.getAttribute('data-snowflake')));
    });

    els.btnSnowflakesStatus.addEventListener('click', showSnowflakeLocationHint);
    els.btnOpenPostcards.addEventListener('click', openPostcardsModal);
    if (els.btnOpenGamesTop) els.btnOpenGamesTop.addEventListener('click', () => openGamesHubModal('sorter'));
    if (els.btnOpenGamesRoom) els.btnOpenGamesRoom.addEventListener('click', () => openGamesHubModal('sorter'));
    els.btnAudioToggle.addEventListener('click', () => soundEngine.toggle());

    els.btnClearLetter.addEventListener('click', handleClearLetter);
    els.btnPreviewLetter.addEventListener('click', openLetterPreview);
    els.btnSealLetter.addEventListener('click', startEnvelopeCeremony);

    els.btnEditAgain.addEventListener('click', () => {
      if (state.isSubmitting) return;
      clearCeremonyTimers();
      showScene('editor');
    });
    els.santaForm.addEventListener('submit', handleFormSubmit);

    els.modalClose.addEventListener('click', closeModal);
    els.modalBackdrop.addEventListener('click', (e) => {
      if (e.target === els.modalBackdrop) closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !els.modalBackdrop.hidden) closeModal();
    });
  }

  function init() {
    initSnowfall();
    initReturningVisitorSurprise();
    initLetterEditor();
    applyGarlandMode();
    updateCollectibleCounters();
    bindEvents();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
