/* ============================================================
   바람의 모험 — 3D 바디 RPG 프로토타입
   0.1kg의 체중 변화와 근육 스탯이 3D 모험가의 몸과 장비로 나타나고,
   운동·독서 기록이 전투력이 되어 고블린과 리퍼를 사냥하는 성장 루프.
   ============================================================ */
(function () {
  'use strict';

  /* ---------------------------------------------------------
     0. 작은 도구들
     --------------------------------------------------------- */
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  var round1 = function (v) { return Math.round(v * 10) / 10; };
  var nowMs = function () { return (window.performance && performance.now) ? performance.now() : Date.now(); };

  function dayKey(ms) {
    var d = ms ? new Date(ms) : new Date();
    var m = d.getMonth() + 1;
    var day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
  }

  /* ---------------------------------------------------------
     1. 데이터
     --------------------------------------------------------- */
  var START_W = 84.4;
  var TARGET_W = 70.0;
  var START_H = 176;
  var SAVE_KEY = 'bodyRpgProto.v1';
  var KCAL_PER_TICK = 700;
  var STAT_BAR_MAX = 40;

  var TOKEN = {
    bg: 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js',
    fallback: 'https://unpkg.com/three@0.160.0/build/three.module.js'
  };

  var TIERS = [
    { name: '초심자', gear: '나무 몽둥이 · 누더기 옷', short: '나무 몽둥이',
      weapon: 0, def: 0, aura: 0x8a7a55, blade: 'club' },
    { name: '견습 모험가', gear: '철검 · 가죽 갑옷', short: '철검 · 가죽 갑옷',
      weapon: 3, def: 1, aura: 0x9a7f52, blade: 'iron' },
    { name: '숙련 모험가', gear: '강철검 · 사슬 갑옷', short: '강철검 · 사슬',
      weapon: 7, def: 3, aura: 0xc9b27a, blade: 'steel' },
    { name: '기사', gear: '기사 플레이트 · 빛나는 검 · 망토', short: '기사 · 빛나는 검',
      weapon: 12, def: 5, aura: 0x7fc8ff, blade: 'glow' },
    { name: '용기사', gear: '용기사 갑주 · 심연검 · 오라', short: '용기사 · 심연검',
      weapon: 18, def: 8, aura: 0xff9a4d, blade: 'abyss' }
  ];

  var WORKOUTS = [
    { id: 'pushup', name: '푸시업', reps: '10회', icon: '💪', str: 1, vit: 1, agi: 0, int: 0, kcal: 28, xp: 24, color: '#ef6a4f', anim: 'pushup' },
    { id: 'squat', name: '스쿼트', reps: '15회', icon: '🦵', str: 1, vit: 2, agi: 0, int: 0, kcal: 34, xp: 28, color: '#5cbd85', anim: 'squat' },
    { id: 'dumbbell', name: '덤벨', reps: '1세트', icon: '🏋️', str: 2, vit: 1, agi: 0, int: 0, kcal: 40, xp: 32, color: '#ef6a4f', anim: 'curl' },
    { id: 'walk', name: '걷기', reps: '20분', icon: '🚶', str: 0, vit: 1, agi: 1, int: 0, kcal: 95, xp: 18, color: '#56a9e0', anim: 'run' },
    { id: 'run', name: '달리기', reps: '3km', icon: '🏃', str: 0, vit: 1, agi: 2, int: 0, kcal: 260, xp: 30, color: '#56a9e0', anim: 'run' },
    { id: 'read', name: '독서', reps: '20분', icon: '📖', str: 0, vit: 0, agi: 0, int: 1, kcal: 0, xp: 22, color: '#ab7cf0', anim: 'read' }
  ];

  var MONSTERS = {
    slime: { name: '슬라임', icon: '🟢', hp: 11, atk: 3, xp: 16, gold: 6, tier: '초급',
      desc: '미끈거리는 입문용 사냥감', frame: { w: 2.4, h: 2.0 }, scale: 1.0,
      lines: ['슬라임이 몸을 움찔했다.', '축축한 소리가 났다.'] },
    goblin: { name: '고블린', icon: '👺', hp: 36, atk: 8, xp: 34, gold: 15, tier: '초급',
      desc: '몽둥이를 든 못된 녀석', frame: { w: 2.6, h: 2.2 }, scale: 1.0,
      lines: ['고블린이 이를 드러냈다.', '고블린이 몽둥이를 휘두른다!'] },
    orc: { name: '오크', icon: '🪓', hp: 108, atk: 17, xp: 72, gold: 34, tier: '중급',
      desc: '두꺼운 가죽과 근육', frame: { w: 2.9, h: 2.6 }, scale: 1.0,
      lines: ['오크가 땅을 울리며 다가온다.', '오크의 도끼가 바람을 가른다!'] },
    reaper: { name: '리퍼', icon: '💀', hp: 300, atk: 34, xp: 150, gold: 75, tier: '상급',
      desc: '어둠에서 미끄러지는 낫', frame: { w: 3.0, h: 3.0 }, scale: 1.0,
      lines: ['리퍼의 낫이 공간을 갈랐다.', '등 뒤에서 서늘한 기운이 느껴진다.'] },
    dragon: { name: '드래곤', icon: '🐉', hp: 820, atk: 64, xp: 340, gold: 180, tier: '전설',
      desc: '하늘을 태우는 고룡', frame: { w: 3.6, h: 3.4 }, scale: 1.0,
      lines: ['드래곤이 날개를 펼쳤다.', '숨결이 공기를 태운다!'] }
  };

  var MONSTER_ORDER = ['slime', 'goblin', 'orc', 'reaper', 'dragon'];

  /* ---------------------------------------------------------
     2. 상태 + 저장
     --------------------------------------------------------- */
  function defaultState() {
    return {
      v: 1,
      height: START_H,
      weight: START_W,
      str: 5, vit: 5, agi: 5, int: 3,
      level: 1, xp: 0,
      kcalBank: 0, todayKcal: 0, todayCount: 0,
      streak: 0, lastDay: null,
      gold: 0, kills: {}, battles: 0,
      targetReached: false
    };
  }

  var state = loadState();

  function loadState() {
    var base = defaultState();
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return base;
      var saved = JSON.parse(raw);
      if (!saved || typeof saved !== 'object') return base;
      for (var k in base) {
        if (Object.prototype.hasOwnProperty.call(base, k) && saved[k] !== undefined) base[k] = saved[k];
      }
      base.kills = saved.kills && typeof saved.kills === 'object' ? saved.kills : {};
      base.weight = clamp(round1(Number(base.weight) || START_W), TARGET_W, START_W);
      base.level = Math.max(1, Math.floor(Number(base.level) || 1));
      return base;
    } catch (e) {
      return base;
    }
  }

  var saveTimer = null;
  function save() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* 저장 불가 환경 무시 */ }
    }, 220);
  }

  function rollDay() {
    var today = dayKey();
    if (state.lastDay === today) return;
    var y = dayKey(Date.now() - 86400000);
    if (state.lastDay && state.lastDay !== y) state.streak = 0;
    state.todayCount = 0;
    state.todayKcal = 0;
  }

  /* ---------------------------------------------------------
     3. 파생 수치
     --------------------------------------------------------- */
  function tierIndex() {
    var score = (state.level - 1) + (START_W - state.weight) * 0.45;
    if (score >= 14) return 4;
    if (score >= 9) return 3;
    if (score >= 5) return 2;
    if (score >= 2) return 1;
    return 0;
  }

  function levelNeed(lv) { return 45 + (lv - 1) * 35; }

  function player() {
    var ti = TIERS[tierIndex()];
    var lv = state.level;
    var atk = 3 + state.str * 1.5 + lv * 1.0 + ti.weapon;
    var def = 1 + state.vit * 0.55 + ti.def;
    var maxHp = Math.round(45 + state.vit * 5 + lv * 6);
    var crit = clamp(0.05 + state.agi * 0.012, 0.05, 0.55);
    return {
      lv: lv, atk: Math.round(atk * 10) / 10, def: Math.round(def * 10) / 10,
      maxHp: maxHp, crit: crit
    };
  }

  function remainingKg() { return Math.max(0, round1(state.weight - TARGET_W)); }

  function goalPct() {
    return clamp((START_W - state.weight) / (START_W - TARGET_W) * 100, 0, 100);
  }

  /* ---------------------------------------------------------
     4. DOM
     --------------------------------------------------------- */
  var el = {};
  ['stage', 'scene', 'loading', 'battleHud', 'mName', 'mHpText', 'mHpBar',
    'playerHud', 'pHpText', 'pHpBar', 'retreatBtn', 'heroTag', 'heroTagW', 'ghostTag',
    'fxLayer', 'previewBtn', 'camReset', 'stageHint', 'coachText', 'coachMeta',
    'weightBig', 'toGoal', 'goalBar', 'streakBadge', 'lvChip', 'gearChip', 'headSub',
    'lv', 'xpBar', 'xpText', 'atk', 'def', 'maxhp', 'crit', 'weightRange',
    'wDown', 'wUp', 'todayKcal', 'workoutGrid', 'monsterList', 'combatLog', 'gold',
    'toasts', 'helpDialog', 'resetDialog', 'confirmReset', 'resetBtn', 'helpBtn',
    'coachReplies', 'previewBtn'
  ].forEach(function (id) { el[id] = document.getElementById(id); });

  /* ---------------------------------------------------------
     5. UI 렌더
     --------------------------------------------------------- */
  function fmtW(v) { return v.toFixed(1); }

  function updateUI() {
    var p = player();
    var ti = TIERS[tierIndex()];
    var remain = remainingKg();

    el.headSub.textContent = state.height + 'cm · ' + fmtW(state.weight) + 'kg → ' + fmtW(TARGET_W) + 'kg';
    el.weightBig.textContent = fmtW(state.weight);
    el.toGoal.textContent = remain <= 0 ? '목표 달성 🏆' : '-' + fmtW(remain) + 'kg';
    el.goalBar.style.width = goalPct().toFixed(1) + '%';
    el.gold.textContent = String(state.gold);

    el.lvChip.textContent = 'Lv.' + state.level;
    el.gearChip.textContent = ti.gear;
    el.lv.textContent = String(state.level);
    el.xpText.textContent = state.xp + ' / ' + levelNeed(state.level);
    el.xpBar.style.width = clamp(state.xp / levelNeed(state.level) * 100, 0, 100).toFixed(1) + '%';

    ['str', 'vit', 'agi', 'int'].forEach(function (k) {
      var v = state[k];
      var valEl = document.querySelector('[data-val="' + k + '"]');
      var barEl = document.querySelector('[data-bar="' + k + '"]');
      if (valEl) valEl.textContent = String(v);
      if (barEl) barEl.style.width = clamp(v / STAT_BAR_MAX * 100, 4, 100).toFixed(1) + '%';
    });

    el.atk.textContent = String(Math.round(p.atk));
    el.def.textContent = String(Math.round(p.def));
    el.maxhp.textContent = String(p.maxHp);
    el.crit.textContent = Math.round(p.crit * 100) + '%';

    el.streakBadge.textContent = state.streak > 0 ? '🔥 ' + state.streak + '일 연속' : '🌱 오늘부터 시작';
    el.coachMeta.textContent = '오늘 ' + state.todayCount + '회 · 연속 ' + state.streak + '일';
    el.todayKcal.textContent = String(state.todayKcal);

    if (document.activeElement !== el.weightRange) el.weightRange.value = String(state.weight);
    if (el.heroTagW) el.heroTagW.textContent = fmtW(state.weight) + 'kg';

    renderMonsters();
  }

  function renderWorkouts() {
    el.workoutGrid.innerHTML = WORKOUTS.map(function (w) {
      var eff = [];
      if (w.str) eff.push('STR+' + w.str);
      if (w.vit) eff.push('VIT+' + w.vit);
      if (w.agi) eff.push('AGI+' + w.agi);
      if (w.int) eff.push('INT+' + w.int);
      return '<button class="wbtn" data-workout="' + w.id + '" style="--c:' + w.color + '">' +
        '<span class="wicon">' + w.icon + '</span>' +
        '<span class="wname">' + w.name + '</span>' +
        '<span class="wreps">' + w.reps + ' · ' + w.kcal + 'kcal</span>' +
        '<span class="weff">' + eff.join(' ') + ' · +' + w.xp + 'XP</span>' +
        '</button>';
    }).join('');
  }

  function monsterVerdict(key) {
    var m = MONSTERS[key];
    var p = player();
    var hits = Math.ceil(m.hp / p.atk);
    var dmgTaken = Math.max(1, m.atk - p.def);
    var turnsToDie = Math.ceil(p.maxHp / dmgTaken);
    if (hits === 1) return { cls: 'easy', text: '1방' };
    if (hits <= 2 && hits < turnsToDie) return { cls: 'easy', text: hits + '방' };
    if (hits < turnsToDie) return { cls: 'mid', text: hits + '방' };
    if (hits <= turnsToDie + 2) return { cls: 'hard', text: '위험' };
    return { cls: 'rip', text: '자살행위' };
  }

  function renderMonsters() {
    if (!el.monsterList) return;
    el.monsterList.innerHTML = MONSTER_ORDER.map(function (key) {
      var m = MONSTERS[key];
      var v = monsterVerdict(key);
      var kills = state.kills[key] || 0;
      return '<button class="mrow' + (B.on && B.key === key ? ' active' : '') + '" data-monster="' + key + '">' +
        '<span class="micon">' + m.icon + '</span>' +
        '<span class="mmeta"><b>' + m.name + (kills ? ' <span style="color:#8f97a8;font-weight:600">×' + kills + '</span>' : '') + '</b>' +
        '<em>' + m.desc + ' · ' + m.hp + ' HP</em></span>' +
        '<span class="mtag ' + v.cls + '">' + v.text + '</span>' +
        '</button>';
    }).join('');
  }

  /* ---------------------------------------------------------
     6. 토스트 · 로그 · 코치
     --------------------------------------------------------- */
  function toast(msg, kind) {
    var d = document.createElement('div');
    d.className = 'toast' + (kind ? ' ' + kind : '');
    d.textContent = msg;
    el.toasts.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 2900);
  }

  function log(html, cls) {
    var p = document.createElement('p');
    if (cls) p.className = cls;
    p.innerHTML = html;
    el.combatLog.insertBefore(p, el.combatLog.firstChild);
    while (el.combatLog.children.length > 60) el.combatLog.removeChild(el.combatLog.lastChild);
  }

  var coachTimer = null;
  function coachSay(text) {
    el.coachText.textContent = text;
    el.coachText.classList.remove('swap');
    void el.coachText.offsetWidth;
    el.coachText.classList.add('swap');
  }

  function coachGreeting() {
    var remain = remainingKg();
    var w = fmtW(state.weight);
    var p = player();
    if (state.todayCount === 0) {
      var first = [
        '바람아, 지금 ' + w + 'kg에서 ' + fmtW(TARGET_W) + 'kg까지 ' + fmtW(remain) + 'kg 남았어! 오늘 ' + pick(['푸시업 10개', '스쿼트 15개', '덤벨 1세트']) + '만 더 채우자.',
        '여기 봐, ' + w + 'kg. 아직 갈 길이 ' + fmtW(remain) + 'kg이야. 딱 한 세트만 하고 장비부터 바꾸자.',
        '오늘 아직 몸을 안 깨웠네. ' + pick(['10분', '한 세트', '스쿼트 15개']) + '면 충분해. 시작하면 내가 바로 반응할게.'
      ];
      return pick(first);
    }
    if (state.todayCount < 3) {
      return '오늘 ' + state.todayCount + '세트 채웠어. 공격력 ' + Math.round(p.atk) + '이면 고블린이 ' +
        Math.max(1, Math.ceil(36 / p.atk)) + '방이야. 한 세트만 더 해볼까?';
    }
    return '오늘 ' + state.todayCount + '번이나 기록했네. 이 페이스면 이번 주 안에 장비가 또 바뀌어. 몸이 기억하기 시작했어.';
  }

  function coachReply(kind) {
    if (kind === 'done') {
      if (state.todayCount === 0) {
        grantSet();
        coachSay('좋아, 오늘의 첫 세트! ' + pick(['몸이 아직 안 믿겠지만', '시작이 제일 어려운 거 알지?', '이 한 세트가 레벨이 돼']) +
          ' — 내일도 그 한 세트만 기억하면 돼.');
      } else {
        coachSay('이미 ' + state.todayCount + '세트나 채웠어. 오늘은 이 정도면 충분해. 대신 내일 아침에 한 세트, 약속할 수 있어?');
      }
      return;
    }
    if (kind === 'tired') {
      var lines = [
        '그럼 오늘은 10개만. 그것도 힘들면 5개. 5개도 안 되면 신발만 신고 현관까지. 그것도 운동이야.',
        '힘든 게 정상이야. 지금 느끼는 그 무거움이 사실 ' + fmtW(remainingKg()) + 'kg이 더 가벼워지는 중이라는 뜻이니까.',
        '쉬어도 돼. 대신 내일 아침에 거울 볼 때, 오늘 포기한 얼굴이랑 마주치고 싶진 않잖아.'
      ];
      coachSay(pick(lines));
      return;
    }
    if (kind === 'preview') {
      setPreview(true);
      coachSay('봐, 왼쪽이 ' + fmtW(TARGET_W) + 'kg의 너야. 지금이랑 딱 ' + fmtW(remainingKg()) + 'kg 차이. 저 몸은 상상이 아니라 계산된 도착점이야.');
      return;
    }
  }

  /* ---------------------------------------------------------
     7. 성장 액션
     --------------------------------------------------------- */
  function grantSet() {
    // 코치의 "완료!" 응답용 가벼운 세트
    state.vit += 1;
    state.todayKcal += 20;
    markDay();
    addXp(18);
    save();
    updateUI();
    floatText('VIT +1', 'stat', heroHeadWorld());
    coachMetaRefresh();
  }

  function markDay() {
    var today = dayKey();
    if (state.lastDay !== today) {
      var y = dayKey(Date.now() - 86400000);
      state.streak = state.lastDay === y ? state.streak + 1 : 1;
      state.lastDay = today;
    }
    state.todayCount += 1;
  }

  function coachMetaRefresh() {
    el.coachMeta.textContent = '오늘 ' + state.todayCount + '회 · 연속 ' + state.streak + '일';
  }

  function addXp(n) {
    state.xp += n;
    var ups = 0;
    while (state.xp >= levelNeed(state.level)) {
      state.xp -= levelNeed(state.level);
      state.level += 1;
      ups += 1;
    }
    if (ups > 0) {
      toast('🆙 레벨 업! Lv.' + state.level, 'good');
      if (typeof playAnim === 'function') playAnim('victory');
      setTimeout(function () {
        coachSay('Lv.' + state.level + '! 어깨가 넓어지는 게 보여. ' + pick([
          '이제 고블린이 예전만큼 무섭지 않을걸?',
          '몸이 기록을 따라오고 있어. 계속 가자.',
          '이 속도면 이번 달 안에 장비가 한 번 더 바뀌어.'
        ]));
      }, 400);
    }
    return ups;
  }

  function doWorkout(id) {
    var w = null;
    for (var i = 0; i < WORKOUTS.length; i++) if (WORKOUTS[i].id === id) w = WORKOUTS[i];
    if (!w) return;

    var gains = [];
    if (w.str) { state.str += w.str; gains.push('STR +' + w.str); }
    if (w.vit) { state.vit += w.vit; gains.push('VIT +' + w.vit); }
    if (w.agi) { state.agi += w.agi; gains.push('AGI +' + w.agi); }
    if (w.int) { state.int += w.int; gains.push('INT +' + w.int); }

    state.kcalBank += w.kcal;
    state.todayKcal += w.kcal;
    markDay();

    var drops = 0;
    while (state.kcalBank >= KCAL_PER_TICK && state.weight > TARGET_W) {
      state.kcalBank -= KCAL_PER_TICK;
      state.weight = clamp(round1(state.weight - 0.1), TARGET_W, START_W);
      drops += 1;
    }

    var ups = addXp(w.xp);

    if (typeof playAnim === 'function') playAnim(w.anim);
    if (gains.length) floatText(gains.join('  '), 'stat', heroHeadWorld());
    toast(w.name + ' ' + w.reps + ' 기록 · ' + gains.join(' ') + ' · +' + w.xp + 'XP');

    if (drops > 0) {
      setTimeout(function () {
        toast('⚖️ ' + (drops * 0.1).toFixed(1) + 'kg 감량! 몸이 가벼워졌어요', 'good');
        floatText('-' + fmtW(drops * 0.1) + 'kg', 'heal', heroHeadWorld());
      }, 260);
    }

    if (state.weight <= TARGET_W && !state.targetReached) {
      state.targetReached = true;
      toast('🏆 목표 체중 70.0kg 달성!', 'good');
      coachSay('70.0kg. 해냈어, 바람아. 이제 이 몸으로 리퍼를 잡으러 가자.');
    }

    var beforeTier = heroTier;
    save();
    updateUI();
    syncTier();
    if (beforeTier === heroTier && !ups && drops === 0) {
      coachSay(pick([
        '좋아, 기록했다. 이 한 세트가 ' + (state.todayCount) + '번째야.',
        '몸이 조금 뜨거워졌지? 그게 스탯이 오르는 소리야.',
        '한 세트 더? 아직 숨이 붙어 있잖아.'
      ]));
    }
  }

  function changeWeight(delta) {
    var before = state.weight;
    state.weight = clamp(round1(state.weight + delta), TARGET_W, START_W);
    if (state.weight === before) {
      if (state.weight <= TARGET_W && delta < 0) toast('이미 목표 체중 70.0kg이에요!', 'good');
      return;
    }
    if (typeof playAnim === 'function' && delta < 0) playAnim('idle');
    save();
    updateUI();
    syncTier();
    if (state.weight <= TARGET_W && !state.targetReached) {
      state.targetReached = true;
      toast('🏆 목표 체중 70.0kg 달성!', 'good');
    }
  }

  /* ---------------------------------------------------------
     8. 3D — 준비
     --------------------------------------------------------- */
  var THREE = null;
  var renderer = null;
  var scene = null;
  var camera = null;
  var hero = null;
  var ghostHero = null;
  var platform = null;
  var monsterGroup = null;
  var runeMesh = null;
  var dust = null;
  var lastT = 0;
  var heroTier = -1;
  var previewOn = false;
  var ready = false;
  var transients = [];
  var errors = [];

  var view = {
    yaw: -0.14, pitch: 0.1, zoom: 1, baseDist: 5.2,
    shake: 0,
    lastInput: 0,
    userTouched: false
  };
  var camTarget = null;

  var anim = { mode: 'idle', t0: 0, dur: 0 };
  var heroFacing = -0.08;
  var ghostFacing = 0.22;

  var B = {
    on: false, key: null, hp: 0, maxHp: 0,
    php: 0, pmax: 0, token: 0, monster: null, busy: false
  };

  function addMesh(parent, geo, mat, x, y, z) {
    var m = new THREE.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function stdMat(color, o) {
    o = o || {};
    return new THREE.MeshStandardMaterial({
      color: color,
      roughness: o.rough === undefined ? 0.72 : o.rough,
      metalness: o.metal === undefined ? 0.06 : o.metal,
      flatShading: true,
      emissive: o.emissive === undefined ? 0x000000 : o.emissive,
      emissiveIntensity: o.ei === undefined ? 0 : o.ei,
      transparent: !!o.transparent,
      opacity: o.opacity === undefined ? 1 : o.opacity,
      side: o.side === undefined ? THREE.FrontSide : o.side
    });
  }

  /* ---------------------------------------------------------
     9. 3D — 캐릭터
     --------------------------------------------------------- */
  function buildHero(opt) {
    opt = opt || {};
    var isGhost = !!opt.ghost;

    var skin = stdMat(0xe8b489, { rough: 0.6 });
    var skin2 = stdMat(0xd49b71, { rough: 0.62 });
    var cloth = stdMat(0x6c5a45, { rough: 0.92 });
    var pants = stdMat(0x3b4356, { rough: 0.92 });
    var boot = stdMat(0x4b3728, { rough: 0.85 });
    var hair = stdMat(0x2b2219, { rough: 0.9 });
    var eyeM = stdMat(0x191a20, { rough: 0.35 });

    var root = new THREE.Group();
    var hips = new THREE.Group();
    hips.position.set(0, 0.9, 0);
    root.add(hips);

    var pelvis = addMesh(hips, new THREE.SphereGeometry(0.19, 14, 10), pants, 0, 0.02, 0);
    pelvis.scale.set(1, 0.8, 0.88);

    var spine = new THREE.Group();
    hips.add(spine);

    var belly = addMesh(spine, new THREE.SphereGeometry(0.185, 18, 14), cloth, 0, 0.04, 0.015);
    var chest = addMesh(spine, new THREE.SphereGeometry(0.196, 18, 14), cloth, 0, 0.28, 0.005);
    chest.scale.set(1, 1.02, 0.82);

    var neck = addMesh(spine, new THREE.CylinderGeometry(0.062, 0.075, 0.11, 10), skin, 0, 0.44, 0.012);

    var headGroup = new THREE.Group();
    headGroup.position.set(0, 0.52, 0.012);
    spine.add(headGroup);
    var head = addMesh(headGroup, new THREE.SphereGeometry(0.115, 18, 14), skin, 0, 0.07, 0);
    head.scale.set(1, 1.1, 1.02);
    var jaw = addMesh(headGroup, new THREE.SphereGeometry(0.098, 14, 10), skin, 0, 0.012, 0.018);
    jaw.scale.set(1, 0.78, 1);
    addMesh(headGroup, new THREE.SphereGeometry(0.026, 8, 6), skin2, -0.112, 0.07, 0.005);
    addMesh(headGroup, new THREE.SphereGeometry(0.026, 8, 6), skin2, 0.112, 0.07, 0.005);
    var hairCap = addMesh(headGroup, new THREE.SphereGeometry(0.122, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hair, 0, 0.08, -0.004);
    addMesh(headGroup, new THREE.SphereGeometry(0.017, 8, 8), eyeM, -0.042, 0.072, 0.104);
    addMesh(headGroup, new THREE.SphereGeometry(0.017, 8, 8), eyeM, 0.042, 0.072, 0.104);

    function arm(side) {
      var g = new THREE.Group();
      g.position.set(0.212 * side, 0.36, 0);
      spine.add(g);
      var sh = addMesh(g, new THREE.SphereGeometry(0.072, 12, 10), cloth, 0, 0, 0);
      var up = addMesh(g, new THREE.CapsuleGeometry(0.055, 0.16, 4, 10), skin, 0, -0.115, 0);
      var elbow = new THREE.Group();
      elbow.position.set(0, -0.235, 0);
      g.add(elbow);
      var fore = addMesh(elbow, new THREE.CapsuleGeometry(0.048, 0.15, 4, 10), skin, 0, -0.095, 0);
      var hand = new THREE.Group();
      hand.position.set(0, -0.205, 0);
      elbow.add(hand);
      addMesh(hand, new THREE.SphereGeometry(0.05, 10, 8), skin2, 0, 0, 0);
      return { g: g, shoulder: sh, upper: up, elbow: elbow, fore: fore, hand: hand };
    }
    var armL = arm(-1);
    var armR = arm(1);

    function leg(side) {
      var g = new THREE.Group();
      g.position.set(0.098 * side, -0.02, 0);
      hips.add(g);
      var thigh = addMesh(g, new THREE.CapsuleGeometry(0.079, 0.26, 4, 10), pants, 0, -0.21, 0);
      var knee = new THREE.Group();
      knee.position.set(0, -0.42, 0);
      g.add(knee);
      var shin = addMesh(knee, new THREE.CapsuleGeometry(0.062, 0.24, 4, 10), pants, 0, -0.17, 0);
      var foot = addMesh(knee, new THREE.BoxGeometry(0.11, 0.09, 0.21), boot, 0, -0.405, 0.035);
      return { g: g, thigh: thigh, knee: knee, shin: shin, foot: foot };
    }
    var legL = leg(-1);
    var legR = leg(1);

    // equip anchor groups
    var eq =
      {
        torso: new THREE.Group(), head: new THREE.Group(), back: new THREE.Group(),
        handR: armR.hand, handL: armL.hand, hips: new THREE.Group(),
        kneeL: legL.knee, kneeR: legR.knee, footL: legL.foot, footR: legR.foot
      };
    spine.add(eq.torso); headGroup.add(eq.head); spine.add(eq.back); hips.add(eq.hips);

    var aura = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.6, 48),
      new THREE.MeshBasicMaterial({ color: 0x9a7f52, transparent: true, opacity: 0.0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.015;
    root.add(aura);

    var glowLight = new THREE.PointLight(0x7fc8ff, 0, 3.2, 2);
    glowLight.position.set(0, 0.1, 0);
    armR.hand.add(glowLight);

    var H = {
      ghostMat: isGhost ? H_ghost_mat : null,
      root: root, hips: hips, spine: spine, pelvis: pelvis, belly: belly, chest: chest,
      neck: neck, headGroup: headGroup, head: head, jaw: jaw, hairCap: hairCap,
      armL: armL, armR: armR, legL: legL, legR: legR,
      aura: aura, glowLight: glowLight, eq: eq,
      tier: -1, cape: null, wingL: null, wingR: null, halo: null,
      eqMeshes: [], morph: { fat: 1, mus: 0 }, targetMorph: { fat: 1, mus: 0 },
      isGhost: isGhost
    };

    H.addEq = function (parent, geo, mat, x, y, z, rx, ry, rz) {
      var m = addMesh(parent, geo, mat, x, y, z);
      if (rx) m.rotation.x = rx;
      if (ry) m.rotation.y = ry;
      if (rz) m.rotation.z = rz;
      H.eqMeshes.push(m);
      return m;
    };

    H.clearEq = function () {
      for (var i = 0; i < H.eqMeshes.length; i++) {
        var m = H.eqMeshes[i];
        if (m.parent) m.parent.remove(m);
        if (m.geometry && m.geometry.dispose) m.geometry.dispose();
      }
      H.eqMeshes = [];
      H.cape = null; H.wingL = null; H.wingR = null; H.halo = null;
    };

    if (isGhost) {
      var ghostMat = new THREE.MeshStandardMaterial({
        color: 0x7fd6ff, emissive: 0x1f6f96, emissiveIntensity: 0.55,
        transparent: true, opacity: 0.28, roughness: 0.3, metalness: 0.1,
        flatShading: true, depthWrite: false
      });
      H.ghostMat = ghostMat;
      root.traverse(function (o) {
        if (o.isMesh) {
          o.material = ghostMat;
          o.castShadow = false;
          o.receiveShadow = false;
        }
      });
      aura.material.color.setHex(0x69c8ff);
      aura.material.opacity = 0.3;
      glowLight.intensity = 0;
      root.traverse(function (o) { if (o.isLight) o.intensity = 0; });
    }

    H.setTier = function (t) {
      if (H.tier === t) return;
      H.tier = t;
      H.clearEq();
      buildGear(H, t, isGhost);
    };

    return H;
  }

  /* ---------------- 장비 ---------------- */
  function buildGear(H, tier, isGhost) {
    var isZ = function (m) { return m; };
    var metalCols = [0x6a7482, 0x9aa3ad, 0xb3bcc7, 0xd2dae4, 0xe0b04a];
    var leatherCols = [0x6a563e, 0x6b4a2f, 0x59422b, 0x4f3527, 0x472a20];
    var trimCols = [0x8a7448, 0xa8863f, 0xc9a44c, 0xe3c46a, 0xf0d27f];

    var metal = stdMat(metalCols[tier], { metal: tier >= 2 ? 0.82 : 0.55, rough: tier >= 2 ? 0.34 : 0.5 });
    var leather = stdMat(leatherCols[tier], { rough: 0.85 });
    var trim = stdMat(trimCols[tier], { metal: 0.9, rough: 0.32 });
    var clothM = stdMat(tier === 4 ? 0x7a1f24 : (tier >= 2 ? 0x2c3550 : 0x5c4a38), { rough: 0.95 });
    var glowM = stdMat(0x9fe4ff, { emissive: 0x38a6ff, ei: 1.8, rough: 0.2, metal: 0.4 });

    // ---- 몸통 ----
    if (tier === 0) {
      H.addEq(H.eq.torso, new THREE.CylinderGeometry(0.205, 0.23, 0.4, 12, 1, true), clothM, 0, 0.12, 0.005);
      H.addEq(H.eq.torso, new THREE.TorusGeometry(0.205, 0.017, 6, 18), leather, 0, -0.02, 0.01, Math.PI / 2);
      H.addEq(H.eq.torso, new THREE.SphereGeometry(0.085, 10, 8), clothM, -0.205, 0.35, 0);
      H.addEq(H.eq.torso, new THREE.SphereGeometry(0.085, 10, 8), clothM, 0.205, 0.35, 0);
    } else if (tier === 1) {
      H.addEq(H.eq.torso, new THREE.CylinderGeometry(0.212, 0.225, 0.34, 12), leather, 0, 0.27, 0.005);
      H.addEq(H.eq.torso, new THREE.BoxGeometry(0.1, 0.5, 0.03), leather, -0.14, 0.22, 0.16, 0, 0, -0.1);
      H.addEq(H.eq.torso, new THREE.BoxGeometry(0.1, 0.5, 0.03), leather, 0.14, 0.22, 0.16, 0, 0, 0.1);
      H.addEq(H.eq.torso, new THREE.TorusGeometry(0.21, 0.024, 6, 20), leather, 0, 0.03, 0.008, Math.PI / 2);
      H.addEq(H.eq.torso, new THREE.BoxGeometry(0.055, 0.05, 0.03), trim, 0, 0.03, 0.215);
      H.addEq(H.eq.torso, new THREE.SphereGeometry(0.1, 10, 8), leather, -0.215, 0.36, 0, 0, 0, -0.2);
      H.addEq(H.eq.torso, new THREE.SphereGeometry(0.1, 10, 8), leather, 0.215, 0.36, 0, 0, 0, 0.2);
    } else if (tier === 2) {
      H.addEq(H.eq.torso, new THREE.CylinderGeometry(0.215, 0.23, 0.36, 12), metal, 0, 0.28, 0.005);
      H.addEq(H.eq.torso, new THREE.CylinderGeometry(0.205, 0.215, 0.2, 12, 1, true), metal, 0, 0.06, 0.01);
      H.addEq(H.eq.torso, new THREE.TorusGeometry(0.215, 0.02, 6, 20), trim, 0, 0.1, 0.008, Math.PI / 2);
      H.addEq(H.eq.torso, new THREE.SphereGeometry(0.115, 12, 8), metal, -0.225, 0.37, 0);
      H.addEq(H.eq.torso, new THREE.SphereGeometry(0.115, 12, 8), metal, 0.225, 0.37, 0);
      H.addEq(H.eq.torso, new THREE.CylinderGeometry(0.2, 0.24, 0.16, 12, 1, true), clothM, 0, -0.06, 0.01);
    } else {
      // 기사 / 용기사 플레이트
      H.addEq(H.eq.torso, new THREE.CylinderGeometry(0.218, 0.235, 0.42, 14), metal, 0, 0.27, 0.005);
      H.addEq(H.eq.torso, new THREE.BoxGeometry(0.2, 0.16, 0.06), trim, 0, 0.35, 0.175);
      H.addEq(H.eq.torso, new THREE.TorusGeometry(0.215, 0.022, 6, 22), trim, 0, 0.09, 0.008, Math.PI / 2);
      H.addEq(H.eq.torso, new THREE.CylinderGeometry(0.205, 0.245, 0.12, 14, 1, true), clothM, 0, -0.03, 0.01);
      // 큰 어깨 갑주
      H.addEq(H.eq.torso, new THREE.SphereGeometry(0.125, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), metal, -0.235, 0.37, -0.01, 0, 0, -0.28);
      H.addEq(H.eq.torso, new THREE.SphereGeometry(0.125, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), metal, 0.235, 0.37, -0.01, 0, 0, 0.28);
      H.addEq(H.eq.torso, new THREE.TorusGeometry(0.09, 0.012, 5, 14), trim, -0.245, 0.44, 0, Math.PI / 2, 0, 0.28);
      H.addEq(H.eq.torso, new THREE.TorusGeometry(0.09, 0.012, 5, 14), trim, 0.245, 0.44, 0, Math.PI / 2, 0, -0.28);
    }

    // ---- 팔 (팔뚝/건틀릿) ----
    if (tier >= 1) {
      var brM = tier >= 3 ? metal : leather;
      H.addEq(H.armL.elbow, new THREE.CylinderGeometry(0.056, 0.05, 0.15, 8), brM, 0, -0.11, 0);
      H.addEq(H.armR.elbow, new THREE.CylinderGeometry(0.056, 0.05, 0.15, 8), brM, 0, -0.11, 0);
      if (tier >= 3) {
        H.addEq(H.armL.elbow, new THREE.TorusGeometry(0.055, 0.008, 4, 12), trim, 0, -0.183, 0, Math.PI / 2);
        H.addEq(H.armR.elbow, new THREE.TorusGeometry(0.055, 0.008, 4, 12), trim, 0, -0.183, 0, Math.PI / 2);
      }
    }

    // ---- 다리/부츠 ----
    if (tier >= 2) {
      H.addEq(H.legL.knee, new THREE.CylinderGeometry(0.072, 0.066, 0.3, 8), tier >= 3 ? metal : leather, 0, -0.2, 0);
      H.addEq(H.legR.knee, new THREE.CylinderGeometry(0.072, 0.066, 0.3, 8), tier >= 3 ? metal : leather, 0, -0.2, 0);
    }
    if (tier >= 1) {
      var bootM = tier >= 3 ? metal : leather;
      H.addEq(H.legL.foot, new THREE.BoxGeometry(0.13, 0.11, 0.24), bootM, 0, 0.01, 0.01);
      H.addEq(H.legR.foot, new THREE.BoxGeometry(0.13, 0.11, 0.24), bootM, 0, 0.01, 0.01);
    }

    // ---- 머리 ----
    if (tier === 1) {
      H.addEq(H.eq.head, new THREE.TorusGeometry(0.113, 0.014, 5, 18), leather, 0, 0.075, 0, Math.PI / 2);
    } else if (tier === 2) {
      H.addEq(H.eq.head, new THREE.SphereGeometry(0.125, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), metal, 0, 0.085, 0);
      H.addEq(H.eq.head, new THREE.BoxGeometry(0.03, 0.1, 0.03), metal, 0, 0.06, 0.13);
      H.addEq(H.eq.head, new THREE.TorusGeometry(0.12, 0.01, 5, 18), trim, 0, 0.075, 0, Math.PI / 2);
    } else if (tier >= 3) {
      H.addEq(H.eq.head, new THREE.SphereGeometry(0.128, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), metal, 0, 0.085, 0);
      H.addEq(H.eq.head, new THREE.BoxGeometry(0.035, 0.11, 0.035), metal, 0, 0.055, 0.132);
      H.addEq(H.eq.head, new THREE.TorusGeometry(0.125, 0.011, 5, 20), trim, 0, 0.075, 0, Math.PI / 2);
      // 투구 깃털
      var plume = stdMat(tier === 4 ? 0xff7a3c : 0xc0392b, { rough: 0.8, emissive: tier === 4 ? 0x662000 : 0x000000, ei: tier === 4 ? 0.6 : 0 });
      H.addEq(H.eq.head, new THREE.ConeGeometry(0.045, 0.26, 8), plume, 0, 0.26, -0.04, 0.35);
      if (tier === 4) {
        H.halo = H.addEq(H.eq.head, new THREE.TorusGeometry(0.14, 0.012, 6, 24), trim, 0, 0.3, 0, Math.PI / 2);
      }
    }

    // ---- 망토 / 날개 ----
    if (tier >= 3) {
      var capeMat = stdMat(tier === 4 ? 0x8e1c22 : 0x243457, { rough: 0.95, side: THREE.DoubleSide });
      var cape = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.86, 8, 6), capeMat);
      cape.position.set(0, 0.12, -0.14);
      cape.rotation.x = 0.22;
      cape.castShadow = true;
      H.eq.back.add(cape);
      H.eqMeshes.push(cape);
      H.cape = cape;
    }
    if (tier === 4) {
      var wingMat = stdMat(0xb32b2b, { rough: 0.9, side: THREE.DoubleSide, emissive: 0x2a0505, ei: 0.5 });
      var shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.quadraticCurveTo(0.18, 0.34, 0.52, 0.3);
      shape.quadraticCurveTo(0.34, 0.1, 0.42, -0.16);
      shape.quadraticCurveTo(0.2, -0.04, 0, 0);
      var wg = new THREE.ShapeGeometry(shape);
      var wl = new THREE.Mesh(wg, wingMat);
      wl.position.set(-0.1, 0.3, -0.16);
      wl.rotation.y = 1.9;
      H.eq.back.add(wl); H.eqMeshes.push(wl); H.wingL = wl;
      var wr = new THREE.Mesh(wg, wingMat);
      wr.position.set(0.1, 0.3, -0.16);
      wr.rotation.y = 1.24;
      wr.scale.x = -1;
      H.eq.back.add(wr); H.eqMeshes.push(wr); H.wingR = wr;
    }

    // ---- 무기 ----
    var bladeKind = TIERS[tier].blade;
    var weapon = buildWeapon(bladeKind);
    weapon.rotation.x = -2.15;
    weapon.position.set(0, -0.02, 0.01);
    H.armR.hand.add(weapon);
    H.eqMeshes.push(weapon);

    // 무기 빛
    if (tier === 3) { H.glowLight.color.setHex(0x7fc8ff); H.glowLight.intensity = 1.5; }
    else if (tier === 4) { H.glowLight.color.setHex(0xff8a3d); H.glowLight.intensity = 2.2; }
    else H.glowLight.intensity = 0;

    H.aura.material.color.setHex(TIERS[tier].aura);
    H.aura.material.opacity = tier >= 2 ? 0.22 + tier * 0.05 : 0;

    if (isGhost) {
      H.aura.material.color.setHex(0x69c8ff);
      H.aura.material.opacity = 0.3;
      H.root.traverse(function (o) {
        if (o.isMesh && o.material && o.material.type === 'MeshStandardMaterial') o.material = H.ghostMat;
        if (o.isLight) o.intensity = 0;
      });
    }
    return isZ(H);
  }

  function buildWeapon(kind) {
    var g = new THREE.Group();
    if (kind === 'club') {
      var wood = stdMat(0x7b5533, { rough: 0.9 });
      var wood2 = stdMat(0x8d6740, { rough: 0.9 });
      addMesh(g, new THREE.CylinderGeometry(0.024, 0.02, 0.42, 8), wood, 0, 0.2, 0);
      addMesh(g, new THREE.SphereGeometry(0.058, 10, 8), wood2, 0, 0.42, 0);
      addMesh(g, new THREE.SphereGeometry(0.032, 8, 6), wood2, 0.03, 0.34, 0.02);
      addMesh(g, new THREE.SphereGeometry(0.026, 8, 6), wood2, -0.035, 0.24, -0.01);
      addMesh(g, new THREE.SphereGeometry(0.018, 6, 6), wood, 0, -0.03, 0);
    } else {
      var gripM = stdMat(0x3b2a1e, { rough: 0.95 });
      var guardM = stdMat(kind === 'glow' ? 0xd8b878 : (kind === 'abyss' ? 0xd9a24a : 0x8a929e), { metal: 0.9, rough: 0.35 });
      var bladeM;
      if (kind === 'iron') bladeM = stdMat(0xb8c0cc, { metal: 0.85, rough: 0.36 });
      else if (kind === 'steel') bladeM = stdMat(0xd7dfea, { metal: 0.9, rough: 0.26 });
      else if (kind === 'glow') bladeM = stdMat(0xbfeaff, { metal: 0.6, rough: 0.15, emissive: 0x2f9fff, ei: 1.5 });
      else bladeM = stdMat(0xffc38a, { metal: 0.7, rough: 0.2, emissive: 0xff5a1e, ei: 1.6 });

      addMesh(g, new THREE.CylinderGeometry(0.017, 0.019, 0.15, 8), gripM, 0, 0.02, 0);
      addMesh(g, new THREE.SphereGeometry(0.028, 8, 8), guardM, 0, -0.07, 0);
      addMesh(g, new THREE.BoxGeometry(0.17, 0.028, 0.045), guardM, 0, 0.1, 0);
      var blade = addMesh(g, new THREE.BoxGeometry(0.062, 0.58, 0.016), bladeM, 0, 0.4, 0);
      addMesh(g, new THREE.ConeGeometry(0.044, 0.12, 4), bladeM, 0, 0.74, 0).rotation.y = Math.PI / 4;
      if (kind === 'glow' || kind === 'abyss') {
        var aura = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, 0.62, 0.03),
          new THREE.MeshBasicMaterial({ color: kind === 'glow' ? 0x69ccff : 0xff7a2e, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        aura.position.set(0, 0.4, 0);
        g.add(aura);
      }
    }
    return g;
  }

  /* ---------------- 몸 형태 변화 ---------------- */
  function applyMorph(H, dt) {
    var m = H.morph;
    var tf = H.targetMorph;
    var k = 1 - Math.exp(-dt * 7.5);
    m.fat = lerp(m.fat, tf.fat, k);
    m.mus = lerp(m.mus, tf.mus, k);
    var fat = m.fat;
    var mus = m.mus;

    H.belly.scale.set(1 + 0.52 * fat + 0.06 * mus, 1 + 0.34 * fat, 1 + 0.62 * fat);
    H.belly.position.set(0, 0.04 - 0.012 * fat, 0.015 + 0.04 * fat);

    H.chest.scale.set(1.0 + 0.2 * mus - 0.02 * fat, 1.02 + 0.08 * mus, 0.82 + 0.16 * fat + 0.16 * mus);

    H.pelvis.scale.set(1 + 0.16 * fat + 0.04 * mus, 0.8, 0.88 + 0.16 * fat);

    H.jaw.scale.set(1 + 0.07 * fat, 0.78, 1 + 0.06 * fat);
    H.head.scale.set(1 + 0.05 * fat, 1.1 * (1 + 0.02 * fat), 1.02 + 0.05 * fat);

    H.armL.g.position.x = -(0.212 + 0.03 * mus);
    H.armR.g.position.x = 0.212 + 0.03 * mus;
    H.armL.upper.scale.set(1 + 0.3 * mus, 1, 1 + 0.3 * mus);
    H.armR.upper.scale.set(1 + 0.3 * mus, 1, 1 + 0.3 * mus);
    H.armL.fore.scale.set(1 + 0.22 * mus, 1, 1 + 0.22 * mus);
    H.armR.fore.scale.set(1 + 0.22 * mus, 1, 1 + 0.22 * mus);
    H.armL.shoulder.scale.set(1 + 0.42 * mus, 1 + 0.18 * mus, 1 + 0.3 * mus);
    H.armR.shoulder.scale.set(1 + 0.42 * mus, 1 + 0.18 * mus, 1 + 0.3 * mus);

    H.legL.thigh.scale.set(1 + 0.17 * fat, 1, 1 + 0.17 * fat);
    H.legR.thigh.scale.set(1 + 0.17 * fat, 1, 1 + 0.17 * fat);
    H.legL.shin.scale.set(1 + 0.1 * fat, 1, 1 + 0.1 * fat);
    H.legR.shin.scale.set(1 + 0.1 * fat, 1, 1 + 0.1 * fat);

    H.aura.material.opacity = (H.tier >= 2 ? 0.2 + H.tier * 0.045 : 0) * (0.85 + 0.15 * Math.sin(nowMs() * 0.002));
  }

  /* ---------------- 포즈 ---------------- */
  function easeOutCubic(p) { return 1 - Math.pow(1 - p, 3); }
  function easeInOut(p) { return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; }

  function playAnim(mode, dur) {
    anim.mode = mode || 'idle';
    anim.t0 = nowMs() / 1000;
    anim.dur = dur || (mode === 'squat' || mode === 'pushup' || mode === 'curl' || mode === 'run' || mode === 'read' ? 2.4 :
      mode === 'attack' ? 0.62 : mode === 'hit' ? 0.4 : mode === 'victory' ? 1.6 : 0.5);
  }

  function poseHero(H, t, dt) {
    // 기준 자세로 리셋
    H.hips.position.y = 0.9;
    H.hips.rotation.set(0, 0, 0);
    H.spine.rotation.set(0, 0, 0);
    H.headGroup.rotation.set(0, 0, 0);
    H.armL.g.rotation.set(0, 0, 0.1);
    H.armR.g.rotation.set(0, 0, -0.1);
    H.armL.elbow.rotation.set(-0.14, 0, 0);
    H.armR.elbow.rotation.set(-0.18, 0, 0);
    H.legL.g.rotation.set(0, 0, 0);
    H.legR.g.rotation.set(0, 0, 0);
    H.legL.knee.rotation.set(0, 0, 0);
    H.legR.knee.rotation.set(0, 0, 0);

    var breathe = Math.sin(t * 1.65);
    H.spine.scale.y = 1 + breathe * 0.009;
    H.spine.rotation.y = Math.sin(t * 0.85) * 0.035;
    H.headGroup.rotation.y = Math.sin(t * 0.5) * 0.09;
    H.headGroup.rotation.x = Math.sin(t * 0.7 + 1) * 0.03;
    H.armL.g.rotation.x = Math.sin(t * 1.25) * 0.035;
    H.armR.g.rotation.x = Math.sin(t * 1.25 + 0.6) * 0.035;
    H.hips.position.y = 0.9 + breathe * 0.004;

    var p = anim.dur > 0 ? clamp((nowMs() / 1000 - anim.t0) / anim.dur, 0, 1) : 1;
    var mode = anim.mode;
    if (mode === 'idle' || p >= 1) return;

    if (mode === 'squat') {
      var cyc = (p * 3) % 1;
      var bend = Math.sin(cyc * Math.PI);
      H.hips.position.y = 0.9 - 0.19 * bend;
      H.legL.g.rotation.x = -1.05 * bend;
      H.legR.g.rotation.x = -1.05 * bend;
      H.legL.knee.rotation.x = 1.9 * bend;
      H.legR.knee.rotation.x = 1.9 * bend;
      H.spine.rotation.x = 0.3 * bend;
      H.armL.g.rotation.x = -1.5 * bend;
      H.armR.g.rotation.x = -1.5 * bend;
      H.armL.g.rotation.z = 0.25;
      H.armR.g.rotation.z = -0.25;
    } else if (mode === 'pushup') {
      var cp = (p * 3) % 1;
      var b2 = Math.sin(cp * Math.PI);
      H.spine.rotation.x = 0.5 * b2;
      H.hips.position.y = 0.9 - 0.1 * b2;
      H.armL.g.rotation.x = -0.9 - 0.5 * b2;
      H.armR.g.rotation.x = -0.9 - 0.5 * b2;
      H.armL.elbow.rotation.x = -1.6 * b2;
      H.armR.elbow.rotation.x = -1.6 * b2;
      H.legL.g.rotation.x = 0.25 * b2;
      H.legR.g.rotation.x = -0.4 * b2;
      H.legL.knee.rotation.x = 0.5 * b2;
    } else if (mode === 'curl') {
      var cc = (p * 3) % 1;
      var b3 = Math.sin(cc * Math.PI);
      H.armL.elbow.rotation.x = -1.9 * b3 - 0.2;
      H.armR.elbow.rotation.x = -1.9 * b3 - 0.2;
      H.armL.g.rotation.x = -0.35 * b3;
      H.armR.g.rotation.x = -0.35 * b3;
      H.spine.rotation.x = -0.12 * b3;
      H.hips.position.y = 0.9 - 0.03 * b3;
      H.legL.knee.rotation.x = 0.15 * b3;
      H.legR.knee.rotation.x = 0.15 * b3;
    } else if (mode === 'run') {
      var swing = Math.sin(p * Math.PI * 10);
      var lift = Math.abs(Math.cos(p * Math.PI * 10));
      H.hips.position.y = 0.9 + lift * 0.045;
      H.legL.g.rotation.x = swing * 0.85;
      H.legR.g.rotation.x = -swing * 0.85;
      H.legL.knee.rotation.x = Math.max(0, -swing) * 1.3;
      H.legR.knee.rotation.x = Math.max(0, swing) * 1.3;
      H.armL.g.rotation.x = -swing * 0.85;
      H.armR.g.rotation.x = swing * 0.85;
      H.armL.elbow.rotation.x = -1.1;
      H.armR.elbow.rotation.x = -1.1;
      H.spine.rotation.x = 0.12;
      H.spine.rotation.y = swing * 0.08;
    } else if (mode === 'read') {
      H.armL.g.rotation.x = -1.05;
      H.armR.g.rotation.x = -1.05;
      H.armL.g.rotation.z = 0.32;
      H.armR.g.rotation.z = -0.32;
      H.armL.elbow.rotation.x = -1.5;
      H.armR.elbow.rotation.x = -1.5;
      H.headGroup.rotation.x = 0.22 + Math.sin(p * Math.PI * 4) * 0.03;
      H.spine.rotation.x = 0.05;
    } else if (mode === 'attack') {
      var a = p < 0.28 ? p / 0.28 : 1 - (p - 0.28) / 0.72;
      var e = p < 0.28 ? easeOutCubic(p / 0.28) : 1;
      H.armR.g.rotation.x = -2.5 * easeOutCubic(Math.min(1, p / 0.3)) + (p > 0.3 ? 3.1 * easeOutCubic((p - 0.3) / 0.35) : 0);
      H.armR.g.rotation.z = -0.1 - 0.25 * Math.sin(p * Math.PI);
      H.armR.elbow.rotation.x = -0.3 - 0.6 * Math.sin(p * Math.PI);
      H.spine.rotation.y = 0.0 - 0.55 * Math.sin(p * Math.PI) * 0.9;
      H.spine.rotation.x = 0.16 * Math.sin(p * Math.PI);
      H.hips.rotation.y = -0.18 * Math.sin(p * Math.PI);
      H.legL.g.rotation.x = -0.12;
      H.legR.g.rotation.x = 0.18;
      H.headGroup.rotation.y = -0.2 * Math.sin(p * Math.PI);
    } else if (mode === 'hit') {
      var h = Math.sin(p * Math.PI);
      H.spine.rotation.x = -0.2 * h;
      H.headGroup.rotation.x = -0.18 * h;
      H.armL.g.rotation.z = 0.1 + 0.3 * h;
      H.armR.g.rotation.z = -0.1 - 0.3 * h;
    } else if (mode === 'victory') {
      var v = easeOutCubic(Math.min(1, p * 2.2));
      var bounce = Math.sin(p * Math.PI * 3) * (1 - p) * 0.1;
      H.armR.g.rotation.x = -2.7 * v;
      H.armL.g.rotation.x = -2.5 * v;
      H.armR.g.rotation.z = -0.1 - 0.35 * v;
      H.armL.g.rotation.z = 0.1 + 0.35 * v;
      H.armL.elbow.rotation.x = -0.4 * v;
      H.armR.elbow.rotation.x = -0.4 * v;
      H.headGroup.rotation.x = -0.18 * v;
      H.hips.position.y = 0.9 + bounce;
    }
  }

  /* ---------------------------------------------------------
     10. 3D — 무대
     --------------------------------------------------------- */
  function makeRuneTexture() {
    var c = document.createElement('canvas');
    c.width = 1024; c.height = 1024;
    var g = c.getContext('2d');
    g.clearRect(0, 0, 1024, 1024);
    g.translate(512, 512);
    var gold = 'rgba(232, 198, 120, ';

    var grad = g.createRadialGradient(0, 0, 120, 0, 0, 500);
    grad.addColorStop(0, 'rgba(255, 226, 160, 0.10)');
    grad.addColorStop(1, 'rgba(255, 226, 160, 0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(0, 0, 500, 0, Math.PI * 2); g.fill();

    g.strokeStyle = gold + '0.55)';
    g.lineWidth = 4;
    [255, 330, 420].forEach(function (r, i) {
      g.lineWidth = i === 1 ? 7 : 3;
      g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
    });

    g.lineWidth = 3;
    for (var i = 0; i < 48; i++) {
      var ang = i / 48 * Math.PI * 2;
      var len = i % 4 === 0 ? 46 : 22;
      g.beginPath();
      g.moveTo(Math.cos(ang) * 336, Math.sin(ang) * 336);
      g.lineTo(Math.cos(ang) * (336 + len), Math.sin(ang) * (336 + len));
      g.stroke();
    }

    g.strokeStyle = gold + '0.7)';
    g.lineWidth = 3;
    for (var k = 0; k < 12; k++) {
      var a0 = k / 12 * Math.PI * 2;
      g.save();
      g.rotate(a0);
      g.beginPath();
      g.moveTo(0, -390);
      g.lineTo(18, -372);
      g.lineTo(0, -352);
      g.lineTo(-18, -372);
      g.closePath();
      g.stroke();
      g.beginPath();
      g.moveTo(-8, -430); g.lineTo(8, -420);
      g.stroke();
      g.restore();
    }

    g.strokeStyle = gold + '0.35)';
    g.lineWidth = 2;
    for (var s = 0; s < 8; s++) {
      var sa = s / 8 * Math.PI * 2;
      g.beginPath();
      g.moveTo(Math.cos(sa) * 90, Math.sin(sa) * 90);
      g.lineTo(Math.cos(sa + 0.6) * 236, Math.sin(sa + 0.6) * 236);
      g.stroke();
    }

    var tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function buildStage() {
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0b0e15, 0.055);

    camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);
    camTarget = new THREE.Vector3(0.15, 1.0, 0);
    camera.position.set(0.6, 1.7, 5.2);

    var hemi = new THREE.HemisphereLight(0x9fb6ff, 0x1a1420, 0.75);
    scene.add(hemi);

    var key = new THREE.DirectionalLight(0xfff1d4, 2.5);
    key.position.set(3.4, 6.2, 4.4);
    key.castShadow = true;
    key.shadow.mapSize.width = 1024;
    key.shadow.mapSize.height = 1024;
    key.shadow.camera.left = -4;
    key.shadow.camera.right = 4;
    key.shadow.camera.top = 5;
    key.shadow.camera.bottom = -2;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 20;
    key.shadow.bias = -0.0012;
    key.shadow.radius = 3;
    scene.add(key);

    var rim = new THREE.PointLight(0x6f8dff, 26, 16, 2);
    rim.position.set(-3.4, 2.6, -2.6);
    scene.add(rim);

    var warm = new THREE.PointLight(0xffb066, 14, 14, 2);
    warm.position.set(3.2, 1.2, 2.2);
    scene.add(warm);

    var amb = new THREE.AmbientLight(0x404a63, 0.9);
    scene.add(amb);

    // 무대
    platform = new THREE.Mesh(
      new THREE.CylinderGeometry(2.35, 2.5, 0.16, 64),
      stdMat(0x232838, { rough: 0.95 })
    );
    platform.position.y = -0.08;
    platform.receiveShadow = true;
    scene.add(platform);

    var ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.42, 0.055, 8, 72),
      stdMat(0x3a4258, { rough: 0.7, metal: 0.3 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(ring);

    var runeGeo = new THREE.CircleGeometry(2.36, 64);
    runeMesh = new THREE.Mesh(runeGeo, new THREE.MeshBasicMaterial({
      map: makeRuneTexture(), transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    runeMesh.rotation.x = -Math.PI / 2;
    runeMesh.position.y = 0.008;
    scene.add(runeMesh);

    // 바닥 돌
    var stoneMat = stdMat(0x2e3648, { rough: 0.95 });
    for (var i = 0; i < 18; i++) {
      var a = i / 18 * Math.PI * 2;
      var b = new THREE.Mesh(new THREE.BoxGeometry(rnd(0.18, 0.34), rnd(0.05, 0.12), rnd(0.18, 0.3)), stoneMat);
      b.position.set(Math.cos(a) * rnd(2.55, 2.75), -0.02, Math.sin(a) * rnd(2.55, 2.75));
      b.rotation.y = rnd(0, Math.PI);
      b.receiveShadow = true;
      b.castShadow = true;
      scene.add(b);
    }

    // 떠다니는 불씨
    var N = 90;
    var pos = new Float32Array(N * 3);
    for (var j = 0; j < N; j++) {
      var ang = rnd(0, Math.PI * 2);
      var rad = rnd(0.4, 2.6);
      pos[j * 3] = Math.cos(ang) * rad;
      pos[j * 3 + 1] = rnd(0.1, 2.8);
      pos[j * 3 + 2] = Math.sin(ang) * rad;
    }
    var pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    dust = new THREE.Points(pg, new THREE.PointsMaterial({
      color: 0xffe0a8, size: 0.028, transparent: true, opacity: 0.6,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true
    }));
    scene.add(dust);

    hero = buildHero();
    hero.root.rotation.y = heroFacing;
    scene.add(hero.root);
    hero.setTier(tierIndex());
    heroTier = tierIndex();

    ghostHero = buildHero({ ghost: true });
    ghostHero.root.position.set(-1.45, 0, -0.15);
    ghostHero.root.rotation.y = ghostFacing;
    ghostHero.root.visible = previewOn;
    scene.add(ghostHero.root);
    ghostHero.setTier(tierIndex());
    ghostHero.targetMorph.fat = 0;
    ghostHero.targetMorph.mus = 0.55;
    ghostHero.morph.fat = 0;
    ghostHero.morph.mus = 0.55;
  }

  function fitCamera() {
    if (!camera) return;
    var w = el.stage.clientWidth || 800;
    var h = el.stage.clientHeight || 500;
    var aspect = w / h;
    var needW = 2.7;
    var needH = 2.3;
    if (previewOn) { needW = 3.2; needH = 2.6; }
    if (B.on && B.key) {
      var f = MONSTERS[B.key].frame;
      needW = Math.max(needW, f.w);
      needH = Math.max(needH, f.h);
    }
    var vFov = THREE.MathUtils.degToRad(camera.fov);
    var dW = (needW / 2) / (Math.tan(vFov / 2) * Math.max(aspect, 0.35));
    var dH = (needH / 2) / Math.tan(vFov / 2);
    view.baseDist = clamp(Math.max(dW, dH) * 1.06, 3.4, 10.5);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }

  function resize() {
    if (!renderer || !camera) return;
    var w = el.stage.clientWidth;
    var h = el.stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    fitCamera();
  }

  /* ---------------------------------------------------------
     11. 3D — 몬스터
     --------------------------------------------------------- */
  function buildMonster(key) {
    var g = new THREE.Group();
    var tick = function () {};
    var hitPt = new THREE.Object3D();

    var flesh = stdMat(0x7fa85b, { rough: 0.72 });
    var dark = stdMat(0x1c1a24, { rough: 0.9 });

    if (key === 'slime') {
      var bodyMat = stdMat(0x62c97e, { rough: 0.22, transparent: true, opacity: 0.92, emissive: 0x0d3a1c, ei: 0.6 });
      var body = addMesh(g, new THREE.SphereGeometry(0.42, 22, 18), bodyMat, 0, 0.36, 0);
      body.scale.set(1, 0.8, 1);
      var core = addMesh(g, new THREE.SphereGeometry(0.2, 14, 12), stdMat(0x2f8a4b, { rough: 0.5 }), 0, 0.32, 0.02);
      addMesh(g, new THREE.SphereGeometry(0.045, 8, 8), dark, -0.14, 0.44, 0.33);
      addMesh(g, new THREE.SphereGeometry(0.045, 8, 8), dark, 0.14, 0.44, 0.33);
      var mouth = addMesh(g, new THREE.BoxGeometry(0.12, 0.03, 0.03), dark, 0, 0.34, 0.39);
      hitPt.position.set(0, 0.55, 0);
      tick = function (t) {
        var b = Math.sin(t * 2.6);
        body.scale.set(1 + b * 0.045, 0.8 - b * 0.05, 1 + b * 0.045);
        core.position.y = 0.32 + b * 0.02;
        mouth.scale.x = 1 + b * 0.2;
        g.position.y = 0.02 + Math.abs(b) * 0.03;
      };
    } else if (key === 'goblin') {
      var skinG = stdMat(0x7fa85b, { rough: 0.7 });
      var clothG = stdMat(0x6b4a2f, { rough: 0.9 });
      addMesh(g, new THREE.CapsuleGeometry(0.062, 0.14, 4, 8), skinG, -0.1, 0.2, 0);
      addMesh(g, new THREE.CapsuleGeometry(0.062, 0.14, 4, 8), skinG, 0.1, 0.2, 0);
      var torso = addMesh(g, new THREE.CapsuleGeometry(0.17, 0.16, 4, 12), skinG, 0, 0.5, 0);
      var loin = addMesh(g, new THREE.BoxGeometry(0.3, 0.16, 0.24), clothG, 0, 0.36, 0.02);
      var headG = addMesh(g, new THREE.SphereGeometry(0.17, 16, 12), skinG, 0, 0.82, 0.02);
      headG.scale.set(1.05, 0.95, 1);
      var earL = addMesh(g, new THREE.ConeGeometry(0.07, 0.2, 6), skinG, -0.19, 0.85, 0);
      earL.rotation.z = 1.1;
      var earR = addMesh(g, new THREE.ConeGeometry(0.07, 0.2, 6), skinG, 0.19, 0.85, 0);
      earR.rotation.z = -1.1;
      var nose = addMesh(g, new THREE.ConeGeometry(0.035, 0.11, 6), skinG, 0, 0.79, 0.17);
      nose.rotation.x = 1.5;
      addMesh(g, new THREE.SphereGeometry(0.024, 8, 8), dark, -0.062, 0.85, 0.155);
      addMesh(g, new THREE.SphereGeometry(0.024, 8, 8), dark, 0.062, 0.85, 0.155);
      var armLG = new THREE.Group(); armLG.position.set(-0.19, 0.6, 0); g.add(armLG);
      addMesh(armLG, new THREE.CapsuleGeometry(0.045, 0.18, 4, 8), skinG, 0, -0.1, 0);
      var armRG = new THREE.Group(); armRG.position.set(0.19, 0.6, 0); g.add(armRG);
      addMesh(armRG, new THREE.CapsuleGeometry(0.045, 0.18, 4, 8), skinG, 0, -0.1, 0);
      var clubG = new THREE.Group(); clubG.position.set(0, -0.2, 0.02); armRG.add(clubG);
      addMesh(clubG, new THREE.CylinderGeometry(0.02, 0.016, 0.4, 6), stdMat(0x7b5533, { rough: 0.9 }), 0, 0.16, 0);
      addMesh(clubG, new THREE.SphereGeometry(0.05, 8, 6), stdMat(0x8d6740, { rough: 0.9 }), 0, 0.36, 0);
      clubG.rotation.x = -1.1;
      hitPt.position.set(0, 1.0, 0);
      tick = function (t) {
        g.position.y = Math.abs(Math.sin(t * 3.2)) * 0.02;
        torso.scale.y = 1 + Math.sin(t * 3.2) * 0.03;
        armRG.rotation.x = Math.sin(t * 3.2 + 1) * 0.35;
        armLG.rotation.x = -Math.sin(t * 3.2 + 1) * 0.25;
        earL.rotation.z = 1.1 + Math.sin(t * 5) * 0.08;
        earR.rotation.z = -1.1 - Math.sin(t * 5 + 1) * 0.08;
      };
    } else if (key === 'orc') {
      var skinO = stdMat(0x6f8a52, { rough: 0.75 });
      var leatherO = stdMat(0x4e3524, { rough: 0.9 });
      var ironO = stdMat(0x8b939f, { metal: 0.7, rough: 0.45 });
      addMesh(g, new THREE.CapsuleGeometry(0.1, 0.22, 4, 8), skinO, -0.15, 0.28, 0);
      addMesh(g, new THREE.CapsuleGeometry(0.1, 0.22, 4, 8), skinO, 0.15, 0.28, 0);
      var torsoO = addMesh(g, new THREE.CapsuleGeometry(0.3, 0.36, 5, 14), skinO, 0, 0.82, 0);
      addMesh(g, new THREE.BoxGeometry(0.5, 0.26, 0.42), leatherO, 0, 0.72, 0.02);
      addMesh(g, new THREE.BoxGeometry(0.62, 0.1, 0.5), leatherO, 0, 0.55, 0.01);
      var headO = addMesh(g, new THREE.SphereGeometry(0.21, 16, 12), skinO, 0, 1.26, 0.02);
      headO.scale.set(1.05, 0.95, 1);
      var jawO = addMesh(g, new THREE.BoxGeometry(0.3, 0.12, 0.2), skinO, 0, 1.14, 0.13);
      addMesh(g, new THREE.SphereGeometry(0.03, 8, 8), stdMat(0xffcc55, { emissive: 0x7a3d00, ei: 0.8 }), -0.08, 1.29, 0.185);
      addMesh(g, new THREE.SphereGeometry(0.03, 8, 8), stdMat(0xffcc55, { emissive: 0x7a3d00, ei: 0.8 }), 0.08, 1.29, 0.185);
      var tuskL = addMesh(g, new THREE.ConeGeometry(0.026, 0.13, 6), stdMat(0xf2e6cf, { rough: 0.5 }), -0.1, 1.17, 0.19);
      tuskL.rotation.x = 0.35;
      var tuskR = addMesh(g, new THREE.ConeGeometry(0.026, 0.13, 6), stdMat(0xf2e6cf, { rough: 0.5 }), 0.1, 1.17, 0.19);
      tuskR.rotation.x = 0.35;
      var armLO = new THREE.Group(); armLO.position.set(-0.32, 1.0, 0); g.add(armLO);
      addMesh(armLO, new THREE.CapsuleGeometry(0.075, 0.28, 4, 8), skinO, 0, -0.16, 0);
      addMesh(armLO, new THREE.SphereGeometry(0.12, 10, 8), ironO, 0, 0.02, 0);
      var armRO = new THREE.Group(); armRO.position.set(0.32, 1.0, 0); g.add(armRO);
      addMesh(armRO, new THREE.CapsuleGeometry(0.075, 0.28, 4, 8), skinO, 0, -0.16, 0);
      addMesh(armRO, new THREE.SphereGeometry(0.12, 10, 8), ironO, 0, 0.02, 0);
      var axeG = new THREE.Group(); axeG.position.set(0, -0.34, 0.04); armRO.add(axeG);
      addMesh(axeG, new THREE.CylinderGeometry(0.022, 0.022, 0.92, 6), stdMat(0x5d4126, { rough: 0.9 }), 0, 0.3, 0);
      addMesh(axeG, new THREE.BoxGeometry(0.26, 0.3, 0.05), ironO, 0.13, 0.68, 0);
      addMesh(axeG, new THREE.BoxGeometry(0.2, 0.24, 0.05), ironO, -0.11, 0.66, 0);
      axeG.rotation.x = -0.25;
      hitPt.position.set(0, 1.45, 0);
      tick = function (t) {
        torsoO.scale.y = 1 + Math.sin(t * 2.2) * 0.025;
        g.position.y = Math.sin(t * 2.2) * 0.012;
        armRO.rotation.x = Math.sin(t * 2.2 + 0.6) * 0.12;
        headO.rotation.y = Math.sin(t * 0.9) * 0.2;
      };
    } else if (key === 'reaper') {
      var robeM = stdMat(0x1f1b2c, { rough: 0.95 });
      var robe = addMesh(g, new THREE.ConeGeometry(0.42, 1.55, 12, 1, true), robeM, 0, 0.78, 0);
      robe.material.side = THREE.DoubleSide;
      var hood = addMesh(g, new THREE.SphereGeometry(0.22, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.72), robeM, 0, 1.52, 0);
      hood.scale.set(1, 1.15, 0.95);
      var voidM = stdMat(0x05040a, { rough: 1 });
      addMesh(g, new THREE.SphereGeometry(0.15, 12, 10), voidM, 0, 1.5, 0.03);
      var eyeL = addMesh(g, new THREE.SphereGeometry(0.026, 8, 8), stdMat(0xff3b2f, { emissive: 0xff2a1a, ei: 2.4 }), -0.055, 1.52, 0.14);
      var eyeR = addMesh(g, new THREE.SphereGeometry(0.026, 8, 8), stdMat(0xff3b2f, { emissive: 0xff2a1a, ei: 2.4 }), 0.055, 1.52, 0.14);
      var scytheG = new THREE.Group(); scytheG.position.set(0.42, 0, 0.05); g.add(scytheG);
      addMesh(scytheG, new THREE.CylinderGeometry(0.022, 0.026, 2.0, 6), stdMat(0x2c2118, { rough: 0.9 }), 0, 1.0, 0);
      var bladeS = addMesh(scytheG, new THREE.TorusGeometry(0.34, 0.035, 5, 14, Math.PI * 0.82), stdMat(0x9aa6b4, { metal: 0.9, rough: 0.3 }), 0.02, 1.98, 0);
      bladeS.rotation.z = -0.4;
      var armLS = addMesh(g, new THREE.CapsuleGeometry(0.035, 0.4, 4, 6), robeM, -0.26, 1.2, 0.05);
      armLS.rotation.z = 0.5;
      var armRS = addMesh(g, new THREE.CapsuleGeometry(0.035, 0.34, 4, 6), robeM, 0.28, 1.16, 0.05);
      armRS.rotation.z = -0.35;
      hitPt.position.set(0, 1.7, 0);
      tick = function (t) {
        g.position.y = Math.sin(t * 1.15) * 0.07;
        robe.rotation.z = Math.sin(t * 0.9) * 0.02;
        eyeL.material.emissiveIntensity = 2 + Math.sin(t * 4) * 0.7;
        eyeR.material.emissiveIntensity = 2 + Math.sin(t * 4) * 0.7;
        scytheG.rotation.z = Math.sin(t * 0.7) * 0.04;
      };
    } else if (key === 'dragon') {
      var scaleM = stdMat(0x8c2f2a, { rough: 0.6, metal: 0.15 });
      var scaleD = stdMat(0x5f1d1b, { rough: 0.7 });
      var bellyM = stdMat(0xd8a05a, { rough: 0.75 });
      var bodyD = addMesh(g, new THREE.SphereGeometry(0.52, 20, 16), scaleM, 0, 1.0, -0.1);
      bodyD.scale.set(1.1, 0.82, 0.85);
      addMesh(g, new THREE.SphereGeometry(0.36, 16, 12), bellyM, 0, 0.9, 0.22).scale.set(1, 0.9, 0.55);
      var neckD = addMesh(g, new THREE.CylinderGeometry(0.19, 0.3, 0.6, 10), scaleM, 0, 1.42, 0.3);
      neckD.rotation.x = 0.42;
      var headD = addMesh(g, new THREE.BoxGeometry(0.3, 0.25, 0.5), scaleM, 0, 1.7, 0.55);
      addMesh(g, new THREE.BoxGeometry(0.24, 0.16, 0.22), scaleM, 0, 1.63, 0.85);
      addMesh(g, new THREE.BoxGeometry(0.2, 0.08, 0.2), bellyM, 0, 1.55, 0.84);
      var hornL = addMesh(g, new THREE.ConeGeometry(0.05, 0.34, 6), stdMat(0xe8dcc0, { rough: 0.55 }), -0.1, 1.86, 0.42);
      hornL.rotation.x = -0.7; hornL.rotation.z = 0.2;
      var hornR = addMesh(g, new THREE.ConeGeometry(0.05, 0.34, 6), stdMat(0xe8dcc0, { rough: 0.55 }), 0.1, 1.86, 0.42);
      hornR.rotation.x = -0.7; hornR.rotation.z = -0.2;
      addMesh(g, new THREE.SphereGeometry(0.032, 8, 8), stdMat(0xffb347, { emissive: 0xff6a00, ei: 2 }), -0.09, 1.74, 0.76);
      addMesh(g, new THREE.SphereGeometry(0.032, 8, 8), stdMat(0xffb347, { emissive: 0xff6a00, ei: 2 }), 0.09, 1.74, 0.76);
      // wings
      var wshape = new THREE.Shape();
      wshape.moveTo(0, 0);
      wshape.quadraticCurveTo(0.5, 0.75, 1.15, 0.62);
      wshape.quadraticCurveTo(0.95, 0.18, 1.05, -0.15);
      wshape.quadraticCurveTo(0.7, 0.05, 0.55, -0.35);
      wshape.quadraticCurveTo(0.3, -0.05, 0, 0);
      var wgeo = new THREE.ShapeGeometry(wshape);
      var wingMatD = stdMat(0x6d1f1c, { rough: 0.8, side: THREE.DoubleSide, emissive: 0x2a0606, ei: 0.4 });
      var wL = new THREE.Mesh(wgeo, wingMatD);
      wL.position.set(-0.12, 1.3, -0.2);
      wL.rotation.y = 2.3; wL.rotation.z = 0.1;
      g.add(wL);
      var wR = new THREE.Mesh(wgeo, wingMatD);
      wR.position.set(0.12, 1.3, -0.2);
      wR.rotation.y = 0.84; wR.rotation.z = 0.1; wR.scale.x = -1;
      g.add(wR);
      var tailD = addMesh(g, new THREE.ConeGeometry(0.16, 0.9, 8), scaleM, 0, 0.85, -0.75);
      tailD.rotation.x = -1.9;
      addMesh(g, new THREE.CapsuleGeometry(0.13, 0.2, 4, 8), scaleD, -0.32, 0.32, 0.18);
      addMesh(g, new THREE.CapsuleGeometry(0.13, 0.2, 4, 8), scaleD, 0.32, 0.32, 0.18);
      var fire = new THREE.PointLight(0xff7a2a, 5, 4, 2);
      fire.position.set(0, 1.7, 1.0);
      g.add(fire);
      hitPt.position.set(0, 2.0, 0.4);
      tick = function (t) {
        var f = Math.sin(t * 2.4);
        wL.rotation.y = 2.3 + f * 0.18;
        wR.rotation.y = 0.84 - f * 0.18;
        neckD.rotation.z = Math.sin(t * 0.8) * 0.05;
        headD.rotation.y = Math.sin(t * 0.6) * 0.18;
        g.position.y = Math.sin(t * 1.4) * 0.02;
        fire.intensity = 4 + Math.sin(t * 6) * 1.2;
      };
    }

    g.add(hitPt);
    g.userData.tick = tick;
    g.userData.hitPoint = hitPt;
    g.userData.key = key;
    return g;
  }

  function showMonster(key) {
    hideMonster();
    monsterGroup = buildMonster(key);
    monsterGroup.position.set(1.55, 0, 0);
    monsterGroup.rotation.y = -Math.PI / 2;
    monsterGroup.scale.setScalar(MONSTERS[key].scale || 1);
    scene.add(monsterGroup);
    B.monster = monsterGroup;
  }

  function hideMonster() {
    if (monsterGroup) {
      scene.remove(monsterGroup);
      monsterGroup = null;
      B.monster = null;
    }
  }

  /* ---------------------------------------------------------
     12. 3D — 효과
     --------------------------------------------------------- */
  function worldToScreen(v) {
    if (!camera) return null;
    var p = v.clone().project(camera);
    var rect = el.stage.getBoundingClientRect();
    return {
      x: (p.x * 0.5 + 0.5) * rect.width,
      y: (-p.y * 0.5 + 0.5) * rect.height
    };
  }

  function heroHeadWorld() {
    if (!hero) return null;
    var v = new THREE.Vector3();
    hero.headGroup.getWorldPosition(v);
    v.y += 0.3;
    return v;
  }

  function monsterHeadWorld() {
    if (!B.monster) return null;
    var v = new THREE.Vector3();
    B.monster.userData.hitPoint.getWorldPosition(v);
    return v;
  }

  function floatText(text, cls, worldPos) {
    if (!worldPos) return;
    var s = worldToScreen(worldPos);
    if (!s) return;
    var d = document.createElement('div');
    d.className = 'dmg' + (cls ? ' ' + cls : '');
    d.textContent = text;
    d.style.left = s.x + 'px';
    d.style.top = s.y + 'px';
    el.fxLayer.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 1000);
  }

  function burstText(text) {
    var d = document.createElement('div');
    d.className = 'burst';
    d.textContent = text;
    d.style.left = '50%';
    d.style.top = '46%';
    el.fxLayer.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 1600);
  }

  function shakeCamera(amount) {
    view.shake = Math.max(view.shake, amount);
    el.stage.classList.remove('screen-shake');
    void el.stage.offsetWidth;
    el.stage.classList.add('screen-shake');
    setTimeout(function () { el.stage.classList.remove('screen-shake'); }, 320);
  }

  function slashFx() {
    if (!hero) return;
    var mat = new THREE.MeshBasicMaterial({
      color: 0xfff0c8, transparent: true, opacity: 0.85,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    var m = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.62, 20, 1, -0.7, 1.5), mat);
    m.position.copy(hero.headGroup.getWorldPosition(new THREE.Vector3()));
    m.position.x += 0.45;
    m.position.y -= 0.25;
    m.position.z += 0.55;
    m.rotation.set(0.1, -0.9, 1.4);
    scene.add(m);
    transients.push({ mesh: m, life: 0, max: 0.28, kind: 'slash' });
  }

  function burstFx(pos, color) {
    var N = 26;
    var geo = new THREE.BufferGeometry();
    var arr = new Float32Array(N * 3);
    var vel = [];
    for (var i = 0; i < N; i++) {
      arr[i * 3] = pos.x; arr[i * 3 + 1] = pos.y; arr[i * 3 + 2] = pos.z;
      vel.push(new THREE.Vector3(rnd(-1.6, 1.6), rnd(-0.4, 2.0), rnd(-1.2, 1.4)));
    }
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    var mat = new THREE.PointsMaterial({
      color: color || 0xffd48a, size: 0.09, transparent: true, opacity: 1,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    var pts = new THREE.Points(geo, mat);
    scene.add(pts);
    transients.push({ mesh: pts, life: 0, max: 0.9, kind: 'burst', vel: vel });
  }

  function updateTransients(dt) {
    for (var i = transients.length - 1; i >= 0; i--) {
      var tr = transients[i];
      tr.life += dt;
      var p = tr.life / tr.max;
      if (p >= 1) {
        scene.remove(tr.mesh);
        if (tr.mesh.geometry) tr.mesh.geometry.dispose();
        if (tr.mesh.material) tr.mesh.material.dispose();
        transients.splice(i, 1);
        continue;
      }
      if (tr.kind === 'slash') {
        tr.mesh.scale.setScalar(0.7 + p * 0.9);
        tr.mesh.material.opacity = 0.9 * (1 - p);
        tr.mesh.rotation.z += dt * 4;
      } else if (tr.kind === 'burst') {
        var pos = tr.mesh.geometry.attributes.position;
        for (var k = 0; k < tr.vel.length; k++) {
          var v = tr.vel[k];
          pos.array[k * 3] += v.x * dt;
          pos.array[k * 3 + 1] += v.y * dt;
          pos.array[k * 3 + 2] += v.z * dt;
          v.y -= 4.2 * dt;
        }
        pos.needsUpdate = true;
        tr.mesh.material.opacity = 1 - p;
      }
    }
  }

  /* ---------------------------------------------------------
     13. 카메라 · 루프
     --------------------------------------------------------- */
  function updateCamera(t, dt) {
    var tx = 0.12;
    var ty = 1.0;
    if (previewOn) tx = 0.02;
    if (B.on) tx = 0.42;
    camTarget.lerp(new THREE.Vector3(tx, ty, 0), 1 - Math.exp(-dt * 3.5));

    if (!view.userTouched && t - view.lastInput > 5) {
      view.yaw = lerp(view.yaw, -0.14 + Math.sin(t * 0.22) * 0.1, 1 - Math.exp(-dt * 0.6));
    }

    var r = view.baseDist * view.zoom;
    var cx = camTarget.x + Math.sin(view.yaw) * Math.cos(view.pitch) * r;
    var cy = camTarget.y + Math.sin(view.pitch) * r + 0.25;
    var cz = Math.cos(view.yaw) * Math.cos(view.pitch) * r;
    camera.position.lerp(new THREE.Vector3(cx, cy, cz), 1 - Math.exp(-dt * 4.2));

    if (view.shake > 0.001) {
      camera.position.x += rnd(-1, 1) * view.shake;
      camera.position.y += rnd(-1, 1) * view.shake;
      view.shake *= Math.exp(-dt * 12);
    }
    camera.lookAt(camTarget);
    camera.rotateZ(Math.sin(t * 0.3) * 0.002);
  }

  function updateTags() {
    if (!hero) return;
    if (previewOn) {
      el.heroTag.classList.remove('hidden');
      el.ghostTag.classList.remove('hidden');
      var hp = new THREE.Vector3();
      hero.headGroup.getWorldPosition(hp);
      hp.y += 0.34;
      var s1 = worldToScreen(hp);
      if (s1) { el.heroTag.style.left = s1.x + 'px'; el.heroTag.style.top = s1.y + 'px'; }
      var gp = new THREE.Vector3();
      ghostHero.headGroup.getWorldPosition(gp);
      gp.y += 0.34;
      var s2 = worldToScreen(gp);
      if (s2) { el.ghostTag.style.left = s2.x + 'px'; el.ghostTag.style.top = s2.y + 'px'; }
    } else {
      el.heroTag.classList.add('hidden');
      el.ghostTag.classList.add('hidden');
    }
  }

  function animateDust(t, dt) {
    if (!dust) return;
    var arr = dust.geometry.attributes.position.array;
    for (var i = 0; i < arr.length; i += 3) {
      arr[i + 1] += dt * (0.06 + (i % 7) * 0.008);
      arr[i] += Math.sin(t * 0.7 + i) * dt * 0.03;
      if (arr[i + 1] > 3.0) arr[i + 1] = 0.05;
    }
    dust.geometry.attributes.position.needsUpdate = true;
    if (runeMesh) runeMesh.rotation.z = t * 0.03;
  }

  function loop(now) {
    requestAnimationFrame(loop);
    if (!ready) return;
    var t = now / 1000;
    var dt = Math.min(0.05, Math.max(0.001, t - lastT || 0.016));
    lastT = t;

    if (hero) {
      hero.targetMorph.fat = clamp((state.weight - TARGET_W) / (START_W - TARGET_W), 0, 1);
      hero.targetMorph.mus = clamp((state.str - 4) / 26, 0, 1);
      applyMorph(hero, dt);
      hero.root.rotation.y = lerp(hero.root.rotation.y, B.on ? 1.05 : -0.08, 1 - Math.exp(-dt * 4));
      poseHero(hero, t, dt);
      if (hero.cape) hero.cape.rotation.x = 0.22 + Math.sin(t * 1.6) * 0.05 + 0.05;
      if (hero.wingL) hero.wingL.rotation.y = 1.9 + Math.sin(t * 1.7) * 0.12;
      if (hero.wingR) hero.wingR.rotation.y = 1.24 - Math.sin(t * 1.7) * 0.12;
      if (hero.halo) hero.halo.rotation.z = t * 0.6;
      if (hero.aura.visible !== (hero.tier >= 2)) hero.aura.visible = hero.tier >= 2;
      if (hero.tier >= 2) { hero.aura.rotation.z = t * (hero.tier >= 4 ? 0.5 : 0.25); }
    }

    if (ghostHero && ghostHero.root.visible) {
      applyMorph(ghostHero, dt);
      poseHero(ghostHero, t + 1.3, dt);
      if (ghostHero.aura) ghostHero.aura.rotation.z = -t * 0.2;
    }

    if (monsterGroup && monsterGroup.userData.tick) monsterGroup.userData.tick(t, dt);

    updateCamera(t, dt);
    animateDust(t, dt);
    updateTransients(dt);
    updateTags();

    if (B.on) updateBattleHud();

    renderer.render(scene, camera);
  }

  /* ---------------------------------------------------------
     14. 전투
     --------------------------------------------------------- */
  function updateBattleHud() {
    if (!B.on) return;
    el.mHpBar.style.width = clamp(B.hp / B.maxHp * 100, 0, 100).toFixed(1) + '%';
    el.mHpText.textContent = Math.max(0, Math.ceil(B.hp)) + ' / ' + B.maxHp;
    el.pHpBar.style.width = clamp(B.php / B.pmax * 100, 0, 100).toFixed(1) + '%';
    el.pHpText.textContent = Math.max(0, Math.ceil(B.php)) + ' / ' + B.pmax;
  }

  function startBattle(key) {
    var m = MONSTERS[key];
    if (!m) return;
    if (previewOn) setPreview(false);
    stopBattle(true);
    B.on = true;
    B.key = key;
    B.hp = m.hp;
    B.maxHp = m.hp;
    var p = player();
    B.pmax = p.maxHp;
    B.php = p.maxHp;
    B.busy = false;
    var token = ++B.token;

    showMonster(key);
    el.battleHud.classList.remove('hidden');
    el.playerHud.classList.remove('hidden');
    el.mName.textContent = m.name;
    updateBattleHud();
    fitCamera();
    updateUI();
    log('⚔️ <b>' + m.name + '</b>이(가) 모습을 드러냈다. (HP ' + m.hp + ')', 'sys');
    log('내 공격력 ' + Math.round(p.atk) + ' · 방어력 ' + Math.round(p.def) + ' — ' + hitsToKill(m, p), 'muted');
    playAnim('idle');
    setTimeout(function () { if (token === B.token) playerTurn(token); }, 620);
  }

  function hitsToKill(m, p) {
    var h = Math.ceil(m.hp / p.atk);
    return h === 1 ? '한 방이면 충분하다!' : '약 ' + h + '방 필요';
  }

  function playerTurn(token) {
    if (!B.on || token !== B.token) return;
    var p = player();
    playAnim('attack');
    slashFx();
    setTimeout(function () {
      if (!B.on || token !== B.token) return;
      var crit = Math.random() < p.crit;
      var dmg = Math.round(p.atk * rnd(0.86, 1.14) * (crit ? 1.9 : 1));
      var before = B.hp;
      B.hp = Math.max(0, B.hp - dmg);
      hitMonster(dmg, crit);
      updateBattleHud();
      log((crit ? '💥 회심의 일격! ' : '') + MONSTERS[B.key].name + '에게 <b>' + dmg + '</b> 피해', crit ? 'crit' : '');
      if (B.hp <= 0) {
        var over = dmg >= before && before === MONSTERS[B.key].hp;
        winBattle(token, over);
        return;
      }
      setTimeout(function () { if (token === B.token) monsterTurn(token); }, 560);
    }, 190);
  }

  function monsterTurn(token) {
    if (!B.on || token !== B.token) return;
    var m = MONSTERS[B.key];
    var p = player();
    lungeMonster();
    setTimeout(function () {
      if (!B.on || token !== B.token) return;
      var dmg = Math.max(1, Math.round((m.atk - p.def) * rnd(0.88, 1.12)));
      B.php = Math.max(0, B.php - dmg);
      shakeCamera(0.05);
      playAnim('hit');
      floatText('-' + dmg, 'heal', heroHeadWorld());
      updateBattleHud();
      log(pick(m.lines) + ' <b>' + dmg + '</b> 피해를 입었다.', 'muted');
      if (B.php <= 0) {
        loseBattle(token);
        return;
      }
      setTimeout(function () { if (token === B.token) playerTurn(token); }, 620);
    }, 300);
  }

  function hitMonster(dmg, crit) {
    if (!B.monster) return;
    floatText(String(dmg), crit ? 'crit' : '');
    flashMonster();
    B.monster.position.x = 1.55 + rnd(-0.06, 0.06);
    setTimeout(function () { if (B.monster) B.monster.position.x = 1.55; }, 120);
    var hp = monsterHeadWorld();
    if (hp) burstFx(hp, crit ? 0xffe6a0 : 0xffc27a);
  }

  function lungeMonster() {
    if (!B.monster) return;
    var g = B.monster;
    var base = g.position.x;
    g.position.x = base - 0.22;
    setTimeout(function () { if (B.monster) B.monster.position.x = base; }, 180);
  }

  function flashMonster() {
    if (!B.monster) return;
    var list = [];
    B.monster.traverse(function (o) {
      if (o.isMesh && o.material && o.material.emissive) {
        list.push([o.material, o.material.emissive.getHex(), o.material.emissiveIntensity]);
        o.material.emissive.setHex(0xffffff);
        o.material.emissiveIntensity = 1;
      }
    });
    setTimeout(function () {
      list.forEach(function (item) {
        item[0].emissive.setHex(item[1]);
        item[0].emissiveIntensity = item[2];
      });
    }, 110);
  }

  function winBattle(token, oneShot) {
    B.token++;
    B.on = false;
    var m = MONSTERS[B.key];
    var key = B.key;
    state.battles += 1;
    state.kills[key] = (state.kills[key] || 0) + 1;
    state.gold += m.gold;

    el.mHpBar.style.width = '0%';
    playAnim('victory');
    var hp = monsterHeadWorld();
    if (hp) burstFx(hp, 0xffd88a);
    burstText(oneShot ? '일격필살!' : m.name + ' 처치!');
    log('🏆 <b>' + m.name + '</b> 처치! +' + m.xp + 'XP · +' + m.gold + '골드', 'win');
    if (oneShot) log('한 방에 쓰러졌다. 지난달의 나였으면 상상도 못 했을 속도다.', 'sys');

    var ups = addXp(m.xp);
    var drops = 0;
    state.kcalBank += 0;
    save();
    updateUI();
    syncTier();

    if (m.name === '고블린' && !state.goblinOneShot && oneShot) {
      state.goblinOneShot = true;
      coachSay('고블린이 한 방에 쓰러졌어! 기억해? 처음엔 몽둥이에 맞고 도망쳤잖아. 이게 네가 쌓은 근력이야.');
    } else {
      coachSay(pick([
        m.name + ' 처치. 이제 다음이 보여? ' + (key === 'dragon' ? '네가 마지막에 도달했어.' : '한 단계만 더 올라가면 돼.'),
        '좋아, ' + m.name + ' 사냥 완료. 이 힘은 어제의 한 세트에서 나온 거야.',
        '몸이 좋아지면 게임이 쉬워지는 게 아니라, 네가 강해지는 거야. 계속 가자.'
      ]));
    }

    setTimeout(function () {
      if (B.monster) {
        B.monster.scale.multiplyScalar(0.55);
      }
    }, 450);
    setTimeout(function () { endBattle(); }, 2100);
  }

  function loseBattle(token) {
    B.token++;
    B.on = false;
    shakeCamera(0.09);
    log('💀 쓰러졌다. ' + MONSTERS[B.key].name + '에게 힘이 부족했다.', 'lose');
    coachSay(pick([
      '일단 후퇴. 죽는 게 아니라 아직 준비가 덜 된 거야. 내일 세트 두 개만 더 채우면 달라져.',
      '리퍼는 아직 이르지. 지금은 오크까지가 네 구간이야.',
      '체력이 바닥이야. 물 한 잔 마시고, 내일 다시 보자. 몸은 쉬면서 강해지니까.'
    ]));
    el.phpBar && (el.phpBar.style.width = '0%');
    setTimeout(function () { endBattle(); }, 1900);
  }

  function stopBattle(keepLog) {
    B.token++;
    B.on = false;
    el.battleHud.classList.add('hidden');
    el.playerHud.classList.add('hidden');
    hideMonster();
    if (!keepLog) { /* 로그 유지 */ }
    fitCamera();
    updateUI();
  }

  function endBattle() {
    B.token++;
    B.on = false;
    el.battleHud.classList.add('hidden');
    el.playerHud.classList.add('hidden');
    hideMonster();
    log('모험가의 체력이 온전히 회복되었다.', 'muted');
    fitCamera();
    updateUI();
  }

  /* ---------------------------------------------------------
     15. 목표 핏 미리보기
     --------------------------------------------------------- */
  function setPreview(on) {
    previewOn = !!on;
    el.previewBtn.setAttribute('aria-pressed', previewOn ? 'true' : 'false');
    if (ghostHero) ghostHero.root.visible = previewOn;
    if (previewOn) {
      if (B.on) stopBattle();
      fitCamera();
      playAnim('idle');
      toast('🎯 목표 체형 70.0kg을 나란히 세웠어요');
    } else {
      fitCamera();
    }
    updateTags();
  }

  function syncTier() {
    if (!hero) return;
    var t = tierIndex();
    if (t === heroTier) return;
    heroTier = t;
    hero.setTier(t);
    if (ghostHero) ghostHero.setTier(t);
    toast('✨ 장비 진화: ' + TIERS[t].gear, 'good');
    playAnim('victory');
    setTimeout(function () {
      coachSay('장비가 바뀌었어! ' + TIERS[t].gear + ' — 이제 고블린이 예전처럼 무섭지 않을거야.');
    }, 300);
    updateUI();
  }

  /* ---------------------------------------------------------
     16. 초기화 · 이벤트
     --------------------------------------------------------- */
  function bindUI() {
    el.workoutGrid.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-workout]') : null;
      if (!btn) return;
      doWorkout(btn.getAttribute('data-workout'));
      btn.classList.remove('flash');
      void btn.offsetWidth;
      btn.classList.add('flash');
    });

    el.monsterList.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-monster]') : null;
      if (!btn) return;
      startBattle(btn.getAttribute('data-monster'));
    });

    el.weightRange.addEventListener('input', function () {
      var v = parseFloat(el.weightRange.value);
      if (isNaN(v)) return;
      state.weight = clamp(round1(v), TARGET_W, START_W);
      updateUI();
      syncTier();
      save();
    });

    el.wDown.addEventListener('click', function () { changeWeight(-0.1); });
    el.wUp.addEventListener('click', function () { changeWeight(0.1); });
    el.previewBtn.addEventListener('click', function () { setPreview(!previewOn); });
    el.camReset.addEventListener('click', function () {
      view.yaw = -0.14; view.pitch = 0.1; view.zoom = 1;
      view.userTouched = false;
      view.lastInput = 0;
    });
    el.retreatBtn.addEventListener('click', function () {
      log('모험가가 물러났다.', 'muted');
      stopBattle();
      coachSay('후퇴는 전략이야. 체력 회복하고 다시 오자.');
    });

    el.coachReplies.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-reply]') : null;
      if (!b) return;
      coachReply(b.getAttribute('data-reply'));
    });

    el.helpBtn.addEventListener('click', function () { el.helpDialog.showModal(); });
    el.resetBtn.addEventListener('click', function () { el.resetDialog.showModal(); });
    el.confirmReset.addEventListener('click', function () {
      resetAll();
      el.resetDialog.close();
    });
    document.querySelectorAll('[data-close]').forEach(function (b) {
      b.addEventListener('click', function () {
        var d = b.closest('dialog');
        if (d) d.close();
      });
    });

    window.addEventListener('resize', resize);
    if (window.ResizeObserver) {
      new ResizeObserver(function () { resize(); }).observe(el.stage);
    }
  }

  function resetAll() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* 무시 */ }
    state = defaultState();
    rollDay();
    heroTier = -1;
    if (hero) { hero.setTier(0); heroTier = 0; }
    if (ghostHero) ghostHero.setTier(0);
    setPreview(false);
    stopBattle();
    el.combatLog.innerHTML = '';
    log('새로운 모험이 시작된다. 84.4kg, Lv.1.', 'sys');
    updateUI();
    coachSay('처음으로 돌아왔어. 이번엔 어디까지 갈 수 있을까?');
    toast('모험을 초기화했어요', 'good');
    save();
  }

  /* ---------------------------------------------------------
     17. 3D 입력
     --------------------------------------------------------- */
  function bindStageInput() {
    var canvas = el.scene;
    var pointers = {};
    var lastPinch = 0;
    var dragging = false;
    var lastX = 0, lastY = 0;

    canvas.addEventListener('pointerdown', function (e) {
      canvas.setPointerCapture(e.pointerId);
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(pointers);
      if (ids.length === 1) {
        dragging = true;
        lastX = e.clientX; lastY = e.clientY;
        view.userTouched = true;
      }
      view.lastInput = nowMs() / 1000;
    });

    canvas.addEventListener('pointermove', function (e) {
      if (!pointers[e.pointerId]) return;
      pointers[e.pointerId].x = e.clientX;
      pointers[e.pointerId].y = e.clientY;
      var ids = Object.keys(pointers);
      view.lastInput = nowMs() / 1000;

      if (ids.length >= 2) {
        var a = pointers[ids[0]], b = pointers[ids[1]];
        var dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (lastPinch > 0) {
          view.zoom = clamp(view.zoom * (lastPinch / dist), 0.62, 1.75);
        }
        lastPinch = dist;
        return;
      }
      if (!dragging) return;
      var dx = e.clientX - lastX;
      var dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      view.yaw = clamp(view.yaw - dx * 0.006, -1.0, 1.0);
      view.pitch = clamp(view.pitch + dy * 0.004, -0.12, 0.6);
      view.userTouched = true;
    });

    function release(e) {
      if (pointers[e.pointerId]) delete pointers[e.pointerId];
      if (Object.keys(pointers).length === 0) { dragging = false; lastPinch = 0; }
      view.lastInput = nowMs() / 1000;
    }
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') release(e); });

    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      view.zoom = clamp(view.zoom * (1 + Math.sign(e.deltaY) * 0.08), 0.62, 1.75);
      view.lastInput = nowMs() / 1000;
      view.userTouched = true;
    }, { passive: false });

    canvas.addEventListener('dblclick', function () {
      view.yaw = -0.14; view.pitch = 0.1; view.zoom = 1; view.userTouched = false;
    });
  }

  /* ---------------------------------------------------------
     18. 부팅
     --------------------------------------------------------- */
  async function init3D() {
    var mod = null;
    try {
      mod = await import(TOKEN.bg);
    } catch (e1) {
      try { mod = await import(TOKEN.fallback); } catch (e2) { mod = null; }
    }
    if (!mod) throw new Error('3D 라이브러리를 불러오지 못했습니다. 네트워크 확인 후 새로고침해 주세요.');
    THREE = mod;

    var canvas = el.scene;
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (THREE.ACESFilmicToneMapping) renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;

    view.camTarget = new THREE.Vector3(0.15, 1.0, 0);
    buildStage();
    resize();
    bindStageInput();

    ready = true;
    el.loading.classList.add('done');
    setTimeout(function () { el.loading.style.display = 'none'; }, 600);
    lastT = nowMs() / 1000;
    requestAnimationFrame(loop);

    log('모험가가 도착했다. 체중을 움직여 몸을 확인해 봐.', 'sys');
    toast('3D 모험가 소환 완료');
  }

  function show3DError(err) {
    errors.push(String(err && err.message ? err.message : err));
    el.loading.classList.remove('done');
    el.loading.classList.add('error');
    el.loading.innerHTML = '<div class="err-mark">⚠️</div><p>' +
      '3D 무대를 불러오지 못했어요.<br />네트워크 확인 후 새로고침해 주세요.<br /><small>(' +
      String(err && err.message ? err.message : err) + ')</small></p>';
  }

  function boot() {
    rollDay();
    renderWorkouts();
    updateUI();
    bindUI();
    coachSay(coachGreeting());
    log('Lv.1 · 84.4kg에서 모험이 시작된다.', 'sys');
    save();

    window.__BR = {
      get state() { return state; },
      get ready() { return ready; },
      get errors() { return errors; },
      B: B, view: view,
      startBattle: startBattle, doWorkout: doWorkout, changeWeight: changeWeight,
      setPreview: setPreview, hero: function () { return hero; }
    };

    init3D().catch(function (e) { show3DError(e); });
  }

  window.addEventListener('error', function (ev) {
    if (!ready) show3DError(ev.error || ev.message || '알 수 없는 오류');
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
