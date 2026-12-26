// Rules, computer player, drawing and touch. The device link lives in online.js.
// Online, the device that created the game deals the cards and keeps the true state; the friend's device asks it to act.
const $=i=>document.getElementById(i), KEY='nine-courts-game',PREF='nine-courts-prefs',VER=2;
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const INKS=[['Purple','#7d2aa5'],['Blue','#1769e0'],['Green','#128a4a'],['Orange','#e8590c'],['Pink','#e0218a']];
const LINES=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const FACE=['#e4572e','#1b998b','#2e6fdb','#8a3fb0'];
const SKIPS={snail:'Snail',moon:'Sleepy moon',cloud:'Rain cloud',zero:'Zero',plus:'Plus two'};
const rnd=n=>Math.floor(Math.random()*n), pick=a=>a[rnd(a.length)];
const shuffle=a=>{for(let i=a.length;i>1;){const j=rnd(i--);[a[i],a[j]]=[a[j],a[i]]}return a};

/* ---------- rules ---------- */
const fullPile=()=>{ // 90 cards: 8 of each number, 9 skips, 9 plus twos
  const p=[];
  for(let n=1;n<=9;n++)for(let k=0;k<8;k++)p.push({n,c:k%4});
  for(const [s,q] of [['zero',1],['snail',3],['moon',3],['cloud',2],['plus',9]])for(let k=0;k<q;k++)p.push({n:0,s,c:k%4});
  return shuffle(p)};
const winLine=b=>LINES.find(l=>b[l[0]]!==null&&b[l[0]]===b[l[1]]&&b[l[0]]===b[l[2]])||null;
const count=p=>S.won.filter(w=>w===p).length;
const open=()=>S.won.filter(w=>w===null).length;

// Either player may be next to draw a given court, so judge a cell by averaging both.
const memo={};
const value=b=>{
  const k=b.map(x=>x===null?'-':x).join('');
  if(k in memo)return memo[k];
  const w=winLine(b);let v;
  if(w)v=b[w[0]]===1?1:-1;
  else{const f=free(b);
    if(!f.length)v=0;
    else{let hi=-2,lo=2;
      for(const i of f){b[i]=1;hi=Math.max(hi,value(b));b[i]=0;lo=Math.min(lo,value(b));b[i]=null}
      v=(hi+lo)/2}}
  return memo[k]=v};
const free=b=>b.flatMap((x,i)=>x===null?[i]:[]);
const botCell=(board,level)=>{
  const b=[...board],f=free(b);
  const wins=p=>f.find(i=>{b[i]=p;const w=winLine(b);b[i]=null;return w});
  if(level==='easy')return pick(f);
  if(level==='medium')return wins(1)??wins(0)??pick(f);
  let best=-9,at=[];
  for(const i of f){b[i]=1;const v=value(b);b[i]=null;if(v>best+1e-9){best=v;at=[i]}else if(v>best-1e-9)at.push(i)}
  return pick(at)};

/* ---------- state ---------- */
let P={mode:'two',level:'medium',names:['Player 1','Player 2'],inks:[0,1]}; // what was picked on the first screen
let S={screen:'setup',n:0,...P}, timer=0, oops='', busy=false;
const isBot=p=>S.mode==='bot'&&p===1;
const me=()=>Online.on?(Online.host?0:1):S.mode==='bot'?0:-1; // -1: both players share this device
const guest=()=>Online.on&&!Online.host;
const canAct=()=>!isBot(S.turn)&&(!Online.on||S.turn===me());
const name=p=>isBot(p)?'Computer':(S.names[p].trim()||'Player '+(p+1));
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const peek=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const keepPrefs=()=>{P={mode:S.mode,level:S.level,names:[...S.names],inks:[...S.inks]};put(PREF,P)};
const go=()=>{S.n++;if(Online.on)Online.push();else put(KEY,S);render();schedule()};
const home=()=>{clearTimeout(timer);S={screen:'setup',n:0,...structuredClone(P)};put(KEY,S);render()};
const schedule=()=>{
  clearTimeout(timer);
  if(S.screen!=='game'||guest())return;
  const t=(ms,f)=>timer=setTimeout(f,ms);
  if(S.phase==='toss')t(1700,()=>{S.phase='draw';go()});
  else if(S.phase==='skip'||S.phase==='plus')t(1900,()=>{next();go()});
  else if(S.phase==='placed')t(1100,settle);
  else if(S.phase==='draw'&&isBot(S.turn))t(1500,draw);
  else if(S.phase==='place'&&isBot(S.turn))t(1300,()=>place(botCell(S.boards[S.card.n-1],S.level)))};
