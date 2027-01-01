/* QUEST02DAYv6：リハーサルの入口を REHv3・出陣の儀を v66 に（中身は v5 と同じ） */
/* ===== 本番とリハーサルの切り分け（v4／v5：いまの番号を cur にも書く。Rules はこの cur と一致する番号だけ書き込みを許す）=====
   アドレスに ?reh=番号 があるときだけリハーサル。無ければ必ず本番で、下の処理は何もしない。
   リハーサルの記録は tabirunReh/q02/g番号/ の下だけに置く（本番の置き場所には書かない・読まない）。
   やり直すと番号が1つ進む。古い番号の記録は、端末に残っていても使われない（古い番号への書き込みは Rules が断る）。 */
(function(){
'use strict';
var m=/[?&]reh=(\d{1,7})(?:&|#|$)/.exec(location.search+'#'),GEN=m?Number(m[1]):0,ON=GEN>0,ROOT='tabirunReh/q02/',HOME='QUEST02REHv3.html',START='QUEST02STARTv66.html';
var E=window.Q2ENV={on:ON,gen:GEN,frozen:false,home:HOME};
/* 置き場所の付け替え：旅の記録だけ。運営の名簿・会員・設定・台本の原本は本番のものを読むだけ */
var MOVE=/^(tabirun(Gungi|March|Quests|Koin|Day|DayPrivate|DayMission|DayPhoto|DayPhotoMeta|BushoUnlock\w*|BushoRead\w*)|events|eventSecrets|members)(\/|$)/;
E.path=function(p){p=String(p).replace(/^\/+/,'');return ON&&MOVE.test(p)?ROOT+'g'+GEN+'/'+p:p};
E.url=function(u){if(!ON||!u||/[?&]reh=/.test(u))return u;var i=u.indexOf('#'),h=i<0?'':u.slice(i),b=i<0?u:u.slice(0,i);return b+(b.indexOf('?')<0?'?':'&')+'reh='+GEN+h};
var MINE=/(QUEST02[A-Z]*v\d+|TABIRUNPORTALv\d+)\.html/;
/* ---- 端末の中の記録 ---- */
var P0=Storage.prototype,G=P0.getItem,S=P0.setItem,R=P0.removeItem,PRE='REH'+GEN+':',KEEP=/^(REH|firebase|rehPick|tabirun_google|tabirun_participant)/;
var IO=window.IDBFactory&&IDBFactory.prototype.open,ID=window.IDBFactory&&IDBFactory.prototype.deleteDatabase,DBS=['quest02RunRecoveryV1','quest02run_live_integration_pref_v1'];
function rawKeys(s){var a=[];for(var i=0;i<s.length;i++)a.push(s.key(i));return a}
if(ON){
  var k2=function(k){k=String(k);return KEEP.test(k)?k:PRE+k};
  P0.getItem=function(k){return G.call(this,k2(k))};
  P0.setItem=function(k,v){if(E.frozen&&!KEEP.test(String(k)))return;return S.call(this,k2(k),v)};
  P0.removeItem=function(k){return R.call(this,k2(k))};
  P0.clear=function(){var s=this;rawKeys(s).forEach(function(k){if(k.indexOf(PRE)===0)R.call(s,k)})};
  /* 前の番号の残りを片付ける */
  try{[localStorage,sessionStorage].forEach(function(s){rawKeys(s).forEach(function(k){if(/^REH\d+:/.test(k)&&k.indexOf(PRE)!==0)R.call(s,k)})})}catch(e){}
}
if(IO){
  IDBFactory.prototype.open=function(n){if(DBS.indexOf(n)<0)return IO.apply(this,arguments);if(E.frozen)throw new Error('frozen');var a=[].slice.call(arguments);if(ON)a[0]=PRE+n;return IO.apply(this,a)};
  IDBFactory.prototype.deleteDatabase=function(n){return ID.call(this,ON&&DBS.indexOf(n)>=0?PRE+n:n)};
  if(ON)try{for(var g=Math.max(1,GEN-5);g<GEN;g++)DBS.forEach(function(n){ID.call(indexedDB,'REH'+g+':'+n)})}catch(e){}
}
/* この端末の旅の記録を消す。先に保存を止めてから、記録・予備の保存（IndexedDB）の順に消し、終わってから返す。
   本番で使うときは、いまの環境の分だけ（リハーサルの分は PRE が付くので混ざらない） */
E.wipeLocal=function(seen){
  E.frozen=true;window.__q2wipe=true;
  var mine=function(k){return ON?k.indexOf(PRE)===0:/^quest02/i.test(k)&&!/^quest02(Admin|ResetSeen)/.test(k)};
  var sweep=function(){try{[localStorage,sessionStorage].forEach(function(s){rawKeys(s).forEach(function(k){if(mine(k))R.call(s,k)})})}catch(e){}};
  sweep();
  var one=function(n){return new Promise(function(res){var t=setTimeout(function(){res(false)},2500),fin=function(v){clearTimeout(t);res(v)};
    try{var q=IO.call(indexedDB,(ON?PRE:'')+n);q.onsuccess=function(){var d=q.result,ns=[].slice.call(d.objectStoreNames);
        if(!ns.length){d.close();fin(true);return}
        try{var tx=d.transaction(ns,'readwrite');ns.forEach(function(x){tx.objectStore(x).clear()});tx.oncomplete=function(){d.close();fin(true)};tx.onerror=tx.onabort=function(){d.close();fin(false)}}catch(e){d.close();fin(false)}};
      q.onupgradeneeded=function(){try{q.transaction.abort()}catch(e){}};q.onerror=function(ev){try{ev.preventDefault()}catch(e){}fin(true)}}catch(e){fin(true)}})};
  return Promise.all(DBS.map(one)).then(function(r){sweep();if(seen)try{S.call(localStorage,'quest02ResetSeen',String(seen))}catch(e){}return r.every(Boolean)})};
/* ---- Firebase：読み書きの口を包む。本番ではそのまま返す ---- */
E.wrap=function(M){
  if(!ON)return M;if(M.__q2)return M.__q2;
  var W={};Object.keys(M).forEach(function(k){W[k]=M[k]});M=M;
  var pathOf=function(r){try{return decodeURIComponent(new URL(r.toString()).pathname).slice(1)}catch(e){return ''}};
  var ng=function(){return Promise.reject(Object.assign(new Error('rehearsal'),{code:E.frozen?'リハーサルは最初からに変わりました':'リハーサル中は本番のデータを変えられません'}))};
  var can=function(r){return !E.frozen&&pathOf(r).indexOf(ROOT+'g'+GEN+'/')===0};
  W.ref=function(d,p){return p===undefined?M.ref(d):M.ref(d,E.path(p))};
  W.set=function(r,v){return can(r)?M.set(r,v):ng()};
  W.remove=function(r){return can(r)?M.remove(r):ng()};
  W.push=function(r,v){return v===undefined?M.push(r):can(r)?M.push(r,v):ng()};
  W.runTransaction=function(r,f,o){return can(r)?M.runTransaction(r,f,o):ng()};
  W.update=function(r,v){if(E.frozen)return ng();if(r.parent!==null)return can(r)?M.update(r,v):ng();
    var o={},bad=false;Object.keys(v).forEach(function(k){var p=E.path(k);if(p.indexOf(ROOT)!==0)bad=true;o[p]=v[k]});return bad?ng():M.update(r,o)};
  W.get=function(r){var n=0;return (function go(){return M.get(r).catch(function(e){if(++n>3||pathOf(r).indexOf(ROOT)!==0)throw e;return new Promise(function(z){setTimeout(z,900)}).then(go)})})()};
  W.onValue=function(r,cb,er,opt){var off=null,dead=false,n=0,t=0;(function go(){if(dead)return;off=M.onValue(r,cb,function(e){off=null;if(dead)return;if(pathOf(r).indexOf(ROOT)===0&&++n<200)t=setTimeout(go,1500);else if(typeof er==='function')er(e)})})();return function(){dead=true;clearTimeout(t);if(off)off()}};
  W.getDatabase=function(a){var d=M.getDatabase(a);if(!E.db){E.db=d;watch(M,d)}return d};
  try{Object.defineProperty(M,'__q2',{value:W})}catch(e){var cache=W;var ow=E.wrap;E.wrap=function(X){return X===M?cache:ow(X)}}
  return W};
/* 別の端末でやり直されたら、この画面からの保存を止めて、新しい方を開く */
function watch(M,d){var off,seen=false;(function go(){off=M.onValue(M.ref(d,ROOT+'gen'),function(s){var v=Number(s.val()||0);seen=true;tag('リハーサル');if(v===GEN||E.leaving)return;E.leaving=true;
    tag('最初から始めます…');E.wipeLocal().then(function(){var f=location.pathname.split('/').pop();
      if(!v){location.replace(HOME);return}
      if(/QUEST02(RUN|MOVIE)v/.test(f))f=START;location.replace(f+'?reh='+v)})},function(){if(!seen)tag('リハーサル（運営のログイン待ち）');setTimeout(go,2000)})})()}
var tg;function tag(t){if(!document.body){addEventListener('DOMContentLoaded',function(){tag(t)});return}
  if(!tg){tg=document.createElement('div');tg.id='q2EnvTag';tg.setAttribute('role','status');tg.innerHTML='<b></b>';
    var c=document.createElement('style');c.textContent='#q2EnvTag{position:fixed;inset:0;z-index:2147483646;pointer-events:none;border:3px solid #d8362a}#q2EnvTag b{position:absolute;left:0;top:50%;transform:translateY(-50%);writing-mode:vertical-rl;background:#d8362a;color:#fff;font:700 12px/1 sans-serif;letter-spacing:.12em;padding:8px 4px;border-radius:0 6px 6px 0}';document.head.appendChild(c);document.body.appendChild(tg)}
  tg.firstChild.textContent=t}
if(ON){tag('リハーサル');
  addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[href]');if(!a)return;var h=a.getAttribute('href');if(MINE.test(h)&&!/[?&]reh=/.test(h))a.setAttribute('href',E.url(h))},true)}
/* ---- リハーサルを始める・やり直す（運営だけ）。M は包んでいない firebase-database、key は回の置き場所 ----
   mode 'all'＝軍議から　'day'＝出陣の儀から（軍議で決めた内容は残す）。
   番号を進める・新しい中身を入れる・古い番号を消す、を1回の書き込みで行う（途中で止まって半端になることがない） */
E.begin=function(M,db,uid,mode){
  var get=function(p){return M.get(M.ref(db,p)).then(function(x){return x.val()})},clone=function(o){return o==null?null:JSON.parse(JSON.stringify(o))};
  return get(ROOT+'gen').then(function(g){g=Number(g||0);var N=g+1,old=ROOT+'g'+g+'/';
    return Promise.all([mode==='day'&&g?get(old+'tabirunQuests/quest02'):null,mode==='day'&&g?get(old+'tabirunGungi/quest02'):null,mode==='day'&&g?get(old+'tabirunMarch'):null,get('tabirunQuests/quest02')]).then(function(v){
      var q=clone(v[0]||v[3])||{},kai=/^c\d{2}$/.test(q.kai||'')?q.kai:'c01',rk=kai==='c01'?'quest02':'quest02'+kai;
      return Promise.all([v[1]?null:get('tabirunGungi/quest02/'+kai+'/meta'),v[2]?null:get('tabirunMarch/quest02/config'),v[2]||rk==='quest02'?null:get('tabirunMarch/'+rk+'/config')]).then(function(w){
        var gungi=clone(v[1])||{},march=clone(v[2])||{},c=gungi[kai]=gungi[kai]||{};if(!v[1])c.meta=clone(w[0])||{};c.meta=c.meta||{};
        if(!v[2]){if(w[1])march.quest02={config:clone(w[1])};if(w[2])march[rk]={config:clone(w[2])}}
        Object.keys(march).forEach(function(k){if(march[k]&&march[k].config)march[k].config.deadline=0});
        delete q.resetAt;q.live=true;q.deadline=null;c.meta.deadline=0;
        if(mode==='day'){q.stage=7;c.meta.open=false;if(!c.meta.decided){var o=c.meta.options||{};c.meta.decided=Object.keys(o).sort(function(a,b){return (o[a].order||0)-(o[b].order||0)})[0]||''}if(q.notice)q.notice.published=true}
        else{q.stage=0;q.live=false;c.meta.open=false;c.meta.decided='';c.meta.reserve='';if(q.notice)q.notice.published=false;gungi[kai]={meta:c.meta}}
        var day={};day[rk]={ctl:{phase:'wait',forceOpen:true,seq:0,at:0}};
        var seed=JSON.parse(JSON.stringify({by:uid,mode:mode,at:Date.now(),tabirunQuests:{quest02:q},tabirunGungi:{quest02:gungi},tabirunMarch:march,tabirunDay:day,eventSecrets:{'quest02-sengoku-owari':{ownerUid:uid,status:'active',createdAt:Date.now()}}}));
        var up={};up[ROOT+'gen']=N;up[ROOT+'cur']='g'+N;up[ROOT+'g'+N]=seed;if(g)up[ROOT+'g'+g]=null;
        return M.update(M.ref(db),up).then(function(){return Promise.all([get(ROOT+'gen'),get(ROOT+'g'+N+'/mode')])}).then(function(z){if(Number(z[0])!==N||z[1]!==mode)throw new Error('確認できませんでした');return N})})})})};
E.state=function(M,db){return M.get(M.ref(db,ROOT+'gen')).then(function(x){var g=Number(x.val()||0);if(!g)return {gen:0};return M.get(M.ref(db,ROOT+'g'+g+'/mode')).then(function(y){return {gen:g,mode:y.val()}})})};
})();
/* QUEST02DAYv5.js　v5：「いまの段階」の判断と、段階を変える書き込みを、ここ1か所にまとめた（council・move）。下書きの最終告知の日付では、両軍対決の日にしない
   v4：本番とリハーサルを分けた（リハーサルの合図で本番の行き先が変わらない）
  　回（1回目・2回目…）と「両軍対決の日」を決める共通の部品
   出陣の儀（START）・本体（RUN）・運営画面（ADMIN）・完結編（MOVIE）・軍議 が同じ答えを出すために使う。

   ・いまの回：tabirunQuests/quest02/kai（例 "c01"）。無ければ 1回目（c01）。
   ・回ごとの記録の置き場所（key）：1回目は "quest02"（これまでと同じ）、2回目からは "quest02c02" のように回の番号を付ける。
   ・両軍対決の日：軍議で決まった日（tabirunGungi/quest02/{回}/meta/decided）。
     予備日（meta/reserve）も両軍対決の日。ただし、その回の完結編が公開済み（本番が行われた）なら予備日はなし。
   ・それ以外の日は一人で走る（ソロ）。記録の置き場所は "quest02solo"。
*/
(function(){
'use strict';
function key(round){return !round||round==='c01'?'quest02':'quest02'+round}
function ymd(label){var m=String(label||'').match(/(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日/);if(!m)m=String(label||'').match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  return m?m[1]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[3]).slice(-2):null}
function today(ms){var d=new Date(ms||Date.now());
  try{var p=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d),o={};p.forEach(function(x){if(x.type!=='literal')o[x.type]=x.value});return o.year+'-'+o.month+'-'+o.day}
  catch(e){return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)}}
function nextRound(r){var n=Number(String(r||'c01').slice(1))||1;n++;return 'c'+(n<10?'0':'')+n}
/* get(path) → Promise(値 または null) */
function resolve(get,opt){opt=opt||{};
  var safe=function(p){try{return Promise.resolve(get(p)).catch(function(){return null})}catch(e){return Promise.resolve(null)}};
  return safe('tabirunQuests/quest02/kai').then(function(r){
    var round=/^c\d{2}$/.test(r||'')?r:'c01',rk=key(round);
    return Promise.all([safe('tabirunGungi/quest02/'+round+'/meta'),safe('tabirunQuests/quest02/notice'),safe('tabirunDay/'+rk+'/movie/pub')]).then(function(v){
      var meta=v[0]||{},notice=v[1]||{},pub=v[2]===true;
      var lbl=function(id){if(!id)return '';var o=(meta.options||{})[id];return (o&&o.label)||String(id)};
      var told=notice.published===true,dec=ymd(lbl(meta.decided))||(told?ymd(notice.date):null);
      var rsv=null;if(meta.reserve&&meta.reserve!==meta.decided)rsv=ymd(lbl(meta.reserve));if(!rsv&&told)rsv=ymd(notice.reserve);
      if(rsv&&rsv===dec)rsv=null;
      var t=opt.today||today(opt.now),why='solo';
      if(dec&&t===dec)why='decided';else if(rsv&&t===rsv&&!pub)why='reserve';
      /* リハーサル専用の画面（アドレスに ?reh=番号）だけ、日にちに関係なく両軍対決。本番では受付の合図を見ない */
      if(window.Q2ENV&&window.Q2ENV.on)why='rehearsal';
      if(opt.force==='battle')why='test';if(opt.force==='solo')why='solo';
      var battle=why!=='solo';
      return{round:round,roundKey:rk,key:battle?rk:'quest02solo',battle:battle,why:why,decided:dec,reserve:pub?null:rsv,reserveRaw:rsv,published:pub,today:t,
        label:battle?(why==='reserve'?'予備日　両軍対決':why==='rehearsal'?'リハーサル　両軍対決':'両軍対決'):'一人で走る'}})})}
/* ===== いまの段階（本番・リハーサル共通）=====
   0 準備中 1 第一回 受付中 2 第一回 締切 3 出陣の日 決定 4 第二回 受付中 5 第二回 締切 6 最終告知 準備中 7 最終告知 公開中
   ポータル・軍議は、自分で計算せず必ずこの答えを使う。
   live＝参加者に見えているか　open＝第一回の回答を受け付けているか　plan＝第二回の回答を受け付けているか */
function council(q,meta,opt){q=q||{};var m=meta||{},o=opt||{},t=o.now||Date.now(),d1=Number(m.deadline||0),d2=Number(o.deadline2||0),s;
  if(typeof q.stage==='number')s=q.stage;else if(!meta)s=0;else if(m.decided)s=3;else if(m.open===true)s=1;else s=o.answered?2:0;
  s=Math.max(0,Math.min(7,s));if(s===1&&d1>0&&t>=d1)s=2;if(s===4&&d2>0&&t>=d2)s=5;
  var live=q.live===true;return {stage:s,live:live,open:live&&s===1&&m.open===true,plan:live&&s===4,broken:live&&s===1&&m.open!==true}}
/* 段階を変えるときの書き込み。公開・段階・受付・告知を必ず一緒に変え、食い違いを作らない。
   段階0は「まだ始めていない」なので、参加者には見せない */
function move(qid,ck,stage,live,hasNotice){var u={},q='tabirunQuests/'+qid+'/';live=!!live&&stage>0;
  u[q+'stage']=stage;u[q+'live']=live;u['tabirunGungi/'+qid+'/'+ck+'/meta/open']=stage===1;if(hasNotice)u[q+'notice/published']=stage>=7;return u}
window.Q2DAY={council:council,move:move,key:key,ymd:ymd,today:today,nextRound:nextRound,resolve:resolve};

/* ===== 完結編の写真枠（仕様書 11-6）と自動の割り振り =====
   地点の記号：AT 熱田（出陣の儀）・HB 東別院・HK 日置神社・NG 名古屋城・KI 清洲城・IW 岩倉・KO 小牧山城・SP 小牧スポーツ公園前・IN 犬山城
   第一希望（その地の写真）→ 次点（ほかの地点の参加者写真）→ 見本写真 の順で埋める。どの枠も欠けても止まらない。 */
var SLOTS=[
 ['SST0106','熱田　参拝の横顔',['AT']],['SST0107','熱田　出発',['AT']],
 ['SST0111','名古屋城',['NG']],['SST0118','清洲へ向かう一行',['NG','KI']],
 ['P07','庄内川の橋を渡る一行',['KI','NG']],
 ['P11','清洲城　城を背にした一行',['KI']],['P09','清洲城　語り合う二人',['KI']],['P10','清洲城　話を聞く表情',['KI']],
 ['P12','岩倉への道　走る背中',['IW']],['SST0307','走る背中',['IW','KO']],
 ['P18','小牧山　坂の足元',['KO']],['P19','小牧山　眺めと背中',['KO']],['P20','小牧山　軍ごとの集合',['KO']],
 ['P21','力走する足元',['SP','IW']],['P22','並んで走る仲間',['SP','IW']],
 ['P15','仲間を待つ',['SP','KO']],['P16','合流して再出発',['SP','KO']],['SST0310','待って並んで進む',['SP','KO']],
 ['SST0308','補給',['IW','SP']],['SST0309','再出発',['IW','SP']],
 ['SST0311','城が見える',['IN']],['SST0312','対岸の城',['IN']],['SST0313','ゴール',['IN']],
 ['SST0403','称え合い',['IN']],['SST0405','全員集合',['IN']],
 ['SOP05B','オープニングの絵',[]],['SOP05Bx2','オープニングの絵',[]]];
var GPS2CODE={higashibetsuin:'HB',hioki:'HK',nagoya:'NG',kiyosu:'KI',iwakura:'IW',komaki:'KO',komakiSP:'SP',inuyama:'IN'};
function codeOf(m){var c=String(m&&m.slot||'').toUpperCase();if(/^[A-Z]{2}$/.test(c)&&c!=='F')return c;return 'AT'}
/* photos：[{pid,kind,slot,at,...}]（kind 'photo' だけ使う）。fixed：{枠ID:pid}（運営が決めた枠はそのまま）
   返り値：{枠ID:{pid,how:'first'|'next'|'sample'|'fixed'}} */
function autoAssign(photos,fixed){fixed=fixed||{};var used={},out={};
  var all=(photos||[]).filter(function(p){return p&&p.kind==='photo'&&p.pid});
  /* 撮り直した写真は、同じ人・同じ地点の古い写真と入れ替える（新しい方だけ使う） */
  var list=all.filter(function(p){return !all.some(function(q){return q!==p&&q.uid===p.uid&&codeOf(q)===codeOf(p)&&(q.at||0)>(p.at||0)})}).sort(function(a,b){return (a.at||0)-(b.at||0)});
  Object.keys(fixed).forEach(function(id){if(fixed[id]){out[id]={pid:fixed[id],how:'fixed'};used[fixed[id]]=1}});
  var BY=SLOTS.slice().sort(function(a,b){return a[2].length-b[2].length});
  [0,1].forEach(function(rank){BY.forEach(function(S){if(out[S[0]]||!S[2][rank])return;var c=list.filter(function(p){return !used[p.pid]&&codeOf(p)===S[2][rank]});
    if(c.length){out[S[0]]={pid:c[0].pid,how:'first'};used[c[0].pid]=1}})});
  SLOTS.forEach(function(S){if(out[S[0]]||!S[2].length)return;var c=list.filter(function(p){return !used[p.pid]});if(c.length){out[S[0]]={pid:c[0].pid,how:'next'};used[c[0].pid]=1}else out[S[0]]={pid:'',how:'sample'}});
  SLOTS.forEach(function(S){if(!out[S[0]])out[S[0]]={pid:'',how:'sample'}});
  return out}
/* 名前の場面：一人ずつ。その人が写った写真（だれかが撮った face の写真のうち新しいもの）。なければ家紋のカード */
function autoRoll(roster,photos,fixed){fixed=fixed||{};var out={};
  Object.keys(roster||{}).forEach(function(uid){if(fixed[uid]!==undefined){out[uid]={pid:fixed[uid],how:fixed[uid]?'fixed':'kamon'};return}
    var c=(photos||[]).filter(function(p){return p&&p.kind==='face'&&p.target===uid}).sort(function(a,b){return (b.at||0)-(a.at||0)});
    out[uid]=c.length?{pid:c[0].pid,how:'first'}:{pid:'',how:'kamon'}});return out}
window.Q2DAY.SLOTS=SLOTS;window.Q2DAY.GPS2CODE=GPS2CODE;window.Q2DAY.autoAssign=autoAssign;window.Q2DAY.autoRoll=autoRoll;window.Q2DAY.codeOf=codeOf;

})();
