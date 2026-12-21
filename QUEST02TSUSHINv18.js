/* QUEST02TSUSHINv18.js — 武将通信 v18（2026-12-21）
   v18：話の記録を今回の走りにひもづけた（前の走りの記録で、バッジも出ずに話が進む不具合の修正）。
   QUEST02TSUSHINv17.js — 武将通信 v17（2026-12-20）
   v17：読む時間をとる（読み終わるまで次は来ない）。選択肢は質問を読み終わるころに出し、画面を一気に動かさない。
   QUEST02TSUSHINv16.js — 武将通信 v16（2026-12-18）
   v16：読まれるまで次の言葉は届かない（バッジは基本1）。
   QUEST02TSUSHINv15.js — 武将通信 v15（2026-12-18）
   v15：本物のチャットと同じ届き方。届いた言葉だけがバッジに出る（先の数は出ない）。「●●●」がその場で言葉に変わり、画面は書き直さない。
   QUEST02TSUSHINv14.js — 武将通信 v14（2026-12-17）
   v14：話をチェックポイントごとに1場面ずつ届ける（城で章が始まり、間のチェックポイントで続き）。
   QUEST02TSUSHINv13.js — 武将通信 v13（2026-12-17）
   v13：既読の印・1.5秒ごとの到着確認などが来るたびに「…」の待ち時間が打ち切られ、一気に出ていた不具合を直した。
   QUEST02TSUSHINv12.js — 武将通信 v12（2026-12-17）
   v12：リハーサルのリセット後に前の武将の会話が残る不具合を直した。本物のチャットのように「…」を見せてから1つずつ届く。
   QUEST02TSUSHINv11.js — 武将通信 v11（V10台本＋会話の進み方を「きっかけ」に変更。2026-12-17）
   v11：時間では進まない。着陣・回答・休憩（GPSで3分止まる）・出発のときだけ、次の区切りまで届く。
        質問に答える（無言も選べる）まで先へ進まない。次の地点に着いても進まない。犬山のゴールでだけ締める。
   以下は V10 の説明：
   QUEST02TSUSHINv10.js — 武将通信 V10（統合前の独立版）
   V9の画面・QTSUSHIN公開APIを基本維持。V10専用DB・localStorage。
   到着 unlock(cp) / 実際の出発 depart(cp) / 次CP到着 expire(cp) / 犬山到着 arriveGoal() / ゴール演出終了 finish()。
   06はfinish()（または既存のunlock('06')を演出終了後に呼ぶ）で一括解放。回答・既読は完走条件にしない。
   Firebase Rulesと本体の接続は別途必要。旧V9のDBは変更しない。旧台本の自動フォールバックはしない。
*/
(function(){
'use strict';
var CPS=['01','02','03','04','05','06'];
var CPNAME={'01':'熱田神宮','02':'名古屋城','03':'清洲城','04':'岩倉','05':'小牧山城','06':'犬山城・エピローグ'};
var GPS2CP={nagoya:'02',kiyosu:'03',iwakura:'04',komaki:'05',inuyama:'06'};
var SIL={'織田信雄':'NOBUKATSU','徳川家康':'IEYASU','酒井忠次':'TADATSUGU','榊原康政':'YASUMASA','井伊直政':'NAOMASA','羽柴秀吉':'HIDEYOSHI','三好信吉':'NOBUYOSHI','池田恒興':'TSUNEOKI','森長可':'NAGAYOSHI','堀秀政':'HIDEMASA'};
var BNAME={nobukatsu:'織田信雄',ieyasu:'徳川家康',tadatsugu:'酒井忠次',yasumasa:'榊原康政',naomasa:'井伊直政',hideyoshi:'羽柴秀吉',nobuyoshi:'三好信吉',tsuneoki:'池田恒興',nagayoshi:'森長可',hidemasa:'堀秀政'};
var ROLES=['senpo','yugeki','gunshi','tsukaiban','shingari'];
var LK='quest02TsushinV10_';   /* この端末の控え（つながらない時も既読・位置を失わない） */
var S={passed:{},credit:0,unlock:{},routes:{},read:{},pos:{},ready:false,loading:null,listeners:[],answers:{},expired:{},departed:{},rel:{},dirty:{}};
function Q(){return window.Q2||{}}
function esc(t){return String(t==null?'':t).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function lget(k,d){try{var v=JSON.parse(localStorage.getItem(LK+(Q().uid||'')+'_'+k));return v==null?d:v}catch(e){return d}}
function lput(k,v){try{localStorage.setItem(LK+(Q().uid||'')+'_'+k,JSON.stringify(v))}catch(e){}}
function side(army){return army==='hashiba'?'hashiba':army==='rengo'||army==='tokugawa'?'tokugawa':''}
var BKEYS=['hideyoshi','tsuneoki','nagayoshi','nobuyoshi','hidemasa','nobukatsu','ieyasu','tadatsugu','yasumasa','naomasa'];
var BSIDE={hideyoshi:'hashiba',tsuneoki:'hashiba',nagayoshi:'hashiba',nobuyoshi:'hashiba',hidemasa:'hashiba',nobukatsu:'tokugawa',ieyasu:'tokugawa',tadatsugu:'tokugawa',yasumasa:'tokugawa',naomasa:'tokugawa'};
/* 仕える武将（配役で決まったもの）。軍と食い違う・分からない時は配信しない */
function mine(){var m=Q().me||{},b=BKEYS.indexOf(m.bushoId)>=0?m.bushoId:'',sd=side(m.army);if(b&&sd&&BSIDE[b]!==sd)b='';return{side:sd,busho:b}}
function fb(){return Q().fb||null}
function notify(){S.listeners.forEach(function(f){try{f()}catch(e){}})}
function unlocked(){return CPS.filter(function(c){return S.unlock[c]&&S.routes[c]})}
function activeCP(){var u=CPS.filter(function(c){return S.unlock[c]});return u.length?u[u.length-1]:null}
function cur(){var u=unlocked();return u.length?u[u.length-1]:null}
/* ===== v11：会話は「時間」ではなく「きっかけ」で進む =====
   届くのは次の4つのときだけ（1回で、次の区切りまで）：
     ① 地点に着いた（unlock）… 前の章の残りも、止まっている質問の手前まで追いつく
     ② 質問に答えた（submit）… 武将の返事と、続きがすぐ届く
     ③ 途中で休んでいる（rest：本体がGPSで3分以上止まったと判断）
     ④ 地点を出発した（leave：「次の目的地へ」）
   区切り＝質問（そこで止まる）・場面の変わり目（p／scene の手前）。
   質問に答える（「無言」も答えの一つ）まで、その先は届かない。次の地点に着いても進まない。
   犬山のゴールでだけ締める（arriveGoal：01〜05の残りをまとめて表示、答えていない質問は無言の扱い）。
   章は順番に進む（前の章が終わるまで、次の章は始まらない）。 */
function normalize(a){var out=[];a.forEach(function(m){
  out.push(m);
  if(m.q&&Array.isArray(m.q.options)&&m.q.options.length===3){
    var q=m.q, ns=Math.max((q.silentLines||[]).length,...q.options.map(function(o){return (o.lines||[]).length}));
    out.push({id:m.id+'-answer',s:'自分',t:'……',kind:'answer',parent:m.id,q:q,when:m.when});
    out.push({id:m.id+'-reply',s:m.s,t:q.silent||'今は先へ進もう。',kind:'reply',parent:m.id,q:q,when:m.when});
    for(var j=0;j<ns;j++)out.push({id:m.id+'-reply'+(j+2),s:m.s,t:'',kind:'branch',parent:m.id,q:q,slot:j,when:m.when});
  }
});return out}
function answerKey(cp,id){return cp+'_'+id}
/* 答えた記録（index 0〜2＝三択、3＝無言） */
function answered(cp,id){var v=S.answers[answerKey(cp,id)];return !!(v&&Number.isInteger(v.index)&&v.index>=0&&v.index<=3)}
function choice(cp,id){var v=S.answers[answerKey(cp,id)];return v&&Number.isInteger(v.index)&&v.index>=0&&v.index<3?v:null}
function enabled(m){return !m.when||!!choice(m.when.cp,m.when.id)}
function isQ(a,i){var m=a&&a[i];return !!(m&&m.q&&!m.kind&&a[i+1]&&a[i+1].kind==='answer')}
function rel(cp){return Math.min(Number(S.rel[cp])||0,(S.routes[cp]||[]).length)}
function chapterDone(cp){var a=S.routes[cp];return !!a&&(!!S.expired[cp]||rel(cp)>=a.length)}
/* 届いた最後の言葉が、答えていない質問なら止まっている */
function blocked(cp){var a=S.routes[cp],n=rel(cp);if(!a||!n||S.expired[cp])return false;for(var i=n-1;i>=0;i--){var m=a[i];if(m.kind)continue;return isQ(a,i)&&enabled(m)&&!answered(cp,m.id)}return false}
/* from から次の区切りまで */
function nextStop(cp,from){var a=S.routes[cp]||[],i=from,got=0;
  while(i<a.length){var m=a[i];
    if(m.kind){i++;continue}
    if(got&&(m.scene||m.p))return i;
    got++;
    if(isQ(a,i)&&enabled(m)&&!answered(cp,m.id))return i+1;
    i++}
  return a.length}
/* いま進める章：解放された章のうち、まだ終わっていない最初の章（06＝エピローグは別） */
function curCh(){for(var k=0;k<5;k++){var c=CPS[k];if(!S.unlock[c])continue;   /* 途中から参加した人は、走っていない章を飛ばす */
  if(!S.routes[c])return null;if(!chapterDone(c))return c}return null}
function setRel(cp,n){n=Math.min(n,(S.routes[cp]||[]).length);if(n<=rel(cp))return false;S.rel[cp]=n;S.dirty['rel/'+cp]=n;lput('rel',S.rel);lput('dirty',S.dirty);return true}
function release(){var c=curCh();if(!c||blocked(c))return false;var ok=setRel(c,nextStop(c,rel(c)));if(ok){saveChoices();notify();if(isOpen()&&!R.paused)step()}return ok}
/* ===== v14：話はチェックポイントごとに1区切りずつ =====
   ・城（熱田・名古屋城・清洲城・岩倉・小牧山城・犬山城）に着くと、その城の話が始まる
   ・城と城の間のチェックポイントに着くたびに、話の続きを1区切り（1場面）届ける
   ・質問に答えると、その場面の続きはすぐ届く。ただし場面が終わったら、次のチェックポイントまで待つ
   ・次の城までに場面が余るときだけ、休憩・出発でも届く（spare＝次の城までに残っているチェックポイントの数） */
function atScene(cp,i){var a=S.routes[cp]||[];while(i<a.length&&a[i].kind)i++;return i<a.length&&!!(a[i].scene||a[i].p)}
function sectionsLeft(){var c=curCh();if(!c)return 0;var a=S.routes[c],n=0;for(var i=rel(c);i<a.length;i++){if(!a[i].kind&&(a[i].scene||a[i].p))n++}return n}
function useCredit(){var c=curCh();if(!c||S.credit<=0||blocked(c))return false;if(rel(c)>0&&!atScene(c,rel(c)))return false;S.credit--;lput('credit',S.credit);return release()}
function pass(id){if(!S.ready||!id||S.passed[id])return false;S.passed[id]=Date.now();lput('passed',S.passed);S.credit++;lput('credit',S.credit);return useCredit()}
function spareOk(spare){spare=Number(spare);if(!isFinite(spare))spare=0;return sectionsLeft()>spare+Math.max(0,S.credit)}
function rest(spare){if(!S.ready)return false;if(!spareOk(spare))return false;return release()}
function leave(cp,spare){var ok=spareOk(spare)?release():false;var c=cp||activeCP();if(c&&c!=='06')depart(c);return ok}
function delivered(cp){var a=S.routes[cp];if(!a||!S.unlock[cp])return 0;if(cp==='06'||S.expired[cp])return a.length;return rel(cp)}
function canAnswer(cp,i){var a=S.routes[cp]||[],m=a[i];return !!(cp!=='06'&&!S.expired[cp]&&!S.unlock['06']&&isQ(a,i)&&enabled(m)&&i<rel(cp)&&!answered(cp,m.id))}
function rendered(cp,m){
  if(!enabled(m))return Object.assign({},m,{t:''});
  if(m.recall){var r=m.recall,rv=choice(r.cp,r.id),rr=rv?r.variants[rv.index]:r.silent;return Object.assign({},m,rr||{})}
  if(!m.kind)return m;var v=choice(cp,m.parent),o=v&&m.q.options[v.index];
  if(m.kind==='branch'){var line=(o?(o.lines||[]):(m.q.silentLines||[]))[m.slot];return Object.assign({},m,line||{t:''})}
  return Object.assign({},m,{t:m.kind==='answer'?(o?o.text:'（無言）'):(o?o.reply:m.q.silent||'今は先へ進もう。')});
}
/* 回答は1件ずつ「最初の1回だけ」書く（Rulesで上書き禁止）。別の端末で先に答えていたら、そちらを採る */
function saveChoices(){var F=fb(),uid=Q().uid;if(!F||!uid||!Object.keys(S.dirty).length)return;var base='tabirunBushoReadV10/'+uid+'/';
  Object.keys(S.dirty).forEach(function(k){var v=S.dirty[k];if(S.saving&&S.saving[k])return;S.saving=S.saving||{};S.saving[k]=1;
    F.set(base+k,v).then(function(){if(S.dirty[k]===v)delete S.dirty[k];lput('dirty',S.dirty)},function(){
      return F.get(base+k).then(function(sv){if(sv!=null){if(k.indexOf('answers/')===0){S.answers[k.slice(8)]=sv;lput('answers',S.answers);refreshChoices();if(isOpen())draw();notify()}else if(k.indexOf('expired/')===0){S.expired[k.slice(8)]=sv;lput('expired',S.expired)}else if(k.indexOf('departed/')===0){S.departed[k.slice(9)]=sv;lput('departed',S.departed)}else if(k.indexOf('rel/')===0){var c=k.slice(4);S.rel[c]=Math.max(Number(S.rel[c])||0,Number(sv)||0);lput('rel',S.rel)}delete S.dirty[k];lput('dirty',S.dirty)}},function(){})})
    .then(function(){delete S.saving[k]},function(){delete S.saving[k]})})}
function expire(cp){if(CPS.indexOf(cp)<0||!S.unlock[cp]||S.expired[cp])return;S.expired[cp]=Date.now();S.dirty['expired/'+cp]=S.expired[cp];lput('expired',S.expired);lput('dirty',S.dirty);saveChoices();notify();refreshChoices()}
function submit(cp,i,index){var a=S.routes[cp]||[],m=a[i];if(!canAnswer(cp,i)||!Number.isInteger(index)||index<0||index>3)return false;var k=answerKey(cp,m.id),v={index:index,at:Date.now()};S.answers[k]=v;S.dirty['answers/'+k]=v;lput('answers',S.answers);lput('dirty',S.dirty);
  /* 返事（と、その後の追加の言葉）を出し、続きもすぐ届ける */
  var j=i+1;while(j<a.length&&a[j].kind&&a[j].parent===m.id)j++;setRel(cp,j);
  if(!atScene(cp,j))release();useCredit();   /* v14：場面の終わりなら、次のチェックポイントまで待つ */saveChoices();refreshChoices();notify();if(isOpen()&&!R.paused){var ch=document.querySelector('#tsBody .choices[data-cp="'+cp+'"][data-i="'+i+'"]');if(ch)ch.remove();step()}return true}
setInterval(function(){saveChoices();if(S.ready)CPS.filter(function(c){return S.unlock[c]&&!S.routes[c]}).forEach(function(c){loadRoute(c).then(function(){catchUp();notify()})})},10000);
/* 着いたとき：前の章の残りを、止まっている質問の手前まで追いつかせてから、いまの章の最初の区切りまで */
function catchUp(){var guard=0;while(guard++<40){if(!release())break;var c=curCh();if(!c)break;if(blocked(c))break;if(rel(c)>0&&c===activeCP())break}}
/* ---- 読み込み ---- */
function init(){if(S.loading)return S.loading;var F=fb(),uid=Q().uid;if(!F||!uid)return Promise.resolve(false);
  S.read=lget('read',{});S.pos=lget('pos',{});S.unlock=lget('unlock',{});S.answers=lget('answers',{});S.expired=lget('expired',{});S.departed=lget('departed',{});S.rel=lget('rel',{});S.dirty=lget('dirty',{});S.passed=lget('passed',{});S.credit=Number(lget('credit',0))||0;
  S.loading=Promise.all([F.get('tabirunBushoUnlockV10/'+uid).then(function(x){return x||{}},function(){return null}),F.get('tabirunBushoReadV10/'+uid).catch(function(){return {}})]).then(function(v){
    var u=v[0],rd=v[1]||{};
    /* v18：話の記録は「今回の走り」にひもづける。
       前の走り（リハーサルなど）の記録がサーバーに残っていると、届いた・読んだ扱いになって、バッジも出ずに話が進んでいた。
       今回の走りが始まる前の記録は、自分の分だけ消して最初から。消せないときは、サーバーの記録を使わずこのスマホだけで進める */
    var runId=Number(Q().runId)||0;
    if(runId&&Number(lget('runId',0))!==runId){S.read={};S.pos={};S.unlock={};S.answers={};S.expired={};S.departed={};S.rel={};S.dirty={};S.passed={};S.credit=0;S.routes={};
      ['read','pos','unlock','answers','expired','departed','rel','dirty','passed'].forEach(function(k){lput(k,{})});lput('credit',0);lput('runId',runId)}
    if(runId&&u&&Object.keys(u).some(function(c){return u[c]&&Number(u[c].at)&&Number(u[c].at)<runId-5000})){
      u={};rd={};S.localOnly=true;
      return Promise.all([F.set('tabirunBushoUnlockV10/'+uid,null),F.set('tabirunBushoReadV10/'+uid,null)]).then(function(){S.localOnly=false;return [{},{}]},function(e){console.warn('[TSUSHIN v18] 前の走りの記録を消せませんでした（Rules v28 を確認）',e);return [null,{}]})}
    return [u,rd]}).then(function(v){
    var u=v[0],rd=v[1]||{};
    /* v12：リハーサルのリセット・配役の変更に対応。どの章が開いているかは、サーバーの記録だけを正とする。
       サーバーに記録がないのにこのスマホに前の記録が残っていたら（＝リセットされた）、このスマホの記録をすべて捨てる。
       今の武将と違う武将の章も捨てる。サーバーに届かなかった時（圏外など）は、このスマホの記録のまま。 */
    if(u){var mb=mine().busho,stale=Object.keys(S.unlock).some(function(c){return !u[c]||!u[c].busho||u[c].busho!==S.unlock[c].busho});
      Object.keys(u).forEach(function(c){if(mb&&u[c]&&u[c].busho!==mb)delete u[c]});
      if(stale||(mb&&Object.keys(S.unlock).some(function(c){return S.unlock[c]&&S.unlock[c].busho!==mb}))){
        S.read={};S.pos={};S.passed={};S.credit=0;lput('passed',{});lput('credit',0);S.answers={};S.expired={};S.departed={};S.rel={};S.dirty={};S.routes={};
        ['read','pos','answers','expired','departed','rel','dirty'].forEach(function(k){lput(k,k==='dirty'?{}:{})})}
      S.unlock={}}
    else u={};
    Object.keys(rd.answers||{}).forEach(function(k){S.answers[k]=rd.answers[k];delete S.dirty['answers/'+k]});
    Object.keys(rd.expired||{}).forEach(function(k){S.expired[k]=rd.expired[k];delete S.dirty['expired/'+k]});
    Object.keys(rd.departed||{}).forEach(function(k){S.departed[k]=rd.departed[k];delete S.dirty['departed/'+k]});
    Object.keys(rd.rel||{}).forEach(function(k){var v=Math.max(Number(S.rel[k])||0,Number(rd.rel[k])||0);if(v>(Number(rd.rel[k])||0))S.dirty['rel/'+k]=v;else delete S.dirty['rel/'+k];S.rel[k]=v});lput('rel',S.rel);
    lput('departed',S.departed);lput('answers',S.answers);lput('expired',S.expired);lput('dirty',S.dirty);saveChoices();
    Object.keys(u).forEach(function(c){S.unlock[c]=u[c]});
    Object.keys(rd.r||{}).forEach(function(id){S.read[id]=1});
    Object.keys(rd.pos||{}).forEach(function(c){S.pos[c]=Math.max(S.pos[c]||0,Number(rd.pos[c])||0)});
    lput('unlock',S.unlock);lput('read',S.read);lput('pos',S.pos);
    return Promise.all(CPS.filter(function(c){return S.unlock[c]}).map(loadRoute))}).then(function(){S.ready=true;flushRead();notify();return true},function(){S.ready=true;notify();return false});
  return S.loading}
function loadRoute(cp){var u=S.unlock[cp],F=fb();if(!u||!u.busho||!F)return Promise.resolve();if(S.routes[cp])return Promise.resolve();
  var cached=lget('route10_'+cp+'_'+u.busho,null);if(cached)S.routes[cp]=normalize(cached);
  return F.get('tabirunBushoV10/routes/'+u.busho+'/'+cp).then(function(a){if(Array.isArray(a)&&a.length){S.routes[cp]=normalize(a);lput('route10_'+cp+'_'+u.busho,a)}},function(){})}
/* ---- 解放（到達の確定で呼ぶ。開かない・知らせない） ---- */
function unlock(cp){if(!S.ready)return init().then(function(ok){return S.ready?unlock(cp):false});var F=fb(),uid=Q().uid,m=mine();if(!F||!uid||CPS.indexOf(cp)<0)return Promise.resolve(false);
  if(S.unlock[cp])return loadRoute(cp).then(function(){notify();return !!S.routes[cp]});   /* 着いた知らせは1回だけ（2回目からは何もしない） */
  if(!m.side||!m.busho)return Promise.resolve(false);   /* 仕える武将が決まるまで待つ（決まったら次の呼び出しで解放） */
  var rec={busho:m.busho,side:m.side,key:String(Q().key||'quest02'),at:Date.now()};
  S.unlock[cp]=rec;lput('unlock',S.unlock);S.credit=0;lput('credit',0);
  notify();   /* v11：前の章は締めない（答えるまで止まったまま） */
  return F.set('tabirunBushoUnlockV10/'+uid+'/'+cp,rec).catch(function(){
      /* すでに解放済み（別の端末など）：そちらの記録に合わせる */
      return F.get('tabirunBushoUnlockV10/'+uid+'/'+cp).then(function(v){if(v)S.unlock[cp]=v;lput('unlock',S.unlock)},function(){})})
    .then(function(){return loadRoute(cp)}).then(function(){catchUp();notify();return true})}
function depart(cp){if(CPS.indexOf(cp)<0||cp==='06'||S.expired[cp]||S.unlock['06']||S.departed[cp])return Promise.resolve(false);var at=Date.now();
  function record(){if(!S.unlock[cp]||S.expired[cp]||S.departed[cp]||S.unlock['06'])return false;S.departed[cp]=at;S.dirty['departed/'+cp]=at;lput('departed',S.departed);lput('dirty',S.dirty);saveChoices();notify();return true}
  return S.unlock[cp]?Promise.resolve(record()):unlock(cp).then(record);}
function arriveGoal(){CPS.slice(0,5).forEach(function(c){if(S.unlock[c])expire(c)});return true}
function finish(){return init().then(function(){arriveGoal();return unlock('06')})}
/* ---- 未読 ---- */
function unread(){var n=0;if(S.quiet||(isOpen()&&roomVisible()))return 0;unlocked().forEach(function(c){if(S.expired[c]&&c!=='06')return;var d=arrived(c);S.routes[c].forEach(function(m,i){if(i<d&&rendered(c,m).t&&!S.read[m.id])n++})});return n}
function badge(n){return !n?'':n>99?'99+':String(n)}
function lastLine(){var c=cur();if(!c)return'';var a=S.routes[c],d=arrived(c);if(!d){var u=unlocked();if(u.length<2)return'';c=u[u.length-2];a=S.routes[c];d=a.length}for(var i=d-1;i>=0;i--){var m=rendered(c,a[i]);if(m.t)return m.s+'：'+m.t}return ''}
var saveT=null,pend={};
function markRead(id){if(S.read[id])return;S.read[id]=1;try{afterRead(id)}catch(e){}pend[id]=true;lput('read',S.read);clearTimeout(saveT);saveT=setTimeout(flushRead,800);notify()}
function flushRead(){var F=fb(),uid=Q().uid;if(!F||!uid)return;var up={};Object.keys(pend).forEach(function(id){up['r/'+id]=true});
  CPS.forEach(function(c){if(S.pos[c])up['pos/'+c]=S.pos[c]});pend={};if(Object.keys(up).length)F.update('tabirunBushoReadV10/'+uid,up).catch(function(){})}
function setPos(c,n){if((S.pos[c]||0)>=n)return;S.pos[c]=n;lput('pos',S.pos);clearTimeout(saveT);saveT=setTimeout(flushRead,800)}
function allRead(){unlocked().forEach(function(c){var d=delivered(c);S.routes[c].forEach(function(m,i){if(i<d&&!S.read[m.id]){S.read[m.id]=1;pend[m.id]=true}});setPos(c,d)});lput('read',S.read);flushRead();notify();var b=document.getElementById('tsBody');if(b)draw()}
/* ---- 部屋の画面 ---- */
var GEN='data:image/svg+xml;utf8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="#2a1a12"/><circle cx="20" cy="15" r="7" fill="#8a7556"/><path d="M6 40c2-10 8-14 14-14s12 4 14 14z" fill="#8a7556"/></svg>');
function icon(sp){var f=SIL[sp];return '<div class="ic'+(f?' fc':'')+'" style="background-image:url('+(f?'QUEST02FACE'+f+'v1.png':GEN)+')"></div>'}
function css(){if(document.getElementById('tsCss'))return;var st=document.createElement('style');st.id='tsCss';st.textContent=
'#tsRoom{position:fixed;left:0;right:0;top:0;bottom:calc(env(safe-area-inset-bottom) + 64px);z-index:99996;display:none;flex-direction:column;background:#f3ead7;color:#1f1712;font-family:"Hiragino Sans","Noto Sans JP",sans-serif}'+
'#tsRoom.on{display:flex}'+
'#tsRoom .tp{flex:none;height:calc(env(safe-area-inset-top) + 54px);padding:env(safe-area-inset-top) 10px 0;display:flex;align-items:center;justify-content:space-between;background:#15100c;color:#fff}'+
'#tsRoom .tp b{font:800 17px "Noto Serif JP",serif;letter-spacing:.08em}'+
'#tsRoom .tp button{border:1.5px solid rgba(255,255,255,.7);background:none;color:#fff;border-radius:999px;padding:6px 11px;font:700 13px sans-serif;min-width:62px}'+
'#tsRoom .ctl{flex:none;display:flex;gap:6px;justify-content:center;padding:6px 8px;background:#1f1712}'+
'#tsRoom .ctl button{border:1px solid #6b5a45;background:#2a2118;color:#f4e7c8;border-radius:999px;padding:5px 10px;font:700 12px sans-serif}'+
'#tsRoom .bd{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;padding:4px 12px 14px}'+
'#tsRoom .cp{text-align:center;margin:14px 0 4px}#tsRoom .cp span{background:#1f1712;color:#f4e7c8;border-radius:999px;padding:4px 12px;font:800 12px sans-serif;letter-spacing:.05em}'+
'#tsRoom .m{display:flex;gap:8px;margin:9px 0;align-items:flex-start}'+
'#tsRoom .m.typing .t{color:#8a7a62;letter-spacing:.25em;min-width:54px}#tsRoom .m.typing .t span{display:inline-block;animation:tsDot 1.2s infinite}#tsRoom .m.typing .t span:nth-child(2){animation-delay:.2s}#tsRoom .m.typing .t span:nth-child(3){animation-delay:.4s}@keyframes tsDot{0%,60%,100%{opacity:.25}30%{opacity:1}}'+
'#tsRoom .m.in{animation:tsIn .35s ease}@keyframes tsIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}'+
'#tsRoom .ic{width:60px;height:60px;border-radius:50%;background:#2a1a12 center/cover no-repeat;flex:none;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.3)}'+
'#tsRoom .ic.fc{background-size:230%;background-position:50% 55%;background-repeat:no-repeat;background-color:#1a120c;border:0;box-shadow:none}'+
'#tsRoom .n{font:800 12px sans-serif;color:#6b5a45;margin-bottom:2px}'+
'#tsRoom .t{background:#fff;border-radius:4px 14px 14px 14px;padding:9px 12px;font:600 15px/1.65 sans-serif;max-width:min(260px,68vw);box-shadow:0 1px 2px rgba(0,0,0,.12)}'+
'#tsRoom .m.me{justify-content:flex-end}#tsRoom .m.me .t{background:#fff4e6;border:1.5px solid #d9a441;border-radius:14px 4px 14px 14px}#tsRoom .m.me .n{text-align:right}'+
'#tsRoom .choices .sil{background:transparent!important;border-style:dashed!important;color:#6b5a45!important}'+
'#tsRoom .choices{margin:6px 0 14px 68px;display:grid;gap:6px}#tsRoom .choices button{font:700 14px/1.5 sans-serif;text-align:left;color:#302319;background:#fff9e9;border:1px solid #a78b58;border-radius:10px;padding:10px 12px;min-height:44px}#tsRoom .choices[hidden]{display:none}'+
'#tsRoom .ty{display:inline-block;background:#fff;border-radius:14px;padding:5px 14px;font:900 16px sans-serif;color:#a99779;margin:4px 0 0 68px;letter-spacing:.2em}'+
'#tsRoom .nw{position:absolute;left:50%;transform:translateX(-50%);bottom:12px;border:0;background:#b3261e;color:#fff;border-radius:999px;padding:8px 14px;font:800 13px sans-serif;box-shadow:0 3px 10px rgba(0,0,0,.3);display:none}'+
'#tsRoom .wrap{position:relative;flex:1;display:flex;flex-direction:column;min-height:0}'+
'#tsRoom .unr{text-align:center;margin:12px 0 6px;font:800 12px sans-serif;color:#b3261e}#tsRoom .unr:before,#tsRoom .unr:after{content:"";display:inline-block;width:56px;height:1px;background:#b3261e;vertical-align:middle;margin:0 8px}'+
'#tsRoom .pd{text-align:center;margin:12px 0 2px;font:700 11px sans-serif;color:#8a7454;letter-spacing:.04em}'+
'#tsRoom .m.narr{display:block;margin:12px 0;padding:0}#tsRoom .narr .t{max-width:none;background:#fffaf0;border-left:3px solid #9c8058;border-radius:3px;padding:12px 14px;line-height:1.9;font-weight:500}#tsRoom .narr .n{color:#806640;font-size:12px}'+
 '#tsRoom .empty{text-align:center;margin-top:60px;font:700 15px/1.8 sans-serif;color:#6b5a45}';
document.head.appendChild(st)}
var R={el:null,timer:null,paused:false,playing:null,onBack:null,io:null};
function box(){css();var o=document.getElementById('tsRoom');if(!o){o=document.createElement('div');o.id='tsRoom';document.body.appendChild(o)}return o}
function msgHtml(m,anim,cp,i){var v=rendered(cp,m),me=v.s==='自分',nar=!!v.narration;if(!v.t)return '';var h=(v.p?'<div class="pd">'+esc(v.p)+'</div>':'')+'<div class="m'+(anim?' in':'')+(me?' me':'')+(nar?' narr':'')+'" data-id="'+esc(v.id)+'">'+(me||nar?'':icon(v.s))+'<div><div class="n">'+esc(v.s)+'</div><div class="t">'+esc(v.t)+'</div></div></div>';
  if(m.q&&!m.kind&&(S.routes[cp]||[])[i+1]&&S.routes[cp][i+1].kind==='answer')h+='<div class="choices" data-cp="'+cp+'" data-i="'+i+'"'+' hidden'+'>'+'<span style="font-size:12px;color:#6b5a45">答えると、続きが届きます</span>'+m.q.options.map(function(o,j){return '<button type="button" data-index="'+j+'">'+esc(o.text)+'</button>'}).join('')+'<button type="button" class="sil" data-index="3">無言（答えずに進む）</button></div>';return h}
function refreshChoices(){var b=document.getElementById('tsBody');if(!b)return;var now=Date.now();b.querySelectorAll('.choices').forEach(function(e){var k=e.dataset.cp+'/'+e.dataset.i,q=(S.routes[e.dataset.cp]||[])[Number(e.dataset.i)];
  var ready=canAnswer(e.dataset.cp,Number(e.dataset.i))&&q&&S.read[q.id]&&now>=(QR[k]||0);
  if(e.hidden&&ready){e.hidden=false;
    /* 出た時は、質問の文が画面の上に来るところまでしか動かさない（前の文を読み飛ばさない） */
    var qm=e.previousElementSibling;while(qm&&!(qm.classList&&qm.classList.contains('m')))qm=qm.previousElementSibling;
    var maxTop=b.scrollHeight-b.clientHeight,want=qm?Math.min(maxTop,qm.offsetTop-12):maxTop;
    if(want>b.scrollTop){try{b.scrollTo({top:want,behavior:'smooth'})}catch(x){b.scrollTop=want}}}
  else if(!ready&&!e.hidden)e.hidden=true})}
/* v9：部屋が本当に見えている時だけ、言葉を出す・既読にする（ほかの画面が上に重なっている間に進んで、読んでいない言葉が「読んだ扱い」になっていた） */
function roomVisible(){try{if(document.hidden)return false;var b=document.getElementById('tsBody');if(!b)return false;var r=b.getBoundingClientRect();if(r.width<10||r.height<10)return false;
  var pts=[[.5,.3],[.5,.7]];for(var k=0;k<pts.length;k++){var el=document.elementFromPoint(r.left+r.width*pts[k][0],r.top+r.height*pts[k][1]);if(!el||!document.getElementById('tsRoom').contains(el))return false}return true}catch(e){return true}}
function markVisible(){var b=document.getElementById('tsBody');if(!b||!roomVisible())return;var br=b.getBoundingClientRect();
  b.querySelectorAll('.m[data-id]').forEach(function(e){var id=e.getAttribute('data-id');if(S.read[id])return;var r=e.getBoundingClientRect(),h=Math.min(r.bottom,br.bottom)-Math.max(r.top,br.top);if(r.height>0&&h>=Math.min(r.height*.6,br.height*.6))markRead(id)})}
setInterval(function(){if(isOpen())markVisible()},1500);
function watchRead(el){if(typeof IntersectionObserver==='undefined')return;if(!R.io){R.io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting&&e.intersectionRatio>=.6&&roomVisible()){markRead(e.target.getAttribute('data-id'));R.io.unobserve(e.target)}})},{root:document.querySelector('#tsRoom .bd'),threshold:[.6]})}
  el.querySelectorAll('.m[data-id]').forEach(function(m){if(!S.read[m.getAttribute('data-id')])R.io.observe(m)})}
