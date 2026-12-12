/* 旅ランクエスト 戦国尾張  密命の共通部品  QUEST02MISSIONv5
   2026-12-09 作成。v5：効果音はタップと朱印だけ。文字を大きく濃く、地を平らな明るい和紙に。v4：見た目を戦国尾張（和紙・黒の札・朱）にそろえ、選択肢に壱・弐・参の番号。v3：朱印を濃く、くっきりさせた（iPhoneで薄くぼやけたため）。v2：朱印（朱肉の濃淡・かすれ・紙に染みる質感・重い押印音）を QMISSION.seal で共通化し、完了の印にも使う。
  問題データ（QUEST02MISSIONATv1.json など）を渡すと、形式に合わせて画面を作る。
   後続のチェックポイントでも、データを替えるだけで使える。新しい画像は使わない（図はSVG・CSSで描く）。

   使い方：QMISSION.mount(要素, 問題, {kicker, onFinish(res), onPhoto(file)→Promise, onStart()})
     res = {state:'done'|'skip', ok:true|false|null, ans:'回答の文字列'}
   形式：choice 選択 / slots 札を空欄に置く（並べ替え・分類・系図・相関図） / place 字の配置 / rotate 図形回転
         memory 記憶（missing・position・order） / reaction 反応（gold・red3） / slider / clock / pick 色の駒を選ぶ
         check 現地で見つける / action 秘密行動 / photo 撮影（秘密撮影を含む） */
