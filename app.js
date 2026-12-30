// =====================================================
// 公主童話認字王國 — 遊戲主邏輯
// =====================================================

(() => {
  const CFG = window.GAME_CONFIG;
  const BANK = window.WORD_BANK;
  const STORAGE_KEY = "princess_word_kingdom_v1";

  // 可愛敵人造型清單
  const ENEMIES = [
    {
      name: "烏雲怪",
      svg: `<svg viewBox="0 0 180 195" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="90" cy="176" rx="52" ry="12" fill="rgba(107,33,168,0.22)"/>
        <path d="M40 120 Q20 120 24 96 Q28 74 52 72 Q60 40 94 42 Q126 44 132 72 Q158 76 156 102 Q154 128 128 128 L52 128 Z" fill="#6b7280" stroke="#374151" stroke-width="4" stroke-linejoin="round"/>
        <circle cx="72" cy="90" r="10" fill="#fff"/><circle cx="70" cy="92" r="5" fill="#111827"/>
        <circle cx="110" cy="90" r="10" fill="#fff"/><circle cx="108" cy="92" r="5" fill="#111827"/>
        <path d="M60 76 L80 82" stroke="#111827" stroke-width="4" stroke-linecap="round"/>
        <path d="M120 76 L100 82" stroke="#111827" stroke-width="4" stroke-linecap="round"/>
        <path d="M74 112 Q90 102 106 112" fill="none" stroke="#fef08a" stroke-width="4" stroke-linecap="round"/>
        <polygon points="88,128 76,154 90,150 82,172 108,142 94,146 104,128" fill="#fde047" stroke="#f59e0b" stroke-width="2"/>
      </svg>`
    },
    {
      name: "小火龍仔",
      svg: `<svg viewBox="0 0 180 195" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="90" cy="176" rx="52" ry="12" fill="rgba(190,24,93,0.2)"/>
        <polygon points="56,56 44,28 74,48" fill="#f59e0b" stroke="#b45309" stroke-width="3"/>
        <polygon points="124,56 136,28 106,48" fill="#f59e0b" stroke="#b45309" stroke-width="3"/>
        <ellipse cx="90" cy="112" rx="52" ry="48" fill="#a855f7" stroke="#581c87" stroke-width="4"/>
        <ellipse cx="90" cy="128" rx="30" ry="26" fill="#fef08a"/>
        <circle cx="72" cy="96" r="10" fill="#fff"/><circle cx="69" cy="96" r="5" fill="#1e1b4b"/>
        <circle cx="108" cy="96" r="10" fill="#fff"/><circle cx="105" cy="96" r="5" fill="#1e1b4b"/>
        <path d="M76 122 Q90 132 104 122" fill="none" stroke="#581c87" stroke-width="4" stroke-linecap="round"/>
        <path d="M36 108 Q16 86 24 126 Q38 134 44 122" fill="#f472b6" stroke="#9d174d" stroke-width="3"/>
        <path d="M144 108 Q164 86 156 126 Q142 134 136 122" fill="#f472b6" stroke="#9d174d" stroke-width="3"/>
      </svg>`
    },
    {
      name: "調皮巫師帽",
      svg: `<svg viewBox="0 0 180 195" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="90" cy="176" rx="54" ry="12" fill="rgba(91,33,182,0.22)"/>
        <polygon points="90,18 42,126 138,126" fill="#4c1d95" stroke="#2e1065" stroke-width="4" stroke-linejoin="round"/>
        <ellipse cx="90" cy="126" rx="64" ry="16" fill="#5b21b6" stroke="#2e1065" stroke-width="4"/>
        <path d="M56 112 Q90 124 124 112" fill="none" stroke="#f59e0b" stroke-width="8" stroke-linecap="round"/>
        <circle cx="72" cy="92" r="9" fill="#fde047"/><circle cx="70" cy="92" r="4" fill="#1e1b4b"/>
        <circle cx="108" cy="92" r="9" fill="#fde047"/><circle cx="106" cy="92" r="4" fill="#1e1b4b"/>
        <path d="M74 146 Q90 156 106 146" fill="none" stroke="#4c1d95" stroke-width="4" stroke-linecap="round"/>
      </svg>`
    }
  ];

  // -------------------- 網頁內置合成音效 (Web Audio API) --------------------
  const SoundFX = {
    ctx: null,
    ensure() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },
    tone(freq, dur, type = "sine", vol = 0.14, delay = 0, slideTo = null) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    },
    start() {
      this.tone(523, 0.14, "triangle", 0.15, 0);
      this.tone(659, 0.14, "triangle", 0.15, 0.1);
      this.tone(784, 0.24, "triangle", 0.16, 0.2);
    },
    hint() {
      // 柔和提示音（唔係讀字）
      this.tone(880, 0.12, "sine", 0.09, 0);
      this.tone(1174, 0.16, "sine", 0.07, 0.08);
    },
    attackHit(streak = 1) {
      const pitchBoost = Math.min(streak - 1, 6) * 45;
      // 魔法射出咻一聲
      this.tone(420, 0.2, "sine", 0.12, 0, 980 + pitchBoost);
      // 閃星叮咚
      this.tone(587 + pitchBoost, 0.15, "triangle", 0.16, 0.14);
      this.tone(880 + pitchBoost, 0.26, "triangle", 0.16, 0.24);
      if (streak >= 2) {
        this.tone(1174 + pitchBoost, 0.3, "sine", 0.14, 0.34);
      }
    },
    enemyHit() {
      this.tone(240, 0.25, "sawtooth", 0.11, 0, 110);
      this.tone(180, 0.28, "triangle", 0.14, 0.14, 85);
    },
    tick() {
      this.tone(760, 0.05, "square", 0.04, 0);
    },
    victory() {
      [523, 659, 784, 1046].forEach((f, i) => {
        this.tone(f, 0.26, "triangle", 0.16, i * 0.11);
      });
    },
    gameOver() {
      [392, 349, 311, 261].forEach((f, i) => {
        this.tone(f, 0.28, "triangle", 0.12, i * 0.14);
      });
    }
  };

  // -------------------- 狀態與持久化 --------------------
  let saved = loadSave();
  let state = {
    lang: saved.lang || "cantonese",
    diff: saved.diff || "normal",
    queue: [],
    qIndex: 0,
    score: 0,
    hearts: CFG.maxHearts,
    streak: 0,
    roundBestStreak: 0,
    correctCount: 0,
    wrongList: [],
    currentWord: null,
    hintUsed: false,
    questionResolved: false,
    timerId: null,
    deadline: 0,
    lastTickSec: -1,
    totalDurationMs: 10000,
    recognition: null,
    listeningActive: false,
    micRestartTimer: null
  };

  function loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.teachOnWrong !== "boolean") parsed.teachOnWrong = true;
        return parsed;
      }
    } catch {}
    return {
      totalScore: 0,
      bestStreak: 0,
      lang: "cantonese",
      diff: "normal",
      voiceCantonese: "",
      voiceMandarin: "",
      teachOnWrong: true
    };
  }

  function persistSave() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {}
  }

  // -------------------- DOM --------------------
  const $ = (id) => document.getElementById(id);

  const menuScreen = $("menu-screen");
  const gameScreen = $("game-screen");
  const resultScreen = $("result-screen");

  const menuTotalScore = $("menu-total-score");
  const menuBestStreak = $("menu-best-streak");
  const menuRoundCount = $("menu-round-count");

  const heartsBox = $("hearts-box");
  const modeBadge = $("mode-badge");
  const hudProgress = $("hud-progress");
  const hudScore = $("hud-score");
  const hudTotal = $("hud-total");
  const hudStreak = $("hud-streak");
  const streakChip = $("streak-chip");

  const arena = document.querySelector(".arena");
  const fxLayer = $("fx-layer");
  const princessBox = $("princess-box");
  const enemyBox = $("enemy-box");
  const enemyName = $("enemy-name");
  const enemySprite = $("enemy-sprite");

  const timerFill = $("timer-fill");
  const timerText = $("timer-text");
  const targetChar = $("target-char");
  const hintPanel = $("hint-panel");
  const hintEmoji = $("hint-emoji");
  const hintPhonetic = $("hint-phonetic");
  const hintPhrase = $("hint-phrase");
  const hintBtn = $("hint-btn");

  const micDot = $("mic-dot");
  const micStatusText = $("mic-status-text");
  const transcriptPreview = $("transcript-preview");
  const volumeFill = $("volume-fill");
  const restartMicBtn = $("restart-mic-btn");
  let volumeStream = null;
  let volumeCtx = null;
  let volumeRaf = null;
  let lastHeardText = "";

  const comboOverlay = $("combo-overlay");
  const comboText = $("combo-text");
  const comboSub = $("combo-sub");
  const feedbackToast = $("feedback-toast");

  const settingsModal = $("settings-modal");
  const voiceCantoneseSelect = $("voice-cantonese");
  const voiceMandarinSelect = $("voice-mandarin");
  const teachOnWrongToggle = $("teach-on-wrong-toggle");

  const teachOverlay = $("teach-overlay");
  const teachEmoji = $("teach-emoji");
  const teachChar = $("teach-char");
  const teachPhonetic = $("teach-phonetic");
  const teachPhrase = $("teach-phrase");
  const teachReason = $("teach-reason");
  const teachReplayBtn = $("teach-replay-btn");
  const teachNextBtn = $("teach-next-btn");
  let pendingWrongTimer = null;

  // -------------------- 初始化主選單 --------------------
  function init() {
    if (location.protocol === "file:") {
      $("protocol-warning").classList.remove("hidden");
    }

    menuRoundCount.textContent = CFG.questionsPerRound;
    syncMenuSelection();
    refreshMenuRecords();

    // 語言選擇
    document.querySelectorAll(".lang-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.lang = btn.dataset.lang;
        saved.lang = state.lang;
        persistSave();
        syncMenuSelection();
      });
    });

    // 難度選擇
    document.querySelectorAll(".diff-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.diff = btn.dataset.diff;
        saved.diff = state.diff;
        persistSave();
        syncMenuSelection();
      });
    });

    $("start-game-btn").addEventListener("click", () => {
      SoundFX.start();
      startRound();
    });

    $("back-menu-btn").addEventListener("click", () => {
      hideTeachOverlay();
      stopAllTimersAndMic();
      showScreen(menuScreen);
      refreshMenuRecords();
    });

    teachReplayBtn.addEventListener("click", () => {
      if (!state.currentWord) return;
      const d = state.currentWord[state.lang];
      speakWord(`${state.currentWord.char}，${d.hint}`, state.lang);
    });

    teachNextBtn.addEventListener("click", proceedAfterWrong);

    document.addEventListener("keydown", (e) => {
      if (teachOverlay.classList.contains("hidden")) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        proceedAfterWrong();
      } else if (e.key.toLowerCase() === "r") {
        e.preventDefault();
        teachReplayBtn.click();
      }
    });

    $("hint-btn").addEventListener("click", revealHint);
    if (restartMicBtn) {
      restartMicBtn.addEventListener("click", () => {
        if (!state.questionResolved) {
          micStatusText.textContent = "重啟緊咪高峰…";
          startListening();
        }
      });
    }

    $("play-again-btn").addEventListener("click", () => {
      SoundFX.start();
      startRound();
    });

    $("result-menu-btn").addEventListener("click", () => {
      showScreen(menuScreen);
      refreshMenuRecords();
    });

    // 設定彈窗
    $("open-settings-btn").addEventListener("click", () => {
      populateVoices();
      settingsModal.classList.remove("hidden");
    });
    $("close-settings-btn").addEventListener("click", () => {
      settingsModal.classList.add("hidden");
    });
    voiceCantoneseSelect.addEventListener("change", () => {
      saved.voiceCantonese = voiceCantoneseSelect.value;
      persistSave();
    });
    voiceMandarinSelect.addEventListener("change", () => {
      saved.voiceMandarin = voiceMandarinSelect.value;
      persistSave();
    });
    teachOnWrongToggle.checked = saved.teachOnWrong !== false;
    teachOnWrongToggle.addEventListener("change", () => {
      saved.teachOnWrong = teachOnWrongToggle.checked;
      persistSave();
    });
    $("test-cantonese-btn").addEventListener("click", () => speakWord("公主嘅公", "cantonese"));
    $("test-mandarin-btn").addEventListener("click", () => speakWord("公主的公", "mandarin"));
    $("test-mic-btn").addEventListener("click", testMicrophone);
    $("reset-score-btn").addEventListener("click", () => {
      if (confirm("確定要重設累積總分同最高連啱紀錄？")) {
        saved.totalScore = 0;
        saved.bestStreak = 0;
        persistSave();
        refreshMenuRecords();
        hudTotal.textContent = "0";
      }
    });

    if ("speechSynthesis" in window) {
      window.speechSynthesis.onvoiceschanged = populateVoices;
      populateVoices();
    }
  }

  function syncMenuSelection() {
    document.querySelectorAll(".lang-card").forEach((el) => {
      el.classList.toggle("selected", el.dataset.lang === state.lang);
    });
    document.querySelectorAll(".diff-btn").forEach((el) => {
      el.classList.toggle("selected", el.dataset.diff === state.diff);
    });
  }

  function refreshMenuRecords() {
    menuTotalScore.textContent = saved.totalScore;
    menuBestStreak.textContent = saved.bestStreak;
  }

  function showScreen(screenEl) {
    [menuScreen, gameScreen, resultScreen].forEach((s) => s.classList.remove("active"));
    screenEl.classList.add("active");
  }

  // -------------------- 語音朗讀 (TTS，只用喺錯題表格同設定測試) --------------------
  function getVoices() {
    return "speechSynthesis" in window ? window.speechSynthesis.getVoices() : [];
  }

  function pickDefaultVoice(langMode) {
    const voices = getVoices();
    if (!voices.length) return null;

    if (langMode === "cantonese") {
      if (saved.voiceCantonese) {
        const hit = voices.find((v) => v.voiceURI === saved.voiceCantonese);
        if (hit) return hit;
      }
      return (
        voices.find((v) => /zh[-_]hk|yue/i.test(v.lang)) ||
        voices.find((v) => /cantonese|hong\s*kong|tracy|sinji|hiu/i.test(v.name)) ||
        voices.find((v) => /^zh/i.test(v.lang)) ||
        null
      );
    } else {
      if (saved.voiceMandarin) {
        const hit = voices.find((v) => v.voiceURI === saved.voiceMandarin);
        if (hit) return hit;
      }
      return (
        voices.find((v) => /zh[-_]cn/i.test(v.lang)) ||
        voices.find((v) => /mandarin|xiaoxiao|yunxi|kangkang|huihui|ting-ting/i.test(v.name)) ||
        voices.find((v) => /zh[-_]tw/i.test(v.lang)) ||
        voices.find((v) => /^zh/i.test(v.lang)) ||
        null
      );
    }
  }

  function populateVoices() {
    const voices = getVoices();
    const fill = (selectEl, langMode, savedUri) => {
      selectEl.innerHTML = "";
      const zhVoices = voices.filter((v) => /zh|yue|cantonese|chinese/i.test(v.lang + " " + v.name));
      const list = zhVoices.length ? zhVoices : voices;
      if (!list.length) {
        const opt = document.createElement("option");
        opt.value = "";
        opt.textContent = "（此瀏覽器未偵測到中文語音包）";
        selectEl.appendChild(opt);
        return;
      }
      list.forEach((v) => {
        const opt = document.createElement("option");
        opt.value = v.voiceURI;
        opt.textContent = `${v.name} (${v.lang})`;
        selectEl.appendChild(opt);
      });
      const chosen = savedUri ? list.find((v) => v.voiceURI === savedUri) : pickDefaultVoice(langMode);
      if (chosen) selectEl.value = chosen.voiceURI;
    };

    fill(voiceCantoneseSelect, "cantonese", saved.voiceCantonese);
    fill(voiceMandarinSelect, "mandarin", saved.voiceMandarin);
  }

  function speakWord(text, langMode) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const v = pickDefaultVoice(langMode);
    if (v) {
      utter.voice = v;
      utter.lang = v.lang;
    } else {
      utter.lang = langMode === "cantonese" ? "zh-HK" : "zh-CN";
    }
    utter.rate = 0.85;
    window.speechSynthesis.speak(utter);
  }

  async function testMicrophone() {
    const out = $("mic-test-result");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      out.textContent = "此瀏覽器唔支援咪高峰 API";
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      out.textContent = "✅ 咪高峰正常，可以用！";
    } catch (err) {
      out.textContent = "❌ 未獲咪高峰權限（請用本機伺服器或 HTTPS 開啟）";
    }
  }

  // -------------------- 開始一局遊戲 --------------------
  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function startRound() {
    stopAllTimersAndMic();

    const pool = shuffle(BANK);
    const totalQ = Math.min(CFG.questionsPerRound, pool.length);
    state.queue = pool.slice(0, totalQ);
    state.qIndex = 0;
    state.score = 0;
    state.hearts = CFG.maxHearts;
    state.streak = 0;
    state.roundBestStreak = 0;
    state.correctCount = 0;
    state.wrongList = [];

    const diffObj = CFG.difficulties[state.diff];
    modeBadge.textContent = `${state.lang === "cantonese" ? "廣東話" : "普通話"}・${diffObj.label}`;

    renderHearts();
    updateHud();
    showScreen(gameScreen);

    loadQuestion();
  }

  function renderHearts(hurtIndex = -1) {
    heartsBox.innerHTML = "";
    for (let i = 0; i < CFG.maxHearts; i++) {
      const span = document.createElement("span");
      span.className = "heart";
      if (i >= state.hearts) span.classList.add("lost");
      if (i === hurtIndex) span.classList.add("hurt-pop");
      span.textContent = "❤️";
      heartsBox.appendChild(span);
    }
  }

  function updateHud() {
    hudProgress.textContent = `${Math.min(state.qIndex + 1, state.queue.length)}/${state.queue.length}`;
    hudScore.textContent = state.score;
    hudTotal.textContent = saved.totalScore;
    hudStreak.textContent = state.streak;
  }

  function loadQuestion() {
    if (state.hearts <= 0 || state.qIndex >= state.queue.length) {
      finishRound();
      return;
    }

    const word = state.queue[state.qIndex];
    state.currentWord = word;
    state.hintUsed = false;
    state.questionResolved = false;

    // 換敵人
    const enemy = ENEMIES[state.qIndex % ENEMIES.length];
    enemyName.textContent = enemy.name;
    enemySprite.innerHTML = enemy.svg;

    // 顯示字卡 & 隱藏提示
    targetChar.textContent = word.char;
    hintPanel.classList.add("hidden");
    hintBtn.disabled = false;
    transcriptPreview.textContent = "";

    updateHud();
    startTimer();
    startListening();
  }

  // -------------------- 提示掣（絕對唔會讀音！） --------------------
  function revealHint() {
    if (state.questionResolved || !state.currentWord) return;
    state.hintUsed = true;
    const data = state.currentWord[state.lang];
    hintEmoji.textContent = state.currentWord.emoji || "✨";
    hintPhonetic.textContent = state.lang === "cantonese" ? data.jyutping : data.pinyin;
    hintPhrase.textContent = data.hint;
    hintPanel.classList.remove("hidden");
    hintBtn.disabled = true;
    SoundFX.hint();
  }

  // -------------------- 倒數計時（同步驅動敵人行近公主！） --------------------
  function updateEnemyPosition(elapsedRatio) {
    const lane = $("battle-lane");
    const alertEl = $("danger-alert");
    if (!lane || !enemyBox) return;
    const laneWidth = lane.clientWidth || 900;
    const startRight = 24;
    const stopRight = Math.max(startRight, laneWidth - 310); // 行到公主面前停低攻擊
    const currentRight = startRight + (stopRight - startRight) * elapsedRatio;
    enemyBox.style.right = `${Math.round(currentRight)}px`;

    const isUrgent = elapsedRatio >= 0.65;
    enemyBox.classList.toggle("urgent", isUrgent);
    if (alertEl) alertEl.classList.toggle("hidden", !isUrgent);
  }

  function startTimer() {
    clearInterval(state.timerId);
    const seconds = CFG.difficulties[state.diff].seconds;
    state.totalDurationMs = seconds * 1000;
    state.deadline = Date.now() + state.totalDurationMs;
    state.lastTickSec = seconds;

    timerFill.style.width = "100%";
    timerFill.classList.remove("danger");
    timerText.classList.remove("danger");
    timerText.textContent = `${seconds} 秒`;

    // 重設敵人返去右邊起點開始行
    enemyBox.classList.remove("hit", "attack", "urgent");
    enemyBox.classList.add("walking");
    updateEnemyPosition(0);

    state.timerId = setInterval(() => {
      if (state.questionResolved) {
        clearInterval(state.timerId);
        return;
      }
      const leftMs = Math.max(0, state.deadline - Date.now());
      const ratio = (leftMs / state.totalDurationMs) * 100;
      const elapsedRatio = 1 - leftMs / state.totalDurationMs;
      timerFill.style.width = `${ratio}%`;
      updateEnemyPosition(Math.min(1, Math.max(0, elapsedRatio)));

      const leftSec = Math.ceil(leftMs / 1000);
      timerText.textContent = `${leftSec} 秒`;

      if (leftSec <= 4) {
        timerFill.classList.add("danger");
        timerText.classList.add("danger");
      }
      if (leftSec <= 3 && leftSec > 0 && leftSec !== state.lastTickSec) {
        state.lastTickSec = leftSec;
        SoundFX.tick();
      }
      if (leftMs <= 0) {
        clearInterval(state.timerId);
        const detail = lastHeardText ? `超時（曾聽到「${lastHeardText}」）` : "超時未講到";
        handleWrong(detail);
      }
    }, 80);
  }

  // -------------------- 咪高峰語音辨識 --------------------
  function getRecognitionCtor() {
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
  }

  // 即時咪高峰音量跳動條（畀你即場確認有冇收到聲）
  async function startVolumeMeter() {
    if (volumeStream || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    try {
      volumeStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      volumeCtx = new AudioCtx();
      const src = volumeCtx.createMediaStreamSource(volumeStream);
      const analyser = volumeCtx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!volumeStream) return;
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length;
        const pct = Math.min(100, Math.max(4, Math.round((avg / 65) * 100)));
        if (volumeFill) volumeFill.style.width = pct + "%";
        volumeRaf = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // 權限提示由 SpeechRecognition onerror 負責顯示
    }
  }

  function stopVolumeMeter() {
    if (volumeRaf) { cancelAnimationFrame(volumeRaf); volumeRaf = null; }
    if (volumeStream) {
      volumeStream.getTracks().forEach((t) => t.stop());
      volumeStream = null;
    }
    if (volumeCtx) {
      volumeCtx.close().catch(() => {});
      volumeCtx = null;
    }
    if (volumeFill) volumeFill.style.width = "4%";
  }

  function isIOSDevice() {
    const ua = navigator.userAgent || "";
    return /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  function isMobileDevice() {
    const ua = navigator.userAgent || "";
    return isIOSDevice() || /Android|Mobile/i.test(ua);
  }

  function getSpeechLangCandidates(langKey) {
    if (langKey === "cantonese") {
      // iOS Safari / Chrome 用 Apple 引擎，必須用 zh-HK；桌面 Chrome 用 yue-Hant-HK 先唔會誤跌去普通話
      return isIOSDevice()
        ? ["zh-HK", "yue-HK", "yue-Hant-HK"]
        : ["yue-Hant-HK", "zh-HK", "yue-HK"];
    }
    return ["cmn-Hans-CN", "zh-CN"];
  }

  function startListening() {
    stopListening();
    lastHeardText = "";
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      micDot.classList.remove("listening");
      micStatusText.textContent = "瀏覽器唔支援語音辨識，請用 Chrome 或 Safari";
      return;
    }

    // 手機／iPad 上同時開 getUserMedia 音量條有機會同 SpeechRecognition 搶咪高峰，所以只喺電腦版開音量條
    if (!isMobileDevice()) {
      startVolumeMeter();
    }

    const langCandidates = getSpeechLangCandidates(state.lang);
    let langAttemptIdx = 0;

    const launch = () => {
      if (state.questionResolved || !gameScreen.classList.contains("active")) return;
      const rec = new Ctor();
      const activeLang = langCandidates[Math.min(langAttemptIdx, langCandidates.length - 1)];
      rec.lang = activeLang;
      rec.continuous = !isMobileDevice(); // 手機瀏覽器對 continuous: true 支援唔穩定，用 false 配合自動重啟更穩陣
      rec.interimResults = true;
      rec.maxAlternatives = 5;

      rec.onstart = () => {
        state.listeningActive = true;
        micDot.classList.add("listening");
        micStatusText.textContent =
          state.lang === "cantonese"
            ? `廣東話聆聽中… 請大聲讀！（${activeLang}）`
            : "普通話聆聽中… 請大聲讀！";
      };

      rec.onresult = (event) => {
        if (state.questionResolved) return;
        let latestHeard = "";

        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          const candidates = [];
          for (let a = 0; a < res.length; a++) {
            const txt = (res[a].transcript || "").trim();
            if (txt) candidates.push(txt);
          }
          if (candidates.length) latestHeard = candidates[0];

          for (const cand of candidates) {
            if (checkSpokenMatch(cand, state.currentWord)) {
              transcriptPreview.textContent = `聽到：「${cand}」 ✅`;
              handleCorrect(cand);
              return;
            }
          }
        }

        if (latestHeard) {
          lastHeardText = latestHeard;
          transcriptPreview.textContent = `聽到：「${latestHeard}」`;
        }
      };

      rec.onerror = (event) => {
        const err = event.error;
        if (err === "not-allowed" || err === "service-not-allowed") {
          micDot.classList.remove("listening");
          micStatusText.textContent = "未允許咪高峰權限（請撳右上⚙️允許咪高峰）";
        } else if (err === "audio-capture") {
          micDot.classList.remove("listening");
          micStatusText.textContent = "搵唔到咪高峰，請檢查收音裝置";
        } else if (err === "network") {
          micDot.classList.remove("listening");
          micStatusText.textContent = "語音辨識需要連網（請檢查網絡）";
        } else if (err === "no-speech") {
          micStatusText.textContent = "未收到聲音，請講大聲啲或者靠近啲咪高峰";
        } else if (err === "language-not-supported") {
          // 自動試下一個後備語言碼（例如 yue-Hant-HK -> zh-HK）
          if (langAttemptIdx < langCandidates.length - 1) {
            langAttemptIdx++;
            clearTimeout(state.micRestartTimer);
            state.micRestartTimer = setTimeout(launch, 160);
          } else {
            micStatusText.textContent = "瀏覽器唔支援此語言辨識，建議改用 Chrome 或 Safari";
          }
        }
      };

      rec.onend = () => {
        state.listeningActive = false;
        if (!state.questionResolved && gameScreen.classList.contains("active")) {
          clearTimeout(state.micRestartTimer);
          state.micRestartTimer = setTimeout(launch, 200);
        }
      };

      state.recognition = rec;
      try {
        rec.start();
      } catch {
        micStatusText.textContent = "咪高峰重啟緊…";
        clearTimeout(state.micRestartTimer);
        state.micRestartTimer = setTimeout(launch, 300);
      }
    };

    // 等 140ms 確保上一題嘅咪高峰完全停止，避免 Chrome 靜默卡死
    state.micRestartTimer = setTimeout(launch, 140);
  }

  function stopListening() {
    clearTimeout(state.micRestartTimer);
    if (state.recognition) {
      const r = state.recognition;
      state.recognition = null;
      r.onend = null;
      r.onresult = null;
      r.onerror = null;
      try { r.stop(); } catch {}
    }
    state.listeningActive = false;
    micDot.classList.remove("listening");
  }

  function stopAllTimersAndMic() {
    clearInterval(state.timerId);
    clearTimeout(pendingWrongTimer);
    pendingWrongTimer = null;
    stopListening();
    stopVolumeMeter();
  }

  // 核心判斷邏輯：廣東話因九聲較難收音所以整體放鬆啲；普通話相對嚴格少少
  function checkSpokenMatch(rawText, wordObj) {
    const clean = rawText.replace(/[\s，。！？、,.!?；;：「」『』"'（）()]/g, "");
    if (!clean) return false;

    const target = wordObj.char;
    const diff = state.diff; // easy | normal | hard
    const langData = wordObj[state.lang] || {};
    const homophones = langData.homophones || [];

    // -------- 廣東話模式：較寬鬆 --------
    if (state.lang === "cantonese") {
      if (diff === "hard") {
        // 廣東話挑戰模式：仍容許目標單字或同音字（單字匹配）
        return clean === target || homophones.includes(clean);
      }
      // 廣東話輕鬆／普通：包含目標字、包含任何同音／近音字，或講出提示詞入面嘅詞語都算啱
      if (clean.includes(target)) return true;
      for (const h of homophones) {
        if (clean.includes(h)) return true;
      }
      // 例如 hint = "公主嘅公"，如果講出 "公主" 都當啱
      if (langData.hint) {
        const keyword = langData.hint.split(/[嘅的]/)[0];
        if (keyword && keyword.length >= 2 && clean.includes(keyword)) return true;
      }
      return false;
    }

    // -------- 普通話模式：較嚴格 --------
    if (diff === "hard") {
      // 挑戰：嚴格要準確講出該單字
      return clean === target;
    }
    if (diff === "normal") {
      // 普通：包含目標字（如「公主」），或單字同音/簡繁匹配
      return clean.includes(target) || homophones.includes(clean);
    }
    // 輕鬆：包含目標字或同音字
    if (clean.includes(target)) return true;
    for (const h of homophones) {
      if (clean.includes(h)) return true;
    }
    return false;
  }

  // -------------------- 答啱 / 答錯 動畫與計分 --------------------
  function handleCorrect(heardText) {
    if (state.questionResolved) return;
    state.questionResolved = true;
    stopAllTimersAndMic();

    state.correctCount++;
    state.streak++;
    if (state.streak > state.roundBestStreak) state.roundBestStreak = state.streak;
    if (state.streak > saved.bestStreak) saved.bestStreak = state.streak;

    const base = state.hintUsed ? CFG.hintScore : CFG.baseScore;
    const comboBonus = state.streak >= 2 ? (state.streak - 1) * CFG.comboBonusPerStreak : 0;
    const gained = base + comboBonus;

    state.score += gained;
    saved.totalScore += gained;
    persistSave();
    updateHud();

    // 音效 + 動畫
    SoundFX.attackHit(state.streak);
    triggerPrincessAttack();
    showToast(`擊退 ${enemyName.textContent}！+${gained} 分`, "ok");

    if (state.streak >= 2) {
      streakChip.classList.remove("hot");
      void streakChip.offsetWidth;
      streakChip.classList.add("hot");
      showComboOverlay(state.streak, gained);
    }

    setTimeout(() => {
      state.qIndex++;
      loadQuestion();
    }, 1250);
  }

  function handleWrong(reason) {
    if (state.questionResolved) return;
    state.questionResolved = true;
    stopAllTimersAndMic();

    state.streak = 0;
    state.hearts = Math.max(0, state.hearts - 1);

    state.wrongList.push({
      word: state.currentWord,
      reason: reason
    });

    SoundFX.enemyHit();
    renderHearts(state.hearts);
    updateHud();
    triggerEnemyAttack();
    showToast(`${reason}！扣 1 粒心心`, "bad");

    if (saved.teachOnWrong !== false) {
      pendingWrongTimer = setTimeout(() => {
        showTeachOverlay(state.currentWord, reason);
      }, 850);
    } else {
      pendingWrongTimer = setTimeout(() => {
        proceedAfterWrong();
      }, 1350);
    }
  }

  function showTeachOverlay(word, reason) {
    if (!word || !gameScreen.classList.contains("active")) return;
    const d = word[state.lang];
    teachEmoji.textContent = word.emoji || "✨";
    teachChar.textContent = word.char;
    teachPhonetic.textContent = state.lang === "cantonese" ? d.jyutping : d.pinyin;
    teachPhrase.textContent = d.hint;
    teachReason.textContent = reason;
    teachNextBtn.textContent = state.hearts <= 0 ? "睇結算 ➡️" : "下一題 ➡️";
    teachOverlay.classList.remove("hidden");
    speakWord(`${word.char}，${d.hint}`, state.lang);
  }

  function hideTeachOverlay() {
    teachOverlay.classList.add("hidden");
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  function proceedAfterWrong() {
    hideTeachOverlay();
    if (state.hearts <= 0) {
      finishRound();
    } else {
      state.qIndex++;
      loadQuestion();
    }
  }

  function triggerPrincessAttack() {
    princessBox.classList.remove("attack");
    void princessBox.offsetWidth;
    princessBox.classList.add("attack");

    const lane = $("battle-lane");
    const laneRect = lane ? lane.getBoundingClientRect() : null;
    const enemyRect = enemyBox.getBoundingClientRect();
    const hitLeft = laneRect
      ? Math.max(150, Math.round(enemyRect.left - laneRect.left + enemyRect.width / 2))
      : 680;

    const bolt = document.createElement("div");
    bolt.className = "magic-bolt";
    bolt.style.setProperty("--hit-left", `${hitLeft}px`);
    bolt.textContent = state.streak >= 3 ? "🌟" : "✨";
    fxLayer.appendChild(bolt);

    setTimeout(() => {
      enemyBox.classList.remove("walking", "urgent");
      enemyBox.classList.remove("hit");
      void enemyBox.offsetWidth;
      enemyBox.classList.add("hit");
    }, 240);

    setTimeout(() => bolt.remove(), 550);
  }

  function triggerEnemyAttack() {
    enemyBox.classList.remove("attack");
    void enemyBox.offsetWidth;
    enemyBox.classList.add("attack");

    const bolt = document.createElement("div");
    bolt.className = "enemy-bolt";
    bolt.textContent = "⚡";
    fxLayer.appendChild(bolt);

    setTimeout(() => {
      princessBox.classList.remove("hurt");
      void princessBox.offsetWidth;
      princessBox.classList.add("hurt");
      arena.classList.remove("shake");
      void arena.offsetWidth;
      arena.classList.add("shake");
    }, 240);

    setTimeout(() => bolt.remove(), 620);
  }

  function showComboOverlay(streak, gained) {
    const scale = Math.min(1 + (streak - 2) * 0.14, 1.6);
    comboText.textContent = `連啱 ${streak} 題！`;
    comboSub.textContent = `+${gained} 分`;
    comboOverlay.querySelector(".combo-stars").textContent =
      streak >= 5 ? "👑🌟⭐🌟👑" : streak >= 3 ? "🌟⭐🌟" : "⭐✨⭐";
    comboOverlay.style.transform = `scale(${scale})`;
    comboOverlay.classList.remove("hidden");

    clearTimeout(showComboOverlay._t);
    showComboOverlay._t = setTimeout(() => {
      comboOverlay.classList.add("hidden");
      comboOverlay.style.transform = "";
    }, 1050);
  }

  function showToast(msg, kind) {
    feedbackToast.textContent = msg;
    feedbackToast.className = `feedback-toast ${kind}`;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => {
      feedbackToast.classList.add("hidden");
    }, 1150);
  }

  // -------------------- 結算畫面與錯題表格 --------------------
  function finishRound() {
    stopAllTimersAndMic();
    showScreen(resultScreen);

    const won = state.hearts > 0;
    if (won) {
      SoundFX.victory();
      $("result-icon").textContent = "👑";
      $("result-title").textContent = "成功守護公主城堡！";
      $("result-subtitle").textContent =
        state.wrongList.length === 0
          ? "嘩！全部生字都讀啱晒，真係超級小公主！"
          : "好叻呀！睇下下面嘅錯題表格，一齊再認熟啲啦！";
    } else {
      SoundFX.gameOver();
      $("result-icon").textContent = "💗";
      $("result-title").textContent = "今次心心扣晒啦～";
      $("result-subtitle").textContent = "唔緊要！下面有今局錯字表格，一齊練習完再挑戰！";
    }

    $("res-score").textContent = state.score;
    $("res-total").textContent = saved.totalScore;
    $("res-correct").textContent = `${state.correctCount}/${state.queue.length}`;
    $("res-best-streak").textContent = state.roundBestStreak;

    const noWrongBox = $("no-wrong-box");
    const tableWrap = $("wrong-table-wrap");
    const tbody = $("wrong-table-body");
    tbody.innerHTML = "";

    if (!state.wrongList.length) {
      noWrongBox.classList.remove("hidden");
      tableWrap.classList.add("hidden");
    } else {
      noWrongBox.classList.add("hidden");
      tableWrap.classList.remove("hidden");

      state.wrongList.forEach((item) => {
        const w = item.word;
        const d = w[state.lang];
        const tr = document.createElement("tr");

        const tdChar = document.createElement("td");
        tdChar.className = "wrong-char-cell";
        tdChar.textContent = `${w.emoji || ""} ${w.char}`;

        const tdPhon = document.createElement("td");
        tdPhon.textContent = state.lang === "cantonese" ? d.jyutping : d.pinyin;

        const tdHint = document.createElement("td");
        tdHint.textContent = d.hint;

        const tdReason = document.createElement("td");
        tdReason.textContent = item.reason;

        const tdSpeak = document.createElement("td");
        const sBtn = document.createElement("button");
        sBtn.className = "speak-btn";
        sBtn.textContent = "🔊 聽讀音";
        sBtn.addEventListener("click", () => {
          // 讀出單字再讀提示詞，方便家長教小朋友
          speakWord(`${w.char}，${d.hint}`, state.lang);
        });
        tdSpeak.appendChild(sBtn);

        tr.append(tdChar, tdPhon, tdHint, tdReason, tdSpeak);
        tbody.appendChild(tr);
      });
    }
  }

  init();
})();