function delay(m,prev){var n=String(m.t).replace(/\s/g,'').length,t=900+n*75;        /* 読む・打つ時間：短い返事は早く、長い言葉はゆっくり */
  if(prev&&prev.s!==m.s)t+=500;if(/^[……。！？、ー]+$|^…/.test(m.t))t-=250;return Math.max(900,Math.min(4800,t))}
function open(o){o=o||{};R.paused=false;R.onBack=o.onBack||null;var x=box();x.classList.add('on');
  x.innerHTML='<div class="tp"><button type="button" id="tsBack">閉じる</button><b>武将通信</b><span style="min-width:62px"></span></div>'+
    '<div class="ctl"><button type="button" id="tsPause">一時停止</button><button type="button" id="tsAll">全部表示</button><button type="button" id="tsAgain">読み直す</button><button type="button" id="tsRead">すべて既読</button></div>'+
    '<div class="wrap"><div class="bd" id="tsBody"></div><button class="nw" id="tsNew" type="button">新しい言葉 ↓</button></div>';
  document.getElementById('tsBack').onclick=function(){close(false)};
  document.getElementById('tsPause').onclick=function(){R.paused=!R.paused;this.textContent=R.paused?'再開':'一時停止';if(!R.paused)step()};
  document.getElementById('tsAll').onclick=function(){showAll()};
  document.getElementById('tsAgain').onclick=function(){replay()};
  document.getElementById('tsRead').onclick=function(){if(confirm('届いている言葉を、すべて既読にします。'))allRead()};
  var b=document.getElementById('tsBody');b.onclick=function(e){var btn=e.target.closest('.choices button');if(!btn)return;var par=btn.parentNode;submit(par.dataset.cp,Number(par.dataset.i),Number(btn.dataset.index))};b.onscroll=function(){if(nearBottom(b))document.getElementById('tsNew').style.display='none'};
  document.getElementById('tsNew').onclick=function(){b.scrollTop=b.scrollHeight;this.style.display='none'};
  R.io=null;init().then(function(){catchUp();draw()})}