const start=()=>{
  Object.assign(S,{screen:'game',boards:Array.from({length:9},()=>Array(9).fill(null)),won:Array(9).fill(null),
    turn:rnd(2),phase:'toss',pile:fullPile(),used:[],card:null,d:0,extra:0,by:null,last:null,undo:null});
  go()};
const next=()=>{if(!S.extra)S.turn=1-S.turn;S.phase='draw'}; // extra: cards this player may still draw
const draw=()=>{
  if(S.phase!=='draw')return;
  if(!S.pile.length){S.pile=shuffle(S.used);S.used=[]}
  S.card=S.pile.pop();S.d++;S.used.push(S.card);S.last=null;S.undo=null;
  if(S.extra)S.extra--;
  if(S.card.s==='plus')S.extra+=2;
  S.phase=S.card.n?'place':S.card.s==='plus'?'plus':'skip';go()};
const place=i=>{
  if(S.phase!=='place')return;
  const c=S.card.n-1,b=S.boards[c];if(b[i]!==null)return;
  S.undo=null;S.undo=isBot(S.turn)?null:JSON.stringify(S);
  b[i]=S.turn;S.last=[c,i];S.by=S.turn;
  if(winLine(b))S.won[c]=S.turn;else if(!free(b).length)S.won[c]='draw';
  if(S.won[c]!==null){ // a finished court takes its 8 cards, a skip and a plus two out of play
    S.pile=S.pile.filter(k=>k.n!==c+1);S.used=S.used.filter(k=>k.n!==c+1);
    for(const is of [k=>!k.n&&k.s!=='plus',k=>k.s==='plus']){const from=S.used.some(is)?S.used:S.pile,j=from.findIndex(is);if(j>=0)from.splice(j,1)}}
  S.phase='placed';go()};
const settle=()=>{
  if(!open()||Math.abs(count(0)-count(1))>open())S.phase='over';else next();
  go()};

const undo=()=>{if(S.undo&&S.phase==='draw'){const n=S.n,names=S.names,inks=S.inks;S=JSON.parse(S.undo);Object.assign(S,{n,names,inks});go()}};
// do it here, or ask the device that deals the cards
const act=(a,i)=>guest()?Online.ask({t:'act',a,i,n:S.n}):({draw,place,undo,again:start})[a](i);

/* ---------- what travels between devices ---------- */
const int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const okCard=k=>k&&int(k.n,0,9)&&int(k.c,0,3)&&(k.n>0||Object.hasOwn(SKIPS,k.s));
const cleanCard=k=>k.n?{n:k.n,c:k.c}:{n:0,s:k.s,c:k.c};
const read=x=>{ // a checked copy, or null
  if(!x||!['lobby','game'].includes(x.screen)||!int(x.n,0,1e9))return null;
  if(!Array.isArray(x.names)||x.names.length!==2||!Array.isArray(x.inks)||x.inks.length!==2||!x.inks.every(i=>int(i,0,INKS.length-1)))return null;
  const s={screen:x.screen,n:x.n,mode:'net',level:'medium',names:x.names.map(t=>String(t).slice(0,14)),inks:[...x.inks]};
  if(s.screen==='lobby')return s;
  if(!Array.isArray(x.boards)||x.boards.length!==9||!x.boards.every(b=>Array.isArray(b)&&b.length===9&&b.every(v=>v===null||v===0||v===1)))return null;
  if(!Array.isArray(x.won)||x.won.length!==9||!x.won.every(v=>[null,0,1,'draw'].includes(v)))return null;
  if(!int(x.turn,0,1)||!['toss','draw','place','skip','plus','placed','over'].includes(x.phase)||!int(x.d,0,1e6))return null;
  if(x.card!==null&&!okCard(x.card)||['place','placed'].includes(x.phase)&&!x.card?.n||['skip','plus'].includes(x.phase)&&!x.card)return null;
  if(x.last!==null&&!(Array.isArray(x.last)&&x.last.length===2&&x.last.every(v=>int(v,0,8))))return null;
  return Object.assign(s,{boards:x.boards.map(b=>[...b]),won:[...x.won],turn:x.turn,phase:x.phase,d:x.d,extra:int(x.extra,0,99)?x.extra:0,by:int(x.by,0,1)?x.by:null,card:x.card&&cleanCard(x.card),last:x.last&&[...x.last],undo:!!x.undo})};
