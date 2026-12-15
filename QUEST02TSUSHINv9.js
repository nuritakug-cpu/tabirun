/* QUEST02TSUSHINv9.js — v9：会話は地点を出発してから、次の地点までの間に間をあけて届く。地点にいる間は数字を出さない。
   次の地点に着いたら残りはまとめて表示（数字なし）。開き直した時に途中から始まる不具合を修正。
   v8：台本V8対応（三択の返信）。回答の書き込みは1件ずつ・上書きなし
   台本: tabirunBushoV8/routes/{busho}/{cp} (V7を読取専用フォールバック)
   解放: 既存 tabirunBushoUnlockV7 を維持 / 既読・位置・返答: tabirunBushoReadV8/{uid}
   質問行 q:{options:[{text,reply},...3件],silent,windowMs}; gapMs は直前からの最低間隔。
   歴史の年代表示 p、従来の id,s,t を維持。V8台本公開とRules設定が必要。
   QTSUSHIN.expire(cp) を実際のCP退出確定イベントに接続可能。次CP解放でも締切。
   試作: 複数端末同時回答の厳密な排他は本体のtransaction/Rules実装が必要。
*/
(function(){
'use strict';
var CPS=['01','02','03','04','05','06'];
var CPNAME={'01':'熱田神宮','02':'名古屋城','03':'清洲城','04':'岩倉','05':'小牧山城','06':'犬山城'};
var GPS2CP={nagoya:'02',kiyosu:'03',iwakura:'04',komaki:'05',inuyama:'06'};
var SIL={'織田信雄':'NOBUKATSU','徳川家康':'IEYASU','酒井忠次':'TADATSUGU','榊原康政':'YASUMASA','井伊直政':'NAOMASA','羽柴秀吉':'HIDEYOSHI','三好信吉':'NOBUYOSHI','池田恒興':'TSUNEOKI','森長可':'NAGAYOSHI','堀秀政':'HIDEMASA'};
var BNAME={nobukatsu:'織田信雄',ieyasu:'徳川家康',tadatsugu:'酒井忠次',yasumasa:'榊原康政',naomasa:'井伊直政',hideyoshi:'羽柴秀吉',nobuyoshi:'三好信吉',tsuneoki:'池田恒興',nagayoshi:'森長可',hidemasa:'堀秀政'};
var ROLES=['senpo','yugeki','gunshi','tsukaiban','shingari'];
var LK='quest02TsushinV8_';   /* この端末の控え（つながらない時も既読・位置を失わない） */
var S={unlock:{},routes:{},read:{},pos:{},ready:false,loading:null,listeners:[],answers:{},expired:{},dirty:{}};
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
var PACE=3.4,FIRST=30000,sched={};
/* v9：会話は「その地点を出発した時」から始まり、次の地点までの間に、間をあけて届く。
   LEG_MIN＝その地点から次の地点までの間に会話を流し終える目安（分）。区間の距離をキロ7分で走った時間の約55%。
   犬山（06）はゴールの演出が終わってから、まとめて（間をあけずに）届く。数字を変えれば長さを調整できる */
var LEG_MIN={'01':32,'02':30,'03':35,'04':19,'05':50,'06':0};
function normalize(a){var out=[];a.forEach(function(m){out.push(m);if(m.q&&Array.isArray(m.q.options)&&m.q.options.length===3){
  out.push({id:m.id+'-answer',s:'自分',t:'……',kind:'answer',parent:m.id,q:m.q});
  out.push({id:m.id+'-reply',s:m.s,t:m.q.silent||'今は先へ進もう。',kind:'reply',parent:m.id,q:m.q});
}});return out}
function isBreak(a,i){var m=a[i];return i>0&&(m.kind==='answer'||(!m.kind&&(m.q||m.p||m.scene)))}   /* 間をあける所：場面の変わり目・問いかけの前・答えを待つ間 */
function times(cp){var a=S.routes[cp]||[];if(sched[cp]&&sched[cp].a===a)return sched[cp].t;var g=[],i,nb=0;
  for(i=0;i<a.length;i++){var m=a[i];if(i){if(m.kind==='answer')g.push(Math.max(15000,Number(m.q.windowMs)||60000));else if(m.kind==='reply')g.push(1800);else g.push(Math.max(Number(m.gapMs)||0,Math.round(delay(m,a[i-1])*PACE)))}else g.push(Math.max(FIRST,Number(m.gapMs)||0));if(isBreak(a,i))nb++}
  var base=g.reduce(function(x,y){return x+y},0),extra=Math.max(0,(LEG_MIN[cp]||0)*60000-base),add=nb?Math.floor(extra/nb):0,t=[],acc=0;
  for(i=0;i<a.length;i++){acc+=g[i]+(isBreak(a,i)?add:0);t.push(acc)}sched[cp]={a:a,t:t};return t}
function startAt(cp){return Number((S.unlock[cp]||{}).at)||0}
function answerKey(cp,id){return cp+'_'+id}
function choice(cp,id){return S.answers[answerKey(cp,id)]}
function deadline(cp,i){var a=S.routes[cp]||[],base=startAt(cp)+times(cp)[i+1];var later=CPS.slice(CPS.indexOf(cp)+1).map(function(c){return S.unlock[c]&&Number(S.unlock[c].at)}).filter(Boolean);return Math.min.apply(Math,[base,S.expired[cp]||Infinity].concat(later))}
function canAnswer(cp,i){var a=S.routes[cp]||[],m=a[i];return !!(m&&a[i+1]&&a[i+1].kind==='answer'&&cp===activeCP()&&startAt(cp)&&Date.now()>=startAt(cp)+times(cp)[i]&&Date.now()<deadline(cp,i)&&!choice(cp,m.id))}
function effectiveAt(cp,i){var a=S.routes[cp]||[],m=a[i],at=startAt(cp)+times(cp)[i];if(m&&m.kind){var qi=i-(m.kind==='answer'?1:2),v=choice(cp,m.parent),end=deadline(cp,qi);if(v)return Math.min(at,Math.min(Number(v.at)||end,end)+(m.kind==='reply'?1800:0));return Math.min(at,end+(m.kind==='reply'?1800:0))}return at}
function delivered(cp){var a=S.routes[cp];if(!a)return 0;if(cp!==activeCP()||S.expired[cp])return a.length;   /* 次の地点に着いたら、残りはまとめて表示 */
  if(!startAt(cp))return a.length;var n=0;while(n<a.length&&effectiveAt(cp,n)<=Date.now())n++;return n}
function nextAt(cp){var a=S.routes[cp]||[],n=delivered(cp);return n<a.length?effectiveAt(cp,n):null}
function rendered(cp,m){if(!m.kind)return m;var v=choice(cp,m.parent),a=S.routes[cp]||[],i=a.findIndex(function(x){return x.id===m.parent}),valid=v&&i>=0,o=valid&&m.q.options[v.index];return Object.assign({},m,{t:m.kind==='answer'?(o?o.text:'……'):(o?o.reply:m.q.silent||'今は先へ進もう。')})}
/* 回答は1件ずつ「最初の1回だけ」書く（Rulesで上書き禁止）。別の端末で先に答えていたら、そちらを採る */
function saveChoices(){var F=fb(),uid=Q().uid;if(!F||!uid||!Object.keys(S.dirty).length)return;var base='tabirunBushoReadV8/'+uid+'/';
  Object.keys(S.dirty).forEach(function(k){var v=S.dirty[k];if(S.saving&&S.saving[k])return;S.saving=S.saving||{};S.saving[k]=1;
    F.set(base+k,v).then(function(){if(S.dirty[k]===v)delete S.dirty[k];lput('dirty',S.dirty)},function(){
      return F.get(base+k).then(function(sv){if(sv!=null){if(k.indexOf('answers/')===0){S.answers[k.slice(8)]=sv;lput('answers',S.answers);refreshChoices();notify()}else if(k.indexOf('expired/')===0){S.expired[k.slice(8)]=sv;lput('expired',S.expired)}delete S.dirty[k];lput('dirty',S.dirty)}},function(){})})
    .then(function(){delete S.saving[k]},function(){delete S.saving[k]})})}
function expire(cp){if(CPS.indexOf(cp)<0||!S.unlock[cp]||S.expired[cp])return;S.expired[cp]=Date.now();S.dirty['expired/'+cp]=S.expired[cp];lput('expired',S.expired);lput('dirty',S.dirty);saveChoices();notify();refreshChoices()}
function submit(cp,i,index){var a=S.routes[cp]||[],m=a[i];if(!canAnswer(cp,i)||!Number.isInteger(index)||index<0||index>2)return false;var k=answerKey(cp,m.id),v={index:index,at:Date.now()};S.answers[k]=v;S.dirty['answers/'+k]=v;lput('answers',S.answers);lput('dirty',S.dirty);saveChoices();refreshChoices();notify();if(isOpen()&&!R.paused)step();return true}
setInterval(function(){var c=cur();if(c){var d=delivered(c);if(d!==S.lastD){S.lastD=d;notify()}refreshChoices()}},1000);
setInterval(saveChoices,10000);
/* ---- 読み込み ---- */
function init(){if(S.loading)return S.loading;var F=fb(),uid=Q().uid;if(!F||!uid)return Promise.resolve(false);
  S.read=lget('read',{});S.pos=lget('pos',{});S.unlock=lget('unlock',{});S.answers=lget('answers',{});S.expired=lget('expired',{});S.dirty=lget('dirty',{});
  S.loading=Promise.all([F.get('tabirunBushoUnlockV7/'+uid),F.get('tabirunBushoReadV8/'+uid),F.get('tabirunBushoRead/'+uid).catch(function(){return {}})]).then(function(v){
    var u=v[0]||{},rd=v[1]||{},old=v[2]||{};
    Object.keys(old.r||{}).forEach(function(id){S.read[id]=1});
    Object.keys(rd.answers||{}).forEach(function(k){S.answers[k]=rd.answers[k];delete S.dirty['answers/'+k]});
    Object.keys(rd.expired||{}).forEach(function(k){S.expired[k]=rd.expired[k];delete S.dirty['expired/'+k]});
    lput('answers',S.answers);lput('expired',S.expired);lput('dirty',S.dirty);saveChoices();
    Object.keys(u).forEach(function(c){S.unlock[c]=u[c]});
    Object.keys(rd.r||{}).forEach(function(id){S.read[id]=1});
    Object.keys(rd.pos||{}).forEach(function(c){S.pos[c]=Math.max(S.pos[c]||0,Number(rd.pos[c])||0)});
    lput('unlock',S.unlock);lput('read',S.read);lput('pos',S.pos);
    return Promise.all(CPS.filter(function(c){return S.unlock[c]}).map(loadRoute))}).then(function(){S.ready=true;flushRead();notify();return true},function(){S.ready=true;notify();return false});
  return S.loading}
function loadRoute(cp){var u=S.unlock[cp],F=fb();if(!u||!u.busho||!F)return Promise.resolve();if(S.routes[cp])return Promise.resolve();
  var cached=lget('route8_'+cp+'_'+u.busho,null);if(cached)S.routes[cp]=normalize(cached);
  return F.get('tabirunBushoV8/routes/'+u.busho+'/'+cp).catch(function(){return null}).then(function(a){if(Array.isArray(a)&&a.length)return a;return F.get('tabirunBushoV7/routes/'+u.busho+'/'+cp)}).then(function(a){if(Array.isArray(a)&&a.length){S.routes[cp]=normalize(a);lput('route8_'+cp+'_'+u.busho,a)}},function(){})}
/* 第5稿（v1〜v3）の既読を引き継ぐ：場面単位の記録を発言IDに直す */
function migrate(){if(lget('migrated',0))return;try{var old=JSON.parse(localStorage.getItem('quest02ChatReadV1')||'{}')||{};
  Object.keys(old).forEach(function(k){var p=k.split('-');if(p.length!==3)return;var sd=p[1]==='common'?'C':p[1]==='hashiba'?'H':'T';S.oldScenes=S.oldScenes||[];S.oldScenes.push('BC'+p[0]+'-'+sd+'-'+('0'+p[2]).slice(-2)+'-')})}catch(e){}lput('oldScenes',S.oldScenes||[]);lput('migrated',1)}
function applyOld(){var o=lget('oldScenes',[]);if(!o.length)return;unlocked().forEach(function(c){S.routes[c].forEach(function(m){if(o.some(function(p){return m.id.indexOf(p)===0}))S.read[m.id]=1})})}
/* ---- 解放（到達の確定で呼ぶ。開かない・知らせない） ---- */
function unlock(cp){var F=fb(),uid=Q().uid,m=mine();if(!F||!uid||CPS.indexOf(cp)<0)return Promise.resolve(false);
  if(S.unlock[cp])return loadRoute(cp).then(notify);
  if(!m.side||!m.busho)return Promise.resolve(false);   /* 仕える武将が決まるまで待つ（決まったら次の呼び出しで解放） */
  var rec={busho:m.busho,side:m.side,key:String(Q().key||'quest02'),at:Date.now()};
  S.unlock[cp]=rec;lput('unlock',S.unlock);
  return F.set('tabirunBushoUnlockV7/'+uid+'/'+cp,rec).catch(function(){
      /* すでに解放済み（別の端末など）：そちらの記録に合わせる */
      return F.get('tabirunBushoUnlockV7/'+uid+'/'+cp).then(function(v){if(v)S.unlock[cp]=v;lput('unlock',S.unlock)})})
    .then(function(){return loadRoute(cp)}).then(function(){notify();return true})}
/* ---- 未読 ---- */
function unread(){var n=0;if(S.quiet)return 0;unlocked().forEach(function(c){if(c!==activeCP()||S.expired[c])return;var d=delivered(c);S.routes[c].forEach(function(m,i){if(i<d&&!S.read[m.id])n++})});return n}
function badge(n){return !n?'':n>99?'99+':String(n)}
function lastLine(){var c=cur();if(!c)return'';var a=S.routes[c],d=delivered(c);if(!d){var u=unlocked();if(u.length<2)return'';c=u[u.length-2];a=S.routes[c];d=a.length}var m=a[d-1];return m?rendered(c,m).s+'：'+rendered(c,m).t:''}
var saveT=null,pend={};
function markRead(id){if(S.read[id])return;S.read[id]=1;pend[id]=true;lput('read',S.read);clearTimeout(saveT);saveT=setTimeout(flushRead,800);notify()}
function flushRead(){var F=fb(),uid=Q().uid;if(!F||!uid)return;var up={};Object.keys(pend).forEach(function(id){up['r/'+id]=true});
  CPS.forEach(function(c){if(S.pos[c])up['pos/'+c]=S.pos[c]});pend={};if(Object.keys(up).length)F.update('tabirunBushoReadV8/'+uid,up).catch(function(){})}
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
'#tsRoom .m.in{animation:tsIn .35s ease}@keyframes tsIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}'+
'#tsRoom .ic{width:60px;height:60px;border-radius:50%;background:#2a1a12 center/cover no-repeat;flex:none;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.3)}'+
'#tsRoom .ic.fc{background-size:230%;background-position:50% 55%;background-repeat:no-repeat;background-color:#1a120c;border:0;box-shadow:none}'+
'#tsRoom .n{font:800 12px sans-serif;color:#6b5a45;margin-bottom:2px}'+
'#tsRoom .t{background:#fff;border-radius:4px 14px 14px 14px;padding:9px 12px;font:600 15px/1.65 sans-serif;max-width:min(260px,68vw);box-shadow:0 1px 2px rgba(0,0,0,.12)}'+
'#tsRoom .m.me{justify-content:flex-end}#tsRoom .m.me .t{background:#fff4e6;border:1.5px solid #d9a441;border-radius:14px 4px 14px 14px}#tsRoom .m.me .n{text-align:right}'+
'#tsRoom .choices{margin:6px 0 14px 68px;display:grid;gap:6px}#tsRoom .choices button{font:700 14px/1.5 sans-serif;text-align:left;color:#302319;background:#fff9e9;border:1px solid #a78b58;border-radius:10px;padding:10px 12px;min-height:44px}#tsRoom .choices[hidden]{display:none}'+
'#tsRoom .ty{display:inline-block;background:#fff;border-radius:14px;padding:5px 14px;font:900 16px sans-serif;color:#a99779;margin:4px 0 0 68px;letter-spacing:.2em}'+
'#tsRoom .nw{position:absolute;left:50%;transform:translateX(-50%);bottom:12px;border:0;background:#b3261e;color:#fff;border-radius:999px;padding:8px 14px;font:800 13px sans-serif;box-shadow:0 3px 10px rgba(0,0,0,.3);display:none}'+
'#tsRoom .wrap{position:relative;flex:1;display:flex;flex-direction:column;min-height:0}'+
'#tsRoom .unr{text-align:center;margin:12px 0 6px;font:800 12px sans-serif;color:#b3261e}#tsRoom .unr:before,#tsRoom .unr:after{content:"";display:inline-block;width:56px;height:1px;background:#b3261e;vertical-align:middle;margin:0 8px}'+
'#tsRoom .pd{text-align:center;margin:12px 0 2px;font:700 11px sans-serif;color:#8a7454;letter-spacing:.04em}'+
'#tsRoom .empty{text-align:center;margin-top:60px;font:700 15px/1.8 sans-serif;color:#6b5a45}';
document.head.appendChild(st)}
var R={el:null,timer:null,paused:false,playing:null,onBack:null,io:null};
function box(){css();var o=document.getElementById('tsRoom');if(!o){o=document.createElement('div');o.id='tsRoom';document.body.appendChild(o)}return o}
function msgHtml(m,anim,cp,i){var v=rendered(cp,m),me=v.s==='自分',h=(v.p?'<div class="pd">'+esc(v.p)+'</div>':'')+'<div class="m'+(anim?' in':'')+(me?' me':'')+'" data-id="'+esc(v.id)+'">'+(me?'':icon(v.s))+'<div><div class="n">'+esc(v.s)+'</div><div class="t">'+esc(v.t)+'</div></div></div>';
  if(m.q&&!m.kind&&(S.routes[cp]||[])[i+1]&&S.routes[cp][i+1].kind==='answer')h+='<div class="choices" data-cp="'+cp+'" data-i="'+i+'"'+(canAnswer(cp,i)?'':' hidden')+'>'+m.q.options.map(function(o,j){return '<button type="button" data-index="'+j+'">'+esc(o.text)+'</button>'}).join('')+'</div>';return h}
function refreshChoices(){var b=document.getElementById('tsBody');if(!b)return;b.querySelectorAll('.choices').forEach(function(e){e.hidden=!canAnswer(e.dataset.cp,Number(e.dataset.i))})}
/* v9：部屋が本当に見えている時だけ、言葉を出す・既読にする（ほかの画面が上に重なっている間に進んで、読んでいない言葉が「読んだ扱い」になっていた） */
function roomVisible(){try{if(document.hidden)return false;var b=document.getElementById('tsBody');if(!b)return false;var r=b.getBoundingClientRect();if(r.width<10||r.height<10)return false;
  var pts=[[.5,.3],[.5,.7]];for(var k=0;k<pts.length;k++){var el=document.elementFromPoint(r.left+r.width*pts[k][0],r.top+r.height*pts[k][1]);if(!el||!document.getElementById('tsRoom').contains(el))return false}return true}catch(e){return true}}
function markVisible(){var b=document.getElementById('tsBody');if(!b||!roomVisible())return;var br=b.getBoundingClientRect();
  b.querySelectorAll('.m[data-id]').forEach(function(e){var id=e.getAttribute('data-id');if(S.read[id])return;var r=e.getBoundingClientRect(),h=Math.min(r.bottom,br.bottom)-Math.max(r.top,br.top);if(r.height>0&&h/r.height>=.6)markRead(id)})}
setInterval(function(){if(isOpen())markVisible()},1500);
function nearBottom(b){return b.scrollHeight-b.scrollTop-b.clientHeight<80}
function watchRead(el){if(!R.io){R.io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting&&e.intersectionRatio>=.6&&roomVisible()){markRead(e.target.getAttribute('data-id'));R.io.unobserve(e.target)}})},{root:document.querySelector('#tsRoom .bd'),threshold:[.6]})}
  el.querySelectorAll('.m[data-id]').forEach(function(m){if(!S.read[m.getAttribute('data-id')])R.io.observe(m)})}
