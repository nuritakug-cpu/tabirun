/* QUEST02TSUSHINv7.js（V7：仕える武将ごとの台本。役職では分けない）
   ・台本：tabirunBushoV7/routes/{武将}/{CP}（運営画面「C」で入れる）
   ・解放：tabirunBushoUnlockV7/{uid}/{CP} = {busho, side, key, at}（旧V6の記録とは別）
   ・年代の区切り（例：1560年5月・桶狭間）は吹き出しではなく小さな見出しで出す
   QUEST02TSUSHINv6.js（v6：届く・見せる間隔をゆっくりに）
   QUEST02TSUSHINv5.js（v5：顔を60pxに）
   QUEST02TSUSHINv4.js（v4：顔は丸の真ん中に顔が来るように切り抜く・縁取りなし）
   QUEST02TSUSHINv3.js　戦国尾張「武将通信」（第6稿・2ルーム版）
   v3：届き方を変えた。地点が解放されても一度に全部は入らず、時間をかけて一言ずつ「届く」（数がひっそり増える）。
       届く時刻は解放した時刻から決まるので、閉じていても・開き直しても同じ。次の地点が解放されたら前の地点は全部届く。
       顔は肖像画（QUEST02FACE…v1.png）。
   ・参加者チャットとは別の、読むだけの部屋。入力欄なし。
   ・台本はFirebaseに置き、解放した地点・自分の軍・自分の役職の分だけ読める（Rulesで制限）。
     置き場所：tabirunBushoV6/routes/{side}/{role}/{cp}（運営画面で一度だけ入れる）
   ・解放の記録：tabirunBushoUnlock/{uid}/{cp} = {side, role, key, at}（一度書いたら変えない＝重複しない）
   ・既読と再生位置：tabirunBushoRead/{uid}/r/{発言ID}=true（和集合）、pos/{cp}=表示した数
   ・未読＝解放済みの発言のうち、画面に表示されたことのないもの
   ・開いたとき：今のステージ（最後に解放した地点）は一言ずつ、過去の地点は待たずに全部
   必要なもの（本体側）：window.Q2 = {uid, me:{army,roleId}, key, fb:{get,set,update}}
*/
(function(){
'use strict';
var CPS=['01','02','03','04','05','06'];
var CPNAME={'01':'熱田神宮','02':'名古屋城','03':'清洲城','04':'岩倉','05':'小牧山城','06':'犬山城'};
var GPS2CP={nagoya:'02',kiyosu:'03',iwakura:'04',komaki:'05',inuyama:'06'};
var SIL={'織田信雄':'NOBUKATSU','徳川家康':'IEYASU','酒井忠次':'TADATSUGU','榊原康政':'YASUMASA','井伊直政':'NAOMASA','羽柴秀吉':'HIDEYOSHI','三好信吉':'NOBUYOSHI','池田恒興':'TSUNEOKI','森長可':'NAGAYOSHI','堀秀政':'HIDEMASA'};
var BNAME={nobukatsu:'織田信雄',ieyasu:'徳川家康',tadatsugu:'酒井忠次',yasumasa:'榊原康政',naomasa:'井伊直政',hideyoshi:'羽柴秀吉',nobuyoshi:'三好信吉',tsuneoki:'池田恒興',nagayoshi:'森長可',hidemasa:'堀秀政'};
var ROLES=['senpo','yugeki','gunshi','tsukaiban','shingari'];
var LK='quest02TsushinV7_';   /* この端末の控え（つながらない時も既読・位置を失わない） */
var S={unlock:{},routes:{},read:{},pos:{},ready:false,loading:null,listeners:[]};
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
function cur(){var u=unlocked();return u.length?u[u.length-1]:null}
/* ---- 届く（一言ずつ・時間をかけて） ---- */
var PACE=3.4,FIRST=8000,sched={};   /* v6：届く間隔をゆっくりに（熱田の51件でおよそ12分） */
function times(cp){var a=S.routes[cp]||[];if(sched[cp]&&sched[cp].n===a.length)return sched[cp].t;var t=[],acc=FIRST;
  for(var i=0;i<a.length;i++){if(i)acc+=Math.round(delay(a[i],a[i-1])*PACE);t.push(acc)}sched[cp]={n:a.length,t:t};return t}
function startAt(cp){return Number((S.unlock[cp]||{}).at)||0}
function delivered(cp){var a=S.routes[cp];if(!a)return 0;if(cp!==cur())return a.length;var at=startAt(cp);if(!at)return a.length;
  var el=Date.now()-at,t=times(cp),n=0;while(n<t.length&&t[n]<=el)n++;return n}
function nextAt(cp){var t=times(cp),n=delivered(cp);return n<t.length?startAt(cp)+t[n]:null}
setInterval(function(){var c=cur();if(!c)return;var d=delivered(c);if(d!==S.lastD){S.lastD=d;notify()}},1000);
/* ---- 読み込み ---- */
function init(){if(S.loading)return S.loading;var F=fb(),uid=Q().uid;if(!F||!uid)return Promise.resolve(false);
  S.read=lget('read',{});S.pos=lget('pos',{});S.unlock=lget('unlock',{});
  S.loading=Promise.all([F.get('tabirunBushoUnlockV7/'+uid),F.get('tabirunBushoRead/'+uid)]).then(function(v){
    var u=v[0]||{},rd=v[1]||{};
    Object.keys(u).forEach(function(c){S.unlock[c]=u[c]});
    Object.keys(rd.r||{}).forEach(function(id){S.read[id]=1});
    Object.keys(rd.pos||{}).forEach(function(c){S.pos[c]=Math.max(S.pos[c]||0,Number(rd.pos[c])||0)});
    lput('unlock',S.unlock);lput('read',S.read);lput('pos',S.pos);
    return Promise.all(CPS.filter(function(c){return S.unlock[c]}).map(loadRoute))}).then(function(){S.ready=true;flushRead();notify();return true},function(){S.ready=true;notify();return false});
  return S.loading}
function loadRoute(cp){var u=S.unlock[cp],F=fb();if(!u||!u.busho||!F)return Promise.resolve();if(S.routes[cp])return Promise.resolve();
  var cached=lget('route7_'+cp+'_'+u.busho,null);if(cached)S.routes[cp]=cached;
  return F.get('tabirunBushoV7/routes/'+u.busho+'/'+cp).then(function(a){if(a&&a.length){S.routes[cp]=a;lput('route7_'+cp+'_'+u.busho,a)}},function(){})}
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
function unread(){var n=0;unlocked().forEach(function(c){var d=delivered(c);S.routes[c].forEach(function(m,i){if(i<d&&!S.read[m.id])n++})});return n}
function badge(n){return !n?'':n>99?'99+':String(n)}
function lastLine(){var c=cur();if(!c)return'';var a=S.routes[c],d=delivered(c);if(!d){var u=unlocked();if(u.length<2)return'';c=u[u.length-2];a=S.routes[c];d=a.length}var m=a[d-1];return m?m.s+'：'+m.t:''}
var saveT=null,pend={};
function markRead(id){if(S.read[id])return;S.read[id]=1;pend[id]=true;lput('read',S.read);clearTimeout(saveT);saveT=setTimeout(flushRead,800);notify()}
function flushRead(){var F=fb(),uid=Q().uid;if(!F||!uid)return;var up={};Object.keys(pend).forEach(function(id){up['r/'+id]=true});
  CPS.forEach(function(c){if(S.pos[c])up['pos/'+c]=S.pos[c]});pend={};if(Object.keys(up).length)F.update('tabirunBushoRead/'+uid,up).catch(function(){})}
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
'#tsRoom .m.me .t{background:#fff4e6;border:1.5px solid #d9a441}'+
'#tsRoom .ty{display:inline-block;background:#fff;border-radius:14px;padding:5px 14px;font:900 16px sans-serif;color:#a99779;margin:4px 0 0 68px;letter-spacing:.2em}'+
'#tsRoom .nw{position:absolute;left:50%;transform:translateX(-50%);bottom:12px;border:0;background:#b3261e;color:#fff;border-radius:999px;padding:8px 14px;font:800 13px sans-serif;box-shadow:0 3px 10px rgba(0,0,0,.3);display:none}'+
'#tsRoom .wrap{position:relative;flex:1;display:flex;flex-direction:column;min-height:0}'+
'#tsRoom .unr{text-align:center;margin:12px 0 6px;font:800 12px sans-serif;color:#b3261e}#tsRoom .unr:before,#tsRoom .unr:after{content:"";display:inline-block;width:56px;height:1px;background:#b3261e;vertical-align:middle;margin:0 8px}'+
'#tsRoom .pd{text-align:center;margin:12px 0 2px;font:700 11px sans-serif;color:#8a7454;letter-spacing:.04em}'+
'#tsRoom .empty{text-align:center;margin-top:60px;font:700 15px/1.8 sans-serif;color:#6b5a45}';
document.head.appendChild(st)}
var R={el:null,timer:null,paused:false,playing:null,onBack:null,io:null};
function box(){css();var o=document.getElementById('tsRoom');if(!o){o=document.createElement('div');o.id='tsRoom';document.body.appendChild(o)}return o}
function msgHtml(m,anim){return (m.p?'<div class="pd">'+esc(m.p)+'</div>':'')+'<div class="m'+(anim?' in':'')+'" data-id="'+esc(m.id)+'">'+icon(m.s)+'<div><div class="n">'+esc(m.s)+'</div><div class="t">'+esc(m.t)+'</div></div></div>'}
function nearBottom(b){return b.scrollHeight-b.scrollTop-b.clientHeight<80}
function watchRead(el){if(!R.io){R.io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting&&e.intersectionRatio>=.6){markRead(e.target.getAttribute('data-id'));R.io.unobserve(e.target)}})},{root:document.querySelector('#tsRoom .bd'),threshold:[.6]})}
  el.querySelectorAll('.m[data-id]').forEach(function(m){if(!S.read[m.getAttribute('data-id')])R.io.observe(m)})}