Online.pack=()=>{const {pile,used,undo,...s}=S;return {...s,undo:!!undo}}; // the friend never receives the order of the pile
Online.read=read;
Online.full=()=>S;
Online.readFull=x=>{const s=read(x);if(!s||s.screen==='lobby')return s;
  if(!int(x.extra,0,99)||![x.pile,x.used].every(p=>Array.isArray(p)&&p.length<=108&&p.every(okCard)))return null;
  return Object.assign(s,{pile:x.pile.map(cleanCard),used:x.used.map(cleanCard),undo:typeof x.undo==='string'?x.undo:null})};
Online.restore=s=>{S=s;schedule()};
Online.liked=()=>({name:/^Player \d$/.test(P.names[0])?'Player 2':P.names[0],ink:P.inks[0]});
Online.joined=c=>{
  if(typeof c?.name==='string')S.names[1]=c.name.slice(0,14)||'Player 2';
  S.inks[1]=int(c?.ink,0,INKS.length-1)?c.ink:1;if(S.inks[1]===S.inks[0])S.inks[1]=(S.inks[0]+1)%INKS.length;
  S.n++};
Online.asked=m=>{ // the friend's tap; the number says which moment it was for, so a repeat does nothing
  if(m.t!=='act'||m.n!==S.n||S.screen!=='game')return false;
  const n=S.n;
  if(m.a==='again'){if(S.phase==='over')start()}
  else if(m.a==='undo'){if(S.undo&&JSON.parse(S.undo).turn===1)undo()}
  else if(S.turn===1){if(m.a==='draw')draw();else if(m.a==='place'&&int(m.i,0,8))place(m.i)}
  return S.n!==n};
Online.merge=(s,p)=>s.n===p.n;
Online.apply=s=>{if(S.mode==='net'&&S.screen===s.screen&&S.n===s.n&&S.live)return render.net();S=s;S.live=true;render()};

/* ---------- drawing ---------- */
const mark=(p,x,y,r,cls='')=>{
  const c=INKS[S.inks[p]][1];
  return `<g class="mk ${cls}" stroke="${c}" transform="translate(${x} ${y}) scale(${r/10})">`+(p===0
    ?'<path pathLength="100" d="M-9-8Q0 0 9 9"/><path pathLength="100" d="M8-9Q1-1-9 8"/>'
    :'<path pathLength="100" d="M2-9C-7-10-11-3-9 3C-6 11 7 11 9 2C11-5 6-10-2-8"/>')+'</g>'};