function delay(m,prev){var n=String(m.t).replace(/\s/g,'').length,t=900+n*75;        /* 読む・打つ時間：短い返事は早く、長い言葉はゆっくり */
  if(prev&&prev.s!==m.s)t+=500;if(/^[……。！？、ー]+$|^…/.test(m.t))t-=250;return Math.max(900,Math.min(4800,t))}
function open(o){o=o||{};R.paused=false;R.onBack=o.onBack||null;var x=box();x.classList.add('on');
  x.innerHTML='<div class="tp"><button type="button" id="tsBack">← 部屋</button><b>武将通信</b><span style="min-width:62px"></span></div>'+
    '<div class="ctl"><button type="button" id="tsPause">一時停止</button><button type="button" id="tsAll">全部表示</button><button type="button" id="tsAgain">読み直す</button><button type="button" id="tsRead">すべて既読</button></div>'+
    '<div class="wrap"><div class="bd" id="tsBody"></div><button class="nw" id="tsNew" type="button">新しい言葉 ↓</button></div>';
  document.getElementById('tsBack').onclick=function(){close(false)};
  document.getElementById('tsPause').onclick=function(){R.paused=!R.paused;this.textContent=R.paused?'再開':'一時停止';if(!R.paused)step()};
  document.getElementById('tsAll').onclick=function(){showAll()};
  document.getElementById('tsAgain').onclick=function(){replay()};
  document.getElementById('tsRead').onclick=function(){if(confirm('届いている言葉を、すべて既読にします。'))allRead()};
  var b=document.getElementById('tsBody');b.onclick=function(e){var btn=e.target.closest('.choices button');if(!btn)return;var par=btn.parentNode;submit(par.dataset.cp,Number(par.dataset.i),Number(btn.dataset.index))};b.onscroll=function(){if(nearBottom(b))document.getElementById('tsNew').style.display='none'};
  document.getElementById('tsNew').onclick=function(){b.scrollTop=b.scrollHeight;this.style.display='none'};
  R.io=null;init().then(draw)}