function delay(m,prev){var n=String(m.t).replace(/\s/g,'').length,t=900+n*75;        /* 読む・打つ時間：短い返事は早く、長い言葉はゆっくり */
  if(prev&&prev.s!==m.s)t+=500;if(/^[……。！？、ー]+$|^…/.test(m.t))t-=250;return Math.max(900,Math.min(4800,t))}
function open(o){o=o||{};R.onBack=o.onBack||null;var x=box();x.classList.add('on');
  x.innerHTML='<div class="tp"><button type="button" id="tsBack">← 部屋</button><b>武将通信</b><span style="min-width:62px"></span></div>'+
    '<div class="ctl"><button type="button" id="tsPause">一時停止</button><button type="button" id="tsAll">全部表示</button><button type="button" id="tsAgain">読み直す</button><button type="button" id="tsRead">すべて既読</button></div>'+
    '<div class="wrap"><div class="bd" id="tsBody"></div><button class="nw" id="tsNew" type="button">新しい言葉 ↓</button></div>';
  document.getElementById('tsBack').onclick=function(){close(false)};
  document.getElementById('tsPause').onclick=function(){R.paused=!R.paused;this.textContent=R.paused?'再開':'一時停止';if(!R.paused)step()};
  document.getElementById('tsAll').onclick=function(){showAll()};
  document.getElementById('tsAgain').onclick=function(){replay()};
  document.getElementById('tsRead').onclick=function(){if(confirm('届いている言葉を、すべて既読にします。'))allRead()};
  var b=document.getElementById('tsBody');b.onscroll=function(){if(nearBottom(b))document.getElementById('tsNew').style.display='none'};
  document.getElementById('tsNew').onclick=function(){b.scrollTop=b.scrollHeight;this.style.display='none'};
  R.io=null;init().then(draw)}