const icon=p=>`<svg viewBox="-14 -14 28 28" aria-hidden="true">${mark(p,0,0,10)}</svg>`;
const mid=i=>[24+(i%3)*30,24+Math.floor(i/3)*30];
const courtSvg=c=>{
  const b=S.boards[c],w=S.won[c],l=winLine(b),tilt=[-1,1,.6,-.6,1,-1,.8,-.8,.5][c];
  let s=`<g transform="rotate(${tilt} 54 54)"><g fill="none" stroke="#1d1a1e" stroke-width="3.6" stroke-linecap="round"><path d="M39 11Q38 50 40 98"/><path d="M70 10Q69 60 69 98"/><path d="M10 39Q50 38 98 40"/><path d="M11 70Q60 68 97 69"/></g>`;
  b.forEach((p,i)=>{if(p!==null)s+=mark(p,...mid(i),8,S.last&&S.last[0]===c&&S.last[1]===i&&S.phase==='placed'?'new':'')});
  if(l){const [x,y]=mid(l[0]),[u,v]=mid(l[2]),col=INKS[S.inks[w]][1];
    s+=`<path d="M${x-(u-x)*.14} ${y-(v-y)*.14}L${u+(u-x)*.14} ${v+(v-y)*.14}" stroke="${col}" stroke-width="3" stroke-linecap="round"/><path d="M60 5C20 3 3 25 5 58C8 92 35 104 62 102C94 100 106 75 103 46C100 18 80 3 46 8" fill="${col}22" stroke="${col}" stroke-width="3" stroke-linecap="round"/>`}
  if(w==='draw')s+='<rect x="6" y="6" width="96" height="96" rx="8" fill="#fffdf8cc"/><text x="54" y="64" text-anchor="middle" font-family="Gochi Hand,cursive" font-size="30" fill="#5d5360">Draw</text>';
  return s+`</g><circle cx="9" cy="9" r="8.5" fill="#fffdf8" stroke="#d3222f" stroke-width="1.8"/><text x="9" y="14" text-anchor="middle" font-family="Gochi Hand,cursive" font-size="15" fill="#d3222f">${c+1}</text>`};
const ART={
  zero:'<text x="50" y="92" text-anchor="middle" font-family="Gochi Hand,cursive" font-size="84" fill="#231a24">0</text>',
  snail:'<path d="M18 88Q50 96 82 88Q90 84 86 62L80 62Q80 78 66 80L24 82Z" fill="#e9a36b"/><circle cx="46" cy="60" r="24" fill="#c2553b"/><path d="M46 60a5 5 0 0 1 9 3a11 11 0 0 1-20 1a16 16 0 0 1 28-14" fill="none" stroke="#ffe3c2" stroke-width="4" stroke-linecap="round"/><path d="M82 63L78 48M86 63L91 49" stroke="#e9a36b" stroke-width="4" stroke-linecap="round"/><circle cx="78" cy="46" r="3.5" fill="#231a24"/><circle cx="91" cy="47" r="3.5" fill="#231a24"/>',
  moon:'<path d="M62 28A34 34 0 1 0 80 82A30 30 0 0 1 62 28Z" fill="#ffc93c" stroke="#c9930d" stroke-width="2"/><path d="M30 62q5 5 10 0M34 76q6 4 11-1" fill="none" stroke="#231a24" stroke-width="3" stroke-linecap="round"/><g fill="#2e6fdb" font-family="Gochi Hand,cursive"><text x="66" y="58" font-size="22">z</text><text x="77" y="42" font-size="28">z</text></g>',
  cloud:'<path d="M26 70a15 15 0 0 1 2-30a21 21 0 0 1 40-4a17 17 0 0 1 6 34Z" fill="#9db7d6" stroke="#5d7da3" stroke-width="2"/><circle cx="42" cy="52" r="3" fill="#231a24"/><circle cx="60" cy="52" r="3" fill="#231a24"/><path d="M46 62q5-5 10 0" fill="none" stroke="#231a24" stroke-width="2.5" stroke-linecap="round"/><path d="M32 80l-4 12M50 80l-4 12M68 80l-4 12" stroke="#2e6fdb" stroke-width="4" stroke-linecap="round"/>'};