(function(){
'use strict';
var CSS=`
.qm{position:relative;height:100%;display:flex;flex-direction:column;color:#1c1a17}
.qmHead{flex-shrink:0;text-align:center}
.qmKick{font-size:11px;letter-spacing:.22em;color:#a8382a;font-weight:700}
.qmTitle{margin:4px 0 0;font-family:'Noto Serif JP',serif;font-weight:800;font-size:clamp(21px,calc(var(--u,1vh)*3.4),26px);letter-spacing:.08em}
.qmSay{display:flex;gap:8px;align-items:flex-start;margin-top:4px!important}.qmFace{flex:0 0 auto;width:84px;height:84px;border-radius:50%;background-color:#1a120c;background-repeat:no-repeat;background-size:230%;background-position:50% 55%;border:0;box-shadow:0 2px 6px rgba(0,0,0,.25)}.qmBub{position:relative;flex:1;background:#fbf6ea;border:1px solid #cdbf9f;border-radius:4px 14px 14px 14px;padding:5px 10px;font-family:'Noto Serif JP',serif;font-weight:600;line-height:1.55}.qmBub b{display:inline;font-size:12px;letter-spacing:.1em;color:#a8382a;margin-right:.6em}.qmText{flex-shrink:0;margin-top:clamp(6px,calc(var(--u,1vh)*1.4),12px);font-size:15px;line-height:1.7;text-align:left}
.qmWork{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;justify-content:center;align-items:stretch;gap:clamp(8px,calc(var(--u,1vh)*1.6),14px);padding:clamp(6px,calc(var(--u,1vh)*1.2),12px) 0}
.qmMsg{flex-shrink:0;min-height:22px;font-size:14px;line-height:1.6;text-align:center;color:#a8382a;font-weight:700}
.qmMsg.ok{color:#2c6b3a}
.qmFoot{flex-shrink:0;display:flex;gap:10px;padding-top:6px;position:sticky;bottom:0;z-index:5;padding:12px 0 calc(env(safe-area-inset-bottom) + 8px);background:linear-gradient(rgba(239,230,210,0),#efe6d2 26%)}   /* v9：答えるボタンが画面の下に隠れないように（v10：終わりの画面では片づける） */
.qmBtn{flex:1;border:0;border-radius:12px;background:#a8382a;color:#fff;font-size:17px;font-weight:700;padding:14px 0;letter-spacing:.12em}
.qmBtn:disabled{background:#c9bfae;color:#f4efe4}
.qmSub{flex:0 0 34%;border:1px solid #b9ae99;border-radius:12px;background:none;color:#5a5244;font-size:13px;padding:12px 0}
.qmFig{display:block;flex-shrink:0;width:100%;height:clamp(110px,calc(var(--u,1vh)*22),180px)}
.qmFig>svg{display:block;width:100%;height:100%}
.qmNote{font-size:11px;color:#6b6253;text-align:center}
.qmOpts{display:flex;flex-direction:column;gap:8px}
.qmOpts.row{flex-direction:row}
.qmOpt{flex:1;border:2px solid #b9ae99;background:#fbf8f1;border-radius:12px;padding:12px 10px;font-size:16px;font-weight:700;color:#1c1a17;text-align:center}
.qmOpt.sel{border-color:#a8382a;background:#fff1ec;color:#a8382a}
.qmOpt.good{border-color:#2c6b3a;background:#eaf5ec;color:#2c6b3a}
.qmOpt svg{display:block;width:100%;height:clamp(54px,calc(var(--u,1vh)*10),86px)}
.qmCard{font-family:'Noto Serif JP',serif;background:#efe6d2;border-color:#8a6a3a;box-shadow:inset 0 0 0 3px #f7f0e0}
.qmSlots{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.qmSlots.long{flex-direction:column}
.qmSlot{min-width:58px;min-height:52px;border:2px dashed #a8382a;border-radius:10px;background:#fbf8f1;display:flex;align-items:center;justify-content:center;gap:8px;padding:6px 10px;font-size:20px;font-weight:800;font-family:'Noto Serif JP',serif}
.qmSlot.cur{background:#fff1ec;box-shadow:0 0 0 3px rgba(168,56,42,.25)}
.qmSlot.fill{border-style:solid;border-color:#1c1a17}
.qmSlot small{font-family:inherit;font-size:12px;color:#6b6253;font-weight:700}
.qmSlots.long .qmSlot{justify-content:space-between;font-size:16px;min-height:48px}
.qmSlots.long .qmSlot small{font-size:13px;text-align:left}
.qmTiles{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.qmTile{min-width:52px;min-height:50px;border:0;border-radius:8px;background:#1c1a17;color:#f4efe4;font-family:'Noto Serif JP',serif;font-size:20px;font-weight:800;padding:6px 12px;box-shadow:0 3px 0 #000}
.qmTile.used{visibility:hidden}
.qmTiles.long .qmTile{font-size:15px;min-height:44px}
.qmQuote{display:flex;gap:8px;align-items:flex-start;font-size:15px;line-height:1.5;margin:3px 0}
.qmQuote b{flex-shrink:0;width:28px;height:28px;border-radius:50%;background:#1c1a17;color:#f4efe4;display:flex;align-items:center;justify-content:center;font-family:'Noto Serif JP',serif}
.qmBig{font-family:'Noto Serif JP',serif;font-size:56px;font-weight:800;text-align:center;color:#a8382a;line-height:1}
.qmRange{width:100%;height:40px}
.qmRow{display:flex;gap:8px;justify-content:center}
.qmSmall{border:1px solid #1c1a17;background:#fbf8f1;border-radius:10px;font-size:16px;font-weight:700;padding:10px 0;flex:1}
.qmStage{position:relative;height:clamp(150px,calc(var(--u,1vh)*28),230px);display:flex;align-items:center;justify-content:center}
.qmMark{width:clamp(110px,calc(var(--u,1vh)*19),150px);height:clamp(110px,calc(var(--u,1vh)*19),150px);border-radius:50%;border:0;display:flex;align-items:center;justify-content:center;font-family:'Noto Serif JP',serif;font-size:30px;font-weight:800;color:#fff;box-shadow:0 6px 18px rgba(0,0,0,.25)}
.qmMark.pop{animation:qmPop .18s ease-out}
@keyframes qmPop{from{transform:scale(.6);opacity:.2}to{transform:none;opacity:1}}
.qmShake{animation:qmShake .3s}
@keyframes qmShake{25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
.qmCount{font-size:13px;color:#6b6253;text-align:center}
.qmPhoto{display:flex;flex-direction:column;align-items:center;gap:10px}
.qmPhoto img{max-width:100%;max-height:clamp(120px,calc(var(--u,1vh)*26),240px);border-radius:10px;box-shadow:0 4px 14px rgba(0,0,0,.25)}
.qmCam{width:100%;border:2px solid #1c1a17;background:#fbf8f1;border-radius:12px;font-size:17px;font-weight:700;padding:16px 0}
.qmSecret{display:inline-block;margin-top:6px;font-size:11px;letter-spacing:.2em;color:#fff;background:#1c1a17;border-radius:4px;padding:2px 8px}
.qmDone{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;text-align:center;background:#f4efe4}
.qseal{display:block;opacity:0;transform:scale(1.5) rotate(var(--rot,-6deg));filter:blur(3px)}
.qseal.press{animation:qsealPress .42s cubic-bezier(.55,0,.75,.4) forwards}
@keyframes qsealPress{0%{opacity:0;transform:scale(1.5) rotate(var(--rot,-6deg));filter:blur(3px)}70%{opacity:.98;transform:scale(.97) rotate(var(--rot,-6deg));filter:blur(0)}100%{opacity:1;transform:scale(1) rotate(var(--rot,-6deg));filter:none}}
.qseal.still{opacity:1;transform:rotate(var(--rot,-6deg));filter:none}
.qmStamp{margin-top:clamp(10px,calc(var(--u,1vh)*4),40px);width:clamp(100px,calc(var(--u,1vh)*16),136px);height:clamp(100px,calc(var(--u,1vh)*16),136px)}
.qmStamp svg{width:100%;height:100%}
.qmDoneT{margin-top:16px;font-family:'Noto Serif JP',serif;font-weight:800;font-size:20px}
.qmDoneX{margin-top:12px;font-size:15px;line-height:1.8;text-align:left;background:#fbf8f1;border:1px solid #d8cfbd;border-radius:12px;padding:14px 16px}
.qmSrc{margin-top:8px;font-size:11px;color:#6b6253}
.qmLetter{margin-top:12px;font-family:'Noto Serif JP',serif;font-size:17px;line-height:1.9;writing-mode:vertical-rl;height:150px;margin-left:auto;margin-right:auto;background:#efe6d2;border:1px solid #8a6a3a;padding:12px 16px}
/* v4：戦国尾張の見た目（和紙・黒の札・朱）にそろえる */
.qm{color:#2b1d14;font-family:'Noto Serif JP',serif}
.qmHead{text-align:left}
.qmKick{display:flex;align-items:center;gap:8px;font-size:11px;letter-spacing:.22em;color:#6b5a44;font-weight:600}
.qmKick:after{content:"";flex:1;height:1px;background:#8a7454}
.qmTitle{font-size:clamp(20px,calc(var(--u,1vh)*3.2),24px);letter-spacing:.06em;color:#2b1d14}
.qmText{font-size:15px;line-height:1.75;color:#3b2a1c;font-weight:600}
.qmMsg{color:#b3261e}.qmMsg.ok{color:#b3261e}
.qmBtn{border-radius:4px;background:#b3261e;font-family:'Noto Serif JP',serif;font-weight:800;letter-spacing:.25em}
.qmBtn:disabled{background:#a99779;color:#efe3c8}
.qmSub{border-radius:4px;border:1.5px solid #2b1d14;color:#2b1d14;font-family:'Noto Serif JP',serif;font-weight:700}
.qmOpt{display:flex;align-items:center;gap:12px;text-align:left;border:1px solid #9b7f55;background:rgba(255,248,232,.5);border-radius:4px;padding:12px;font-family:'Noto Serif JP',serif;font-size:16px;color:#2b1d14}
.qmOpts.row .qmOpt{display:block;text-align:center}
.qmNo{display:grid;place-items:center;flex:0 0 28px;width:28px;height:28px;border-radius:50%;background:#1d140f;color:#f4e7c8;font-size:13px;font-weight:800}
.qmOpt.sel{border-color:#1d140f;background:#1d140f;color:#f4e7c8}
.qmOpt.sel .qmNo{background:#b3261e;color:#fff}
.qmOpt.good{border-color:#7d1712;background:#b3261e;color:#fff}
.qmOpt.good .qmNo{background:#fff;color:#b3261e}
.qmOpt.good:not(.qmCard):after{content:"正";margin-left:auto;font-size:20px;font-weight:900}
.qmOpts.row .qmOpt.good:after{content:none}
.qmCard{background:rgba(239,230,210,.7);border-color:#8a6a3a}
.qmSlot{border-radius:4px;background:rgba(255,248,232,.6);border-color:#b3261e}
.qmSlot.cur{background:rgba(179,38,30,.1)}
.qmTile{border-radius:4px;background:#1d140f;color:#f4e7c8}
.qmBig{color:#b3261e}
.qmSmall{border-radius:4px;background:rgba(255,248,232,.5);border-color:#2b1d14}
.qmCam{border-radius:4px;background:#1d140f;color:#f4e7c8;border-color:#1d140f;font-family:'Noto Serif JP',serif;letter-spacing:.15em}
.qmSecret{background:#b3261e;border-radius:2px}
.qmDone{background:#cfb489 url(QUEST02PAPERv10.jpg) center/cover}
.qmDoneT{color:#2b1d14}
.qmDoneX{background:#1d140f;color:#f4e7c8;border:0;border-radius:4px}
.qmSrc{color:#6b5a44}
.qmLetter{background:rgba(239,230,210,.7)}
.qmNote,.qmCount{color:#6b5a44}
/* v5：読みやすさを優先（平らな明るい地・濃い文字・大きな文字） */
.qm{font-family:'Hiragino Sans','Noto Sans JP',sans-serif;color:#1f1712}
.qmKick{color:#a3201a!important;font-size:14px!important;font-weight:800!important;letter-spacing:.05em!important}
.qmKick:after{background:#c9b48a!important}
.qmTitle{font-family:'Noto Serif JP',serif;font-weight:900;color:#1f1712;font-size:22px}
.qmText{font-size:17px!important;line-height:1.75!important;color:#1f1712!important;font-weight:700!important}
.qmNote,.qmCount,.qmSrc{color:#3b2a1c!important;font-size:14px!important;font-weight:700}
.qmOpt{background:#fff!important;border:2px solid #1f1712!important;color:#1f1712!important;font-family:'Hiragino Sans','Noto Sans JP',sans-serif!important;font-weight:700!important;font-size:17px!important;border-radius:8px!important}
.qmOpt.sel{background:#1f1712!important;color:#fff!important}
.qmOpt.good{background:#b3261e!important;border-color:#b3261e!important;color:#fff!important}
.qmBtn{border-radius:8px!important;font-family:'Hiragino Sans','Noto Sans JP',sans-serif!important;font-size:18px!important;letter-spacing:.1em!important}
.qmSub{border-radius:8px!important;border:2px solid #1f1712!important;background:#fff!important;color:#1f1712!important;font-family:'Hiragino Sans','Noto Sans JP',sans-serif!important;font-weight:800!important;font-size:15px!important}
.qmTile{border-radius:8px!important;font-family:'Hiragino Sans','Noto Sans JP',sans-serif!important;font-weight:800!important;font-size:16px!important}
.qmSlot{background:#fff!important;border:2px dashed #b3261e!important;border-radius:8px!important;color:#1f1712!important;font-weight:800}
.qmDone{background:linear-gradient(rgba(247,240,226,.93),rgba(247,240,226,.93)),url(QUEST02PAPERv10.jpg) center/cover!important}
.qmDoneT{font-family:'Noto Serif JP',serif;font-weight:900;color:#1f1712!important}
.qmDoneX{background:#1f1712!important;color:#fff!important;font-size:16px!important;line-height:1.8!important;border-radius:8px!important}
.qmMsg{font-size:15px!important;font-weight:800}
`;
if(!document.getElementById('qmCss')){var st=document.createElement('style');st.id='qmCss';st.textContent=CSS;document.head.appendChild(st)}

/* ---- 小さな道具 ---- */
function h(tag,cls,html){var e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
var CIRC='①②③④⑤⑥';
/* 効果音（音の素材は使わず、その場で短い音を作る。鳴らせない端末でも進行は止めない） */
var ac=null;
function se(kind){if(kind!=='tap'&&kind!=='seal')return;try{
  ac=ac||window.AC||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();
  var t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();o.connect(g);g.connect(ac.destination);
  var P={tap:[660,.05,.12],ok:[880,.16,.18],ng:[180,.18,.2],seal:[120,.22,.35],tick:[1200,.03,.06]}[kind]||[660,.05,.1];
  o.type=kind==='ng'||kind==='seal'?'triangle':'sine';o.frequency.setValueAtTime(P[0],t);
  if(kind==='ok')o.frequency.setValueAtTime(1320,t+.08);
  g.gain.setValueAtTime(P[2],t);g.gain.exponentialRampToValueAtTime(.001,t+P[1]+.08);o.start(t);o.stop(t+P[1]+.1);
}catch(e){}}

/* ---- 図（SVG） ---- */
function svg(w,hh,inner){return '<svg viewBox="0 0 '+w+' '+hh+'" xmlns="http://www.w3.org/2000/svg" font-family="Noto Serif JP,serif">'+inner+'</svg>'}
function nodeBox(x,y,t,o){o=o||{};var w=Math.max(70,String(t).length*17+22),hh=38;
  var fill=o.blank?(o.filled?'#fff1ec':'#fbf8f1'):(o.me?'#1c1a17':'#efe6d2'),stroke=o.blank?'#a8382a':'#8a6a3a',col=o.me?'#f4efe4':(o.blank&&!o.filled?'#a8382a':'#1c1a17');
  return '<rect x="'+(x-w/2)+'" y="'+(y-hh/2)+'" width="'+w+'" height="'+hh+'" rx="7" fill="'+fill+'" stroke="'+stroke+'" stroke-width="2"'+(o.blank&&!o.filled?' stroke-dasharray="5 4"':'')+'/>'+
         '<text x="'+x+'" y="'+(y+6)+'" text-anchor="middle" font-size="16" font-weight="800" fill="'+col+'">'+esc(t)+'</text>'}
function figGraph(f,vals){ /* vals[blank] = 入った文字 */
  var N={},s='';f.nodes.forEach(function(n){N[n.id]=n});
  f.edges.forEach(function(e){var a=N[e[0]],b=N[e[1]],lab=e[2];
    s+='<line x1="'+a.x+'" y1="'+a.y+'" x2="'+b.x+'" y2="'+b.y+'" stroke="#8a6a3a" stroke-width="2"/>';
    var mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
    if(lab&&typeof lab==='object'){var v=vals&&vals[lab.blank];var t=v||CIRC[lab.blank];var w=Math.max(40,t.length*15+16);
      s+='<rect x="'+(mx-w/2)+'" y="'+(my-14)+'" width="'+w+'" height="28" rx="6" fill="'+(v?'#fff1ec':'#fbf8f1')+'" stroke="#a8382a" stroke-width="2"'+(v?'':' stroke-dasharray="5 4"')+'/><text x="'+mx+'" y="'+(my+5)+'" text-anchor="middle" font-size="13" font-weight="800" fill="#a8382a">'+esc(t)+'</text>'}
    else if(lab){var w2=lab.length*13+12;s+='<rect x="'+(mx-w2/2)+'" y="'+(my-11)+'" width="'+w2+'" height="22" rx="4" fill="#f4efe4"/><text x="'+mx+'" y="'+(my+5)+'" text-anchor="middle" font-size="12" fill="#5a5244">'+esc(lab)+'</text>'}});
  f.nodes.forEach(function(n){if(n.blank!=null){var v=vals&&vals[n.blank];s+=nodeBox(n.x,n.y,v||CIRC[n.blank],{blank:1,filled:!!v})}else s+=nodeBox(n.x,n.y,n.t,{me:n.me})});
  return svg(300,165,s)}
function figMap(f){var s='<path d="M20 150 Q90 120 140 135 T290 150" fill="none" stroke="#9cb2c4" stroke-width="10" opacity=".5"/>';
  f.pts.forEach(function(p){s+='<circle cx="'+p.x+'" cy="'+p.y+'" r="8" fill="#a8382a"/><text x="'+p.x+'" y="'+(p.y-14)+'" text-anchor="middle" font-size="17" font-weight="800" fill="#1c1a17">'+esc(p.t)+'</text>'});
  return svg(300,165,'<rect x="2" y="2" width="296" height="161" rx="10" fill="#efe6d2" stroke="#8a6a3a"/>'+s+'<text x="290" y="158" text-anchor="end" font-size="10" fill="#6b6253">'+esc(f.note||'')+'</text>')}
function figGrid(f){var s='';f.rows.forEach(function(r,i){r.forEach(function(c,j){var x=55+j*95,y=30+i*50;
  s+='<rect x="'+(x-42)+'" y="'+(y-20)+'" width="84" height="40" rx="6" fill="'+(c==='？'?'#fff1ec':'#fbf8f1')+'" stroke="'+(c==='？'?'#a8382a':'#8a6a3a')+'" stroke-width="2"'+(c==='？'?' stroke-dasharray="5 4"':'')+'/><text x="'+x+'" y="'+(y+8)+'" text-anchor="middle" font-size="22" fill="'+(c==='？'?'#a8382a':'#1c1a17')+'">'+c+'</text>'})});
  return svg(290,160,'<rect x="2" y="2" width="286" height="156" rx="10" fill="#efe6d2" stroke="#8a6a3a" stroke-width="3"/>'+s)}
var SHAPE={
  sphere:'<defs><radialGradient id="g1" cx=".35" cy=".35"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#8a6a3a"/></radialGradient></defs><circle cx="50" cy="45" r="34" fill="url(#g1)"/>',
  cube:'<path d="M28 30 L60 30 L76 16 L44 16 Z" fill="#e4d3ad" stroke="#5a4526" stroke-width="2"/><rect x="28" y="30" width="32" height="44" fill="#c9a96b" stroke="#5a4526" stroke-width="2"/><path d="M60 30 L76 16 L76 60 L60 74 Z" fill="#a8864a" stroke="#5a4526" stroke-width="2"/>',
  cylinder:'<path d="M22 22 L22 70 A28 9 0 0 0 78 70 L78 22" fill="#c9a96b" stroke="#5a4526" stroke-width="2"/><ellipse cx="50" cy="22" rx="28" ry="9" fill="#e4d3ad" stroke="#5a4526" stroke-width="2"/>',
  gourd:'<line x1="50" y1="6" x2="50" y2="18" stroke="#5a4526" stroke-width="4"/><circle cx="50" cy="32" r="14" fill="#e3b341" stroke="#5a4526" stroke-width="2"/><circle cx="50" cy="62" r="22" fill="#e3b341" stroke="#5a4526" stroke-width="2"/>',
  circle:'<line x1="50" y1="6" x2="50" y2="22" stroke="#5a4526" stroke-width="4"/><circle cx="50" cy="52" r="30" fill="#e3b341" stroke="#5a4526" stroke-width="2"/>',
  diamond:'<line x1="50" y1="6" x2="50" y2="18" stroke="#5a4526" stroke-width="4"/><path d="M50 18 L80 50 L50 84 L20 50 Z" fill="#e3b341" stroke="#5a4526" stroke-width="2"/>'};
function shape(k){return svg(100,90,SHAPE[k]||'')}
/* 蝶の羽（模式図）：左の羽と、右の羽の候補 */
var WING='M100 45 C70 5 25 10 22 40 C20 60 50 62 100 55 C55 62 30 75 40 95 C50 110 80 95 100 62 Z';
function butterflyLeft(){return svg(200,110,'<path d="'+WING+'" fill="#1c1a17"/><circle cx="62" cy="38" r="7" fill="#f4efe4"/><rect x="97" y="35" width="6" height="40" rx="3" fill="#1c1a17"/><line x1="100" y1="5" x2="100" y2="105" stroke="#a8382a" stroke-dasharray="4 4"/>')}
function wingOpt(k){var t=k===0?'translate(100,0) scale(-1,1)':k===1?'':'translate(100,110) scale(-1,-1)';
  return svg(100,110,'<g transform="'+t+'"><path d="'+WING+'" fill="#1c1a17"/><circle cx="62" cy="38" r="7" fill="#f4efe4"/></g>')}
/* 道具の絵（記憶） */
var ICON={
  筆:'<rect x="44" y="8" width="12" height="52" rx="3" fill="#8a6a3a"/><path d="M44 60 L56 60 L50 86 Z" fill="#1c1a17"/>',
  書物:'<rect x="18" y="22" width="64" height="52" rx="3" fill="#2c4a6b"/><rect x="24" y="26" width="52" height="44" fill="#efe6d2"/><line x1="50" y1="26" x2="50" y2="70" stroke="#2c4a6b" stroke-width="2"/>',
  扇:'<path d="M50 80 L14 30 A46 46 0 0 1 86 30 Z" fill="#e3b341" stroke="#5a4526" stroke-width="2"/><line x1="50" y1="80" x2="32" y2="20" stroke="#5a4526"/><line x1="50" y1="80" x2="50" y2="16" stroke="#5a4526"/><line x1="50" y1="80" x2="68" y2="20" stroke="#5a4526"/>',
  刀:'<path d="M20 78 Q55 50 84 14 L88 18 Q62 56 28 84 Z" fill="#c9ced4" stroke="#5a5244"/><rect x="14" y="76" width="18" height="8" rx="2" transform="rotate(-40 23 80)" fill="#1c1a17"/>',
  書状:'<rect x="16" y="20" width="68" height="56" fill="#efe6d2" stroke="#8a6a3a" stroke-width="2"/><path d="M16 20 L50 52 L84 20" fill="none" stroke="#8a6a3a" stroke-width="2"/><circle cx="50" cy="52" r="8" fill="#a8382a"/>',
  地図:'<path d="M14 24 L36 16 L64 24 L86 16 L86 74 L64 82 L36 74 L14 82 Z" fill="#d9e3c4" stroke="#5a5244" stroke-width="2"/><path d="M26 60 Q44 40 72 46" fill="none" stroke="#a8382a" stroke-width="3" stroke-dasharray="5 4"/>',
  軍旗:'<line x1="28" y1="8" x2="28" y2="88" stroke="#5a4526" stroke-width="4"/><rect x="30" y="12" width="48" height="60" fill="#a8382a"/><circle cx="54" cy="42" r="12" fill="#f4efe4"/>'};
function icon(k){return '<div style="text-align:center">'+svg(100,92,ICON[k]||'')+'<div style="font-size:14px;font-weight:700;margin-top:-4px">'+esc(k)+'</div></div>'}
function figure(item,vals){var f=item.figure;if(!f)return null;
  var html=f.kind==='graph'?figGraph(f,vals):f.kind==='map'?figMap(f):f.kind==='grid'?figGrid(f):null;
  if(f.kind==='quotes'){var q=h('div');f.q.forEach(function(x){q.appendChild(h('div','qmQuote','<b>'+esc(x[0])+'</b><span>「'+esc(x[1])+'」</span>'))});return q}
  if(f.kind==='name'){return h('div','qmBig',esc(f.t))}
  if(!html)return null;var d=h('div','qmFig',html);
  if(item.figNote){var wrap=h('div');wrap.style.flexShrink='0';wrap.appendChild(d);wrap.appendChild(h('div','qmNote',esc(item.figNote)));return wrap}
  return d}

/* ---- 形式ごとの作り ---- */
var T={};
T.choice=function(w,it,api){
  var fig=null,sel=-1;
  if(it.mirror){fig=h('div','qmFig',butterflyLeft());w.appendChild(fig)}
  else{fig=figure(it,null);if(fig)w.appendChild(fig)}
  var row=!!(it.optFig||it.mirror),box=h('div','qmOpts'+(row?' row':'')),order=it.options.map(function(_,i){return i});
  if(it.mirror)order=[1,0,2];
  var btns=[];
  order.forEach(function(i){var b=h('button','qmOpt'+(it.cardStyle?' qmCard':''));b.type='button';
    b.innerHTML=it.optFig?shape(it.optFig[i])+'<div>'+esc(it.options[i])+'</div>':it.mirror?wingOpt(i)+'<div>'+'一二三'.charAt(order.indexOf(i))+'</div>':(it.cardStyle?esc(it.options[i]):'<b class="qmNo">'+'壱弐参四伍六'.charAt(order.indexOf(i))+'</b><span>'+esc(it.options[i])+'</span>');
    b.onclick=function(){sel=i;se('tap');btns.forEach(function(x){x.classList.toggle('sel',x===b)});
      if(fig&&it.figure&&it.figure.kind==='graph'){var nf=figure(it,[it.options[i]]);fig.replaceWith(nf);fig=nf}
      api.ready(true)};btns.push(b);box.appendChild(b)});
  w.appendChild(box);
  return {value:function(){return sel},check:function(v){return v===it.answer},text:function(v){return it.mirror?'一二三'.charAt(order.indexOf(v)):it.options[v]},
    reveal:function(){btns[order.indexOf(it.answer)].classList.add('good')}};
};
T.slots=function(w,it,api){
  var n=it.slots.length,put=new Array(n).fill(null),cur=0,fig=figure(it,null),long=it.tileStyle==='long';
  if(fig)w.appendChild(fig);
  var sb=h('div','qmSlots'+(long?' long':'')),tb=h('div','qmTiles'+(long?' long':'')),sEl=[],tEl=[];
  it.slots.forEach(function(lab,i){var s=h('div','qmSlot');s.onclick=function(){if(put[i]!=null){tEl[put[i]].classList.remove('used');put[i]=null;se('tap')}cur=i;draw()};sEl.push(s);sb.appendChild(s)});
  var order=shuffle(it.tiles.map(function(_,i){return i}));
  if(order.join()===it.answer.concat(it.tiles.map(function(_,i){return i}).filter(function(i){return it.answer.indexOf(i)<0})).join())order.reverse();
  order.forEach(function(i){var t=h('button','qmTile',esc(it.tiles[i]));t.type='button';
    t.onclick=function(){if(t.classList.contains('used'))return;var k=put[cur]==null?cur:put.indexOf(null);if(k<0)return;
      put[k]=i;t.classList.add('used');se('tap');var nx=put.indexOf(null);cur=nx<0?k:nx;draw()};tEl[i]=t;tb.appendChild(t)});
  function draw(){
    sEl.forEach(function(s,i){var lab=it.slots[i],v=put[i]!=null?it.tiles[put[i]]:'';
      var isMark=/^[①-⑤一二三四五]$/.test(lab);
      s.className='qmSlot'+(put[i]!=null?' fill':'')+(i===cur&&put.indexOf(null)>=0?' cur':'');
      s.innerHTML=isMark?(v?esc(v):'<small>'+esc(lab)+'</small>'):'<small>'+esc(lab)+'</small><span>'+(v?esc(v):'　')+'</span>'});
    if(fig&&it.figure&&it.figure.kind==='graph'){var nf=figure(it,put.map(function(p){return p==null?null:it.tiles[p]}));fig.replaceWith(nf);fig=nf}
    api.ready(put.indexOf(null)<0)}
  w.appendChild(sb);w.appendChild(tb);draw();
  return {value:function(){return put.slice()},check:function(v){return v.join()===it.answer.join()},text:function(v){return v.map(function(p){return it.tiles[p]}).join('・')},
    reveal:function(){put=it.answer.slice();tEl.forEach(function(t,i){t.classList.toggle('used',put.indexOf(i)>=0)});cur=-1;draw();sEl.forEach(function(s){s.style.borderColor='#2c6b3a'})}};
};
T.place=function(w,it,api){ /* 「木」を三枚置いて「森」 */
  var on=[],cells=[];
  var g=h('div','',''),grid=h('div','');grid.style.cssText='display:grid;grid-template-columns:repeat(3,64px);grid-template-rows:repeat(2,64px);gap:6px;justify-content:center;margin:auto;padding:10px;background:#efe6d2;border:3px solid #8a6a3a;border-radius:10px';
  for(var i=0;i<6;i++)(function(i){var c=h('button','qmSlot');c.type='button';c.style.cssText='min-width:0;width:64px;height:64px;padding:0';
    c.onclick=function(){var k=on.indexOf(i);if(k>=0)on.splice(k,1);else{if(on.length>=3)return;on.push(i)}se('tap');draw()};cells.push(c);grid.appendChild(c)})(i);
  var left=h('div','qmCount');
  function draw(){cells.forEach(function(c,i){var f=on.indexOf(i)>=0;c.className='qmSlot'+(f?' fill':'');c.innerHTML=f?'<span style="font-size:36px">木</span>':''});
    left.textContent='残りの「木」　'+(3-on.length)+'枚　（置いた札をもう一度押すと戻る）';api.ready(on.length===3)}
  g.appendChild(grid);w.appendChild(g);w.appendChild(left);draw();
  return {value:function(){return on.slice().sort()},check:function(v){return v.join()==='1,3,5'},text:function(v){return v.join('')},
    reveal:function(){on=[1,3,5];draw()}};
};
T.rotate=function(w,it,api){
  var ang=[0,30,150],leaf='<path d="M100 92 C80 60 82 24 100 8 C118 24 120 60 100 92 Z" fill="#2c6b3a" stroke="#1c1a17" stroke-width="2"/><line x1="100" y1="88" x2="100" y2="20" stroke="#cfe3c4" stroke-width="2"/>';
  var fig=h('div','qmFig'),rows=h('div');
  function draw(){var s='<circle cx="100" cy="100" r="96" fill="#efe6d2" stroke="#8a6a3a" stroke-width="3"/>';
    ang.forEach(function(a,i){s+='<g transform="rotate('+a+' 100 100)"><g opacity="'+(i===0?.75:1)+'">'+leaf+'</g></g>'});
    ang.forEach(function(a,i){var r=a*Math.PI/180;s+='<text x="'+(100+52*Math.sin(r))+'" y="'+(106-52*Math.cos(r))+'" text-anchor="middle" font-size="17" font-weight="800" fill="#fff" stroke="#1c1a17" stroke-width="3" paint-order="stroke">'+'一二三'.charAt(i)+'</text>'});
    s+='<circle cx="100" cy="100" r="6" fill="#1c1a17"/>';fig.innerHTML=svg(200,200,s)}
  [1,2].forEach(function(i){var r=h('div','qmRow');r.style.marginTop='6px';
    var a=h('button','qmSmall','↺ '+'一二三'.charAt(i)+'の葉'),b=h('button','qmSmall','↻ '+'一二三'.charAt(i)+'の葉');a.type=b.type='button';
    a.onclick=function(){ang[i]=(ang[i]+330)%360;se('tick');draw();api.ready(true)};b.onclick=function(){ang[i]=(ang[i]+30)%360;se('tick');draw();api.ready(true)};
    r.appendChild(a);r.appendChild(b);rows.appendChild(r)});
  w.appendChild(fig);w.appendChild(rows);draw();
  return {value:function(){return ang.slice()},check:function(v){var s=[v[1],v[2]].sort(function(a,b){return a-b});return s[0]===120&&s[1]===240},text:function(v){return v.join(',')},
    reveal:function(){ang=[0,120,240];draw()}};
};
T.slider=function(w,it,api){
  var v=it.start,big=h('div','qmBig'),r=h('input','qmRange');r.type='range';r.min=it.min;r.max=it.max;r.step=1;r.value=v;
  var row=h('div','qmRow'),m=h('button','qmSmall','−1'),p=h('button','qmSmall','＋1');m.type=p.type='button';
  function draw(){big.innerHTML=v+'<span style="font-size:22px">'+esc(it.unit||'')+'</span>';r.value=v}
  r.oninput=function(){v=Number(r.value);draw();api.ready(true)};m.onclick=function(){v=Math.max(it.min,v-1);se('tick');draw();api.ready(true)};p.onclick=function(){v=Math.min(it.max,v+1);se('tick');draw();api.ready(true)};
  row.appendChild(m);row.appendChild(p);w.appendChild(big);w.appendChild(r);w.appendChild(row);draw();
  return {value:function(){return v},check:function(x){return x===it.answer},text:function(x){return x+(it.unit||'')},reveal:function(){v=it.answer;draw();big.style.color='#2c6b3a'}};
};
T.clock=function(w,it,api){
  var hh=it.start[0],mm=it.start[1],fig=h('div','qmFig'),dig=h('div','qmBig');dig.style.fontSize='34px';
  function draw(){var s='<circle cx="100" cy="100" r="92" fill="#efe6d2" stroke="#8a6a3a" stroke-width="4"/>';
    for(var i=1;i<=12;i++){var a=i*Math.PI/6;s+='<text x="'+(100+72*Math.sin(a))+'" y="'+(106-72*Math.cos(a))+'" text-anchor="middle" font-size="16" font-weight="800" fill="#1c1a17">'+i+'</text>'}
    var ha=((hh%12)+mm/60)*30,ma=mm*6;
    s+='<line x1="100" y1="100" x2="'+(100+44*Math.sin(ha*Math.PI/180))+'" y2="'+(100-44*Math.cos(ha*Math.PI/180))+'" stroke="#1c1a17" stroke-width="7" stroke-linecap="round"/>';
    s+='<line x1="100" y1="100" x2="'+(100+66*Math.sin(ma*Math.PI/180))+'" y2="'+(100-66*Math.cos(ma*Math.PI/180))+'" stroke="#a8382a" stroke-width="4" stroke-linecap="round"/><circle cx="100" cy="100" r="6" fill="#1c1a17"/>';
    fig.innerHTML=svg(200,200,s);
    dig.textContent=hh+'時'+('0'+mm).slice(-2)+'分'}
  var row=h('div','qmRow');[['時 −',-60],['時 ＋',60],['分 −5',-5],['分 ＋5',5]].forEach(function(x){var b=h('button','qmSmall',x[0]);b.type='button';
    b.onclick=function(){var t=(hh*60+mm+x[1]+1440)%1440;hh=Math.floor(t/60);mm=t%60;se('tick');draw();api.ready(true)};row.appendChild(b)});
  w.appendChild(fig);w.appendChild(dig);w.appendChild(row);draw();
  return {value:function(){return [hh,mm]},check:function(v){return v[0]===it.answer[0]&&v[1]===it.answer[1]},text:function(v){return v[0]+':'+('0'+v[1]).slice(-2)},
    reveal:function(){hh=it.answer[0];mm=it.answer[1];draw();dig.style.color='#2c6b3a'}};
};
T.pick=function(w,it,api){ /* 赤い駒をすべて選ぶ。色だけでなく模様でも見分けられる（赤＝横じま、黒＝無地、金＝点） */
  var cols=shuffle(['r','r','r','r','r','k','k','k','g','g','g','k']),sel=[],btns=[];
  var grid=h('div');grid.style.cssText='display:grid;grid-template-columns:repeat(4,1fr);gap:8px;max-width:300px;margin:0 auto;width:100%';
  var defs='<defs><pattern id="pr" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#c0392b"/><rect y="5" width="8" height="2" fill="#7f1d14"/></pattern><pattern id="pg" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#d4a72c"/><circle cx="5" cy="5" r="2" fill="#7a5a10"/></pattern></defs>';
  cols.forEach(function(c,i){var b=h('button','qmOpt');b.type='button';b.style.padding='4px';
    b.innerHTML=svg(60,60,defs+'<path d="M30 4 L52 18 L48 56 L12 56 L8 18 Z" fill="'+(c==='r'?'url(#pr)':c==='g'?'url(#pg)':'#1c1a17')+'" stroke="#1c1a17" stroke-width="2"/>');
    b.firstChild.style.cssText='width:100%;height:auto';
    b.onclick=function(){var k=sel.indexOf(i);if(k>=0)sel.splice(k,1);else sel.push(i);b.classList.toggle('sel',k<0);se('tap');api.ready(sel.length>0)};btns.push(b);grid.appendChild(b)});
  w.appendChild(grid);w.appendChild(h('div','qmNote','赤＝横じま　黒＝無地　金＝点'));
  return {value:function(){return sel.slice().sort(function(a,b){return a-b})},check:function(v){var want=[];cols.forEach(function(c,i){if(c==='r')want.push(i)});return v.join()===want.join()},
    text:function(v){return v.length+'個'},reveal:function(){btns.forEach(function(b,i){b.classList.toggle('good',cols[i]==='r');b.classList.remove('sel')})}};
};
T.memory=function(w,it,api){
  var stage=h('div'),cnt=h('div','qmCount'),phase='show',res={};
  w.appendChild(stage);w.appendChild(cnt);api.foot(false);
  function countdown(sec,then){var t=sec;cnt.textContent='覚えよ　あと'+t+'秒';var iv=setInterval(function(){t--;if(t<=0){clearInterval(iv);then()}else cnt.textContent='覚えよ　あと'+t+'秒'},1000)}
  function row(list,fn){var r=h('div');r.style.cssText='display:grid;grid-template-columns:repeat('+list.length+',1fr);gap:6px';list.forEach(function(x,i){r.appendChild(fn(x,i))});return r}
  if(it.mode==='missing'){
    var ic=shuffle(it.icons),hide=Math.floor(Math.random()*ic.length),pick=-1;
    stage.appendChild(row(ic,function(k){return h('div','',icon(k))}));
    countdown(3,function(){stage.innerHTML='';cnt.textContent='消えたのはどれか';
      stage.appendChild(row(ic,function(k,i){return i===hide?h('div','qmSlot','<span style="font-size:30px">？</span>'):h('div','',icon(k))}));
      var box=h('div','qmOpts row');box.style.marginTop='12px';var bs=[];
      it.icons.forEach(function(k){var b=h('button','qmOpt',esc(k));b.type='button';b.onclick=function(){pick=k;se('tap');bs.forEach(function(x){x.classList.toggle('sel',x===b)});api.ready(true)};bs.push(b);box.appendChild(b)});
      stage.appendChild(box);api.foot(true);res.reveal=function(){bs[it.icons.indexOf(ic[hide])].classList.add('good')}});
    return {value:function(){return pick},check:function(v){return v===ic[hide]},text:function(v){return v},reveal:function(){res.reveal&&res.reveal()}};
  }
  if(it.mode==='position'){
    var pos=shuffle(it.names),choice=-1,cards=[];
    var r=row(pos,function(n){var c=h('button','qmOpt qmCard','<div style="writing-mode:vertical-rl;margin:auto;height:110px;font-size:18px">'+esc(n)+'殿</div>');c.type='button';c.disabled=true;cards.push(c);return c});
    stage.appendChild(r);
    countdown(3,function(){cnt.textContent='三好信吉の書状はどこにあった';
      cards.forEach(function(c,i){c.disabled=false;c.innerHTML='<div style="height:110px;display:flex;align-items:center;justify-content:center;font-size:34px;color:#a8382a">封</div>';
        c.onclick=function(){choice=i;se('tap');cards.forEach(function(x){x.classList.toggle('sel',x===c)});api.ready(true)}});api.foot(true)});
    return {value:function(){return choice},check:function(v){return pos[v]===it.names[it.target]},text:function(v){return String(v+1)},
      reveal:function(){var k=pos.indexOf(it.names[it.target]);cards[k].classList.add('good');cards[k].innerHTML='<div style="writing-mode:vertical-rl;margin:auto;height:110px;font-size:18px">'+esc(it.names[it.target])+'殿</div>'}};
  }
  /* order：並びを覚えて、札で並べ直す */
  var ord=shuffle(it.icons),inner=null;
  stage.appendChild(row(ord,function(k){return h('div','',icon(k))}));
  countdown(3,function(){stage.innerHTML='';cnt.textContent='元の順に並べ直せ';
    var sub={tiles:it.icons,slots:['一','二','三','四'],answer:ord.map(function(k){return it.icons.indexOf(k)})};
    inner=T.slots(stage,sub,api);api.foot(true)});
  return {value:function(){return inner?inner.value():[]},check:function(v){return inner&&inner.check(v)},text:function(v){return v.map(function(p){return it.icons[p]}).join('・')},reveal:function(){inner&&inner.reveal()}};
};
T.reaction=function(w,it,api){
  var st=h('div','qmStage'),cnt=h('div','qmCount'),COL={gold:['#d4a72c','金'],red:['#c0392b','赤'],ink:['#1c1a17','墨'],blue:['#2c4a6b','藍'],green:['#2c6b3a','緑']};
  var mark=h('button','qmMark');mark.type='button';st.appendChild(mark);w.appendChild(st);w.appendChild(cnt);api.foot(false);
  var cur=null,hits=0,iv=null,n=0,done=false,goldAt=4+Math.floor(Math.random()*4);
  function next(){if(done)return;n++;var k;
    if(it.mode==='gold'){k=n===goldAt?'gold':['ink','blue','green','red'][Math.floor(Math.random()*4)];if(n>goldAt){n=0;goldAt=3+Math.floor(Math.random()*3);cnt.textContent='金色の印を見逃した。もう一度'}}
    else k=Math.random()<.4?'red':['ink','blue','gold','green'][Math.floor(Math.random()*4)];
    cur=k;mark.style.background=COL[k][0];mark.textContent=COL[k][1];mark.classList.remove('pop');void mark.offsetWidth;mark.classList.add('pop');se('tick')}
  mark.onclick=function(){if(done||!cur)return;
    if(it.mode==='gold'){if(cur==='gold'){finish()}else{cnt.textContent='まだだ。金色を待て';st.classList.remove('qmShake');void st.offsetWidth;st.classList.add('qmShake');se('ng')}}
    else{if(cur==='red'){hits++;cur=null;se('ok');cnt.textContent='赤の印　'+hits+'／3';if(hits>=3)finish()}else{st.classList.remove('qmShake');void st.offsetWidth;st.classList.add('qmShake');se('ng')}}};
  function finish(){done=true;clearInterval(iv);mark.style.background='#2c6b3a';mark.textContent='開';api.finish(true,'達成')}
  cnt.textContent=it.mode==='gold'?'金色の印だけを押せ':'赤の印　0／3';
  setTimeout(function(){next();iv=setInterval(next,it.mode==='gold'?850:800)},700);
  api.onLeave(function(){done=true;clearInterval(iv)});
  return {value:function(){return null},check:function(){return true},text:function(){return ''},reveal:function(){}};
};
T.check=function(w,it,api){api.okLabel(it.btn||'果たした');api.ready(true);
  return {value:function(){return 1},check:function(){return true},text:function(){return it.btn||'果たした'},reveal:function(){}}};
T.action=function(w,it,api){
  w.appendChild(h('div','qmNote','果たせたら「果たした」を押す。できなくても見送ってよい'));api.okLabel('果たした');api.ready(true);
  return {value:function(){return 1},check:function(){return true},text:function(){return '果たした'},reveal:function(){}}};
T.photo=function(w,it,api){
  var box=h('div','qmPhoto'),img=h('img'),cam=h('button','qmCam','📷　撮る'),inp=h('input');cam.type='button';
  inp.type='file';inp.accept='image/*';inp.setAttribute('capture','environment');inp.style.display='none';img.style.display='none';
  var shot=false;cam.onclick=function(){inp.click()};
  inp.onchange=function(){var f=inp.files&&inp.files[0];if(!f)return;img.src=URL.createObjectURL(f);img.style.display='block';cam.textContent='📷　撮り直す';shot=f;api.okLabel('この写真で果たす');api.ready(true)};
  if(it.note)box.appendChild(h('div','qmNote',esc(it.note)));
  box.appendChild(img);box.appendChild(cam);box.appendChild(inp);
  var none=h('button','qmSub','写真なしで果たした');none.type='button';none.style.cssText='width:100%;flex:none';none.onclick=function(){shot=null;api.submit()};
  box.appendChild(none);w.appendChild(box);api.okLabel('撮ってから果たす');api.ready(false);
  return {value:function(){return shot},check:function(){return true},text:function(v){return v?'写真':'写真なし'},reveal:function(){},photo:function(){return shot||null}};
};

/* ---- 朱印：朱肉の濃淡・かすれ・にじみ（SVGのフィルターで描く。画像は使わない） ----
   chars：1字は丸印、2字以上は角印（縦に並べる）。color：朱（既定）か墨。 */
var sealN=0;
function seal(chars,opt){opt=opt||{};var id='qs'+(++sealN)+Math.floor(Math.random()*1e4),col=opt.color||'#c0281a',seed=1+Math.floor(Math.random()*90);
  var f='<defs><filter id="'+id+'" x="-15%" y="-15%" width="130%" height="130%">'+
    '<feTurbulence type="fractalNoise" baseFrequency=".32" numOctaves="3" seed="'+seed+'" result="n"/>'+
    '<feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.8 2.0" result="hole"/>'+      /* かすれ */
    '<feTurbulence type="fractalNoise" baseFrequency=".018" numOctaves="2" seed="'+(seed+5)+'" result="lo"/>'+
    '<feColorMatrix in="lo" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .35 .85" result="shade"/>'+       /* 濃淡 */
    '<feComposite in="hole" in2="shade" operator="arithmetic" k1="1" k2="0" k3="0" k4="0" result="mask"/>'+
    '<feGaussianBlur in="SourceGraphic" stdDeviation=".3" result="bleed"/>'+                                                 /* 紙ににじむ */
    '<feComposite in="bleed" in2="mask" operator="in" result="ink"/>'+
    '<feTurbulence type="turbulence" baseFrequency=".05" numOctaves="2" seed="'+(seed+9)+'" result="w"/>'+
    '<feDisplacementMap in="ink" in2="w" scale="3" xChannelSelector="R" yChannelSelector="G"/></filter></defs>';
  var a=Array.from(chars),g;
  if(a.length===1)g='<circle cx="60" cy="60" r="51" fill="none" stroke="'+col+'" stroke-width="8"/><circle cx="60" cy="60" r="43" fill="none" stroke="'+col+'" stroke-width="2.5"/><text x="60" y="78" text-anchor="middle" font-size="54" font-weight="900" fill="'+col+'" font-family="Yuji Syuku,Noto Serif JP,serif">'+esc(a[0])+'</text>';
  else{var fs=a.length===2?44:a.length===3?32:26,step=fs*1.02,y0=60-(a.length-1)*step/2+fs*.36;
    g='<rect x="9" y="9" width="102" height="102" rx="7" fill="none" stroke="'+col+'" stroke-width="8"/>';
    a.forEach(function(ch,i){g+='<text x="60" y="'+(y0+i*step)+'" text-anchor="middle" font-size="'+fs+'" font-weight="900" fill="'+col+'" font-family="Yuji Syuku,Noto Serif JP,serif">'+esc(ch)+'</text>'})}
  return '<svg class="qseal'+(opt.still?' still':'')+'" style="--rot:'+(opt.rot==null?-6:opt.rot)+'deg" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">'+f+'<g filter="url(#'+id+')">'+g+'</g></svg>'}
/* 押印の音：重い「ドン」と紙の擦れ（素材を使わず、その場で作る） */
function sealSound(at){try{
  ac=ac||window.AC||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();
  var t=at||ac.currentTime,o=ac.createOscillator(),g=ac.createGain();o.type='triangle';o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(48,t+.22);
  g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.95,t+.008);g.gain.exponentialRampToValueAtTime(.001,t+.42);o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+.45);
  var n=ac.createBuffer(1,ac.sampleRate*.16|0,ac.sampleRate),d=n.getChannelData(0);for(var i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3);
  var ns=ac.createBufferSource(),bp=ac.createBiquadFilter(),ng=ac.createGain();ns.buffer=n;bp.type='bandpass';bp.frequency.value=700;bp.Q.value=.8;ng.gain.value=.55;
  ns.connect(bp);bp.connect(ng);ng.connect(ac.destination);ns.start(t);
}catch(e){}}
/* 押す：少し間を置いて沈み込み、音と同時に紙に着く */
function press(el,delay){var sv=el.querySelector('.qseal');if(!sv)return;setTimeout(function(){sv.classList.add('press');setTimeout(function(){sealSound()},290)},delay||0)}

/* ---- 組み立て ---- */
function mount(el,it,opt){
  opt=opt||{};el.innerHTML='';var leave=[];
  var root=h('div','qm');
  var head=h('div','qmHead','<div class="qmKick">'+esc(opt.kicker||it.label||'')+'</div><h2 class="qmTitle">'+esc(it.title)+'</h2>'+(it.secret?'<span class="qmSecret">仲間に知られずに</span>':''));
  /* 武将が語りかける形：顔（肖像画）と吹き出し */
  var text=opt.face?h('div','qmText qmSay','<i class="qmFace" style="background-image:url('+esc(opt.face)+')"></i><div class="qmBub"><b>'+esc(opt.speaker||'')+'</b>'+esc(it.text)+'</div>'):h('div','qmText',esc(it.text)),work=h('div','qmWork'),msg=h('div','qmMsg'),foot=h('div','qmFoot');
  var ok=h('button','qmBtn','答える'),skip=h('button','qmSub','今回は見送る');ok.type=skip.type='button';ok.disabled=true;
  foot.appendChild(skip);foot.appendChild(ok);root.appendChild(head);root.appendChild(text);root.appendChild(work);root.appendChild(msg);root.appendChild(foot);el.appendChild(root);
  var tries=0,finished=false;
  var api={ready:function(b){ok.disabled=!b},foot:function(b){ok.style.visibility=b?'visible':'hidden'},okLabel:function(t){ok.textContent=t},
    finish:function(good,ans){end({state:'done',ok:good,ans:ans||''})},submit:function(){submit()},onLeave:function(f){leave.push(f)}};
  var part=(T[it.type]||T.action)(work,it,api);
  function end(res){if(finished)return;finished=true;leave.forEach(function(f){try{f()}catch(e){}});
    var p=res.state==='done'&&part.photo?part.photo():null;
    if(p&&opt.onPhoto)res.photoPromise=opt.onPhoto(p,it);
    showDone(res);opt.onFinish&&opt.onFinish(res)}
  function submit(){
    var v=part.value(),good=part.check(v),noAnswer=/^(action|check|photo|reaction)$/.test(it.type);
    if(noAnswer||good){se('ok');end({state:'done',ok:noAnswer?null:true,ans:part.text(v)});return}
    tries++;se('ng');root.classList.remove('qmShake');void root.offsetWidth;root.classList.add('qmShake');
    if(tries<2){msg.className='qmMsg';msg.textContent='惜しい。'+(it.hint?'手がかり：'+it.hint:'もう一度考えよ');return}
    msg.className='qmMsg ok';msg.textContent='正しくはこれ';part.reveal();ok.disabled=true;skip.disabled=true;
    setTimeout(function(){end({state:'done',ok:false,ans:part.text(v)})},1600)}
  ok.onclick=submit;
  skip.onclick=function(){end({state:'skip',ok:null,ans:''})};
  function showDone(res){
    var d=h('div','qmDone'),skipped=res.state==='skip';
    d.appendChild(h('div','qmKick',esc(opt.kicker||it.label||'')));
    var stp=h('div','qmStamp',seal(skipped?'見送':(res.ok===false?'了':'達'),{color:skipped?'#4a453c':null}));d.appendChild(stp);
    if(opt.showDone){stp.firstChild.classList.add('still')}else press(stp,350);
    d.appendChild(h('div','qmDoneT',esc(it.title)));
    if(!skipped){var x=h('div','qmDoneX',esc(it.done||''));d.appendChild(x);
      if(it.source&&it.source!=='創作')d.appendChild(h('div','qmSrc','（'+esc(it.source)+'）'));
      if(it.letter)d.appendChild(h('div','qmLetter',esc(it.letter)))}
    else d.appendChild(h('div','qmDoneX','見送ってもかまわない。旅はこのまま続く'));
    var g=h('div');g.style.cssText='flex:1';d.appendChild(g);
    var b=h('button','qmBtn',esc(opt.backLabel||'本陣へ戻る'));b.type='button';b.style.cssText='flex:none;width:100%';b.onclick=function(){opt.onBack&&opt.onBack()};d.appendChild(b);
    /* v10：終わりの画面を出すときは、問題と下のボタン（答える・見送る）を片づける。下に固定したボタンが終わりの画面のボタンに重なって押せなかった */
    [].slice.call(root.children).forEach(function(c){c.style.display='none'});d.style.position='relative';d.style.inset='auto';d.style.flex='1';d.style.minHeight='100%';
    root.appendChild(d);try{var sc=root;while(sc&&sc!==document.body){if(sc.scrollHeight>sc.clientHeight+2)sc.scrollTop=0;sc=sc.parentElement}}catch(e){}}
  if(opt.showDone){finished=true;showDone(opt.showDone)}
  return {leave:function(){leave.forEach(function(f){try{f()}catch(e){}})}};
}
/* 写真を小さくして JPEG の文字列にする（長い辺1280px） */
function shrink(file,max,q){max=max||1280;q=q||.72;return new Promise(function(res,rej){
  var url=URL.createObjectURL(file),im=new Image();
  im.onload=function(){var s=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');
    c.width=Math.round(im.naturalWidth*s);c.height=Math.round(im.naturalHeight*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);
    URL.revokeObjectURL(url);try{res(c.toDataURL('image/jpeg',q))}catch(e){rej(e)}};
  im.onerror=function(e){URL.revokeObjectURL(url);rej(e)};im.src=url})}
window.QMISSION={mount:mount,shrink:shrink,se:se,seal:seal,sealSound:sealSound,press:press,TYPES:Object.keys(T)};
})();
