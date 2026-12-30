// =====================================================
// Ciri認字王國 — 遊戲設定、分類定義與敵人造型
// =====================================================

window.GAME_CONFIG = {
  questionsPerRound: 10,   // 一局有幾多題
  maxHearts: 3,            // 生命值（心心數量）
  baseScore: 100,          // 冇用提示答啱嘅基本分
  hintScore: 50,           // 用咗提示先答啱嘅分數
  comboBonusPerStreak: 20, // 每多一題連啱嘅額外加分

  difficulties: {
    easy: {
      id: "easy",
      label: "輕鬆",
      seconds: 15,
      strict: false,
      desc: "15秒・輕鬆"
    },
    normal: {
      id: "normal",
      label: "普通",
      seconds: 10,
      strict: false,
      desc: "10秒・正常"
    },
    hard: {
      id: "hard",
      label: "挑戰",
      seconds: 6,
      strict: true,
      desc: "6秒・較嚴格"
    }
  }
};

window.ZH_CATEGORIES = [
  { id: "all", label: "全部字庫", emoji: "📚" },
  { id: "core", label: "核心常用", emoji: "⭐" },
  { id: "people", label: "人物家人", emoji: "👨‍👩‍👧" },
  { id: "number", label: "數字多少", emoji: "🔢" },
  { id: "action", label: "身體動作", emoji: "🏃" },
  { id: "nature", label: "自然天氣", emoji: "🌤️" },
  { id: "animal_food", label: "動物食物", emoji: "🐱" },
  { id: "color_adj", label: "顏色形容", emoji: "🎨" },
  { id: "time_dir", label: "時間方位", emoji: "🧭" },
  { id: "school_life", label: "學校生活", emoji: "🏫" },
  { id: "custom", label: "自訂字表", emoji: "📝" }
];

window.GAME_ENEMIES = [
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
