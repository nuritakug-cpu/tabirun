/* QUEST02DAYv3.js　回（1回目・2回目…）と「両軍対決の日」を決める共通の部品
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
    return Promise.all([safe('tabirunGungi/quest02/'+round+'/meta'),safe('tabirunQuests/quest02/notice'),safe('tabirunDay/'+rk+'/movie/pub'),safe('tabirunDay/'+rk+'/ctl/forceOpen')]).then(function(v){
      var meta=v[0]||{},notice=v[1]||{},pub=v[2]===true;
      var lbl=function(id){if(!id)return '';var o=(meta.options||{})[id];return (o&&o.label)||String(id)};
      var dec=ymd(lbl(meta.decided))||ymd(notice.date);
      var rsv=null;if(meta.reserve&&meta.reserve!==meta.decided)rsv=ymd(lbl(meta.reserve));if(!rsv)rsv=ymd(notice.reserve);
      if(rsv&&rsv===dec)rsv=null;
      var t=opt.today||today(opt.now),why='solo';
      if(dec&&t===dec)why='decided';else if(rsv&&t===rsv&&!pub)why='reserve';
      /* リハーサル（運営が受付を開けた）：日にちに関係なく両軍対決 */
      if(why==='solo'&&v[3]===true)why='rehearsal';
      if(opt.force==='battle')why='test';if(opt.force==='solo')why='solo';
      var battle=why!=='solo';
      return{round:round,roundKey:rk,key:battle?rk:'quest02solo',battle:battle,why:why,decided:dec,reserve:pub?null:rsv,reserveRaw:rsv,published:pub,today:t,
        label:battle?(why==='reserve'?'予備日　両軍対決':why==='rehearsal'?'リハーサル　両軍対決':'両軍対決'):'一人で走る'}})})}
window.Q2DAY={key:key,ymd:ymd,today:today,nextRound:nextRound,resolve:resolve};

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
