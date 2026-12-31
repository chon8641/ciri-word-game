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

  // 將提示詞轉做「詞語填空」，唔會劇透目標字！例如「公主嘅公」→「＿主」
  function makeClozeHint(word, lang) {
    const data = word[lang] || word.cantonese || {};
    const rawHint = (data.hint || "").trim();
    if (!rawHint || rawHint.startsWith("自訂生字") || rawHint.startsWith("自定义生字")) {
      return "聽讀音寫出呢個字";
    }
    const phrase = rawHint.split(/[嘅的]/)[0] || rawHint;
    if (phrase.includes(word.char) && phrase.length >= 2) {
      return `「${phrase.replaceAll(word.char, "＿")}」`;
    }
    return "聽讀音寫出呢個字";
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

  function renderGardenPath() {
    const track = $("garden-nodes");
    const princess = $("garden-princess");
    if (!track || !session) return;

    const total = session.queue.length;
    track.innerHTML = "";

    for (let i = 0; i < total; i++) {
      const node = document.createElement("div");
      const isDone = i < session.qIndex;
      const isCurrent = i === session.qIndex;
      node.className = "garden-node" + (isDone ? " bloomed" : isCurrent ? " current" : "");
      node.innerHTML = isDone ? "🌸" : "🌱";
      track.appendChild(node);
    }

    // 終點小城堡
    const castle = document.createElement("div");
    castle.className = "garden-node castle-goal" + (session.qIndex >= total ? " bloomed" : "");
    castle.textContent = "🏰";
    track.appendChild(castle);

    // 移動 Ciri 公主去當前花蕾位置
    if (princess) {
      const ratio = total > 0 ? Math.min(session.qIndex, total) / total : 0;
      const pct = 8 + ratio * 76;
      princess.style.left = `${pct}%`;
    }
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
      leniency: 0.95, // 收緊判定，防止亂畫撞中筆劃
      onLoadCharDataError: () => {
        targetEl.innerHTML = `<div class="pad-fallback">暫時搵唔到「${word.char}」嘅筆順資料，請撳下一題</div>`;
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
      leniency: 0.95,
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
          // 第 1 次失誤：溫柔提醒，仲有機會拎滿分
          setPrincessMood("oops", "哎呀魔杖冒煙啦～小心啲寫（仲有滿分機會！）");
        } else if (session.currentMistakes === 2) {
          // 第 2 次失誤：達上限！即刻閃爍提示呢一筆點寫，並標記扣分
          session.hitMistakeLimit = true;
          setPrincessMood("oops", "提示一下呢一筆點寫～今題變 50 分");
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
    session.reviewList.push({
      word,
      reason: "失誤 3 次（已播筆順示範）"
    });

    const padCard = $("dict-pad-card");
    if (padCard) {
      padCard.classList.remove("pad-cooldown");
      padCard.classList.add("pad-fail");
    }

    const nodes = $("garden-nodes") ? $("garden-nodes").querySelectorAll(".garden-node") : [];
    if (nodes[session.qIndex]) {
      nodes[session.qIndex].classList.add("missed");
      nodes[session.qIndex].textContent = "🥀";
    }

    setPrincessMood("oops", "一齊睇下正確筆順，下次再試！");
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
    session.score += gained;
    session.correctCount++;
    session.streak++;
    if (session.streak > session.roundBestStreak) session.roundBestStreak = session.streak;

    if (usedDemo || hitLimit) {
      session.reviewList.push({
        word,
        reason: usedDemo ? "睇過筆順示範（50分）" : "失誤 2 次有提示（50分）"
      });
    }

    const padCard = $("dict-pad-card");
    if (padCard) padCard.classList.add("pad-success");

    SoundFX.bloom();
    setPrincessMood(
      "ok",
      gained === 100 ? "太叻啦！滿分魔法花開咗！+100" : "寫完啦！下次試下唔使提示！+50"
    );

    const nodes = $("garden-nodes") ? $("garden-nodes").querySelectorAll(".garden-node") : [];
    if (nodes[session.qIndex]) {
      nodes[session.qIndex].classList.add("bloomed", "just-bloomed");
      nodes[session.qIndex].textContent = gained === 100 ? "🌸" : "🌼";
    }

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

    setPrincessMood("ok", "睇清楚筆順點寫呀～");
    writer.cancelQuiz();
    writer.animateCharacter({
      onComplete: () => {
        animatingStroke = false;
        if (btn) btn.disabled = false;
        if (!active || !writer) return;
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