function draw(){var b=document.getElementById('tsBody');if(!b)return;var u=unlocked(),c=cur();R.key=u.join(',');
  if(!S.ready){b.innerHTML='<div class="empty">読み込んでいます…</div>';R.playing=null;var again=function(){setTimeout(function(){if(isOpen()&&document.getElementById('tsBody'))draw()},S.ready?0:1000)};init().then(again,again);return}
  if(!u.length||(u.length===1&&!delivered(u[0]))){b.innerHTML='<div class="empty">まだ何も届いていません。</div>';if(u.length){R.playing=u[0];clearTimeout(R.timer);R.timer=setTimeout(function(){draw()},Math.max(800,(nextAt(u[0])||0)-Date.now()))}return}
  var h='',mark=false;u.forEach(function(cp){var a=S.routes[cp],n=cp===c?Math.min(delivered(cp),S.pos[cp]||0):a.length;
    h+='<div class="cp"><span>'+CPNAME[cp]+'</span></div>'+a.slice(0,n).map(function(m,i){return msgHtml(m,false,cp,i)}).join('');
    if(cp===c&&n<delivered(cp)){h+='<div class="unr" id="tsUnr">ここから未読</div>';mark=true}
    if(cp!==c)setPos(cp,a.length)});
  b.innerHTML=h;var um=document.getElementById('tsUnr');if(um)b.scrollTop=Math.max(0,um.offsetTop-b.clientHeight*0.35);else b.scrollTop=b.scrollHeight;watchRead(b);R.playing=c;clearTimeout(R.timer);R.timer=setTimeout(step,600)}
