// =====================================================
// Ciri認字王國 — 三大趣味擴充模式引擎
// 1. radical_search : 偏旁大搜查
// 2. potion_craft   : 魔法藥水拼字
// 3. word_pair      : 詞語配對
// =====================================================

window.CiriMiniModes = (() => {
  const Sound = window.CiriSound;
  const SoundFX = Sound.FX;

  let active = false;
  let session = null;
  let callbacks = {};

  const $ = (id) => document.getElementById(id);

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function speakSoft(text) {
    if (!session || !text) return;
    Sound.BGM.setDucked(true);
    Sound.speak(text, session.lang, session.saved);
    clearTimeout(speakSoft._t);
    speakSoft._t = setTimeout(() => {
      if (active) Sound.BGM.setDucked(false);
    }, 1700);
  }

  function setPrincessMood(mood, msg) {
    const wrap = $("mini-princess");
    const bubble = $("mini-feedback");
    if (wrap) {
      wrap.classList.remove("cast-ok", "cast-oops");
      void wrap.offsetWidth;
      if (mood === "ok") wrap.classList.add("cast-ok");
      else if (mood === "oops") wrap.classList.add("cast-oops");
    }
    if (bubble && msg) {
      bubble.textContent = msg;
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
    const progText = $("mini-progress");
    const progFill = $("mini-progress-fill");
    const scoreEl = $("mini-score");
    if (progText) progText.textContent = `${current}/${total}`;
    if (progFill) progFill.style.width = `${Math.round((current / total) * 100)}%`;
    if (scoreEl) scoreEl.textContent = session.score;
  }

  function finishQuestion(gained, reviewEntry = null) {
    if (!active || !session) return;
    session.locked = true;
    session.score += gained;
    session.correctCount++;
    if (gained >= 100) {
      session.streak++;
      if (session.streak > session.roundBestStreak) session.roundBestStreak = session.streak;
    } else {
      session.streak = 0;
    }
    if (reviewEntry) {
      session.reviewList.push(reviewEntry);
    }
    updateHud();

    clearTimeout(session.nextTimer);
    session.nextTimer = setTimeout(() => {
      if (!active || !session) return;
      session.qIndex++;
      if (session.qIndex >= session.queue.length) {
        finishRound();
      } else {
        loadQuestion();
      }
    }, 1350);
  }

  // ==================== 模式 1：偏旁大搜查 ====================
  function renderRadicalSearch(item) {
    const promptEl = $("mini-prompt-text");
    const stageEl = $("mini-stage");
    const subCount = item.targets.length;
    let foundSet = new Set();
    let mistakes = 0;

    const updatePrompt = () => {
      promptEl.innerHTML = `<span class="mini-tag-badge">${item.emoji} ${item.radical}（${item.name}）</span><div class="mini-prompt-sub">找出所有「${item.name}」的字（${foundSet.size}/${subCount}）</div>`;
    };
    updatePrompt();
    session.currentSpeech = `請找出所有${item.name}的字，${item.meaning}`;
    speakSoft(session.currentSpeech);

    const tiles = shuffle([...item.targets, ...item.distractors]);
    stageEl.innerHTML = `
      <div class="radical-meaning-pill">${item.meaning}</div>
      <div class="radical-grid" id="radical-grid"></div>
    `;
    const grid = $("radical-grid");

    tiles.forEach((ch) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tile-3d radical-tile";
      btn.textContent = ch;
      btn.addEventListener("click", () => {
        if (!active || !session || session.locked || btn.disabled) return;
        Sound.unlock();

        if (item.targets.includes(ch)) {
          btn.disabled = true;
          btn.classList.add("tile-correct");
          foundSet.add(ch);
          updatePrompt();

          if (foundSet.size >= subCount) {
            SoundFX.bloom();
            const gained = mistakes === 0 ? 100 : mistakes === 1 ? 80 : 60;
            setPrincessMood("ok", `全部找到了！+${gained} 分`);
            speakSoft(`${ch}，太棒了！`);
            const review = mistakes >= 2
              ? {
                  word: {
                    char: item.radical,
                    emoji: item.emoji,
                    cantonese: { jyutping: item.name, hint: `${item.meaning}（${item.targets.join("、")}）` },
                    mandarin: { pinyin: item.name, hint: `${item.meaning}（${item.targets.join("、")}）` }
                  },
                  reason: `誤點 ${mistakes} 次`
                }
              : null;
            finishQuestion(gained, review);
          } else {
            SoundFX.strokeOk();
            setPrincessMood("ok", `找對了「${ch}」！還差 ${subCount - foundSet.size} 個`);
            speakSoft(ch);
          }
        } else {
          mistakes++;
          SoundFX.magicPoof();
          btn.classList.remove("tile-wrong");
          void btn.offsetWidth;
          btn.classList.add("tile-wrong");
          setPrincessMood("oops", `「${ch}」不是${item.name}喔，再找找！`);
        }
      });
      grid.appendChild(btn);
    });
  }

  // ==================== 模式 2：魔法藥水拼字 ====================
  function renderPotionCraft(item) {
    const promptEl = $("mini-prompt-text");
    const stageEl = $("mini-stage");
    let mistakes = 0;
    let selected = [null, null]; // 存放按鈕物件

    const cloze = item.phrase && item.phrase.includes(item.char)
      ? `「${item.phrase.replaceAll(item.char, "＿")}」`
      : "「＿」";
    promptEl.innerHTML = `<span class="mini-tag-badge">${item.emoji} ${cloze}</span><div class="mini-prompt-sub">點擊兩個部件放進魔法鍋，拼出這個字！</div>`;
    session.currentSpeech = `請拼出${item.char}，${item.hint}`;
    speakSoft(session.currentSpeech);

    // 6 個部件按鈕（2 個正確部件 ＋ 4 個形近干擾部件）
    const partList = shuffle([
      { text: item.parts[0], uid: "p0" },
      { text: item.parts[1], uid: "p1" },
      ...item.distractors.slice(0, 4).map((d, idx) => ({ text: d, uid: `d${idx}` }))
    ]);

    stageEl.innerHTML = `
      <div class="cauldron-area">
        <div class="cauldron-box" id="cauldron-box">
          <div class="cauldron-slots">
            <button type="button" class="cauldron-slot" id="slot-0" aria-label="部件一">？</button>
            <span class="cauldron-plus">＋</span>
            <button type="button" class="cauldron-slot" id="slot-1" aria-label="部件二">？</button>
          </div>
          <div class="cauldron-result hidden" id="cauldron-result">${item.char}</div>
          <svg class="cauldron-svg" viewBox="0 0 180 96" aria-hidden="true">
            <ellipse cx="90" cy="24" rx="68" ry="15" fill="#c084fc"/>
            <ellipse cx="90" cy="24" rx="56" ry="10" fill="#a855f7"/>
            <path d="M26 24 C22 72 48 90 90 90 C132 90 158 72 154 24 Z" fill="#4c1d95" stroke="#2e1065" stroke-width="4"/>
            <ellipse cx="90" cy="24" rx="66" ry="13" fill="none" stroke="#3b0764" stroke-width="5"/>
            <circle cx="62" cy="18" r="5" fill="#fef08a" opacity="0.85"/>
            <circle cx="108" cy="15" r="4" fill="#fbcfe8" opacity="0.9"/>
            <circle cx="88" cy="21" r="3.5" fill="#bae6fd" opacity="0.9"/>
          </svg>
        </div>
      </div>
      <div class="potion-parts-grid" id="potion-parts-grid"></div>
    `;

    const slot0 = $("slot-0");
    const slot1 = $("slot-1");
    const cauldronBox = $("cauldron-box");
    const cauldronResult = $("cauldron-result");
    const grid = $("potion-parts-grid");

    const partBtns = new Map();

    const syncSlots = () => {
      [slot0, slot1].forEach((sEl, idx) => {
        const chosen = selected[idx];
        sEl.textContent = chosen ? chosen.text : "？";
        sEl.classList.toggle("filled", !!chosen);
      });
    };

    const clearSlot = (idx) => {
      if (!active || session.locked || !selected[idx]) return;
      const old = selected[idx];
      selected[idx] = null;
      const b = partBtns.get(old.uid);
      if (b) b.classList.remove("used");
      syncSlots();
    };

    slot0.addEventListener("click", () => clearSlot(0));
    slot1.addEventListener("click", () => clearSlot(1));

    const checkBrew = () => {
      if (!selected[0] || !selected[1]) return;
      const a = selected[0].text;
      const b = selected[1].text;
      const p0 = item.parts[0];
      const p1 = item.parts[1];
      const isMatch = (a === p0 && b === p1) || (a === p1 && b === p0);

      if (isMatch) {
        SoundFX.bloom();
        cauldronBox.classList.add("brew-success");
        cauldronResult.classList.remove("hidden");
        const gained = mistakes === 0 ? 100 : 60;
        setPrincessMood("ok", `魔法藥水成功！拼出「${item.char}」！+${gained} 分`);
        speakSoft(`${item.char}，${item.hint}`);
        const review = mistakes > 0
          ? {
              word: {
                char: item.char,
                emoji: item.emoji,
                cantonese: { jyutping: `${p0}＋${p1}`, hint: item.hint },
                mandarin: { pinyin: `${p0}＋${p1}`, hint: item.hint }
              },
              reason: `嘗試 ${mistakes + 1} 次拼出`
            }
          : null;
        finishQuestion(gained, review);
      } else {
        mistakes++;
        SoundFX.magicPoof();
        cauldronBox.classList.remove("brew-oops");
        void cauldronBox.offsetWidth;
        cauldronBox.classList.add("brew-oops");
        setPrincessMood("oops", "魔法鍋冒煙了！換個部件試試看！");
        setTimeout(() => {
          if (!active || session.locked) return;
          clearSlot(0);
          clearSlot(1);
        }, 550);
      }
    };

    partList.forEach((p) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tile-3d part-tile";
      btn.textContent = p.text;
      partBtns.set(p.uid, btn);

      btn.addEventListener("click", () => {
        if (!active || !session || session.locked || btn.classList.contains("used")) return;
        Sound.unlock();
        SoundFX.strokeOk();

        const emptyIdx = selected[0] ? (selected[1] ? -1 : 1) : 0;
        if (emptyIdx === -1) return;
        selected[emptyIdx] = p;
        btn.classList.add("used");
        syncSlots();

        if (selected[0] && selected[1]) {
          checkBrew();
        }
      });
      grid.appendChild(btn);
    });
  }

  // ==================== 模式 3：詞語配對 ====================
  function renderWordPair(item) {
    const promptEl = $("mini-prompt-text");
    const stageEl = $("mini-stage");
    let mistakes = 0;

    promptEl.innerHTML = `<span class="mini-tag-badge">${item.emoji} 組成完整詞語</span><div class="mini-prompt-sub">幫「${item.lead}」找到正確的好朋友！</div>`;
    session.currentSpeech = `請幫「${item.lead}」配對一個字，組成詞語`;
    speakSoft(session.currentSpeech);

    const choices = shuffle([item.match, ...item.distractors]);

    stageEl.innerHTML = `
      <div class="pair-banner" id="pair-banner">
        <span class="pair-box lead">${item.lead}</span>
        <span class="pair-plus">＋</span>
        <span class="pair-box blank" id="pair-blank">？</span>
      </div>
      <div class="pair-choices-grid" id="pair-choices-grid"></div>
    `;

    const blankEl = $("pair-blank");
    const bannerEl = $("pair-banner");
    const grid = $("pair-choices-grid");

    choices.forEach((ch) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tile-3d pair-tile";
      btn.textContent = ch;
      btn.addEventListener("click", () => {
        if (!active || !session || session.locked || btn.disabled) return;
        Sound.unlock();

        if (ch === item.match) {
          btn.disabled = true;
          btn.classList.add("tile-correct");
          blankEl.textContent = ch;
          blankEl.classList.remove("blank");
          blankEl.classList.add("filled");
          bannerEl.classList.add("pair-success");

          SoundFX.bloom();
          const gained = mistakes === 0 ? 100 : 60;
          setPrincessMood("ok", `配對成功！「${item.word}」！+${gained} 分`);
          speakSoft(item.word);

          const review = mistakes > 0
            ? {
                word: {
                  char: item.word,
                  emoji: item.emoji,
                  cantonese: { jyutping: `${item.lead}＋${item.match}`, hint: `詞語：${item.word}` },
                  mandarin: { pinyin: `${item.lead}＋${item.match}`, hint: `詞語：${item.word}` }
                },
                reason: `誤選 ${mistakes} 次`
              }
            : null;
          finishQuestion(gained, review);
        } else {
          mistakes++;
          btn.disabled = true;
          SoundFX.magicPoof();
          btn.classList.add("tile-wrong");
          setPrincessMood("oops", `「${item.lead}${ch}」不太對喔，再選一個！`);
        }
      });
      grid.appendChild(btn);
    });
  }

  // ==================== 主控生命週期 ====================
  function loadQuestion() {
    if (!session) return;
    session.locked = false;
    const bubble = $("mini-feedback");
    if (bubble) bubble.classList.add("hidden");

    updateHud();
    const item = session.queue[session.qIndex];

    if (session.mode === "radical_search") {
      renderRadicalSearch(item);
    } else if (session.mode === "potion_craft") {
      renderPotionCraft(item);
    } else if (session.mode === "word_pair") {
      renderWordPair(item);
    }
  }

  function start(mode, options) {
    stop();
    active = true;
    callbacks = options.callbacks || {};

    let rawList = [];
    let count = 5;
    if (mode === "radical_search") {
      rawList = window.RADICAL_SEARCH_DATA || [];
      count = 5;
    } else if (mode === "potion_craft") {
      rawList = window.POTION_CRAFT_DATA || [];
      count = 6;
    } else if (mode === "word_pair") {
      rawList = window.WORD_PAIR_DATA || [];
      count = 8;
    }

    session = {
      mode,
      lang: options.lang || "cantonese",
      saved: options.saved,
      queue: shuffle(rawList).slice(0, Math.min(count, rawList.length)),
      qIndex: 0,
      score: 0,
      correctCount: 0,
      streak: 0,
      roundBestStreak: 0,
      reviewList: [],
      currentSpeech: "",
      locked: false,
      nextTimer: null
    };

    if (session.saved && session.saved.bgmEnabled !== false) {
      Sound.BGM.setDucked(false);
      Sound.BGM.start();
    } else {
      Sound.BGM.stop();
    }

    loadQuestion();
  }

  function finishRound() {
    const result = session
      ? {
          mode: session.mode,
          score: session.score,
          correctCount: session.correctCount,
          totalCount: session.queue.length,
          bestStreak: session.roundBestStreak,
          wrongList: session.reviewList
        }
      : null;
    stop();
    if (callbacks.onFinish && result) {
      callbacks.onFinish(result);
    }
  }

  function stop() {
    active = false;
    if (session) clearTimeout(session.nextTimer);
    clearTimeout(speakSoft._t);
    clearTimeout(setPrincessMood._t);
    Sound.stopSpeak();
    Sound.BGM.stop();
  }

  function bindControls() {
    const replayBtn = $("mini-replay-btn");
    if (replayBtn) {
      replayBtn.addEventListener("click", () => {
        Sound.unlock();
        if (session && session.currentSpeech) {
          speakSoft(session.currentSpeech);
        }
      });
    }
  }

  return { start, stop, bindControls };
})();
