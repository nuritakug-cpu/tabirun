/* QUEST02ASSIGNv3.js
   旅ラン 戦国尾張（QUEST02）配役の決め方 v3
   2026-12-08 企画者決定：熱田の「歴史5問＋パーソナライズ5問」の答えで、配下（軍・武将）と役職を決める。
   旅ラン本体に組み込む部品。画面は持たない。

   決める順番（一人ずつ、答え終わった時点で確定）
   1. 軍   ：今いる人数が少ないほうの軍。同じ人数なら、答えに合う武将がいるほうの軍。それも同じならくじ。
   2. 武将 ：その軍で配下が一番少ない武将のうち、答えに一番合う武将。同点はくじ。
             家康・秀吉（reserve）は、その軍の5人目から選ばれる。
   3. 役職 ：その武将の配下でまだ使われていない役職のうち、答えに一番合う役職。
             軍師になれるのは「歴史4問以上正解」かつ「パーソナライズで軍師型の点が一番多い（同点含む・0点は除く）」人だけ。
             同点は、その型に最後に入れた問い（第5問→第1問）を優先。それでも決まらなければくじ。
   ・全部飛ばした人：空いている武将と役職からくじ（軍師は除く）。
   ・同じ武将の配下で使える役職が尽きたとき（41人以上）だけ、役職の重複を許す。軍師の資格がない人に軍師は付けない。
   ・決まりや正答数は画面に出さない（この部品は結果だけを返す）。

   使い方
     const result = QUEST02ASSIGN.assign({
       quiz,          // QUEST02ROLEQUIZv13.json の中身
       assigned,      // すでに決まった参加者 [{id, army, bushoId, roleId}, ...]
       history,       // 歴史5問の答え ['B','C',null,'D','B']（飛ばした問いは null）。全部飛ばしたら null
       personal,      // パーソナライズ5問の答え ['A','C','B',null,'E']。全部飛ばしたら null
       random         // 省略可。くじに使う関数（0以上1未満）。省略時は Math.random
     });
     → { army, bushoId, roleId, historyCorrect, gunshiEligible, method }
   確定と保存は呼び出し側で一度だけ行い、再読込や再回答で引き直さないこと。
*/
(function (root) {
  'use strict';

  var VERSION = 'QUEST02ASSIGNv3';

  var ARMIES = ['rengo', 'hashiba'];

  /* 武将と合う型（スプレッドシート「戦国尾張 熱田の配下と役職の決め方 案」で確定） */
  var BUSHO = [
    { id: 'nobukatsu', army: 'rengo',   name: '織田信雄',         types: ['tsukaiban', 'shingari'], reserve: false },
    { id: 'tadatsugu', army: 'rengo',   name: '酒井忠次',         types: ['tsukaiban', 'gunshi'],   reserve: false },
    { id: 'yasumasa',  army: 'rengo',   name: '榊原康政',         types: ['gunshi', 'yugeki'],      reserve: false },
    { id: 'naomasa',   army: 'rengo',   name: '井伊直政',         types: ['senpo', 'shingari'],     reserve: false },
    { id: 'ieyasu',    army: 'rengo',   name: '徳川家康',         types: ['gunshi', 'shingari'],    reserve: true  },
    { id: 'nobuyoshi', army: 'hashiba', name: '三好信吉（秀次）', types: ['senpo', 'yugeki'],       reserve: false },
    { id: 'tsuneoki',  army: 'hashiba', name: '池田恒興',         types: ['shingari', 'tsukaiban'], reserve: false },
    { id: 'nagayoshi', army: 'hashiba', name: '森長可',           types: ['senpo', 'shingari'],     reserve: false },
    { id: 'hidemasa',  army: 'hashiba', name: '堀秀政',           types: ['gunshi', 'tsukaiban'],   reserve: false },
    { id: 'hideyoshi', army: 'hashiba', name: '羽柴秀吉',         types: ['gunshi', 'senpo'],       reserve: true  }
  ];

  var ROLES = ['senpo', 'yugeki', 'gunshi', 'tsukaiban', 'shingari'];
  var NON_GUNSHI = ['senpo', 'yugeki', 'tsukaiban', 'shingari'];
  var RESERVE_FROM = 5;      /* その軍の何人目から家康・秀吉を選べるか */
  var GUNSHI_MIN_CORRECT = 4;

  function pick(list, random) { return list[Math.floor(random() * list.length)]; }

  function shuffle(list, random) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* 歴史5問の正解数 */
  function countHistory(quiz, history) {
    if (!history) return 0;
    var qs = quiz.historyQuiz.questions, n = 0;
    for (var i = 0; i < qs.length; i++) {
      if (history[i] != null && history[i] === qs[i].correctAnswer) n++;
    }
    return n;
  }

  /* パーソナライズ5問から、型ごとの点と「最後に入れた問い」を出す */
  function typeScores(quiz, personal) {
    var score = {}, last = {}, answered = 0;
    ROLES.forEach(function (r) { score[r] = 0; last[r] = -1; });
    if (personal) {
      quiz.questions.forEach(function (q, i) {
        var ans = personal[i];
        if (ans == null) return;
        var opt = q.options.filter(function (o) { return o.id === ans; })[0];
        if (!opt) return;
        answered++;
        Object.keys(opt.score).forEach(function (r) {
          if (score[r] === undefined) return;
          score[r] += opt.score[r]; last[r] = i;
        });
      });
    }
    return { score: score, last: last, answered: answered };
  }

  function bushoFit(b, ts) { return ts.score[b.types[0]] + ts.score[b.types[1]]; }

  function countBy(assigned, key, value) {
    var n = 0;
    for (var i = 0; i < assigned.length; i++) if (assigned[i][key] === value) n++;
    return n;
  }

  /* その軍で今選べる武将（家康・秀吉は軍の5人目から）のうち、配下が一番少ない武将たち */
  function openBusho(army, assigned) {
    var armyCount = countBy(assigned, 'army', army);
    var list = BUSHO.filter(function (b) {
      return b.army === army && (!b.reserve || armyCount + 1 >= RESERVE_FROM);
    });
    var min = Infinity;
    list.forEach(function (b) { min = Math.min(min, countBy(assigned, 'bushoId', b.id)); });
    return list.filter(function (b) { return countBy(assigned, 'bushoId', b.id) === min; });
  }

  function bestFit(list, ts) {
    var best = -1;
    list.forEach(function (b) { best = Math.max(best, bushoFit(b, ts)); });
    return best;
  }

  function assign(opts) {
    var quiz = opts.quiz, assigned = opts.assigned || [], random = opts.random || Math.random;
    var historyCorrect = countHistory(quiz, opts.history);
    var ts = typeScores(quiz, opts.personal);
    var skippedAll = !opts.history && ts.answered === 0;

    /* 軍師の資格 */
    var topOther = Math.max.apply(null, NON_GUNSHI.map(function (r) { return ts.score[r]; }));
    var gunshiEligible = historyCorrect >= GUNSHI_MIN_CORRECT && ts.score.gunshi > 0 && ts.score.gunshi >= topOther;

    /* 1. 軍 */
    var c0 = countBy(assigned, 'army', ARMIES[0]), c1 = countBy(assigned, 'army', ARMIES[1]);
    var army;
    if (c0 !== c1) army = c0 < c1 ? ARMIES[0] : ARMIES[1];
    else if (skippedAll) army = pick(ARMIES, random);
    else {
      var f0 = bestFit(openBusho(ARMIES[0], assigned), ts), f1 = bestFit(openBusho(ARMIES[1], assigned), ts);
      army = f0 === f1 ? pick(ARMIES, random) : (f0 > f1 ? ARMIES[0] : ARMIES[1]);
    }

    /* 2. 武将 */
    var cands = openBusho(army, assigned);
    var busho;
    if (skippedAll) busho = pick(cands, random);
    else {
      var top = bestFit(cands, ts);
      busho = pick(cands.filter(function (b) { return bushoFit(b, ts) === top; }), random);
    }

    /* 3. 役職 */
    var used = {};
    assigned.forEach(function (p) { if (p.bushoId === busho.id) used[p.roleId] = true; });
    var order;
    if (skippedAll) order = shuffle(NON_GUNSHI, random);
    else {
      var tie = shuffle(NON_GUNSHI, random);   /* 0点同士・完全な同点はくじ */
      order = NON_GUNSHI.slice().sort(function (a, b) {
        if (ts.score[b] !== ts.score[a]) return ts.score[b] - ts.score[a];
        if (ts.last[b] !== ts.last[a]) return ts.last[b] - ts.last[a];
        return tie.indexOf(a) - tie.indexOf(b);
      });
    }
    if (gunshiEligible) order.unshift('gunshi');
    var free = order.filter(function (r) { return !used[r]; });
    var roleId = free.length ? free[0] : order[0];

    return {
      version: VERSION,
      army: army,
      bushoId: busho.id,
      roleId: roleId,
      historyCorrect: historyCorrect,     /* 本人と運営だけが見る */
      gunshiEligible: gunshiEligible,     /* 画面には出さない */
      method: skippedAll ? 'lottery' : 'answers'
    };
  }

  var api = { version: VERSION, assign: assign, BUSHO: BUSHO, ROLES: ROLES,
              countHistory: countHistory, typeScores: typeScores };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.QUEST02ASSIGN = api;
})(typeof window !== 'undefined' ? window : this);
