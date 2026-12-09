/* QUEST02CHATv1.js　陣中の会話（武将たちの会話）
   出陣の儀（熱田）と本体（各地点）で同じ見た目で流し、下のタブ「会話」で読み返す。
   会話の中身：QUEST02BUSHOCHATv5.json（史実をもとにした創作の会話）
   ・自分の軍の側の場面だけ出す（連合軍→徳川方 tokugawa、羽柴軍→羽柴方 hashiba、共通 common は全員）
   ・着いた地点の分だけ読み返せる（この端末に記録）
*/
(function(){
'use strict';
var URL_DATA='QUEST02BUSHOCHATv5.json',READ='quest02ChatReadV1',OPEN='quest02ChatOpenV1';
var CPNAME={'01':'熱田神宮','02':'名古屋城','03':'清洲城','04':'岩倉','05':'小牧山城','06':'犬山城'};
var GPS2CP={nagoya:'02',kiyosu:'03',iwakura:'04',komaki:'05',inuyama:'06'};
var SIL={'織田信雄':'NOBUKATSU','徳川家康':'IEYASU','酒井忠次':'TADATSUGU','榊原康政':'YASUMASA','井伊直政':'NAOMASA','羽柴秀吉':'HIDEYOSHI','三好信吉':'NOBUYOSHI','池田恒興':'TSUNEOKI','森長可':'NAGAYOSHI','堀秀政':'HIDEMASA'};
var BNAME={nobukatsu:'織田信雄',ieyasu:'徳川家康',tadatsugu:'酒井忠次',yasumasa:'榊原康政',naomasa:'井伊直政',hideyoshi:'羽柴秀吉',nobuyoshi:'三好信吉',tsuneoki:'池田恒興',nagayoshi:'森長可',hidemasa:'堀秀政'};
var data=null,loading=null;
function esc(t){return String(t==null?'':t).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function get(k){try{return JSON.parse(localStorage.getItem(k)||'{}')||{}}catch(e){return{}}}
function put(k,o){try{localStorage.setItem(k,JSON.stringify(o))}catch(e){}}
function load(){if(data)return Promise.resolve(data);if(!loading)loading=fetch(URL_DATA,{cache:'no-cache'}).then(function(r){return r.json()}).then(function(d){data=d;return d});return loading}
function side(army){return army==='hashiba'?'hashiba':'tokugawa'}
function key(c){return c.cp+'-'+c.side+'-'+c.scene}
function scenes(cp,army){if(!data)return[];var s=side(army);return data.chapters.filter(function(c){return c.cp===cp&&(c.side==='common'||c.side===s)})}
function year(c){var m=String(c.historicalPeriod||'').match(/(\d{4})年/);return m?m[1]+'年':''}
function css(){if(document.getElementById('qcCss'))return;var st=document.createElement('style');st.id='qcCss';st.textContent=
'#qcOv{position:fixed;inset:0;z-index:99996;display:none;flex-direction:column;background:#f3ead7;color:#1f1712;font-family:"Hiragino Sans","Noto Sans JP",sans-serif}'+
'#qcOv.on{display:flex}'+
'#qcOv .qcTop{flex:none;height:calc(env(safe-area-inset-top) + 54px);padding:env(safe-area-inset-top) 12px 0;display:flex;align-items:center;justify-content:center;background:#15100c;color:#fff;font:800 16px "Noto Serif JP",serif;letter-spacing:.06em}'+
'#qcOv .qcHd{flex:none;background:#1f1712;color:#f4e7c8;padding:10px 16px 12px}'+
'#qcOv .qcHd .k{font:800 12px sans-serif;color:#ffd47a;letter-spacing:.08em}#qcOv .qcHd b{display:block;font:900 21px "Noto Serif JP",serif;margin-top:2px}#qcOv .qcHd small{font:600 12px sans-serif;color:#cbb58c}'+
'#qcOv .qcBody{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;padding:8px 12px 16px}'+
'#qcOv .m{display:flex;gap:8px;margin:10px 0;align-items:flex-start;animation:qcIn .35s ease}'+
'@keyframes qcIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}'+
'#qcOv .ic{width:42px;height:42px;border-radius:50%;background:#2a1a12 center/cover no-repeat;flex:none;display:grid;place-items:center;color:#f4e7c8;font:900 16px "Noto Serif JP",serif;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.3)}'+
'#qcOv .n{font:800 12px sans-serif;color:#6b5a45;margin-bottom:2px}'+
'#qcOv .t{background:#fff;border-radius:4px 14px 14px 14px;padding:10px 12px;font:600 16px/1.65 sans-serif;max-width:min(290px,72vw);box-shadow:0 1px 2px rgba(0,0,0,.12)}'+
'#qcOv .m.me .t{background:#fff4e6;border:1.5px solid #d9a441}#qcOv .m.me .n{color:#a3201a}'+
'#qcOv .ty{display:inline-block;background:#fff;border-radius:14px;padding:6px 14px;font:900 18px sans-serif;color:#a99779;margin:6px 0 0 50px;letter-spacing:.2em}'+
'#qcOv .qcFoot{flex:none;padding:10px 14px calc(env(safe-area-inset-bottom) + 14px);background:#f3ead7;border-top:1px solid #e3d6bb}'+
'#qcOv .go{display:block;width:100%;border:0;border-radius:10px;background:#b3261e;color:#fff;padding:16px;font:900 18px sans-serif;letter-spacing:.08em;box-shadow:0 4px 0 #6e140f}'+
'#qcOv .go:disabled{background:#a99779;box-shadow:none}'+
'#qcOv .lnk{display:block;margin:10px auto 0;border:0;background:none;font:700 14px sans-serif;color:#6b5a45;text-decoration:underline}'+
'#qcOv .cpx{background:#fff;border:1.5px solid #ddcfb2;border-radius:12px;padding:10px 12px;margin:10px 0}'+
'#qcOv .cpx .h{display:flex;justify-content:space-between;align-items:center;font:900 18px "Noto Serif JP",serif}#qcOv .cpx .h span{font:800 12px sans-serif;color:#a3201a}'+
'#qcOv .sc{display:flex;align-items:center;gap:8px;width:100%;padding:11px 2px;border:0;border-top:1px dashed #d9c9a6;background:none;font:700 16px sans-serif;color:#1f1712;text-align:left}'+
'#qcOv .sc i{font-style:normal;font:800 11px sans-serif;color:#fff;background:#b3261e;border-radius:4px;padding:2px 6px}#qcOv .sc i.new{background:#1f1712}#qcOv .sc small{margin-left:auto;color:#8a7556;font:600 12px sans-serif}'+
'#qcOv .cpx.lock{color:#b9a888}#qcOv .cpx.lock .h span{color:#a3201a}'+
'#qcOv .note{font:600 14px/1.7 sans-serif;color:#5a4a38;margin:8px 2px}'+
'#qcOv .qcBk{border:1.5px solid rgba(255,255,255,.7);background:none;color:#fff;border-radius:999px;padding:6px 12px;font:700 14px sans-serif}'+
'#qcOv .qcDay{text-align:center;margin:14px 0 6px}#qcOv .qcDay span{background:rgba(0,0,0,.12);border-radius:999px;padding:3px 10px;font:700 12px sans-serif;color:#5a4a38}'+
'#qcOv .qcNew{text-align:center;margin:12px 0;font:800 12px sans-serif;color:#b3261e}#qcOv .qcNew:before,#qcOv .qcNew:after{content:"";display:inline-block;width:60px;height:1px;background:#b3261e;vertical-align:middle;margin:0 8px}';
document.head.appendChild(st)}
function ov(){css();var o=document.getElementById('qcOv');if(!o){o=document.createElement('div');o.id='qcOv';document.body.appendChild(o)}return o}
function close(){var o=document.getElementById('qcOv');if(o){o.classList.remove('on');o.classList.remove('play');o.innerHTML=''}}
function icon(sp){var f=SIL[sp];return f?'<div class="ic" style="background-image:url(QUEST02SIL'+f+'v1.png)"></div>':'<div class="ic">'+esc(String(sp).charAt(0))+'</div>'}
/* 場面を順に流す。o={cp, army, bushoId, title, doneLabel, onDone, onLater, from(場面の何番目から)} */
var run=0;
function play(o){var my=run=Date.now();return load().then(function(){var list=scenes(o.cp,o.army);if(!list.length){o.onDone&&o.onDone();return}
  var opened=get(OPEN);opened[o.cp]=1;put(OPEN,opened);
  var i=Math.min(o.from||0,list.length-1),me=BNAME[o.bushoId]||'';
  function scene(){if(my!==run)return;var c=list[i],x=ov();x.classList.add('on');x.classList.add('play');
    x.innerHTML='<div class="qcTop">'+esc(o.title||CPNAME[o.cp]||'')+'</div><div class="qcHd"><div class="k">陣中の会話　'+esc(c.historicalPeriod||'')+(list.length>1?'　'+(i+1)+' / '+list.length:'')+'</div><b>'+esc(c.editorTitle||'')+'</b><small>※史実をもとにした創作の会話です</small></div>'+
      '<div class="qcBody" id="qcBody"></div><div class="qcFoot"><button class="go" id="qcGo" type="button" disabled>…</button>'+(o.onLater?'<button class="lnk" id="qcLater" type="button">あとで読む（「会話」から読み返せます）</button>':'')+'</div>';
    var body=document.getElementById('qcBody'),k=0,timer=null,typing=null,fast=false;
    function finish(){var b=document.getElementById('qcGo');if(!b)return;b.disabled=false;b.textContent=i<list.length-1?'次の場面へ（'+(i+2)+' / '+list.length+'）':(o.doneLabel||'閉じる');
      var r=get(READ);r[key(c)]=1;put(READ,r)}
    function add(){if(typing){typing.remove();typing=null}
      var m=c.messages[k],mine=me&&m.speaker===me;
      body.insertAdjacentHTML('beforeend','<div class="m'+(mine?' me':'')+'">'+icon(m.speaker)+'<div><div class="n">'+esc(m.speaker)+(mine?'（あなたの武将）':'')+'</div><div class="t">'+esc(m.text)+'</div></div></div>');
      k++;body.scrollTop=body.scrollHeight;
      if(k>=c.messages.length){finish();return}
      if(fast){add();return}
      typing=document.createElement('div');typing.className='ty';typing.textContent='・・・';body.appendChild(typing);body.scrollTop=body.scrollHeight;
      /* ゆっくり：読み終わるくらいの間を置いて次の言葉（画面を押すと次へ） */
      timer=setTimeout(add,Math.min(6500,2200+String(c.messages[k-1].text).length*110))}
    body.onclick=function(){if(k<c.messages.length){clearTimeout(timer);add()}};
    document.getElementById('qcGo').onclick=function(){if(i<list.length-1){i++;scene()}else{close();o.onDone&&o.onDone()}};
    if(o.onLater)document.getElementById('qcLater').onclick=function(){clearTimeout(timer);run=0;close();o.onLater()};
    setTimeout(add,350)}
  scene()},function(){o.onDone&&o.onDone()})}
/* 読み返し（下のタブ「会話」）：着いた地点の分だけ */
function list(o){o=o||{};return load().then(function(){var x=ov(),opened=get(OPEN),read=get(READ);x.classList.add('on');x.classList.remove('play');
  var h='<div class="qcTop">陣中の会話</div><div class="qcBody" style="padding-top:12px"><div class="note">武将たちの会話です（史実をもとにした創作）。着いた地点の分が読めます。</div>';
  ['01','02','03','04','05','06'].forEach(function(cp){var sc=scenes(cp,o.army);if(!sc.length)return;
    if(!opened[cp]){h+='<div class="cpx lock"><div class="h">'+CPNAME[cp]+'<span>着いたら開く</span></div></div>';return}
    h+='<div class="cpx"><div class="h">'+CPNAME[cp]+'<span>'+sc.length+'場面</span></div>'+sc.map(function(c,i){var r=read[key(c)];
      return '<button class="sc" type="button" data-cp="'+cp+'" data-i="'+i+'"><i class="'+(r?'':'new')+'">'+(r?'読んだ':'新')+'</i>'+esc(c.editorTitle)+'<small>'+esc(year(c))+'</small></button>'}).join('')+'</div>'});
  h+='</div><div class="qcFoot"><button class="go" id="qcBack" type="button" style="background:#1f1712;box-shadow:none">閉じる</button></div>';
  x.innerHTML=h;document.getElementById('qcBack').onclick=function(){close();o.onClose&&o.onClose()};
  x.querySelectorAll('.sc').forEach(function(b){b.onclick=function(){var cp=b.getAttribute('data-cp');
    play({cp:cp,army:o.army,bushoId:o.bushoId,from:Number(b.getAttribute('data-i')),title:CPNAME[cp],doneLabel:'一覧へ戻る',onDone:function(){list(o)}})}})})}
/* ===== 武将の間（CHATの中の、読むだけの部屋） ===== */
function unlock(cp){var o=get(OPEN);if(!o[cp]){o[cp]=1;put(OPEN,o)}}
function opened(army){var o=get(OPEN);if(!data)return[];return data.chapters.filter(function(c){return o[c.cp]&&(c.side==='common'||c.side===side(army))})}
function unreadCount(army){var r=get(READ),n=0;opened(army).forEach(function(c){if(!r[key(c)])n+=c.messages.length});return n}
function lastLine(army){var a=opened(army);if(!a.length)return'';var c=a[a.length-1],m=c.messages[c.messages.length-1];return m.speaker+'：'+m.text}
function room(o){o=o||{};return load().then(function(){var x=ov(),r=get(READ),list=opened(o.army),me=BNAME[o.bushoId]||'',first=-1;x.classList.add('on');x.classList.remove('play');
  var h='<div class="qcTop" style="justify-content:space-between"><button class="qcBk" id="qcBk" type="button">← 部屋</button><span>武将の間</span><span style="width:70px"></span></div><div class="qcBody" id="qcRoomBody">';
  if(!list.length)h+='<div class="note" style="text-align:center;margin-top:40px">まだ何も届いていません。</div>';
  list.forEach(function(c,i){if(first<0&&!r[key(c)]){first=i;h+='<div class="qcNew" id="qcNew">ここから新しい</div>'}
    h+='<div class="qcDay"><span>'+esc(c.historicalPeriod||'')+'</span></div>'+c.messages.map(function(m){var mine=me&&m.speaker===me;
      return '<div class="m'+(mine?' me':'')+'" style="animation:none">'+icon(m.speaker)+'<div><div class="n">'+esc(m.speaker)+'</div><div class="t">'+esc(m.text)+'</div></div></div>'}).join('')});
  h+='<div class="note" style="text-align:center;margin:14px 0 4px;font-size:12px">※史実をもとにした創作の会話です。この部屋には書き込めません。</div></div>';
  x.innerHTML=h;var b=document.getElementById('qcRoomBody'),nw=document.getElementById('qcNew');
  setTimeout(function(){if(nw)b.scrollTop=nw.offsetTop-60;else b.scrollTop=b.scrollHeight},30);
  list.forEach(function(c){r[key(c)]=1});put(READ,r);
  document.getElementById('qcBk').onclick=function(){close();o.onBack&&o.onBack()}})}
function unread(cp,army){if(!data)return true;var r=get(READ);return scenes(cp,army).some(function(c){return !r[key(c)]})}
function has(cp,army){return load().then(function(){return scenes(cp,army).length>0})}
window.QCHAT={load:load,play:play,list:list,unlock:unlock,unreadCount:unreadCount,lastLine:lastLine,room:room,close:close,unread:unread,has:has,scenes:scenes,GPS2CP:GPS2CP,CPNAME:CPNAME,isOpen:function(){var o=document.getElementById('qcOv');return !!(o&&o.classList.contains('on'))},isPlaying:function(){var o=document.getElementById('qcOv');return !!(o&&o.classList.contains('on')&&o.classList.contains('play'))}};
})();