const cardSvg=(k,cls='',st='')=>{
  const open=`<svg class="card ${cls}" style="${st}" viewBox="0 0 100 142" role="img" aria-label="${k?(k.n?'Card '+k.n:SKIPS[k.s]+(k.s==='plus'?', draw two more':', skip')):'Card back'}">`;
  if(!k)return open+'<rect width="100" height="142" rx="12" fill="#fffdf8"/><rect x="6" y="6" width="88" height="130" rx="8" fill="#d3222f"/><g stroke="#fffdf8" stroke-width="6" stroke-linecap="round" fill="none"><path d="M39 41Q38 70 40 101M61 41Q62 70 60 101M20 60Q50 58 80 60M20 82Q50 84 80 82"/></g></svg>';
  if(k.s==='plus')return open+'<rect width="100" height="142" rx="12" fill="#fffdf8"/><rect x="5" y="5" width="90" height="132" rx="9" fill="#ffc93c"/><text x="47" y="80" text-anchor="middle" font-family="Gochi Hand,cursive" font-size="76" fill="#231a24">+2</text><g stroke="#231a24" stroke-width="2.5" fill="#fffdf8"><rect x="30" y="96" width="20" height="29" rx="4" transform="rotate(-9 40 110)"/><rect x="50" y="96" width="20" height="29" rx="4" transform="rotate(9 60 110)"/></g></svg>';
  if(!k.n)return open+`<rect width="100" height="142" rx="12" fill="#fffdf8"/><rect x="3" y="3" width="94" height="136" rx="10" fill="none" stroke="#b9a5b6" stroke-width="2"/>${ART[k.s]}<text x="50" y="126" text-anchor="middle" font-family="Gochi Hand,cursive" font-size="28" fill="#d3222f">Skip</text></svg>`;
  let dots='';
  for(let i=0;i<9;i++)dots+=`<rect x="${35+(i%3)*11}" y="${100+Math.floor(i/3)*11}" width="8" height="8" rx="2" fill="#fff" opacity="${i===k.n-1?1:.32}"/>`;
  return open+`<rect width="100" height="142" rx="12" fill="#fffdf8"/><rect x="5" y="5" width="90" height="132" rx="9" fill="${FACE[k.c]}"/><text x="50" y="87" text-anchor="middle" font-family="Gochi Hand,cursive" font-size="98" fill="#fff">${k.n}</text>${dots}</svg>`};

let shownKey='';
const render=()=>{
  const scr=Online.on&&!Online.ready?'lobby':S.screen;
  for(const s of ['setup','lobby','game'])$(s).hidden=s!==scr;
  if(scr==='setup')return renderSetup();
  render.net();
  if(scr==='lobby')return;
  const ph=S.phase,over=ph==='over',t=S.turn,zoom=ph==='place'||ph==='placed'?S.card.n-1:-1;
  $('plates').className='plates'+(ph==='toss'?' toss':'');
  $('plates').innerHTML=[0,1].map(p=>`<div class="plate ${!over&&ph!=='toss'&&p===t?'on':''}"><span>${icon(p)}</span><b>${esc(name(p))}</b><span class="hand" aria-label="${count(p)} courts">${count(p)}</span></div>`).join('');
  $('sheet').className=zoom>=0?'hasZoom':'';
  $('sheet').innerHTML=S.boards.map((b,c)=>{
    const z=c===zoom,can=z&&ph==='place'&&canAct();
    return `<div class="court ${z?'zoom':''} ${z&&ph==='place'?'fresh':''}" style="transform-origin:${(c%3)*50}% ${Math.floor(c/3)*50}%"><svg viewBox="0 0 108 108" role="img" aria-label="Court ${c+1}">${courtSvg(c)}</svg>${can?`<div class="cells">${b.map((x,i)=>`<button data-i="${i}" ${x!==null?'disabled':''} aria-label="Row ${Math.floor(i/3)+1}, column ${i%3+1}"></button>`).join('')}</div>`:''}</div>`}).join('');
  $('tray').hidden=over;$('over').hidden=!over;
  if(over){
    const a=count(0),b=count(1),w=a===b?-1:a>b?0:1;
    $('res').textContent=w<0?'It is a tie!':w===me()?'You win!':name(w)+' wins!';
    $('resSub').textContent=`${Math.max(a,b)} courts to ${Math.min(a,b)}`+(open()?', too far ahead to be caught.':'.');
    return}
  $('pile').innerHTML=cardSvg()+cardSvg()+cardSvg();
  $('pile').disabled=!(ph==='draw'&&canAct());
  const key=S.d+'|'+(S.card?S.card.n+'|'+S.card.c:'');
  if(key!==shownKey){$('shown').innerHTML=S.card?cardSvg(S.card,'flip'):'<div class="slot"></div>';shownKey=key}
  const who=name(t),act=canAct(),solo=t===me();
  const c=S.last?S.last[0]:0,done=S.last&&S.won[c]!==null;
  const left=S.extra+(S.extra===1?' card':' cards');
  const text={
    plus:[solo?'Two more cards!':who+' gets two more cards',S.extra>2?left+' to draw now':''],
    toss:['Tossing...','Who goes first?'],
    draw:[S.extra?(solo?'Draw again':who+' draws again'):solo?'Your turn':who+"'s turn",act&&S.extra?`Tap the pile, ${left} to go`:act?'Tap the pile to draw a card':isBot(t)?'Drawing a card':'Waiting for a card to be drawn'],
    place:['Court '+(S.card?.n||''),act?'Tap a yellow square':who+' is choosing a square'],
    skip:[(solo?'You skip':who+' skips'),S.card&&!S.card.n?SKIPS[S.card.s]+' card, no mark'+(S.extra?`, but ${left} to go`:' this turn'):''],
    placed:done?(S.won[c]==='draw'?['Court '+(c+1)+' is a draw','Nobody gets it']:[solo?'You win court '+(c+1)+'!':who+' wins court '+(c+1)+'!','']):['Marked','']}[ph];
  $('say').textContent=text[0];$('sub').textContent=text[1];
  $('undo').hidden=!(S.undo&&ph==='draw')||Online.on&&S.by!==me()}; // online, only the one who just marked
