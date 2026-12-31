// =====================================================
// Ciri認字王國 — 手寫默書模組（Hanzi Writer 逐筆判定 + 魔法花園小路）
// =====================================================

window.CiriDictation = (() => {
  const CFG = window.GAME_CONFIG;
  const Sound = window.CiriSound;
  const SoundFX = Sound.FX;

  let writer = null;
  let active = false;
  let animatingStroke = false;
  let cooldownTimer = null;
  let session = null;
  let callbacks = {};

  const $ = (id) => document.getElementById(id);

  // 統一圓潤矢量（SVG）魔法花朵與城堡圖示
  const BUD_SVG = `<svg viewBox="0 0 40 40"><path d="M20 34 V20" stroke="#22c55e" stroke-width="3.5" stroke-linecap="round"/><path d="M20 26 Q11 24 10 17 Q17 17 20 23" fill="#4ade80"/><path d="M20 24 Q29 22 30 15 Q23 15 20 21" fill="#22c55e"/><circle cx="20" cy="14" r="6" fill="#fbcfe8" stroke="#f472b6" stroke-width="2"/></svg>`;
  const FLOWER_PERFECT_SVG = `<svg viewBox="0 0 40 40"><circle cx="20" cy="10" r="6.5" fill="#ff63a8"/><circle cx="29.5" cy="17" r="6.5" fill="#ff63a8"/><circle cx="26" cy="28" r="6.5" fill="#ff63a8"/><circle cx="14" cy="28" r="6.5" fill="#ff63a8"/><circle cx="10.5" cy="17" r="6.5" fill="#ff63a8"/><circle cx="20" cy="20" r="6.5" fill="#fde047" stroke="#f59e0b" stroke-width="2"/></svg>`;
  const FLOWER_PARTIAL_SVG = `<svg viewBox="0 0 40 40"><circle cx="20" cy="11" r="5.5" fill="#fde047"/><circle cx="28.5" cy="17.5" r="5.5" fill="#fde047"/><circle cx="25.5" cy="27.5" r="5.5" fill="#fde047"/><circle cx="14.5" cy="27.5" r="5.5" fill="#fde047"/><circle cx="11.5" cy="17.5" r="5.5" fill="#fde047"/><circle cx="20" cy="20" r="5.5" fill="#fb923c" stroke="#ea580c" stroke-width="1.8"/></svg>`;
  const FLOWER_MISSED_SVG = `<svg viewBox="0 0 40 40"><path d="M20 33 Q20 23 25 18" fill="none" stroke="#94a3b8" stroke-width="3" stroke-linecap="round"/><circle cx="26" cy="16" r="5.5" fill="#cbd5e1" stroke="#94a3b8" stroke-width="2"/></svg>`;
  const CASTLE_SVG = `<svg viewBox="0 0 44 44"><rect x="9" y="19" width="26" height="19" rx="3" fill="#fbcfe8" stroke="#db2777" stroke-width="2.2"/><polygon points="22,6 14,19 30,19" fill="#f472b6" stroke="#db2777" stroke-width="2.2" stroke-linejoin="round"/><rect x="6" y="13" width="7" height="25" rx="2" fill="#fde68a" stroke="#d97706" stroke-width="2"/><rect x="31" y="13" width="7" height="25" rx="2" fill="#fde68a" stroke="#d97706" stroke-width="2"/><path d="M18 38 V29 Q22 25 26 29 V38 Z" fill="#fff" stroke="#db2777" stroke-width="2"/></svg>`;

  // 將提示詞轉做「詞語填空」，唔會劇透目標字！例如「公主嘅公」→「＿主」
  function makeClozeHint(word, lang) {
    const data = word[lang] || word.cantonese || {};
    const rawHint = (data.hint || "").trim();
    if (!rawHint || rawHint.startsWith("自訂生字") || rawHint.startsWith("自定义生字")) {
      return "請聽讀音寫出這個字";
    }
    const phrase = rawHint.split(/[嘅的]/)[0] || rawHint;
    if (phrase.includes(word.char) && phrase.length >= 2) {
      return `「${phrase.replaceAll(word.char, "＿")}」`;
    }
    return "請聽讀音寫出這個字";
  }

  function speakCurrentWord() {
    if (!session || !session.currentWord) return;
    const w = session.currentWord;
    const d = w[session.lang] || w.cantonese;
    Sound.BGM.setDucked(true);
    Sound.speak(`${w.char}，${d.hint}`, session.lang, session.saved);
    clearTimeout(speakCurrentWord._t);
    speakCurrentWord._t = setTimeout(() => {
      if (active) Sound.BGM.setDucked(false);
    }, 1800);
  }

  function renderGardenPath(justFinishedIdx = -1) {
    const track = $("garden-nodes");
    if (!track || !session) return;

    const total = session.queue.length;
    track.innerHTML = "";

    for (let i = 0; i < total; i++) {
      const node = document.createElement("div");
      const outcome = session.outcomes[i];
      const isCurrent = i === session.qIndex && !outcome;
      let cls = "flower-node";
      let svg = BUD_SVG;

      if (outcome === "perfect") {
        cls += " bloomed perfect";
        svg = FLOWER_PERFECT_SVG;
      } else if (outcome === "partial") {
        cls += " bloomed partial";
        svg = FLOWER_PARTIAL_SVG;
      } else if (outcome === "missed") {
        cls += " missed";
        svg = FLOWER_MISSED_SVG;
      } else if (isCurrent) {
        cls += " current";
      }

      if (i === justFinishedIdx) cls += " just-bloomed";
      node.className = cls;
      node.innerHTML = svg;
      track.appendChild(node);
    }

    const castle = document.createElement("div");
    castle.className = "flower-node castle-goal" + (session.qIndex >= total ? " just-bloomed" : "");
    castle.innerHTML = CASTLE_SVG;
    track.appendChild(castle);
  }

  function setPrincessMood(mood, bubbleText) {
    const princess = $("garden-princess");
    const bubble = $("garden-bubble");
    const poof = $("wand-poof");
    if (!princess) return;

    princess.classList.remove("cast-ok", "cast-oops");
    void princess.offsetWidth;
    if (mood === "ok") {
      princess.classList.add("cast-ok");
    } else if (mood === "oops") {
      princess.classList.add("cast-oops");
      if (poof) {
        poof.classList.remove("show");
        void poof.offsetWidth;
        poof.classList.add("show");
      }
    }

    if (bubble && bubbleText) {
      bubble.textContent = bubbleText;
      bubble.classList.remove("hidden");
      clearTimeout(setPrincessMood._t);
      setPrincessMood._t = setTimeout(() => {
        bubble.classList.add("hidden");
      }, 1500);
    }
  }

  function updateHud() {
    if (!session) return;
    const scoreEl = $("dict-score");
    if (scoreEl) scoreEl.textContent = session.score;
  }

  function getPadSize() {
    const wrap = $("dict-pad-wrap");
    if (!wrap) return 280;
    const rect = wrap.getBoundingClientRect();
    const maxW = Math.min(rect.width - 16, window.innerWidth - 36);
    const maxH = Math.min(rect.height - 16, window.innerHeight * 0.48);
    return Math.max(210, Math.min(340, Math.floor(Math.min(maxW, maxH))));
  }

  function startQuizForCurrent() {
    if (!session || !session.currentWord) return;
    const targetEl = $("hanzi-target");
    const padCard = $("dict-pad-card");
    if (!targetEl) return;

    targetEl.innerHTML = "";
    padCard.classList.remove("pad-success", "pad-oops", "pad-cooldown", "pad-fail");
    animatingStroke = false;
    clearTimeout(cooldownTimer);

    if (typeof window.HanziWriter === "undefined") {
      targetEl.innerHTML = `<div class="pad-fallback">請連網載入筆順引擎後重試</div>`;
      return;
    }

    const size = getPadSize();
    targetEl.style.width = `${size}px`;
    targetEl.style.height = `${size}px`;

    const word = session.currentWord;

    writer = window.HanziWriter.create(targetEl, word.char, {
      width: size,
      height: size,
      padding: Math.round(size * 0.08),
      showCharacter: false,
      showOutline: false,
      strokeColor: "#2b2347",
      radicalColor: "#ec4899",
      highlightColor: "#f59e0b",
      drawingColor: "#2b2347",
      drawingWidth: Math.max(22, Math.round(size * 0.095)),
      outlineColor: "#e2e8f0",
      strokeAnimationSpeed: 1.05,
      delayBetweenStrokes: 280,
      showHintAfterMisses: false, // 關閉自動每筆劇透，改由成隻字 2 次上限精準控制
      highlightOnComplete: true,
      leniency: 1.28, // 平衡手感：手機手指寫得順手，配合失誤上限依然防亂畫
      onLoadCharDataError: () => {
        targetEl.innerHTML = `<div class="pad-fallback">暫時找不到「${word.char}」的筆順資料，請進行下一題</div>`;
      }
    });

    beginQuizLoop();
  }

  function triggerPadCooldown() {
    const padCard = $("dict-pad-card");
    if (!padCard) return;
    padCard.classList.add("pad-cooldown");
    clearTimeout(cooldownTimer);
    cooldownTimer = setTimeout(() => {
      padCard.classList.remove("pad-cooldown");
    }, 500);
  }

  function beginQuizLoop() {
    if (!writer || !session) return;
    writer.quiz({
      leniency: 1.28,
      showHintAfterMisses: false,
      highlightOnComplete: true,
      onMistake: (strokeData) => {
        if (!active || !session || animatingStroke) return;
        session.currentMistakes++;
        SoundFX.magicPoof();
        triggerPadCooldown();

        const padCard = $("dict-pad-card");
        if (padCard) {
          padCard.classList.remove("pad-oops");
          void padCard.offsetWidth;
          padCard.classList.add("pad-oops");
        }

        if (session.currentMistakes === 1) {
          // 第 1 次失誤：溫柔提醒，仍有機會獲得滿分
          setPrincessMood("oops", "哎呀，魔杖冒煙了！請小心書寫（仍有機會獲得滿分！）");
        } else if (session.currentMistakes === 2) {
          // 第 2 次失誤：達上限！即刻閃爍提示這一筆的寫法，並標記扣分
          session.hitMistakeLimit = true;
          setPrincessMood("oops", "提示一下這一筆的寫法，本題調整為 50 分");
          if (writer && strokeData && typeof strokeData.strokeNum === "number") {
            try { writer.highlightStroke(strokeData.strokeNum); } catch {}
          }
        } else {
          // 第 3 次失誤（仲繼續亂畫／未熟）：直接播筆順教寫，0 分跳下一題
          handleWordFailed();
        }
      },
      onCorrectStroke: () => {
        if (!active) return;
        SoundFX.strokeOk();
      },
      onComplete: (summary) => {
        if (!active || !session) return;
        handleWordComplete(summary);
      }
    });
  }

  function handleWordFailed() {
    if (!active || !session || animatingStroke) return;
    animatingStroke = true;
    const word = session.currentWord;
    session.streak = 0;
    session.outcomes[session.qIndex] = "missed";
    session.reviewList.push({
      word,
      reason: "失誤 3 次（已播放筆順示範）"
    });

    const padCard = $("dict-pad-card");
    if (padCard) {
      padCard.classList.remove("pad-cooldown");
      padCard.classList.add("pad-fail");
    }

    renderGardenPath(session.qIndex);

    setPrincessMood("oops", "一起看看正確筆順，下次再挑戰吧！");
    if (writer) {
      writer.cancelQuiz();
      writer.animateCharacter({
        onComplete: () => {
          animatingStroke = false;
          if (!active || !session) return;
          clearTimeout(session.nextTimer);
          session.nextTimer = setTimeout(() => {
            if (!active || !session) return;
            session.qIndex++;
            if (session.qIndex >= session.queue.length) {
              finish();
            } else {
              loadQuestion();
            }
          }, 1100);
        }
      });
    }
  }

  function handleWordComplete() {
    const word = session.currentWord;
    const usedDemo = session.usedDemo;
    const hitLimit = session.hitMistakeLimit;

    // 冇失誤或只錯 1 次：100 分；錯到第 2 次或睇過筆順：50 分（扣半星）
    const gained = (usedDemo || hitLimit) ? 50 : 100;
    session.outcomes[session.qIndex] = gained === 100 ? "perfect" : "partial";
    session.score += gained;
    session.correctCount++;
    session.streak++;
    if (session.streak > session.roundBestStreak) session.roundBestStreak = session.streak;

    if (usedDemo || hitLimit) {
      session.reviewList.push({
        word,
        reason: usedDemo ? "已觀看筆順示範（50分）" : "失誤 2 次有提示（50分）"
      });
    }

    const padCard = $("dict-pad-card");
    if (padCard) padCard.classList.add("pad-success");

    SoundFX.bloom();
    setPrincessMood(
      "ok",
      gained === 100 ? "太棒了！滿分魔法花綻放了！+100" : "完成了！下次試著不用提示吧！+50"
    );

    renderGardenPath(session.qIndex);
    updateHud();

    clearTimeout(session.nextTimer);
    session.nextTimer = setTimeout(() => {
      if (!active || !session) return;
      session.qIndex++;
      if (session.qIndex >= session.queue.length) {
        finish();
      } else {
        loadQuestion();
      }
    }, 1850);
  }

  function loadQuestion() {
    if (!session) return;
    const word = session.queue[session.qIndex];
    session.currentWord = word;
    session.currentMistakes = 0;
    session.hitMistakeLimit = false;
    session.usedDemo = false;

    const emojiEl = $("dict-prompt-emoji");
    const clozeEl = $("dict-prompt-cloze");
    if (emojiEl) emojiEl.textContent = word.emoji || "✨";
    if (clozeEl) clozeEl.textContent = makeClozeHint(word, session.lang);

    updateHud();
    renderGardenPath();
    startQuizForCurrent();
    speakCurrentWord();
  }

  function showStrokeDemo() {
    if (!writer || !active || animatingStroke || !session) return;
    animatingStroke = true;
    session.usedDemo = true;
    const btn = $("dict-stroke-btn");
    if (btn) btn.disabled = true;

    setPrincessMood("ok", "請仔細看筆順示範喔！");
    writer.cancelQuiz();
    writer.animateCharacter({
      onComplete: () => {
        animatingStroke = false;
        if (btn) btn.disabled = false;
        if (!active || !writer || !session) return;
        session.currentMistakes = 0;
        writer.hideCharacter();
        beginQuizLoop();
      }
    });
  }

  function start(pool, options) {
    stop();
    active = true;
    callbacks = options.callbacks || {};

    const totalQ = Math.min(CFG.dictationQuestionsPerRound || 5, pool.length);
    session = {
      lang: options.lang || "cantonese",
      saved: options.saved,
      queue: pool.slice(0, totalQ),
      qIndex: 0,
      score: 0,
      correctCount: 0,
      streak: 0,
      roundBestStreak: 0,
      outcomes: [],
      reviewList: [],
      currentWord: null,
      currentMistakes: 0,
      usedDemo: false,
      nextTimer: null
    };

    const bubble = $("garden-bubble");
    if (bubble) bubble.classList.add("hidden");

    if (session.saved && session.saved.bgmEnabled !== false) {
      Sound.BGM.setDucked(false);
      Sound.BGM.start();
    } else {
      Sound.BGM.stop();
    }

    loadQuestion();
  }

  function finish() {
    const result = session
      ? {
          score: session.score,
          correctCount: session.correctCount,
          totalCount: session.queue.length,
          bestStreak: session.roundBestStreak,
          wrongList: session.reviewList,
          isDictation: true
        }
      : null;
    stop();
    if (callbacks.onFinish && result) {
      callbacks.onFinish(result);
    }
  }

  function stop() {
    active = false;
    animatingStroke = false;
    clearTimeout(cooldownTimer);
    if (session) clearTimeout(session.nextTimer);
    clearTimeout(speakCurrentWord._t);
    clearTimeout(setPrincessMood._t);
    if (writer) {
      try { writer.cancelQuiz(); } catch {}
      writer = null;
    }
    Sound.stopSpeak();
    Sound.BGM.stop();
  }

  function bindControls() {
    const replayBtn = $("dict-replay-btn");
    if (replayBtn) {
      replayBtn.addEventListener("click", () => {
        Sound.unlock();
        speakCurrentWord();
      });
    }
    const strokeBtn = $("dict-stroke-btn");
    if (strokeBtn) {
      strokeBtn.addEventListener("click", () => {
        Sound.unlock();
        showStrokeDemo();
      });
    }
  }

  return { start, stop, bindControls };
})();