function draw(){var b=document.getElementById('tsBody');if(!b)return;var u=unlocked(),c=cur();
  if(!u.length||(u.length===1&&!delivered(u[0]))){b.innerHTML='<div class="empty">まだ何も届いていません。</div>';if(u.length){R.playing=u[0];clearTimeout(R.timer);R.timer=setTimeout(function(){draw()},Math.max(800,(nextAt(u[0])||0)-Date.now()))}return}
  var h='',mark=false;u.forEach(function(cp){var a=S.routes[cp],n=cp===c?Math.min(delivered(cp),S.pos[cp]||0):a.length;
    h+='<div class="cp"><span>'+CPNAME[cp]+'</span></div>'+a.slice(0,n).map(function(m){return msgHtml(m,false)}).join('');
    if(cp===c&&n<delivered(cp)){h+='<div class="unr" id="tsUnr">ここから未読</div>';mark=true}
    if(cp!==c)setPos(cp,a.length)});
  b.innerHTML=h;var um=document.getElementById('tsUnr');if(um)b.scrollTop=Math.max(0,um.offsetTop-b.clientHeight*0.35);else b.scrollTop=b.scrollHeight;watchRead(b);R.playing=c;clearTimeout(R.timer);R.timer=setTimeout(step,600)}
function step(){clearTimeout(R.timer);var b=document.getElementById('tsBody'),x=document.getElementById('tsRoom');if(!b||!x||!x.classList.contains('on')||R.paused)return;
  if(document.hidden){R.timer=setTimeout(step,1000);return}
  var c=R.playing,a=c&&S.routes[c];if(!a)return;var n=S.pos[c]||0,d=c===cur()?delivered(c):a.length;if(n>=a.length){var t0=b.querySelector('.ty');if(t0)t0.remove();return}
  var ty=b.querySelector('.ty');
  if(n>=d){   /* まだ届いていない：次が届く時刻まで待つ（届く少し前から「・・・」） */
    var w=(nextAt(c)||Date.now()+1000)-Date.now();
    if(w>1800){if(ty)ty.remove();R.timer=setTimeout(step,Math.min(w-1700,5000));return}
    if(!ty){b.insertAdjacentHTML('beforeend','<div class="ty">・・・</div>');if(nearBottom(b))b.scrollTop=b.scrollHeight}
    R.timer=setTimeout(step,Math.max(200,w));return}
  if(!ty){b.insertAdjacentHTML('beforeend','<div class="ty">・・・</div>');ty=b.querySelector('.ty');if(nearBottom(b))b.scrollTop=b.scrollHeight;R.timer=setTimeout(step,Math.max(1400,Math.round(delay(a[n],a[n-1])*1.1)));return}
  var stay=nearBottom(b);ty.insertAdjacentHTML('beforebegin',msgHtml(a[n],true));ty.remove();setPos(c,n+1);watchRead(b);
  if(stay){var nm=b.querySelector('.m:last-of-type');try{b.scrollTo({top:b.scrollHeight,behavior:'smooth'})}catch(e){b.scrollTop=b.scrollHeight}}else document.getElementById('tsNew').style.display='block';
  if(n+1<a.length){R.timer=setTimeout(step,10)}}