// the parts that change when the link changes, without replaying any animation
render.net=()=>{
  const on=Online.on,host=Online.host,friend=name(1-Math.max(0,me()));
  $('net').textContent=on&&S.screen==='game'?Online.status||(Online.friend?'':friend+' is away. The game will wait.'):'';
  $('leave').textContent=$('leave').dataset.ask==='1'?'Tap again to leave this game':on?'Leave game':'New game';
  if(!on)return;
  const here=Online.ready&&Online.friend;
  $('mine').hidden=$('share').hidden=!host||here;$('code').textContent=Online.code;
  $('lt').textContent=!Online.ready?(host?'Invite your friend':'Joining '+Online.code):here?'Ready to play':'Waiting for your friend';
  $('here').hidden=!here;$('here').innerHTML=here?`${icon(0)}<b>${esc(name(0))}</b><span>and</span>${icon(1)}<b>${esc(name(1))}</b>`:'';
  $('wsay').textContent=Online.status||(here?(host?'':friend+' will toss and start.'):host?'Send them the link or the code, and keep this page open.':'Looking for the game...');
  $('wsay').hidden=!$('wsay').textContent;$('toss').hidden=!(host&&here)};

const renderSetup=()=>{
  const seg=(id,list,cur,f)=>{$(id).innerHTML=list.map(([v,l])=>`<button data-v="${v}" aria-pressed="${v===cur}">${l}</button>`).join('');
    $(id).onclick=e=>{const b=e.target.closest('button');if(b){f(b.dataset.v);oops='';keepPrefs();render()}}};
  seg('modes',[['two','One device'],['net','Two devices'],['bot','Computer']],S.mode,v=>S.mode=v);
  seg('levels',[['easy','Easy'],['medium','Medium'],['hard','Hard']],S.level,v=>S.level=v);
  const net=S.mode==='net',r=net&&Online.saved();
  $('levels').hidden=S.mode!=='bot';$('join').hidden=!net;$('oops').textContent=oops;
  $('start').textContent=busy?'Connecting...':net?'Create a game':'Toss and start';$('start').disabled=busy;
  $('resume').hidden=!r||busy;if(r)$('resume').textContent='Carry on with game '+r.code;
  $('fan').innerHTML=[{n:0,s:'snail',c:0},{n:2,c:0},{n:5,c:1},{n:9,c:2},{n:0,s:'plus',c:0}].map((k,i)=>cardSvg(k,'',`transform:rotate(${(i-2)*17}deg)`)).join('');
  $('players').innerHTML=(net?[0]:[0,1]).map(p=>`<div class="who">${icon(p)}${isBot(p)?'<b>Computer</b>':`<input id="name${p}" maxlength="14" aria-label="${net?'Your name':'Name of player '+(p+1)}" value="${esc(S.names[p])}">`}<div class="inks" role="group" aria-label="Pen colour">${INKS.map(([n,c],i)=>`<button data-p="${p}" data-k="${i}" style="--c:${c}" aria-label="${n}" aria-pressed="${S.inks[p]===i}" ${!net&&S.inks[1-p]===i?'disabled':''}><i></i></button>`).join('')}</div></div>`).join('')};