function cpHead(cp){return '<div class="cp" data-cp-title="'+cp+'"><span>'+CPNAME[cp]+'</span></div>'}
/* v11：開いた時は、読んだ所までをすぐ出し、まだ読んでいない言葉は1つずつ間をあけて出す（休憩中に読みやすく）。
   「全部表示」で、届いている言葉をすべてすぐ出す */
/* ===== v15：本物のチャットと同じ届き方 =====
   ・言葉は「届いた分（arrived）」だけが存在する。届いていない先の言葉の数は、どこにも出さない（バッジにも出さない）
   ・武将の言葉は「●●●（書いている）」の後に1通ずつ届く。部屋を閉じていても届き、届いた分だけバッジが増える
   ・質問では、答えるまで何も届かない。答えると自分の答えがすぐ出て、武将の返事がなめらかに続く
   ・画面は書き直さない。「●●●」がそのまま言葉に変わり、出た言葉は動かない（ちらつかない） */
function arrived(cp){var d=delivered(cp);return Math.min(Number(S.pos[cp])||0,d)}
/* v17：読む時間をとる。言葉が読まれてから「読み終わるまでの時間」（1文字およそ0.14秒、2.5〜9秒）待って、次の「●●●」を出す。
   質問の選択肢も、質問を読み終わるころに出す（質問と同時に出して画面が一気に動くのを防ぐ） */
