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
    const total = Math.max(1, session.queue.length);
    const current = Math.min(session.qIndex + 1, total);
    const progText = $("dict-progress");
    const progFill = $("dict-progress-fill");
    const scoreEl = $("dict-score");
    if (progText) progText.textContent = `${current}/${total}`;
    if (progFill) progFill.style.width = `${Math.round((current / total) * 100)}%`;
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
    padCard.classList.remove("pad-success", "pad-oops");
    animatingStroke = false;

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
      strokeAnimationSpeed: 1.15,
      delayBetweenStrokes: 260,
      showHintAfterMisses: 2,
      highlightOnComplete: true,
      leniency: 1.55, // 寬鬆容錯，適合小朋友手指喺電話／平板寫
      onLoadCharDataError: () => {
        targetEl.innerHTML = `<div class="pad-fallback">暫時搵唔到「${word.char}」嘅筆順資料，請撳下一題</div>`;
      }
    });

    beginQuizLoop();
  }

  function beginQuizLoop() {
    if (!writer || !session) return;
    writer.quiz({
      leniency: 1.55,
      showHintAfterMisses: 2,
      highlightOnComplete: true,
      onMistake: () => {
        if (!active || !session) return;
        session.currentMistakes++;
        SoundFX.magicPoof();
        const padCard = $("dict-pad-card");
        if (padCard) {
          padCard.classList.remove("pad-oops");
          void padCard.offsetWidth;
          padCard.classList.add("pad-oops");
        }
        const prompts = [
          "哎呀魔杖冒煙啦～再試呢一筆！",
          "差少少咋！再畫多一次～",
          "唔緊要，慢慢寫就可以！"
        ];
        setPrincessMood("oops", prompts[session.currentMistakes % prompts.length]);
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

  function handleWordComplete(summary) {
    const word = session.currentWord;
    const totalMistakes = (summary && summary.totalMistakes) || session.currentMistakes || 0;
    const usedDemo = session.usedDemo;

    const gained = usedDemo ? 60 : totalMistakes <= 2 ? 100 : 80;
    session.score += gained;
    session.correctCount++;
    session.streak++;
    if (session.streak > session.roundBestStreak) session.roundBestStreak = session.streak;

    // 記錄寫錯較多或睇過筆順嘅字，方便結算表重溫
    if (usedDemo || totalMistakes >= 3) {
      session.reviewList.push({
        word,
        reason: usedDemo ? "睇過筆順示範" : `寫錯 ${totalMistakes} 筆（已寫完）`
      });
    }

    const padCard = $("dict-pad-card");
    if (padCard) padCard.classList.add("pad-success");

    SoundFX.bloom();
    setPrincessMood("ok", `好叻呀！魔法花開咗！+${gained}`);

    // 令當前花朵綻放
    const nodes = $("garden-nodes") ? $("garden-nodes").querySelectorAll(".garden-node") : [];
    if (nodes[session.qIndex]) {
      nodes[session.qIndex].classList.add("bloomed", "just-bloomed");
      nodes[session.qIndex].textContent = "🌸";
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
    }, 1250);
  }

  function loadQuestion() {
    if (!session) return;
    const word = session.queue[session.qIndex];
    session.currentWord = word;
    session.currentMistakes = 0;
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