function step(){clearTimeout(R.timer);var b=document.getElementById('tsBody'),x=document.getElementById('tsRoom');if(!b||!x||!x.classList.contains('on')||R.paused)return;
  if(!roomVisible()){R.timer=setTimeout(step,1000);return}
  var c=R.playing,a=c&&S.routes[c];if(!a)return;var n=S.pos[c]||0,d=c===cur()?delivered(c):a.length;if(n>=a.length){var t0=b.querySelector('.ty');if(t0)t0.remove();return}
  var ty=b.querySelector('.ty');
  if(n>=d){   /* まだ届いていない：次が届く時刻まで待つ（届く少し前から「・・・」） */
    var w=(nextAt(c)||Date.now()+1000)-Date.now();
    if(w>1800){if(ty)ty.remove();R.timer=setTimeout(step,Math.min(w-1700,5000));return}
    if(!ty){b.insertAdjacentHTML('beforeend','<div class="ty">・・・</div>');if(nearBottom(b))b.scrollTop=b.scrollHeight}
    R.timer=setTimeout(step,Math.max(200,w));return}
  if(!ty){b.insertAdjacentHTML('beforeend','<div class="ty">・・・</div>');ty=b.querySelector('.ty');if(nearBottom(b))b.scrollTop=b.scrollHeight;R.timer=setTimeout(step,Math.max(1400,Math.round(delay(a[n],a[n-1])*1.1)));return}
  var stay=nearBottom(b);ty.insertAdjacentHTML('beforebegin',msgHtml(a[n],true,c,n));ty.remove();setPos(c,n+1);watchRead(b);
  if(stay){var nm=b.querySelector('.m:last-of-type');try{b.scrollTo({top:b.scrollHeight,behavior:'smooth'})}catch(e){b.scrollTop=b.scrollHeight}}else document.getElementById('tsNew').style.display='block';
  if(n+1<a.length){R.timer=setTimeout(step,10)}}