function chars(v){return String(v&&v.t||'').replace(/\s/g,'').length}
function readMs(v){return Math.max(2500,Math.min(9000,800+chars(v)*140))}
function typeMs(v,afterMe){if(afterMe)return 1300;return Math.max(1300,Math.min(2600,700+chars(v)*25))}
var T={typing:null,gap:0},QR={};
function findMsg(id){var u=Object.keys(S.routes);for(var k=0;k<u.length;k++){var a=S.routes[u[k]]||[];for(var i=0;i<a.length;i++)if(a[i].id===id)return {cp:u[k],i:i,m:a[i]}}return null}
function afterRead(id){var x=findMsg(id);if(!x)return;var v=rendered(x.cp,x.m);if(!v.t||v.s==='自分')return;var w=Date.now()+readMs(v);
  if(w>T.gap)T.gap=w;if(x.m.q&&!x.m.kind)QR[x.cp+'/'+x.i]=w}
/* 次に届く言葉（章の順。前の章が届き終わるまで次の章は届かない） */
/* v16：本物のチャットと同じく、相手は読まれるのを待ってから次を送る。
   届いた言葉がまだ読まれていなければ、次の言葉は届かない（バッジは基本1のまま） */
function waitingRead(){var u=unlocked();for(var k=0;k<u.length;k++){var c=u[k],a=S.routes[c],p=arrived(c);if(S.expired[c]&&c!=='06')continue;
  for(var i=0;i<p;i++){var m=a[i];if(S.read[m.id])continue;var v=rendered(c,m);if(v.t&&v.s!=='自分')return true}}return false}
