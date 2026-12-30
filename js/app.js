// =====================================================
// Ciri認字王國 — 主控制器 (選單、自訂字表、對決流程、結算)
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

  // 建立快速查字表（方便自訂字表自動套用內置拼音、提示同同音字）
  const WORD_MAP = new Map();
  ZH_WORDS.forEach((w) => WORD_MAP.set(w.char, w));

  // -------------------- 狀態與持久化 --------------------
  let saved = Storage.load();
  let state = {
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
  const resultScreen = $("result-screen");

  const menuTotalScore = $("menu-total-score");
  const menuBestStreak = $("menu-best-streak");
  const menuRoundCount = $("menu-round-count");
  const categoryGrid = $("category-grid");
  const categoryCountHint = $("category-count-hint");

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

  const comboOverlay = $("combo-overlay");
  const comboText = $("combo-text");
  const comboSub = $("combo-sub");
  const feedbackToast = $("feedback-toast");

  const settingsModal = $("settings-modal");
  const voiceCantoneseSelect = $("voice-cantonese");
  const voiceMandarinSelect = $("voice-mandarin");
  const teachOnWrongToggle = $("teach-on-wrong-toggle");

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
    // 擷取所有漢字，自動去重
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

  function renderCategoryGrid() {
    if (!categoryGrid) return;
    categoryGrid.innerHTML = "";

    CATEGORIES.forEach((cat) => {
      const count = getWordsForCategory(cat.id).length;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cat-chip" + (state.category === cat.id ? " selected" : "");
      btn.dataset.cat = cat.id;
      btn.innerHTML = `<span class="cat-emoji">${cat.emoji}</span><span class="cat-name">${cat.label}</span><span class="cat-count">${count}字</span>`;
      btn.addEventListener("click", () => {
        state.category = cat.id;
        saved.category = cat.id;
        persistSave();
        renderCategoryGrid();
        if (cat.id === "custom" && count === 0) {
          openCustomWordsModal();
        }
      });
      categoryGrid.appendChild(btn);
    });

    const activePool = getWordsForCategory(state.category);
    const activeCatObj = CATEGORIES.find((c) => c.id === state.category) || CATEGORIES[0];
    if (categoryCountHint) {
      if (state.category === "custom" && activePool.length === 0) {
        categoryCountHint.textContent = "自訂字表暫時未有字，請撳「📝 編輯自訂字表」加入生字！";
      } else {
        const roundTotal = Math.min(CFG.questionsPerRound, activePool.length);
        categoryCountHint.textContent = `已揀「${activeCatObj.label}」（共 ${activePool.length} 字・今局考 ${roundTotal} 題）`;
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
    customWordsCount.textContent = `已辨識 ${chars.length} 個中文字（其中 ${known} 個自動配好拼音＋提示）`;
  }

  // -------------------- 初始化主選單 --------------------
  function init() {
    if (location.protocol === "file:") {
      $("protocol-warning").classList.remove("hidden");
    }

    menuRoundCount.textContent = CFG.questionsPerRound;
    syncMenuSelection();
    renderCategoryGrid();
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

    // 自訂字表彈窗
    $("edit-custom-words-btn").addEventListener("click", openCustomWordsModal);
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
      renderCategoryGrid();
    });
    $("clear-custom-words-btn").addEventListener("click", () => {
      customWordsInput.value = "";
      updateCustomWordsPreview();
    });

    $("start-game-btn").addEventListener("click", () => {
      const pool = getWordsForCategory(state.category);
      if (!pool.length) {
        openCustomWordsModal();
        return;
      }
      SoundFX.start();
      startRound(pool);
    });

    $("back-menu-btn").addEventListener("click", () => {
      hideTeachOverlay();
      stopAllTimersAndMic();
      showScreen(menuScreen);
      renderCategoryGrid();
      refreshMenuRecords();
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

    teachReplayBtn.addEventListener("click", () => {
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
      SoundFX.start();
      startRound(getWordsForCategory(state.category));
    });

    if (retryWrongBtn) {
      retryWrongBtn.addEventListener("click", () => {
        const wrongWords = state.wrongList.map((item) => item.word);
        if (!wrongWords.length) return;
        SoundFX.start();
        startRound(wrongWords, "錯題重溫");
      });
    }

    $("result-menu-btn").addEventListener("click", () => {
      showScreen(menuScreen);
      renderCategoryGrid();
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
    $("test-cantonese-btn").addEventListener("click", () => Sound.speak("公主嘅公", "cantonese", saved));
    $("test-mandarin-btn").addEventListener("click", () => Sound.speak("公主的公", "mandarin", saved));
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
      out.textContent = "此瀏覽器唔支援咪高峰 API";
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      out.textContent = "✅ 咪高峰正常，可以用！";
    } catch {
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
    modeBadge.textContent = `${state.lang === "cantonese" ? "廣東話" : "普通話"}・${diffObj.label}${tag ? "・" + tag : ""}`;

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

    const enemy = ENEMIES[state.qIndex % ENEMIES.length];
    enemyName.textContent = enemy.name;
    enemySprite.innerHTML = enemy.svg;

    targetChar.textContent = word.char;
    hintPanel.classList.add("hidden");
    hintBtn.disabled = false;
    transcriptPreview.textContent = "";

    updateHud();
    startTimer();
    startListening();
  }

  // -------------------- 提示掣（唔會讀音） --------------------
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

  // -------------------- 倒數計時（自適應手機／平板跑道闊度） --------------------
  function updateEnemyPosition(elapsedRatio) {
    const lane = $("battle-lane");
    const alertEl = $("danger-alert");
    if (!lane || !enemyBox || !princessBox) return;

    const laneWidth = lane.clientWidth || 900;
    const princessRightEdge = princessBox.offsetLeft + princessBox.offsetWidth;
    const enemyWidth = enemyBox.offsetWidth || 120;
    const startRight = laneWidth < 520 ? 10 : 24;
    // 敵人停喺公主前面，手機細畫面都唔會重疊或卡住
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
    timerText.textContent = `${seconds} 秒`;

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
        const detail = state.lastHeardText ? `超時（曾聽到「${state.lastHeardText}」）` : "超時未講到";
        handleWrong(detail);
      }
    }, 80);
  }

  // -------------------- 語音辨識 --------------------
  function startListening() {
    state.lastHeardText = "";
    Speech.start({
      lang: state.lang,
      volumeFillEl: volumeFill,
      shouldContinue: () => !state.questionResolved && gameScreen.classList.contains("active"),
      onStatus: (text) => {
        micStatusText.textContent = text;
      },
      onListeningChange: (isOn) => {
        micDot.classList.toggle("listening", isOn);
      },
      onCandidates: (candidates, latestHeard) => {
        if (state.questionResolved) return;
        for (const cand of candidates) {
          if (Speech.checkSpokenMatch(cand, state.currentWord, state.lang, state.diff)) {
            transcriptPreview.textContent = `聽到：「${cand}」 ✅`;
            handleCorrect(cand);
            return;
          }
        }
        if (latestHeard) {
          state.lastHeardText = latestHeard;
          transcriptPreview.textContent = `聽到：「${latestHeard}」`;
        }
      }
    });
  }

  function stopAllTimersAndMic() {
    clearInterval(state.timerId);
    clearTimeout(state.pendingWrongTimer);
    state.pendingWrongTimer = null;
    Speech.stop((isOn) => micDot.classList.toggle("listening", isOn));
    Speech.stopVolumeMeter(volumeFill);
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
      reason
    });

    SoundFX.enemyHit();
    renderHearts(state.hearts);
    updateHud();
    triggerEnemyAttack();
    showToast(`${reason}！扣 1 粒心心`, "bad");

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
    teachNextBtn.textContent = state.hearts <= 0 ? "睇結算 ➡️" : "下一題 ➡️";
    teachOverlay.classList.remove("hidden");
    Sound.speak(`${word.char}，${d.hint}`, state.lang, saved);
  }

  function hideTeachOverlay() {
    teachOverlay.classList.add("hidden");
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
    hideTeachOverlay();
    stopAllTimersAndMic();
    showScreen(resultScreen);

    const won = state.hearts > 0;
    if (won) {
      SoundFX.victory();
      $("result-icon").textContent = "👑";
      $("result-title").textContent = "成功守護公主城堡！";
      $("result-subtitle").textContent =
        state.wrongList.length === 0
          ? "嘩！全部生字都讀啱晒，Ciri 真係超級小公主！"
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
      if (retryWrongBtn) retryWrongBtn.classList.add("hidden");
    } else {
      noWrongBox.classList.add("hidden");
      tableWrap.classList.remove("hidden");
      if (retryWrongBtn) retryWrongBtn.classList.remove("hidden");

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
