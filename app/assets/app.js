'use strict';
const $=id=>document.getElementById(id), E=window.Native;
const cats=['Brilliant','Great','Best','Excellent','Good','Book','Inaccuracy','Mistake','Miss','Blunder'];
const colors=['#3cbaa6','#7fa1c8','#8ac167','#a6c77e','#bbcc9e','#c9a783','#e9c251','#f19b59','#f1867b','#f05e53'];
const symbols=['!!','!','★','✓','+','▤','?!','?','×','??'];
const color=g=>colors[cats.indexOf(g)]||'#91a9ac';
const sym=g=>symbols[cats.indexOf(g)]||'';
let db={games:[],user:'',auto:false,lastSync:0,boardTheme:'walnut',pieceTheme:'cardinal'};
try{const data=E?E.load():localStorage.getItem('chess-game-review');if(data)db={...db,...JSON.parse(data)}}catch(e){}
let mode='summary',showAllGrades=false,expandedExplanation=false,reviewPosition=0;let archiveTimer;let active=null, ply=0, flipped=false, running=false, syncing=false, lineMode=null, retryMode=false, selectedSq='', pendingUrl='', toastTimer, saveCounter=0;
function save(){try{const s=JSON.stringify(db);if(E){if(!E.save(s))throw Error('Storage full')}else localStorage.setItem('chess-game-review',s);return true}catch(e){toast('Could not save your archive. Check available storage.');return false}}
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),4000)}
function element(tag,cls,txt){let e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e}
function show(page){if(page!=='play'&&window.pausePlay)window.pausePlay();for(let s of ['library','play','review','settings'])$(s).hidden=s!==page;for(let [s,b] of [['library','tabArchive'],['play','tabPlay'],['review','tabReview'],['settings','tabSettings']])$(b).classList.toggle('active',s===page);document.querySelector('.app').classList.toggle('reviewing',page==='review');if(page==='review'){renderReview()}if(page==='play'&&window.showPlay)window.showPlay();if(page==='settings'){$('account').value=db.user;$('auto').checked=db.auto}window.scrollTo(0,0)}
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(36)}
function parse(pgn,meta={}){
 let c=new Chess();c.loadPgn(pgn.trim());
 let h=c.getHeaders(), result=h.Result;
 if(!['1-0','0-1','1/2-1/2'].includes(result))throw Error('Only finished games with a final result are supported.');
 let moves=c.history({verbose:true});if(!moves.length)throw Error('No moves found in PGN.');
 if(moves.length>600)throw Error('Game exceeds the 600 half-move review limit.');
 if(h.Variant&&!/^(standard|chess|from position)$/i.test(h.Variant))throw Error('Only standard chess is supported.');
 let fen=moves[0].before;const uci=moves.map(m=>m.from+m.to+(m.promotion||''));
 let opening=null;for(let m of moves.slice(0,40)){const o=window.OPENINGS?.[m.after.split(' ').slice(0,4).join(' ')];if(o)opening=o}
 const time=meta.end||Date.parse((h.UTCDate||h.Date||'').replace(/\./g,'-'))/1000||0;
 const url=meta.url||h.Link||(/https:\/\/www\.chess\.com\/game\//.test(h.Site)?h.Site:'')||'';
 const id=hash([h.White||'White',h.Black||'Black',time||h.Date,fen,uci.join(' '),result].join('|'));
 return {id,pgn:pgn.trim(),end:time,url,white:h.White||'White',black:h.Black||'Black',ratingW:Number(h.WhiteElo)||1200,ratingB:Number(h.BlackElo)||1200,result,timeClass:meta.timeClass||'',fen,uci,opening:opening?opening.join(' · '):'Unclassified opening',review:[]}
}
function parts(s){s=s.trim().replace(/^\uFEFF/,'');let lines=s.split(/\r?\n/), out=[], cur=[], seenMoves=false;for(let line of lines){if(/^\s*\[\w+\s+"/.test(line)&&seenMoves){out.push(cur.join('\n'));cur=[];seenMoves=false}cur.push(line);if(line.trim()&&!/^\s*\[/.test(line))seenMoves=true}if(cur.some(x=>x.trim()))out.push(cur.join('\n'));return out}
function addGame(g){let old=db.games.find(x=>(g.url&&g.url===x.url)||x.id===g.id);if(old){if(!old.url&&g.url)old.url=g.url;return old}db.games.push(g);return g}
function importText(s){let added=0,last=null,error='';for(let p of parts(s)){try{last=addGame(parse(p));added++}catch(e){error=e.message}}if(!added){toast(error||'No completed games found.');return}save();renderArchive();$('importDialog').close();if(added===1)openGame(last);toast('Imported '+added+' completed game'+(added===1?'':'s')+(error?' · Some skipped':''));
}
function archiveDate(g){return g.end?new Date(g.end*1000).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'Local PGN'}
function playedAs(g){const u=db.user.toLowerCase();return u&&u===g.white.toLowerCase()?'w':u&&u===g.black.toLowerCase()?'b':''}
function resultLabel(g){let side=playedAs(g);if(!side)return g.result;return g.result==='1/2-1/2'?'Draw':(g.result==='1-0')===(side==='w')?'Win':'Loss'}
function renderArchive(){
 $('num').textContent=db.games.length?'· '+db.games.length:'';const box=$('games');box.replaceChildren();let q=$('search').value.toLowerCase(), f=$('filter').value;
 let games=db.games.slice().sort((a,b)=>b.end-a.end).filter(g=>[g.white,g.black,g.opening].join(' ').toLowerCase().includes(q)&&(!f||(f==='reviewed'?g.review?.filter(Boolean).length===g.uci.length:g.timeClass===f)));
 if(!games.length){let d=element('div','empty glass',q||f?'No matching games.':'Your archive is empty. Sync an account or import a PGN.');box.append(d);return}
 // Render archive as scrollable cards, up to 200 initially; additional rows load on demand.
 let offset=0;function append(){for(let g of games.slice(offset,offset+200)){let row=element('div','game glass');let icon=element('div','game-icon','♞');let info=element('div','gameinfo');info.append(element('strong','',g.white+' vs '+g.black),element('small','',archiveDate(g)+' · '+(g.timeClass||'PGN')+' · '+Math.ceil(g.uci.length/2)+' moves'));let end=element('div','gameend',resultLabel(g));if(g.review?.length)end.append(element('div','',g.review.filter(Boolean).length===g.uci.length?'Reviewed':'Partial'));row.append(icon,info,end);row.onclick=()=>openGame(g);box.append(row)}offset+=200;if(offset<games.length){let more=element('button','','Load more games');more.onclick=()=>{more.remove();append()};box.append(more)}}append()
}
let hist=[],phaseCache=[];
function openGame(g){if(running&&active!==g){toast('Stop the ongoing review before switching games.');return}active=g;try{let c=new Chess();c.loadPgn(g.pgn);hist=c.history({verbose:true});phaseCache=hist.map((m,i)=>{if(i<20)return 'Opening';let pos=new Chess(m.before);const nonPawn=pos.board().flat().filter(p=>p&&'nbrq'.includes(p.type)).reduce((n,p)=>n+({n:3,b:3,r:5,q:9}[p.type]),0);return nonPawn<=20?'Endgame':'Middlegame'});}catch(e){toast('PGN could not be loaded');return}
 // Reclassify cached legacy scores without throwing away saved engine data.
 // Legacy scores lack the deeper confirmation required to award Brilliant.
 let migrated=false;
 if(Array.isArray(g.review))g.review.forEach((r,i)=>{
   if(r&&r.gradingVersion!==3&&hist[i]){g.review[i]=classify(i,r);migrated=true}
 });
 if(migrated){g.legacyReview=true;save()}
 ply=0;reviewPosition=0;mode='summary';showAllGrades=!!db.allGrades;expandedExplanation=false;flipped=playedAs(g)==='b';lineMode=null;retryMode=false;selectedSq='';show('review')}
function syncNow(user,months){if(!E){toast('Network import requires the installed app.');return}if(syncing){toast('Import already running.');return}user=user.trim();if(!/^[a-zA-Z0-9_-]{1,40}$/.test(user)){toast('Enter a valid Chess.com username.');return}syncing=true;db.user=user;save();$('syncDialog').close();$('syncOpen').textContent='Importing…';E.sync(user,Number(months));}
window.synced=chunk=>{let count=0;for(let x of chunk.games){try{addGame(parse(x.pgn,x));count++}catch(e){}}save();clearTimeout(archiveTimer);archiveTimer=setTimeout(renderArchive,250);$('syncOpen').textContent='Importing '+chunk.month+'…'};
window.syncDone=x=>{syncing=false;db.lastSync=Date.now();save();$('syncOpen').textContent='↻  Sync games';renderArchive();toast('Import complete · '+x.count+' completed games received.');if(pendingUrl){let g=db.games.find(z=>z.url.replace(/\/$/,'')===pendingUrl.replace(/\/$/,''));if(g){pendingUrl='';openGame(g)}else toast('Shared game not in archive yet. Share its PGN instead.');}};
window.failure=s=>{syncing=false;$('syncOpen').textContent='↻  Sync games';toast(s)};
window.shared=s=>{if(typeof s!=='string')return;const link=s.match(/https:\/\/(?:www\.)?chess\.com\/game\/(?:live|daily)\/\d+/i);if(link&&!/\[White\s/.test(s)){pendingUrl=link[0].replace('https://chess.com/','https://www.chess.com/');let g=db.games.find(x=>x.url===pendingUrl);if(g){openGame(g);return}if(db.user){syncNow(db.user,1)}else{$('user').value='';$('syncDialog').showModal();toast('Enter your username to find the shared finished game.')}return}importText(s)};
const pieceShapes={
 p:'<circle cx="22.5" cy="12" r="6"/><path d="M17 19h11l3 11 5 5v4H9v-4l5-5z"/>',
 r:'<path d="M10 7h6v6h4V7h5v6h4V7h6v12l-4 4 2 10 5 3v4H7v-4l5-3 2-10-4-4z"/>',
 n:'<path d="M9 35l5-7 12-10-3-4-8 9-7-5 10-12 8 2 1-5 9 10 3 10-4 12 4 4H7z"/><circle cx="21" cy="12" r="1.7" class="eye"/>',
 b:'<path d="M22.5 4c1 6 11 10 11 17 0 5-4 8-7 9l4 4 7 3v3H8v-3l7-3 4-4c-3-1-7-4-7-9 0-7 10-11 10.5-17z"/><path class="cut" d="M26 11l-7 10"/>',
 q:'<path d="M8 12l8 9 6.5-11L29 21l8-9-5 19 6 5v4H7v-4l6-5z"/><circle cx="7" cy="10" r="3"/><circle cx="22.5" cy="7" r="3"/><circle cx="38" cy="10" r="3"/>',
 k:'<path d="M20 3h5v6h6v5h-6v5h-5v-5h-6V9h6z"/><path d="M8 23c0-6 7-10 14.5-3C30 13 37 17 37 23l-5 9 5 4v4H8v-4l5-4z"/>'
};
const boardThemes={green:{name:'Green & white',light:'rgb(232,233,215)',dark:'rgb(126,157,101)'},walnut:{name:'Walnut',light:'#f1e2c8',dark:'#a97c58'},slate:{name:'Slate',light:'#e5edf1',dark:'#6c879f'},mono:{name:'Black & white',light:'#f5f5f5',dark:'#292929'}};
const pieceThemes={staunty:'Staunty',cardinal:'Cardinal',classic:'Classic'};
if(!db.appearance19){if(db.boardTheme==='green')db.boardTheme='walnut';if(db.pieceTheme==='staunty')db.pieceTheme='cardinal';db.appearance19=true}
if(!Object.hasOwn(boardThemes,db.boardTheme))db.boardTheme='walnut';
if(!Object.hasOwn(pieceThemes,db.pieceTheme))db.pieceTheme='cardinal';
let vectorSerial=0;
function piece(p,theme=db.pieceTheme){const name=p.color+p.type.toUpperCase();return window.PIECE_VECTORS[theme][name].replaceAll('__PID__','p'+(++vectorSerial)+'-')}
function appearance(){
 document.documentElement.dataset.boardTheme=db.boardTheme;
 document.documentElement.dataset.pieceTheme=db.pieceTheme;
 const boardChoices=$('boardChoices'),pieceChoices=$('pieceChoices');
 boardChoices.replaceChildren();pieceChoices.replaceChildren();
 for(const [id,t] of Object.entries(boardThemes)){
   const btn=element('button','appearance-choice');btn.type='button';btn.dataset.theme=id;btn.setAttribute('aria-pressed',String(db.boardTheme===id));
   const swatch=element('div','board-swatch');for(let i=0;i<4;i++){const sq=element('div');sq.style.backgroundColor=(i===0||i===3)?t.light:t.dark;swatch.append(sq)}
   btn.append(swatch,element('span','',t.name));btn.onclick=()=>setAppearance('boardTheme',id);boardChoices.append(btn)
 }
 for(const [id,name] of Object.entries(pieceThemes)){
   const btn=element('button','appearance-choice');btn.type='button';btn.dataset.theme=id;btn.setAttribute('aria-pressed',String(db.pieceTheme===id));
   const swatch=element('div','piece-swatch');swatch.innerHTML=piece({color:'w',type:'n'},id)+piece({color:'b',type:'q'},id);
   btn.append(swatch,element('span','',name));btn.onclick=()=>setAppearance('pieceTheme',id);pieceChoices.append(btn)
 }
 const prev=$('appearancePreview');prev.replaceChildren();
 const rows=['rnbq','pppp','PPPP','RNBQ'];
 for(let i=0;i<4;i++)for(let j=0;j<4;j++){const v=rows[i][j],sq=element('div','preview-square '+((i+j)%2?'dark':'light'));sq.innerHTML=piece({color:v===v.toUpperCase()?'w':'b',type:v.toLowerCase()});prev.append(sq)}
}
function setAppearance(key,value){
 const old=db[key];db[key]=value;if(!save())db[key]=old;appearance();
 if(active&&mode==='moves'&&!$('review').hidden)drawBoard();if(window.redrawPlay&&!$('play').hidden)window.redrawPlay();
}
function openAppearance(){appearance();$('appearanceDialog').showModal()}
$('reviewAppearance').onclick=openAppearance;
$('settingsAppearance').onclick=openAppearance;
appearance();
function currentFen(){if(lineMode)return lineMode.positions[lineMode.index];if(retryMode)return hist[ply-1].before;return ply?hist[ply-1].after:active.fen}
function displayMove(){return lineMode?(lineMode.index?lineMode.moves[lineMode.index-1]:null):retryMode?null:ply?hist[ply-1]:null}
function squareXY(s){let x=s.charCodeAt(0)-97,y=8-Number(s[1]);return flipped?[7-x,7-y]:[x,y]}
function drawBoard(){
 let chess=new Chess(currentFen()), board=$('board'), m=displayMove(), rec=active.review?.[ply-1];board.replaceChildren();let files=flipped?'hgfedcba':'abcdefgh',ranks=flipped?'12345678':'87654321';
 for(let i=0;i<8;i++)for(let j=0;j<8;j++){const sq=files[j]+ranks[i],p=chess.get(sq), div=element('div','square '+((i+j)%2?'dark':'light'));div.dataset.square=sq;if(m&&(sq===m.from||sq===m.to))div.classList.add('hl');if(sq===selectedSq)div.classList.add('selected');if(p)div.innerHTML=piece(p);if(j===0)div.append(element('span','coord',ranks[i]));if(i===7)div.append(element('span','coord file',files[j]));if(!lineMode&&!retryMode&&m&&sq===m.to&&rec){let b=element('span','badge',sym(rec.grade));b.style.background=color(rec.grade);div.append(b)}div.onclick=()=>tapSquare(sq);board.append(div)}
 if(lineMode&&lineMode.index===0&&lineMode.moves.length){let mv=lineMode.moves[0],[x1,y1]=squareXY(mv.from),[x2,y2]=squareXY(mv.to);let svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','arrowOverlay');svg.setAttribute('viewBox','0 0 8 8');svg.innerHTML='<defs><marker id="arrow" markerWidth="2.6" markerHeight="2.6" refX="2" refY="1.3" orient="auto"><path d="M0 0L2.6 1.3L0 2.6z" fill="#65e4c2"/></marker></defs><path d="M'+(x1+.5)+' '+(y1+.5)+'L'+(x2+.5)+' '+(y2+.5)+'" stroke="#65e4c2" stroke-width=".18" opacity=".9" marker-end="url(#arrow)"/>';board.append(svg)}
 let white=active.white+'  ·  '+active.ratingW,black=active.black+'  ·  '+active.ratingB;$('topPlayer').textContent=flipped?white:black;$('bottomPlayer').textContent=flipped?black:white;
 let score=rec?(hist[ply-1].color==='w'?rec.actual.cp:-rec.actual.cp):0;if(lineMode&&rec)score=hist[ply-1].color==='w'?rec.best.cp:-rec.best.cp;
 let eq=100/(1+Math.exp(-score/330));$('whiteEval').style.height=eq+'%';$('whiteEval').style.top=flipped?'0':'auto';$('whiteEval').style.bottom=flipped?'auto':'0';$('evText').textContent=Math.abs(score)>=9000?(score>0?'+M':'−M'):(score/100).toFixed(1);$('evalBar').setAttribute('aria-label','White perspective evaluation '+$('evText').textContent);$('evalBar').setAttribute('title','White perspective evaluation '+$('evText').textContent);
}
function getLine(fen,pv){let c=new Chess(fen),moves=[],positions=[fen];for(let u of (pv||'').split(' ').filter(Boolean).slice(0,12)){try{let m=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});moves.push(m);positions.push(m.after)}catch(e){break}}return{moves,positions,index:0}}
function notation(fen,pv){return getLine(fen,pv).moves.map(x=>x.san).join(' ')}
function tapSquare(s){if(!retryMode)return;let c=new Chess(currentFen()),p=c.get(s);if(!selectedSq){if(p&&p.color===c.turn()){selectedSq=s;drawBoard()}return}let src=selectedSq;selectedSq='';if(p&&p.color===c.turn()){selectedSq=s;drawBoard();return}try{let m=c.move({from:src,to:s,promotion:'q'}),u=m.from+m.to+(m.promotion||''),r=active.review[ply-1];if(u===r.best.uci){toast('Correct. You found the engine’s best move!');retryMode=false;lineMode=getLine(hist[ply-1].before,r.best.pv);lineMode.index=1;renderReview()}else{toast('Not the engine’s top choice. Try again.');drawBoard()}}catch(e){toast('That move is not legal.');drawBoard()}}
function classify(i,r){
 let m=hist[i],rating=m.color==='w'?active.ratingW:active.ratingB;
 const book=i<40&&!!window.OPENINGS?.[m.after.split(' ').slice(0,4).join(' ')];
 return ReviewGrading.gradeMove(m,r,rating,active.review[i-1],book,Chess,active.review[i-3])
}
function formatEval(l){return l.mate?'Mate '+(l.mate>0?'+':'')+l.mate:(l.cp>=0?'+':'')+(l.cp/100).toFixed(2)}
let renderTimer;window.evaluation=r=>{if(!active||!running||r.i>=hist.length)return;active.review[r.i]=classify(r.i,r);if(++saveCounter%10===0)save();if(!renderTimer)renderTimer=setTimeout(()=>{renderTimer=null;renderReview(false)},130)};
window.reviewDone=x=>{running=false;save();renderReview();renderArchive();toast(typeof x==='string'?x:'Review complete. Saved offline.');};
window.reviewError=s=>{running=false;save();renderReview();toast('Stockfish: '+s)};
function run(){if(window.playThinking&&window.playThinking()){toast('Pause the offline opponent before starting a review.');return}if(!E){toast('Engine requires installed app.');return}if(!active||running)return;active.review=[];active.legacyReview=false;running=true;mode='summary';lineMode=null;retryMode=false;saveCounter=0;active.nodes=Number($('strength').value);renderReview();E.analyze(JSON.stringify({fen:active.fen,moves:active.uci}),active.nodes,Number($('threads').value))}
function jump(n){lineMode=null;retryMode=false;selectedSq='';expandedExplanation=false;ply=Math.max(0,Math.min(hist.length,n));reviewPosition=ply;renderReview()}
function step(delta){if(lineMode){lineMode.index=Math.max(0,Math.min(lineMode.moves.length,lineMode.index+delta));renderReview();return}jump(ply+delta)}
function nextKey(){if(!active)return;if(ply>=hist.length){setMode('summary');return}if(lineMode||retryMode){lineMode=null;retryMode=false}let n=active.review.findIndex((r,i)=>i>=ply&&r&&['Brilliant','Great','Inaccuracy','Mistake','Miss','Blunder'].includes(r.grade));jump(n<0?Math.min(hist.length,ply+1):n+1)}
function gradeDescription(r){let base={Brilliant:'A strong move with a concrete material sacrifice.',Great:'A critical best move; the next choice is substantially weaker.',Best:'Stockfish’s first choice at this search budget.',Excellent:'Nearly as strong as the engine’s first choice.',Good:'A reasonable choice with a small loss in expected outcome.',Book:'This exact position is in the opening reference.',Inaccuracy:'This move gives away some of your advantage.',Mistake:'This move substantially worsens your expected outcome.',Miss:'A missed chance to exploit the opponent’s preceding error.',Blunder:'A large drop in your expected outcome.'};return base[r.grade]}
const keyGrades=['Brilliant','Great','Inaccuracy','Mistake','Miss','Blunder'];
function setMode(m,n){mode=m;lineMode=null;retryMode=false;expandedExplanation=false;selectedSq='';if(n!==undefined){ply=Math.max(0,Math.min(hist.length,n));reviewPosition=ply}renderReview();window.scrollTo(0,0)}
function avgAccuracy(rows){return ReviewGrading.accuracy(rows)}
function accuracyColor(v){return v==='—'?'#9bb2b4':+v>=90?'#91e7c7':+v>=75?'#b8dba4':+v>=60?'#f2d18a':'#f1948e'}
function renderAdvanced(){
 let rows=$('advancedRows');rows.replaceChildren();
 const phase=i=>phaseCache[i];
 for(const [label,filter] of [['Opening',i=>phase(i)==='Opening'],['Tactics',i=>/x|[+#]/.test(hist[i].san)],['Strategy',i=>phase(i)==='Middlegame'&&!/x|[+#]/.test(hist[i].san)],['Endgame',i=>phase(i)==='Endgame']]){
   const row=element('div','advanced-row');row.append(element('span','',label));
   for(const side of ['w','b']){let val=avgAccuracy(active.review.filter((x,i)=>x&&hist[i].color===side&&filter(i)));let e=element('strong','',val==='—'?val:val+'%');e.style.color=accuracyColor(val);row.append(e)}rows.append(row)
 }

}
function insight(g,count){
 if(!count)return 'Analyze this completed game to find the pivotal moves.';
 if(running)return 'Stockfish is reviewing each move on your device. Your results appear as they are calculated.';
 let side=playedAs(g),a=g.review.map((r,i)=>({r,i})).filter(x=>x.r&&(!side||hist[x.i].color===side));
 if(!a.length)return 'Open the board to explore the moves and engine lines.';
 const strongest=a.find(x=>x.r.grade==='Brilliant')||a.find(x=>x.r.grade==='Great');
 let worst=a.reduce((best,x)=>!best||x.r.loss>best.r.loss?x:best,null);
 if(strongest){let m=hist[strongest.i];return 'A pivotal moment came at '+m.before.split(' ')[5]+(m.color==='w'?'. ':'… ')+m.san+'. Explore why that move was so important.'}
 if(worst&&worst.r.loss>.15){let m=hist[worst.i];return 'The biggest change in the position came at '+m.before.split(' ')[5]+(m.color==='w'?'. ':'… ')+m.san+'. Review it to see the stronger alternative.'}
 return 'This was a relatively steady game. Explore the board to compare moves and find opportunities to improve.'
}
function initials(s){return String(s||'?').trim().slice(0,2).toUpperCase()}
function renderSummary(){
 let g=active,count=g.review.filter(Boolean).length;
 $('gameDate').textContent=archiveDate(g);$('match').textContent=g.white+' vs '+g.black;$('opening').textContent=g.opening;$('gameResult').textContent=g.result;
 $('summaryCoach').textContent=insight(g,count);$('playerW').textContent=g.white;$('playerB').textContent=g.black;$('avatarW').textContent=initials(g.white);$('avatarB').textContent=initials(g.black);
 $('avatarW').classList.toggle('winner',g.result==='1-0');$('avatarB').classList.toggle('winner',g.result==='0-1');$('resultW').textContent=g.result==='1-0'?'White · Won':g.result==='0-1'?'White · Lost':'White · Draw';$('resultB').textContent=g.result==='0-1'?'Black · Won':g.result==='1-0'?'Black · Lost':'Black · Draw';
 for(const [side,id] of [['w','ratingW'],['b','ratingB']]){
   const tag=side==='w'?/\[WhiteElo\s+"(\d+)"\]/:/\[BlackElo\s+"(\d+)"\]/,match=g.pgn.match(tag);
   const p=gamePerformance(match?Number(match[1]):NaN,g.review.filter((x,i)=>x&&hist[i].color===side));
   // Do not show a partially analyzed game as a finished performance estimate.
   $(id).textContent=count===hist.length&&p.rating!==null?String(p.rating):'—';
   $(id).title=count!==hist.length?'Analyze all moves first':p.rating===null?'Insufficient non-book moves':p.confidence+' confidence · '+p.moves+' non-book moves'+(p.known?'':' · 1200 starting assumption');
 }
 for(let [side,id] of [['w','accW'],['b','accB']]){$(id).textContent=avgAccuracy(g.review.filter((x,i)=>x&&hist[i].color===side))}
 $('start').hidden=running||count>0;$('stop').hidden=!running;$('continueReview').hidden=running||!count;$('reanalyze').hidden=running||!count;
 $('bar').style.width=(count/hist.length*100)+'%';$('progressText').textContent=running?'Analyzing '+count+' / '+hist.length+' half-moves':count?count+' / '+hist.length+' moves analyzed'+(count===hist.length?(g.legacyReview?' · Complete · Run again for deeper verification':' · Complete'):' · Partial review'):'Ready to analyze · Stockfish 19';

 let c=$('counts');c.replaceChildren();let visible=0;for(let [i,grade] of cats.entries()){
  let w=0,b=0;g.review.forEach((v,j)=>{if(v?.grade===grade){if(hist[j].color==='w')w++;else b++}});
  if(!showAllGrades&&count&&w+b===0)continue;visible++;
  let row=element('div','countrow'),name=element('span','grade-label',grade),wc=element('span','count-number',String(w)),bc=element('span','count-number',String(b)),dot=element('span','grade-medallion',symbols[i]);dot.style.background=colors[i];wc.style.color=bc.style.color=colors[i];row.append(name,wc,dot,bc);row.onclick=()=>{let idx=g.review.findIndex((r,j)=>r?.grade===grade&&j>=ply);if(idx<0)idx=g.review.findIndex(r=>r?.grade===grade);if(idx>=0)setMode('moves',idx+1);else toast('No '+grade.toLowerCase()+' moves')};c.append(row)
 }
 $('expandGrades').hidden=!count;$('expandGrades').textContent=showAllGrades?'⌃  Hide empty categories':'⌄  Show every category';$('expandGrades').setAttribute('aria-expanded',String(showAllGrades));renderAdvanced();graph();
}
function moveExplanation(m,r){if(!m||!r)return 'Review the played move and compare it with Stockfish’s recommendation.';if(r.grade==='Book'){let names={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};if(m.san.startsWith('O-O'))return 'Castling develops the rook and improves king safety. This position is in the opening reference.';if(m.captured)return 'This opening capture follows a recognized line.';return 'Moving the '+names[m.piece]+' to '+m.to+' follows a recognized opening line.'}
 if(r.grade==='Brilliant')return 'A sound piece sacrifice confirmed by deeper analysis. The engine’s continuation shows why the compensation matters.';if(r.grade==='Great')return 'This was a critical choice. The deeper search found that other moves give up substantially more of the position.';if(r.grade==='Best'&&m.san.includes('#'))return 'Checkmate. There is no legal reply.';if(r.grade==='Best'&&m.captured)return 'Capturing on '+m.to+' is Stockfish’s preferred continuation at this search budget.';
 let best=notation(m.before,r.best.uci);if(keyGrades.includes(r.grade)&&r.best.uci!==r.actual.uci)return gradeDescription(r)+' '+best+' was stronger.';return gradeDescription(r)
}
function renderMoves(full=true){
 let g=active,r=g.review?.[ply-1],m=hist[ply-1];
 $('moveNo').textContent=lineMode?'Best '+lineMode.index+'/'+lineMode.moves.length:retryMode?'Find best':ply?(m.before.split(' ')[5]+(m.color==='w'?'. ':'… ')+m.san):'Start';
 drawBoard();$('grade').textContent=retryMode?'Find the strongest move':lineMode?'Best continuation':r?m.san+' · '+r.grade:ply?m.san:'Start position';$('grade').style.color='var(--text)';$('coachBadge').textContent=r?sym(r.grade):'♞';$('coachBadge').style.background=r?color(r.grade):'#86cdbc';$('moveEval').textContent=r?formatEval(lineMode?r.best:r.actual):'—';
 $('explain').textContent=retryMode?'Select a piece, then tap its destination.':lineMode?'Step through the engine’s preferred sequence.':r?moveExplanation(m,r):ply?'This move has not been evaluated.':'Use the arrows or Next to review your moves.';
 $('line').hidden=!expandedExplanation||!r;$('line').textContent=r?'Best '+formatEval(r.best)+' · Played '+formatEval(r.actual)+' · Expected-point loss '+(r.loss*100).toFixed(1)+'% · '+notation(m.before,r.best.pv):'';
 $('best').disabled=!r;$('retry').disabled=!r;$('explainToggle').disabled=!r;$('best').innerHTML=lineMode?'<span>↩</span>Return':'<span>✦</span>Best';$('retry').innerHTML=retryMode?'<span>×</span>Cancel':'<span>↻</span>Retry';$('key').innerHTML=ply>=hist.length? 'Results <span>›</span>':'Next <span>›</span>';
 if(full||running){let strip=$('moveStrip');strip.replaceChildren();if(!ply){let start=element('button','selected','Start');start.onclick=()=>jump(0);strip.append(start)}
 for(let [i,m] of hist.entries()){let x=g.review[i],b=element('button',i===ply-1?'selected':'',m.before.split(' ')[5]+(m.color==='w'?'. ':'… ')+m.san+(x?' '+sym(x.grade):''));if(x)b.style.color=color(x.grade);b.onclick=()=>jump(i+1);strip.append(b)}if(full){let b=strip.querySelector('.selected');if(b)strip.scrollLeft=b.offsetLeft-strip.offsetLeft-(strip.clientWidth-b.clientWidth)/2}}
}
function renderReview(full=true){if(!active)return;$('summaryScreen').hidden=mode!=='summary';$('moveScreen').hidden=mode!=='moves';$('reviewTitle').textContent=mode==='summary'?'Review results':'Move review';$('viewSwitch').disabled=!active.review.some(Boolean);$('viewSwitch').setAttribute('aria-label',mode==='summary'?'Open board walkthrough':'View game results');$('back').setAttribute('aria-label',mode==='summary'?'Back to archive':'Back to results');if(mode==='summary')renderSummary();else renderMoves(full)}
function graph(){
 let cv=$('graph'),w=cv.clientWidth||320,h=cv.clientHeight||69,scale=devicePixelRatio||1;cv.width=w*scale;cv.height=h*scale;let c=cv.getContext('2d');c.scale(scale,scale);c.clearRect(0,0,w,h);c.fillStyle='#484a44';c.fillRect(0,0,w,h);let points=[[0,h/2]];
 active.review.forEach((v,i)=>{if(v){let cp=v.actual.cp*(hist[i].color==='w'?1:-1);points.push([(i+1)/hist.length*w,h/2-Math.tanh(cp/450)*(h/2-5),v.grade])}});
 if(points.length>1){let fill='#f1f0eb';c.beginPath();for(let [i,p] of points.entries())i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]);c.lineTo(points.at(-1)[0],h);c.lineTo(0,h);c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle='#f1f0eb';c.lineWidth=1.5;c.beginPath();for(let [i,p] of points.entries())i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]);c.stroke();for(const [x,y,g] of points)if(keyGrades.includes(g)){c.fillStyle=color(g);c.beginPath();c.arc(x,y,3.8,0,Math.PI*2);c.fill()}}
 c.strokeStyle='#ffffff65';c.lineWidth=1;c.beginPath();c.moveTo(0,h/2);c.lineTo(w,h/2);c.stroke()
}
$('ratingInfo').onclick=()=>$('ratingDialog').showModal();$('viewSwitch').onclick=()=>{if(mode==='moves')setMode('summary');else if(active.review.some(Boolean))setMode('moves',reviewPosition||Math.min(1,hist.length))};$('graph').onclick=e=>{if(active.review.length)setMode('moves',Math.round((e.clientX-$('graph').getBoundingClientRect().left)/$('graph').clientWidth*hist.length))};
$('continueReview').onclick=()=>setMode('moves',reviewPosition||Math.min(1,hist.length));$('reanalyze').onclick=run;$('expandGrades').onclick=()=>{showAllGrades=!showAllGrades;renderSummary()};$('reviewSettings').onclick=()=>{$('alwaysGrades').checked=!!db.allGrades;$('reviewOptions').showModal()};$('alwaysGrades').onchange=()=>{db.allGrades=$('alwaysGrades').checked;showAllGrades=db.allGrades;save();renderReview()};$('jumpSummary').onclick=()=>{$('reviewOptions').close();setMode('summary')};$('explainToggle').onclick=()=>{expandedExplanation=!expandedExplanation;renderMoves(false)};$('sharePgn').onclick=()=>{if(E&&E.sharePgn)E.sharePgn(active.pgn);else if(navigator.clipboard)navigator.clipboard.writeText(active.pgn).then(()=>toast('PGN copied'))};
window.androidBack=()=>{for(const d of document.querySelectorAll('dialog[open]')){d.close();return true}if(!$('review').hidden){if(mode==='moves')setMode('summary');else show('library');return true}if(!$('settings').hidden||!$('play').hidden){show('library');return true}return false};
$('syncOpen').onclick=()=>{$('user').value=db.user;$('syncDialog').showModal()};$('doSync').onclick=()=>syncNow($('user').value,$('months').value);$('importOpen').onclick=()=>{$('pgn').value='';$('importDialog').showModal()};$('doImport').onclick=()=>importText($('pgn').value);$('file').onclick=()=>{if(E)E.pick();else toast('File picker requires Android.')};
$('sample').onclick=()=>{let g=addGame(parse('[Event "Sample completed game"]\n[White "Demo White"]\n[Black "Demo Black"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3# 0-1'.replace('[Result "1-0"]','[Result "0-1"]')));save();renderArchive();openGame(g)};
$('search').oninput=renderArchive;$('filter').onchange=renderArchive;$('back').onclick=()=>mode==='moves'?setMode('summary'):show('library');$('tabArchive').onclick=()=>show('library');$('tabReview').onclick=()=>active?show('review'):toast('Choose a completed game first.');$('tabSettings').onclick=()=>show('settings');$('saveSettings').onclick=()=>{let u=$('account').value.trim();if(u&&!/^[a-zA-Z0-9_-]{1,40}$/.test(u)){toast('Invalid username');return}db.user=u;db.auto=$('auto').checked;save();toast('Preferences saved')};$('flip').onclick=()=>{flipped=!flipped;drawBoard()};$('first').onclick=()=>jump(0);$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);$('last').onclick=()=>jump(hist.length);$('key').onclick=nextKey;$('start').onclick=run;$('stop').onclick=()=>{if(E)E.stop();$('stop').disabled=true;setTimeout(()=>$('stop').disabled=false,800)};$('best').onclick=()=>{if(lineMode){lineMode=null}else{let r=active.review[ply-1];if(!r)return;lineMode=getLine(hist[ply-1].before,r.best.pv);retryMode=false}renderReview()};$('retry').onclick=()=>{retryMode=!retryMode;lineMode=null;selectedSq='';renderReview()};$('license').onclick=()=>{if(E)E.open('https://stockfishchess.org/downloads')};
renderArchive();if(E){E.init();if(db.auto&&db.user&&Date.now()-db.lastSync>30*60*1000)setTimeout(()=>syncNow(db.user,1),800)}