function nextArrival(){var u=unlocked();for(var k=0;k<u.length;k++){var c=u[k],d=delivered(c),p=arrived(c);if(p<d)return {cp:c,i:p}}return null}
function tick(){if(!S.ready)return;if(isOpen()&&R.paused)return;var now=Date.now();
  var guard=0;while(guard++<200){var x=nextArrival();if(!x){if(T.typing){T.typing=null;render()}return}
    var c=x.cp,a=S.routes[c],m=a[x.i],v=rendered(c,m);
    /* 締めた章（ゴール後）や出さない言葉は、待たずに通す */
    if(!v.t||(S.expired[c]&&c!=='06')){setPos(c,x.i+1);continue}
    if(v.s==='自分'){setPos(c,x.i+1);T.typing=null;T.gap=now+500;notify();render();return}
    if(!T.typing||T.typing.cp!==c||T.typing.i!==x.i){if(now<T.gap)return;if(waitingRead())return;var prev=x.i?rendered(c,a[x.i-1]):null;
      T.typing={cp:c,i:x.i,until:now+typeMs(v,!!(prev&&prev.s==='自分'))};render();return}
    if(now<T.typing.until)return;
    setPos(c,x.i+1);T.typing=null;T.gap=Math.max(T.gap,now+600);notify();render();return}}