function showAll(){var c=cur();if(!c)return;setPos(c,delivered(c));draw()}
function replay(){var c=cur(),b=document.getElementById('tsBody');if(!c||!b)return;clearTimeout(R.timer);if((S.pos[c]||0)<delivered(c)){showAll();b=document.getElementById('tsBody')}
  var first=b.querySelector('.m[data-id="'+(S.routes[c][0]||{}).id+'"]');if(!first)return;
  var nodes=[],n=first;while(n){nodes.push(n);n=n.nextElementSibling}nodes.forEach(function(e){if(e.classList.contains('m'))e.style.display='none'});
  var i=0;(function rp(){if(i>=nodes.length){R.timer=setTimeout(step,600);return}var e=nodes[i++];if(!e.classList.contains('m')){rp();return}e.style.display='';e.classList.remove('in');void e.offsetWidth;e.classList.add('in');if(nearBottom(b)||i<3)b.scrollTop=e.offsetTop-40;R.timer=setTimeout(rp,700)})()}
function close(silent){clearTimeout(R.timer);R.timer=null;R.playing=null;if(R.io){try{R.io.disconnect()}catch(e){}R.io=null}var x=document.getElementById('tsRoom');var was=!!(x&&x.classList.contains('on'));if(x){x.classList.remove('on');x.innerHTML=''}flushRead();if(was&&!silent&&R.onBack)R.onBack()}
function isOpen(){var x=document.getElementById('tsRoom');return !!(x&&x.classList.contains('on'))}
/* 部屋を開いている間に次の地点が解放されたら：前の地点は全文を残し、新しい地点の言葉だけを順に出す（勝手に下へ動かさない） */
S.listeners.push(function(){if(!isOpen())return;var c=cur(),b=document.getElementById('tsBody');if(!b||!c||c===R.playing)return;
  if(R.playing){var a0=S.routes[R.playing],shown=b.querySelectorAll('.m').length;setPos(R.playing,a0.length);
    var ty=b.querySelector('.ty');if(ty)ty.remove();
    var have={};b.querySelectorAll('.m[data-id]').forEach(function(e){have[e.getAttribute('data-id')]=1});
    b.insertAdjacentHTML('beforeend',a0.filter(function(m){return !have[m.id]}).map(function(m){return msgHtml(m,false)}).join(''))}
  else{b.innerHTML=''}
  var ou=document.getElementById('tsUnr');if(ou)ou.remove();
  b.insertAdjacentHTML('beforeend','<div class="cp"><span>'+CPNAME[c]+'</span></div><div class="unr" id="tsUnr">ここから未読</div>');R.playing=c;watchRead(b);
  if(!nearBottom(b))document.getElementById('tsNew').style.display='block';clearTimeout(R.timer);R.timer=setTimeout(step,600)});
window.QTSUSHIN={init:init,unlock:unlock,delivered:delivered,unread:unread,badge:badge,lastLine:lastLine,open:open,close:close,isOpen:isOpen,GPS2CP:GPS2CP,CPNAME:CPNAME,
  on:function(f){S.listeners.push(f)},_state:S,markRead:markRead,allRead:allRead};
})();
