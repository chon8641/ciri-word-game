// =====================================================
// Ciri認字王國 — 主控制器 (遊戲首頁、主題彈窗、一體化對決舞台、結算)
// =====================================================

(() => {
  const CFG = window.GAME_CONFIG;
  const CATEGORIES = window.ZH_CATEGORIES;
  const ENEMIES = window.GAME_ENEMIES;
  const ZH_WORDS = window.ZH_WORDS || window.WORD_BANK || [];
  const Storage = window.CiriStorage;
  const Sound = window.CiriSound;
  const SoundFX = Sound.FX;
  const Speech = window.CiriSpeech;
  const Dictation = window.CiriDictation;
  const MiniModes = window.CiriMiniModes;

  const MODE_LABELS = {
    read: "認字",
    dictation: "默書",
    radical_search: "偏旁搜查",
    potion_craft: "藥水拼字",
    word_pair: "詞語配對"
  };

  const HEART_SVG = `<svg viewBox="0 0 24 24" fill="#ef4444"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`;
  const STAR_SVG = `<svg viewBox="0 0 24 24" fill="#fbbf24" stroke="#d97706" stroke-width="1.4" stroke-linejoin="round"><path d="M12 2.4l2.9 6 6.6.9-4.8 4.6 1.2 6.6L12 17.3 6.1 20.5l1.2-6.6L2.5 9.3l6.6-.9L12 2.4z"/></svg>`;
  const HALF_STAR_SVG = `<svg viewBox="0 0 24 24" stroke="#d97706" stroke-width="1.4" stroke-linejoin="round"><defs><linearGradient id="halfStarGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="50%" stop-color="#fbbf24"/><stop offset="50%" stop-color="#e2e8f0"/></linearGradient></defs><path fill="url(#halfStarGrad)" d="M12 2.4l2.9 6 6.6.9-4.8 4.6 1.2 6.6L12 17.3 6.1 20.5l1.2-6.6L2.5 9.3l6.6-.9L12 2.4z"/></svg>`;

  const WORD_MAP = new Map();
  ZH_WORDS.forEach((w) => WORD_MAP.set(w.char, w));

  // -------------------- 狀態與持久化 --------------------
  let saved = Storage.load();
  let state = {
    mode: saved.mode || "read",
    lang: saved.lang || "cantonese",
    diff: saved.diff || "normal",
    category: saved.category || "all",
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
    lastHeardText: "",
    pendingWrongTimer: null
  };

  function persistSave() {
    Storage.save(saved);
  }

  // -------------------- DOM --------------------
  const $ = (id) => document.getElementById(id);

  const menuScreen = $("menu-screen");
  const gameScreen = $("game-screen");
  const dictationScreen = $("dictation-screen");
  const miniScreen = $("mini-screen");
  const resultScreen = $("result-screen");

  const pillModeText = $("pill-mode-text");
  const pillLangText = $("pill-lang-text");
  const pillTopicText = $("pill-topic-text");
  const pillTopicBtn = $("pill-topic");
  const pillDiffText = $("pill-diff-text");
  const pillDiffBtn = $("pill-diff");

  const modeModal = $("mode-modal");
  const langModal = $("lang-modal");
  const diffModal = $("diff-modal");
  const topicModal = $("topic-modal");
  const categoryGrid = $("category-grid");
  const categoryCountHint = $("category-count-hint");

  const heartsBox = $("hearts-box");
  const modeBadge = $("mode-badge");
  const hudProgress = $("hud-progress");
  const hudProgressFill = $("hud-progress-fill");
  const hudScore = $("hud-score");
  const hudStreak = $("hud-streak");
  const streakChip = $("streak-chip");

  const arena = $("arena");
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
  const restartMicBtn = $("restart-mic-btn");

  const comboOverlay = $("combo-overlay");
  const comboText = $("combo-text");
  const comboSub = $("combo-sub");
  const feedbackToast = $("feedback-toast");

  const settingsModal = $("settings-modal");
  const voiceCantoneseSelect = $("voice-cantonese");
  const voiceMandarinSelect = $("voice-mandarin");
  const teachOnWrongToggle = $("teach-on-wrong-toggle");
  const bgmToggle = $("bgm-toggle");

  const customWordsModal = $("custom-words-modal");
  const customWordsInput = $("custom-words-input");
  const customWordsCount = $("custom-words-count");

  const teachOverlay = $("teach-overlay");
  const teachEmoji = $("teach-emoji");
  const teachChar = $("teach-char");
  const teachPhonetic = $("teach-phonetic");
  const teachPhrase = $("teach-phrase");
  const teachReason = $("teach-reason");
  const teachReplayBtn = $("teach-replay-btn");
  const teachNextBtn = $("teach-next-btn");

  const retryWrongBtn = $("retry-wrong-btn");

  // -------------------- 字庫與自訂字表邏輯 --------------------
  function parseCustomChars(rawText) {
    const matches = (rawText || "").match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) || [];
    return Array.from(new Set(matches));
  }

  function buildWordEntry(char) {
    if (WORD_MAP.has(char)) return WORD_MAP.get(char);
    return {
      category: "custom",
      level: 1,
      char,
      emoji: "📝",
      cantonese: { jyutping: "—", hint: `自訂生字「${char}」`, homophones: [] },
      mandarin: { pinyin: "—", hint: `自定义生字「${char}」`, homophones: [] }
    };
  }

  function getWordsForCategory(catId) {
    if (catId === "all") return ZH_WORDS;
    if (catId === "custom") {
      return (saved.customZhChars || []).map(buildWordEntry);
    }
    return ZH_WORDS.filter((w) => w.category === catId);
  }

  function syncMenuPills() {
    if (pillModeText) {
      pillModeText.textContent = `模式：${MODE_LABELS[state.mode] || "認字"}`;
    }
    pillLangText.textContent = `語言：${state.lang === "cantonese" ? "廣東話" : "國語"}`;

    const catObj = CATEGORIES.find((c) => c.id === state.category) || CATEGORIES[0];
    const shortCat = catObj.id === "all" ? "全部" : catObj.label;
    pillTopicText.textContent = `字庫：${shortCat}`;

    const diffObj = CFG.difficulties[state.diff] || CFG.difficulties.normal;
    pillDiffText.textContent = `難度：${diffObj.label}`;

    const isMini = state.mode === "radical_search" || state.mode === "potion_craft" || state.mode === "word_pair";
    if (pillTopicBtn) {
      pillTopicBtn.classList.toggle("hidden", isMini);
    }
    if (pillDiffBtn) {
      pillDiffBtn.classList.toggle("hidden", state.mode !== "read");
    }

    document.querySelectorAll("#mode-option-list .option-card[data-mode]").forEach((el) => {
      el.classList.toggle("selected", el.dataset.mode === state.mode);
    });
    document.querySelectorAll("#lang-option-list .option-card[data-lang]").forEach((el) => {
      el.classList.toggle("selected", el.dataset.lang === state.lang);
    });
    document.querySelectorAll("#diff-option-list .option-card[data-diff]").forEach((el) => {
      el.classList.toggle("selected", el.dataset.diff === state.diff);
    });
  }

  function renderCategoryGrid() {
    if (!categoryGrid) return;
    categoryGrid.innerHTML = "";

    CATEGORIES.forEach((cat) => {
      const count = getWordsForCategory(cat.id).length;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cat-chip" + (state.category === cat.id ? " selected" : "");
      btn.dataset.cat = cat.id;
      btn.innerHTML = `<span class="cat-chip-left"><span>${cat.emoji}</span><span>${cat.label}</span></span><span class="cat-count">${count}</span>`;
      btn.addEventListener("click", () => {
        state.category = cat.id;
        saved.category = cat.id;
        persistSave();
        syncMenuPills();
        renderCategoryGrid();
        if (cat.id === "custom" && count === 0) {
          topicModal.classList.add("hidden");
          openCustomWordsModal();
        } else {
          topicModal.classList.add("hidden");
        }
      });
      categoryGrid.appendChild(btn);
    });

    const activePool = getWordsForCategory(state.category);
    const activeCatObj = CATEGORIES.find((c) => c.id === state.category) || CATEGORIES[0];
    if (categoryCountHint) {
      if (state.category === "custom" && activePool.length === 0) {
        categoryCountHint.textContent = "自訂字表目前沒有生字，請點擊右側新增！";
      } else {
        const roundTotal = Math.min(CFG.questionsPerRound, activePool.length);
        categoryCountHint.textContent = `已選擇「${activeCatObj.label}」・每局 ${roundTotal} 題`;
      }
    }
  }

  function openCustomWordsModal() {
    customWordsInput.value = (saved.customZhChars || []).join(" ");
    updateCustomWordsPreview();
    customWordsModal.classList.remove("hidden");
  }

  function updateCustomWordsPreview() {
    const chars = parseCustomChars(customWordsInput.value);
    const known = chars.filter((c) => WORD_MAP.has(c)).length;
    customWordsCount.textContent = `已辨識 ${chars.length} 個中文字（其中 ${known} 個自動配好拼音與提示）`;
  }

  // -------------------- 初始化 --------------------
  function init() {
    const versionEl = $("version-badge");
    if (versionEl && CFG.version) {
      versionEl.textContent = CFG.version;
    }

    if (location.protocol === "file:") {
      $("protocol-warning").classList.remove("hidden");
    }

    // 首次觸控或點擊即解鎖手機 AudioContext 與語音合成
    const unlockOnce = () => {
      Sound.unlock();
      window.removeEventListener("pointerdown", unlockOnce);
      window.removeEventListener("touchstart", unlockOnce);
    };
    window.addEventListener("pointerdown", unlockOnce, { passive: true });
    window.addEventListener("touchstart", unlockOnce, { passive: true });

    syncMenuPills();
    renderCategoryGrid();

    // 首頁 4 粒膠囊彈出對應選擇彈窗
    $("pill-mode").addEventListener("click", () => {
      syncMenuPills();
      modeModal.classList.remove("hidden");
    });
    $("close-mode-modal-btn").addEventListener("click", () => {
      modeModal.classList.add("hidden");
    });
    document.querySelectorAll("#mode-option-list .option-card[data-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.mode = btn.dataset.mode;
        saved.mode = state.mode;
        persistSave();
        syncMenuPills();
        modeModal.classList.add("hidden");
      });
    });

    if (Dictation) Dictation.bindControls();
    if (MiniModes) MiniModes.bindControls();

    $("pill-lang").addEventListener("click", () => {
      syncMenuPills();
      langModal.classList.remove("hidden");
    });
    $("close-lang-modal-btn").addEventListener("click", () => {
      langModal.classList.add("hidden");
    });
    document.querySelectorAll("#lang-option-list .option-card:not(:disabled)").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.lang = btn.dataset.lang;
        saved.lang = state.lang;
        persistSave();
        syncMenuPills();
        langModal.classList.add("hidden");
      });
    });

    $("pill-topic").addEventListener("click", () => {
      renderCategoryGrid();
      topicModal.classList.remove("hidden");
    });

    $("pill-diff").addEventListener("click", () => {
      syncMenuPills();
      diffModal.classList.remove("hidden");
    });
    $("close-diff-modal-btn").addEventListener("click", () => {
      diffModal.classList.add("hidden");
    });
    document.querySelectorAll("#diff-option-list .option-card:not(:disabled)").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.diff = btn.dataset.diff;
        saved.diff = state.diff;
        persistSave();
        syncMenuPills();
        diffModal.classList.add("hidden");
      });
    });

    $("close-topic-modal-btn").addEventListener("click", () => {
      topicModal.classList.add("hidden");
    });

    // 自訂字表彈窗
    $("edit-custom-words-btn").addEventListener("click", () => {
      topicModal.classList.add("hidden");
      openCustomWordsModal();
    });
    $("close-custom-modal-btn").addEventListener("click", () => {
      customWordsModal.classList.add("hidden");
    });
    customWordsInput.addEventListener("input", updateCustomWordsPreview);
    $("save-custom-words-btn").addEventListener("click", () => {
      const chars = parseCustomChars(customWordsInput.value);
      saved.customZhChars = chars;
      if (chars.length > 0) {
        state.category = "custom";
        saved.category = "custom";
      }
      persistSave();
      customWordsModal.classList.add("hidden");
      syncMenuPills();
      renderCategoryGrid();
    });
    $("clear-custom-words-btn").addEventListener("click", () => {
      customWordsInput.value = "";
      updateCustomWordsPreview();
    });

    // 開始遊戲（自動按模式進入「開口認字」或「手寫默書」）
    $("start-game-btn").addEventListener("click", () => {
      Sound.unlock();
      const pool = getWordsForCategory(state.category);
      if (!pool.length) {
        openCustomWordsModal();
        return;
      }
      SoundFX.start();
      launchActiveMode(pool);
    });

    $("back-menu-btn").addEventListener("click", () => {
      hideTeachOverlay();
      stopAllTimersAndMic();
      Sound.BGM.stop();
      Sound.resetAudioSession();
      showScreen(menuScreen);
      syncMenuPills();
    });

    $("dict-back-btn").addEventListener("click", () => {
      if (Dictation) Dictation.stop();
      showScreen(menuScreen);
      syncMenuPills();
    });

    $("mini-back-btn").addEventListener("click", () => {
      if (MiniModes) MiniModes.stop();
      showScreen(menuScreen);
      syncMenuPills();
    });

    $("hint-btn").addEventListener("click", revealHint);

    if (restartMicBtn) {
      restartMicBtn.addEventListener("click", () => {
        if (!state.questionResolved) {
          startListening();
        }
      });
    }

    teachReplayBtn.addEventListener("click", () => {
      Sound.unlock();
      if (!state.currentWord) return;
      const d = state.currentWord[state.lang];
      Sound.speak(`${state.currentWord.char}，${d.hint}`, state.lang, saved);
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

    $("play-again-btn").addEventListener("click", () => {
      Sound.unlock();
      SoundFX.start();
      launchActiveMode(getWordsForCategory(state.category));
    });

    if (retryWrongBtn) {
      retryWrongBtn.addEventListener("click", () => {
        Sound.unlock();
        const wrongWords = state.wrongList.map((item) => item.word);
        if (!wrongWords.length) return;
        SoundFX.start();
        launchActiveMode(wrongWords, "錯題重溫");
      });
    }

    $("result-menu-btn").addEventListener("click", () => {
      showScreen(menuScreen);
      syncMenuPills();
    });

    // 設定彈窗（首頁、認字同默書畫面共用）
    const openSettings = () => {
      populateVoices();
      settingsModal.classList.remove("hidden");
    };
    $("open-settings-btn").addEventListener("click", openSettings);
    $("game-settings-btn").addEventListener("click", openSettings);
    $("dict-settings-btn").addEventListener("click", openSettings);
    $("mini-settings-btn").addEventListener("click", openSettings);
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
    if (bgmToggle) {
      bgmToggle.checked = saved.bgmEnabled !== false;
      bgmToggle.addEventListener("change", () => {
        saved.bgmEnabled = bgmToggle.checked;
        persistSave();
        if (saved.bgmEnabled && (dictationScreen.classList.contains("active") || miniScreen.classList.contains("active"))) {
          Sound.unlock();
          Sound.BGM.start();
        } else {
          Sound.BGM.stop();
        }
      });
    }
    $("test-cantonese-btn").addEventListener("click", () => Sound.speak("公主的公", "cantonese", saved));
    $("test-mandarin-btn").addEventListener("click", () => Sound.speak("公主的公", "mandarin", saved));
    $("test-mic-btn").addEventListener("click", testMicrophone);
    $("reset-score-btn").addEventListener("click", () => {
      if (confirm("確定要重設累積總分與最高連對紀錄嗎？")) {
        saved.totalScore = 0;
        saved.bestStreak = 0;
        persistSave();
      }
    });

    // 點擊彈窗背景關閉（教讀彈窗除外）
    [modeModal, langModal, diffModal, topicModal, customWordsModal, settingsModal].forEach((m) => {
      m.addEventListener("click", (e) => {
        if (e.target === m) m.classList.add("hidden");
      });
    });

    if ("speechSynthesis" in window) {
      window.speechSynthesis.onvoiceschanged = populateVoices;
      populateVoices();
    }
  }

  function showScreen(screenEl) {
    [menuScreen, gameScreen, dictationScreen, miniScreen, resultScreen].forEach((s) => {
      if (s) s.classList.remove("active");
    });
    screenEl.classList.add("active");
  }

  function launchActiveMode(pool, badgeExtra = "") {
    if ((state.mode === "radical_search" || state.mode === "potion_craft" || state.mode === "word_pair") && MiniModes) {
      hideTeachOverlay();
      stopAllTimersAndMic();
      Sound.resetAudioSession();
      Sound.unlock();
      showScreen(miniScreen);
      MiniModes.start(state.mode, {
        lang: state.lang,
        saved,
        callbacks: {
          onFinish: (res) => {
            state.score = res.score;
            state.correctCount = res.correctCount;
            state.roundBestStreak = res.bestStreak;
            state.wrongList = res.wrongList || [];
            state.queue = new Array(res.totalCount).fill(null);
            saved.totalScore += res.score;
            persistSave();
            renderResultScreen(true, true, res.mode);
          }
        }
      });
      return;
    }

    if (state.mode === "dictation" && Dictation) {
      hideTeachOverlay();
      stopAllTimersAndMic();
      // 重設 AudioContext 確保默書唔受之前咪高峰影響，直接用大喇叭播聲
      Sound.resetAudioSession();
      Sound.unlock();
      showScreen(dictationScreen);
      Dictation.start(shuffle(pool), {
        lang: state.lang,
        saved,
        callbacks: {
          onFinish: (res) => {
            state.score = res.score;
            state.correctCount = res.correctCount;
            state.roundBestStreak = res.bestStreak;
            state.wrongList = res.wrongList || [];
            state.queue = new Array(res.totalCount).fill(null);
            saved.totalScore += res.score;
            persistSave();
            renderResultScreen(true, true);
          }
        }
      });
    } else {
      startRound(pool, badgeExtra);
    }
  }

  // -------------------- 語音設定選單與咪高峰測試 --------------------
  function populateVoices() {
    const voices = Sound.getVoices();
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
      const chosen = savedUri ? list.find((v) => v.voiceURI === savedUri) : Sound.pickDefaultVoice(langMode, saved);
      if (chosen) selectEl.value = chosen.voiceURI;
    };

    fill(voiceCantoneseSelect, "cantonese", saved.voiceCantonese);
    fill(voiceMandarinSelect, "mandarin", saved.voiceMandarin);
  }

  async function testMicrophone() {
    const out = $("mic-test-result");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      out.textContent = "此瀏覽器不支援麥克風功能";
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      out.textContent = "✅ 麥克風正常，可以使用！";
    } catch {
      out.textContent = "❌ 未取得麥克風權限（請使用本機伺服器或 HTTPS 開啟）";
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

  function startRound(customPool = null, badgeExtra = "") {
    hideTeachOverlay();
    stopAllTimersAndMic();

    const sourcePool = customPool && customPool.length ? customPool : ZH_WORDS;
    const pool = shuffle(sourcePool);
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
    const catObj = CATEGORIES.find((c) => c.id === state.category);
    const tag = badgeExtra || (catObj && catObj.id !== "all" ? catObj.label : "");
    modeBadge.textContent = `${state.lang === "cantonese" ? "廣東話" : "國語"}・${diffObj.label}${tag ? "・" + tag : ""}`;

    renderHearts();
    updateHud();
    showScreen(gameScreen);

    // 進入開口認字時恢復 auto 通道畀咪高峰收音
    Sound.setAutoRoute();

    // 開口認字答題時暫停 BGM，避免手機開咪高峰變聽筒出雜聲同干擾收音
    Sound.BGM.stop();

    loadQuestion();
  }

  function renderHearts(hurtIndex = -1) {
    heartsBox.innerHTML = "";
    for (let i = 0; i < CFG.maxHearts; i++) {
      const span = document.createElement("span");
      span.className = "heart";
      if (i >= state.hearts) span.classList.add("lost");
      if (i === hurtIndex) span.classList.add("hurt-pop");
      span.innerHTML = HEART_SVG;
      heartsBox.appendChild(span);
    }
  }

  function updateHud() {
    const total = Math.max(1, state.queue.length);
    const current = Math.min(state.qIndex + 1, total);
    hudProgress.textContent = `${current}/${total}`;
    if (hudProgressFill) {
      hudProgressFill.style.width = `${Math.round((current / total) * 100)}%`;
    }
    hudScore.textContent = state.score;
    hudStreak.textContent = state.streak;
    if (streakChip) {
      streakChip.classList.toggle("hidden", state.streak < 2);
    }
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

    const enemy = ENEMIES[state.qIndex % ENEMIES.length];
    enemyName.textContent = enemy.name;
    enemySprite.innerHTML = `<img class="enemy-img" src="${enemy.img}" alt="${enemy.name}" />`;

    targetChar.textContent = word.char;
    hintPanel.classList.add("hidden");
    hintBtn.disabled = false;
    transcriptPreview.textContent = "";
    setMicAlert("");

    updateHud();
    startTimer();
    startListening();
  }

  function setMicAlert(msg) {
    if (!micStatusText) return;
    if (!msg) {
      micStatusText.textContent = "";
      micStatusText.classList.add("hidden");
    } else {
      micStatusText.textContent = msg;
      micStatusText.classList.remove("hidden");
    }
  }

  // -------------------- 提示掣 --------------------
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

  // -------------------- 倒數計時與跑道推進 --------------------
  function updateEnemyPosition(elapsedRatio) {
    const lane = $("battle-lane");
    const alertEl = $("danger-alert");
    if (!lane || !enemyBox || !princessBox) return;

    const laneWidth = lane.clientWidth || 900;
    const princessRightEdge = princessBox.offsetLeft + princessBox.offsetWidth;
    const enemyWidth = enemyBox.offsetWidth || 120;
    const startRight = laneWidth < 520 ? 10 : 24;
    const stopRight = Math.max(startRight, laneWidth - princessRightEdge - enemyWidth - 6);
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
    timerText.textContent = `${seconds}秒`;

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
      timerText.textContent = `${leftSec}秒`;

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
        const detail = state.lastHeardText ? `逾時（曾聽到「${state.lastHeardText}」）` : "逾時未作答";
        handleWrong(detail);
      }
    }, 80);
  }

  // -------------------- 語音辨識與呼吸波紋咪高峰 --------------------
  function updateMicRipple(norm) {
    if (!restartMicBtn) return;
    const scale = 1 + norm * 0.55;
    restartMicBtn.style.setProperty("--mic-level", scale.toFixed(2));
  }

  function startListening() {
    state.lastHeardText = "";
    Speech.start({
      lang: state.lang,
      onVolume: updateMicRipple,
      shouldContinue: () => !state.questionResolved && gameScreen.classList.contains("active"),
      onStatus: (text) => {
        if (text) {
          transcriptPreview.textContent = text;
        } else {
          setMicAlert("");
        }
      },
      onError: (errMsg) => {
        setMicAlert(errMsg);
      },
      onListeningChange: (isOn) => {
        micDot.classList.toggle("listening", isOn);
      },
      onCandidates: (candidates, latestHeard) => {
        if (state.questionResolved) return;
        for (const cand of candidates) {
          if (Speech.checkSpokenMatch(cand, state.currentWord, state.lang, state.diff)) {
            transcriptPreview.textContent = `「${cand}」 ✅`;
            handleCorrect();
            return;
          }
        }
        if (latestHeard) {
          state.lastHeardText = latestHeard;
          transcriptPreview.textContent = `「${latestHeard}」`;
        }
      }
    });
  }

  function stopAllTimersAndMic() {
    clearInterval(state.timerId);
    clearTimeout(state.pendingWrongTimer);
    state.pendingWrongTimer = null;
    Speech.stop((isOn) => micDot.classList.toggle("listening", isOn));
    Speech.stopVolumeMeter(updateMicRipple);
  }

  // -------------------- 答啱 / 答錯 動畫與計分 --------------------
  function handleCorrect() {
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

    // 稍微等 180ms 畀手機釋放咪高峰切返大喇叭先播攻擊音效
    setTimeout(() => SoundFX.attackHit(state.streak), 180);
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
      reason
    });

    setTimeout(() => SoundFX.enemyHit(), 180);
    renderHearts(state.hearts);
    updateHud();
    triggerEnemyAttack();
    showToast(`${reason}！扣除 1 顆愛心`, "bad");

    if (saved.teachOnWrong !== false) {
      state.pendingWrongTimer = setTimeout(() => {
        showTeachOverlay(state.currentWord, reason);
      }, 850);
    } else {
      state.pendingWrongTimer = setTimeout(() => {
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
    teachNextBtn.textContent = state.hearts <= 0 ? "查看結算 ➡️" : "下一題 ➡️";
    teachOverlay.classList.remove("hidden");
    Sound.BGM.setDucked(true);
    Sound.speak(`${word.char}，${d.hint}`, state.lang, saved);
  }

  function hideTeachOverlay() {
    teachOverlay.classList.add("hidden");
    Sound.BGM.setDucked(false);
    Sound.stopSpeak();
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
      ? Math.max(120, Math.round(enemyRect.left - laneRect.left + enemyRect.width / 2))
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
    comboText.textContent = `連對 ${streak} 題！`;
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
    hideTeachOverlay();
    stopAllTimersAndMic();
    Sound.BGM.stop();
    Sound.setPlaybackRoute();
    renderResultScreen(state.hearts > 0, false);
  }

  function renderResultScreen(won, isScoreBased, miniMode = "") {
    showScreen(resultScreen);

    const totalQ = Math.max(1, state.queue.length);
    const accuracy = isScoreBased
      ? Math.round((state.score / (totalQ * 100)) * 100)
      : Math.round((state.correctCount / totalQ) * 100);

    // 支援半星評級（例如 2.5 粒星）
    let earnedStars = 0;
    if (isScoreBased) {
      earnedStars = Math.round((accuracy / 100) * 6) / 2;
      if (state.score > 0 && earnedStars < 0.5) earnedStars = 0.5;
    } else {
      earnedStars = won ? (accuracy >= 90 ? 3 : accuracy >= 60 ? 2 : 1) : (state.correctCount > 0 ? 1 : 0);
    }

    const starsBox = $("result-stars");
    if (starsBox) {
      starsBox.innerHTML = "";
      for (let i = 1; i <= 3; i++) {
        const span = document.createElement("span");
        const isFull = earnedStars >= i;
        const isHalf = !isFull && earnedStars >= i - 0.5;
        span.className = "res-star" + (i === 2 ? " center" : "") + (isFull || isHalf ? " earned" : " empty");
        span.innerHTML = isHalf ? HALF_STAR_SVG : STAR_SVG;
        starsBox.appendChild(span);
      }
    }

    if (miniMode) {
      SoundFX.victory();
      const titleMap = {
        radical_search: "偏旁大搜查完成！",
        potion_craft: "魔法藥水調配完成！",
        word_pair: "詞語配對挑戰完成！"
      };
      $("result-title").textContent = titleMap[miniMode] || "魔法挑戰完成！";
      $("result-subtitle").textContent =
        state.wrongList.length === 0
          ? "太棒了！Ciri 每一題都一次過關，超級厲害！"
          : "表現很棒！可以再複習下方幾個題目喔！";
    } else if (isScoreBased) {
      SoundFX.victory();
      $("result-title").textContent = "魔法花園全部綻放了！";
      $("result-subtitle").textContent =
        state.wrongList.length === 0
          ? "太棒了！Ciri 所有生字都寫得端正又流暢！"
          : "表現很棒！以下幾個字可以再多練習筆順喔！";
    } else if (won) {
      SoundFX.victory();
      $("result-title").textContent = "成功守護公主城堡！";
      $("result-subtitle").textContent =
        state.wrongList.length === 0
          ? "太棒了！所有生字都讀對了，Ciri 真是超級小公主！"
          : "表現很棒！看看下方的錯題表格，一起再複習一下吧！";
    } else {
      SoundFX.gameOver();
      $("result-title").textContent = "這次的愛心用完了喔～";
      $("result-subtitle").textContent = "沒關係！下方是本局的錯題表格，一起練習後再挑戰吧！";
    }

    $("res-score").textContent = state.score;
    $("res-accuracy").textContent = `${accuracy}%`;
    $("res-correct").textContent = `${state.correctCount}/${state.queue.length}`;
    $("res-best-streak").textContent = state.roundBestStreak;

    const noWrongBox = $("no-wrong-box");
    const tableWrap = $("wrong-table-wrap");
    const tbody = $("wrong-table-body");
    tbody.innerHTML = "";

    if (!state.wrongList.length) {
      noWrongBox.classList.remove("hidden");
      tableWrap.classList.add("hidden");
      if (retryWrongBtn) retryWrongBtn.classList.add("hidden");
    } else {
      noWrongBox.classList.add("hidden");
      tableWrap.classList.remove("hidden");
      if (retryWrongBtn) retryWrongBtn.classList.toggle("hidden", !!miniMode);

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
          Sound.speak(`${w.char}，${d.hint}`, state.lang, saved);
        });
        tdSpeak.appendChild(sBtn);

        tr.append(tdChar, tdPhon, tdHint, tdReason, tdSpeak);
        tbody.appendChild(tr);
      });
    }
  }

  init();
})();