setInterval(function(){tick();if(isOpen())refreshChoices()},200);
/* ---- 部屋の表示（書き直さず、足りない分を下に足すだけ） ---- */
function nearBottom(b){return b.scrollHeight-b.scrollTop-b.clientHeight<120}
function toBottom(b,smooth){try{b.scrollTo({top:b.scrollHeight,behavior:smooth?'smooth':'auto'})}catch(e){b.scrollTop=b.scrollHeight}}
function typingHtml(v){var nar=!!v.narration;return '<div class="m typing" id="tsTyping">'+(nar?'':icon(v.s))+'<div>'+(nar?'':'<div class="n">'+esc(v.s)+'</div>')+'<div class="t"><span>●</span><span>●</span><span>●</span></div></div></div>'}
function render(){var b=document.getElementById('tsBody');if(!b||!isOpen()||!S.ready)return;
  if(R.key!==unlocked().join(',')){draw();return}
  var stay=nearBottom(b),added=false,u=unlocked();
  if(b.querySelector('.empty')){if(u.some(function(c){return arrived(c)>0}))b.innerHTML='';else return}
  var ty=document.getElementById('tsTyping');
  u.forEach(function(c){var a=S.routes[c],p=arrived(c),n=R.shown[c]||0;
    for(var i=n;i<p;i++){var html=msgHtml(a[i],false,c,i);R.shown[c]=i+1;if(!html)continue;
      if(!b.querySelector('[data-cp-title="'+c+'"]'))b.insertAdjacentHTML('beforeend',cpHead(c));
      var tmp=document.createElement('div');tmp.innerHTML=html;
      /* 「●●●」が出ていれば、その場所で言葉に変える（場所が動かない） */
      if(ty&&ty.getAttribute('data-for')===c+'/'+i){var msg=tmp.querySelector('.m');if(msg){ty.replaceWith(msg);ty=null;tmp.querySelectorAll('.pd').forEach(function(e){e.remove()});msg.removeAttribute('id')}
        while(tmp.firstChild)b.appendChild(tmp.firstChild)}
      else{if(ty){b.appendChild(ty)}while(tmp.firstChild)(ty?b.insertBefore(tmp.firstChild,ty):b.appendChild(tmp.firstChild))}
      added=true}});
  /* 書いている印 */
  var want=T.typing&&R.shown[T.typing.cp]===T.typing.i?T.typing:null;
  if(want){var key=want.cp+'/'+want.i;if(!ty||ty.getAttribute('data-for')!==key){if(ty)ty.remove();var a2=S.routes[want.cp],v=rendered(want.cp,a2[want.i]);
      if(!b.querySelector('[data-cp-title="'+want.cp+'"]'))b.insertAdjacentHTML('beforeend',cpHead(want.cp));
      if(v.p)b.insertAdjacentHTML('beforeend','<div class="pd">'+esc(v.p)+'</div>');
      b.insertAdjacentHTML('beforeend',typingHtml(v));ty=document.getElementById('tsTyping');ty.setAttribute('data-for',key);added=true}}
  else if(ty){ty.remove()}
  if(added){watchRead(b);refreshChoices();if(stay)toBottom(b,true);else document.getElementById('tsNew').style.display='block'}}