/* ---------- controls ---------- */
$('players').addEventListener('input',e=>{if(e.target.id.startsWith('name')){S.names[+e.target.id.slice(4)]=e.target.value;keepPrefs()}});
$('players').addEventListener('focusin',e=>{if(e.target.matches('input')&&/^Player \d$/.test(e.target.value))e.target.select()});
$('players').addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(!b)return;
  const p=+b.dataset.p,k=+b.dataset.k;if(S.inks[1-p]===k)S.inks[1-p]=S.inks[p];S.inks[p]=k;keepPrefs();render()});
$('start').onclick=async()=>{
  if(S.mode!=='net')return start();
  oops='';busy=true;keepPrefs();render();
  S.screen='lobby';S.names[1]='Player 2';
  try{await Online.create()}catch(e){busy=false;return Online.onClosed(e.message)}
  busy=false;render()};
$('toss').onclick=start;
$('again').onclick=()=>act('again');
$('pile').onclick=()=>{if(S.phase==='draw'&&canAct()){if(guest())$('pile').disabled=true;act('draw')}};
$('sheet').onclick=e=>{const b=e.target.closest('[data-i]');if(!b||!canAct())return;
  if(guest()){if(document.querySelector('.sent'))return;b.classList.add('sent')}act('place',+b.dataset.i)};
$('undo').onclick=()=>act('undo');
const quit=()=>{if(Online.on)Online.leave();home()};
$('cancel').onclick=quit;
$('leave').onclick=()=>{const b=$('leave');
  if(S.phase!=='over'&&b.dataset.ask!=='1'){b.dataset.ask='1';render.net();setTimeout(()=>{b.dataset.ask='';render.net()},3000);return}
  b.dataset.ask='';quit()};
const joinGame=c=>{oops='';S.mode='net';keepPrefs();S.screen='lobby';Online.join(c);render()};
$('join').onsubmit=e=>{e.preventDefault();joinGame($('jcode').value)};
$('resume').onclick=async()=>{oops='';try{await Online.resume()}catch(e){Online.leave(true);Online.onClosed(e.message)}};
$('share').onclick=async()=>{const url=`${location.origin}${location.pathname}?v=${VER}#${Online.code}`,b=$('share');
  try{if(navigator.share)return await navigator.share({title:'Nine Courts',text:`Play Nine Courts with me! Code: ${Online.code}`,url});await navigator.clipboard.writeText(url);b.textContent='Link copied'}
  catch(e){if(e.name==='AbortError')return;b.textContent='Tell them the code: '+Online.code}
  setTimeout(()=>b.textContent='Send invite link',3000)};
Online.onChange=()=>{if(S.screen==='game'&&Online.ready&&!$('game').hidden)render.net();else render()};
Online.onClosed=t=>{oops=t;P.mode='net';home()};

/* ---------- opening the page ---------- */
{const p=peek(PREF);
if(p&&['two','bot','net'].includes(p.mode)&&['easy','medium','hard'].includes(p.level)&&p.names?.length===2&&p.inks?.length===2)P=p;
const s=peek(KEY),invite=Online.tidy(location.hash);
if(invite)history.replaceState(null,'',location.pathname+location.search);
S={screen:'setup',n:0,...structuredClone(P)};
if(invite&&!Online.mine(invite))joinGame(invite); // a host who opens their own link just carries on hosting
else if(!Online.back()&&s?.screen==='game'&&s.mode!=='net'&&int(s.extra,0,99))S=s;
render();schedule()}
addEventListener('hashchange',()=>{if(Online.tidy(location.hash))location.reload()});