function showAll(){var c=cur();if(!c)return;setPos(c,delivered(c));draw()}
function replay(){var c=cur(),b=document.getElementById('tsBody');if(!c||!b)return;showAll();var first=b.querySelector('.m[data-id="'+esc((S.routes[c][0]||{}).id)+'"]');if(first)b.scrollTop=Math.max(0,first.offsetTop-40)}
function close(silent){clearTimeout(R.timer);R.timer=null;R.playing=null;if(R.io){try{R.io.disconnect()}catch(e){}R.io=null}var x=document.getElementById('tsRoom');var was=!!(x&&x.classList.contains('on'));if(x){x.classList.remove('on');x.innerHTML=''}flushRead();if(was&&!silent&&R.onBack)R.onBack()}
function isOpen(){var x=document.getElementById('tsRoom');return !!(x&&x.classList.contains('on'))}
/* 部屋を開いている間に次の地点が解放されたら：前の地点は全文を残し、新しい地点の言葉だけを順に出す（勝手に下へ動かさない） */
S.listeners.push(function(){if(!isOpen())return;var c=cur(),b=document.getElementById('tsBody'),key=unlocked().join(',');if(!b||!c||key===R.key)return;
  /* v9：開いた時にまだ読み込み中だった地点が後から届いた時は、最初から描き直す（以前はここで途中の言葉から始まっていた） */
  if(!R.playing||c===R.playing||!S.routes[R.playing]){draw();return}
  R.key=key;if(R.playing){var a0=S.routes[R.playing],shown=b.querySelectorAll('.m').length;setPos(R.playing,a0.length);
    var ty=b.querySelector('.ty');if(ty)ty.remove();
    var have={};b.querySelectorAll('.m[data-id]').forEach(function(e){have[e.getAttribute('data-id')]=1});
    b.insertAdjacentHTML('beforeend',a0.map(function(m,i){return have[m.id]?'':msgHtml(m,false,R.playing,i)}).join(''))}
  else{b.innerHTML=''}
  var ou=document.getElementById('tsUnr');if(ou)ou.remove();
  var an=S.routes[c]||[],nn=Math.min(delivered(c),S.pos[c]||0);
  b.insertAdjacentHTML('beforeend','<div class="cp"><span>'+CPNAME[c]+'</span></div>'+an.slice(0,nn).map(function(m,i){return msgHtml(m,false,c,i)}).join('')+(nn<delivered(c)?'<div class="unr" id="tsUnr">ここから未読</div>':''));R.playing=c;watchRead(b);
  refreshChoices();if(!nearBottom(b))document.getElementById('tsNew').style.display='block';clearTimeout(R.timer);R.timer=setTimeout(step,600)});
window.QTSUSHIN={quiet:function(v){v=!!v;if(S.quiet!==v){S.quiet=v;notify()}},expire:expire,submit:submit,init:init,unlock:unlock,delivered:delivered,unread:unread,badge:badge,lastLine:lastLine,open:open,close:close,isOpen:isOpen,GPS2CP:GPS2CP,CPNAME:CPNAME,
  on:function(f){S.listeners.push(f)},_state:S,markRead:markRead,allRead:allRead};
})();