function step(){render()}
/* 開いた時：届いている言葉はすぐ全部出す（読んでいない所に印）。先の言葉は出さない */
function draw(){var b=document.getElementById('tsBody');if(!b)return;var u=unlocked();R.key=u.join(',');R.shown={};
  if(R.io){R.io.disconnect();R.io=null}
  if(!S.ready){b.innerHTML='<div class="empty">読み込んでいます…</div>';return}
  var any=u.some(function(c){return arrived(c)>0})||!!T.typing;
  if(!any){b.innerHTML='<div class="empty">まだ何も届いていません。<br>地点に着いた時に届きます。</div>';return}
  var h='',mark=false;
  u.forEach(function(c){var a=S.routes[c],p=arrived(c);R.shown[c]=p;if(!p)return;h+=cpHead(c);
    a.slice(0,p).forEach(function(m,i){var x=msgHtml(m,false,c,i);if(x&&!mark&&!S.read[m.id]&&rendered(c,m).t){mark=true;h+='<div class="unr" id="tsUnr">ここから未読</div>'}h+=x})});
  b.innerHTML=h;render();
  var un=document.getElementById('tsUnr');if(un)b.scrollTop=Math.max(0,un.offsetTop-60);else toBottom(b,false);
  watchRead(b)}
function showAll(){unlocked().forEach(function(c){setPos(c,delivered(c))});T.typing=null;notify();draw()}
function replay(){var b=document.getElementById('tsBody');if(!b)return;draw();b.scrollTop=0}
function close(silent){clearTimeout(R.timer);R.timer=null;R.playing=null;if(R.io){try{R.io.disconnect()}catch(e){}R.io=null}var x=document.getElementById('tsRoom');var was=!!(x&&x.classList.contains('on'));if(x){x.classList.remove('on');x.innerHTML=''}flushRead();if(was&&!silent&&R.onBack)R.onBack()}
function isOpen(){var x=document.getElementById('tsRoom');return !!(x&&x.classList.contains('on'))}
/* 地点が変わっても既読を強制しない。到着後に開くと全配信済み分を閲覧できる。 */
S.listeners.push(function(){if(!isOpen()||!S.ready||R.paused)return;var key=unlocked().join(',');if(key!==R.key)draw();else{refreshChoices();render()}});
window.QTSUSHIN={version:'v18',arrived:arrived,quiet:function(v){v=!!v;if(S.quiet!==v){S.quiet=v;notify()}},expire:expire,depart:depart,rest:rest,leave:leave,pass:pass,sectionsLeft:sectionsLeft,current:function(){return curCh()},arriveGoal:arriveGoal,finish:finish,submit:submit,init:init,unlock:unlock,delivered:delivered,unread:unread,badge:badge,lastLine:lastLine,open:open,close:close,isOpen:isOpen,GPS2CP:GPS2CP,CPNAME:CPNAME,
  on:function(f){S.listeners.push(f)},_state:S,markRead:markRead,allRead:allRead};
if(Q().tsTest===true)window.QTSUSHIN._test={normalize:normalize,rendered:rendered,canAnswer:canAnswer,choice:choice,answered:answered,rel:rel,blocked:blocked,curCh:curCh,nextStop:nextStop,catchUp:catchUp};
})();
