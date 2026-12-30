'use strict';
(()=>{
 const levels={800:'Beginner',1200:'Intermediate',1600:'Advanced',2000:'Expert',2200:'Candidate Master',2300:'FIDE Master',2400:'International Master',2500:'Grandmaster'};
 const PLAN=window.PREMOVE_PLAN, MAX_QUEUE=8;
 let game=null,draft=null,chosen='',thinking=false,request=0,paused=false,problem='',promote=null;
 let queue=[],autoTimer=0,gridSide='',tiles={},animationSerial=0,lastMovesKey='',drag=null,ignoreClick=0;
 window.playThinking=()=>thinking;
 const label=n=>levels[n]+' · '+n+(n<1320?' (estimated)':'');
 const note=n=>n<1320?'Experimental target only. Stockfish’s native Elo floor is 1320; this profile uses reduced search depth. Not calibrated against human players.':'Stockfish’s native UCI Elo target. Strength is calibrated by the engine team’s tests, not certified against human players or Chess.com ratings. Actual strength varies by hardware and time control.';
 function storeDraft(){db.playDraft=draft;save()}
 function moveUci(m){return m.from+m.to+(m.promotion||'')}
 function applyUci(c,u){return c.move({from:u.slice(0,2),to:u.slice(2,4),...(u.length===5?{promotion:u[4]}:{})})}
 function clearQueue(){clearTimeout(autoTimer);autoTimer=0;queue=[];chosen='';promote=null}
 function restore(){
  const d=db.playDraft;if(!d||!Object.hasOwn(levels,d.elo)||!['w','b'].includes(d.human)||!Array.isArray(d.moves)||d.moves.length>600)return;
  try {const c=new Chess();for(const u of d.moves){if(!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u))throw Error('invalid');applyUci(c,u)}game=c;draft=d;paused=!draft.result;chosen='';}catch(e){draft=null;game=null}
 }
 restore();
 function finish(result,reason){
  if(!draft||draft.result)return;
  clearQueue();draft.result=result;draft.reason=reason;paused=false;problem='';
  if(game.history().length){
   game.setHeader('Event','Chess Game Review offline engine game');
   game.setHeader('Date',new Date().toISOString().slice(0,10).replaceAll('-','.'));
   game.setHeader('White',draft.human==='w'?(db.user||'You'):'Stockfish 19');
   game.setHeader('Black',draft.human==='b'?(db.user||'You'):'Stockfish 19');
   game.setHeader(draft.human==='w'?'BlackElo':'WhiteElo',String(draft.elo));game.setHeader('Result',result);
   try{const record=addGame(parse(game.pgn(),{timeClass:'offline',end:Math.floor(Date.now()/1000)}));draft.archiveId=record.id;renderArchive()}catch(e){problem='Could not save this game to the review archive.'}
  }
  storeDraft();render();
 }
 function checkEnd(){
  if(game.isCheckmate()){finish(game.turn()==='w'?'0-1':'1-0','Checkmate');return true}
  if(game.isDraw()){finish('1/2-1/2',game.isStalemate()?'Stalemate':'Draw');return true}
  if(draft.moves.length>=600){finish('1/2-1/2','Local 600 half-move limit');return true}
  return false
 }
 function canInput(){return !!(game&&draft&&!draft.result&&!paused&&!$('play').hidden)}
 function planning(){return thinking||game.turn()!==draft.human||queue.length>0||!!autoTimer}
 function schedulePremove(){
  if(!canInput()||thinking||game.turn()!==draft.human||!queue.length||autoTimer)return;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  autoTimer=setTimeout(()=>{
   autoTimer=0;if(!canInput()||thinking||game.turn()!==draft.human||!queue.length)return;
   const q=queue.shift(),p=game.get(q.from);
   try{
    if(!p||p.color!==draft.human||p.type!==q.type)throw Error('piece moved');
    const m=game.move({from:q.from,to:q.to,...(q.promotion?{promotion:q.promotion}:{})});if(!m)throw Error('illegal');
    commit(m)
   }catch(e){clearQueue();problem='Premove canceled — position changed. Your move.';render()}
  },reduced?0:115)
 }
 function playTurn(){
  if(!canInput()||thinking)return;
  if(game.turn()===draft.human){schedulePremove();return}
  if(running){problem='A review is running. Stop it, then resume this game.';paused=true;clearQueue();render();return}
  if(!E||!E.playMove){problem='The offline engine requires the installed Android app.';paused=true;clearQueue();render();return}
  thinking=true;problem='';request++;render();
  try{E.playMove(JSON.stringify(draft.moves),draft.elo,request)}catch(e){thinking=false;paused=true;clearQueue();problem='Engine could not start.';render()}
 }
 function commit(m){
  draft.moves.push(moveUci(m));chosen='';problem='';storeDraft();
  if(!checkEnd()){render(m);playTurn()}else renderBoard(m)
 }
 function attempt(from,to,promotion){
  if(!canInput())return;
  if(planning()){
   const pos=PLAN.project(game,queue,draft.human),p=pos[from];
   if(queue.length>=MAX_QUEUE){toast('Maximum '+MAX_QUEUE+' premoves. Clear or undo one.');chosen='';render();return}
   if(!p||p.color!==draft.human||!PLAN.targets(pos,from,draft.human).includes(to)){chosen='';renderBoard();return}
   queue.push({from,to,type:p.type,...(promotion?{promotion}:{})});chosen='';problem='';render();schedulePremove();return;
  }
  try{commit(game.move({from,to,...(promotion?{promotion}:{})}))}catch(e){chosen='';renderBoard()}
 }
 function promoteChoice(from,to){
   promote={from,to};const box=$('promotionChoices');box.replaceChildren();
   for(const type of 'qrbn'){const btn=element('button','promotion-piece');btn.type='button';btn.innerHTML=piece({color:draft.human,type});btn.setAttribute('aria-label','Promote to '+({q:'queen',r:'rook',b:'bishop',n:'knight'}[type]));btn.onclick=()=>{const v=promote;promote=null;$('promotionDialog').close();if(v)attempt(v.from,v.to,type)};box.append(btn)}
   $('promotionDialog').showModal()
 }
 function select(sq){
  if(!canInput())return;
  const plan=planning(),pos=plan?PLAN.project(game,queue,draft.human):null,p=plan?pos[sq]:game.get(sq);
  if(p&&p.color===draft.human){chosen=chosen===sq?'':sq;renderBoard();return}
  if(!chosen)return;
  const from=chosen,source=plan?pos[from]:game.get(from);
  const legal=plan?PLAN.targets(pos,from,draft.human):game.moves({square:from,verbose:true}).map(m=>m.to);
  if(!source||!legal.includes(sq)){chosen='';renderBoard();return}
  if(source.type==='p'&&(sq[1]==='8'||sq[1]==='1')){promoteChoice(from,sq);return}
  attempt(from,sq)
 }
 function createGrid(){
  const board=$('playBoard');if(gridSide===draft.human&&board.children.length===64)return;
  board.replaceChildren();tiles={};gridSide=draft.human;
  let files=draft.human==='b'?'hgfedcba':'abcdefgh',ranks=draft.human==='b'?'12345678':'87654321';
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){
    const sq=files[j]+ranks[i],d=element('div','square '+((i+j)%2?'dark':'light'));d.dataset.square=sq;d.setAttribute('role','button');d.tabIndex=0;
    const slot=element('div','piece-slot'),mark=element('span','premove-number');mark.hidden=true;d.append(slot,mark);
    if(j===0)d.append(element('span','coord',ranks[i]));if(i===7)d.append(element('span','coord file',files[j]));
    d.onclick=()=>{if(Date.now()>ignoreClick)select(sq)};d.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();select(sq)}};
    tiles[sq]={d,slot,mark,key:null,dot:null};board.append(d)
  }
 }
 function animateMove(from,to){
  if(!from||!to||!tiles[from]||!tiles[to]||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const source=tiles[from].d.getBoundingClientRect(),dest=tiles[to].d.getBoundingClientRect(),slot=tiles[to].slot,svg=slot.querySelector('svg');
  if(!svg||!svg.animate||!dest.width)return;
  const id=++animationSerial;slot.dataset.animation=String(id);slot.classList.add('animating');
  svg.getAnimations().forEach(a=>a.cancel());
  const a=svg.animate([{transform:'translate('+(source.left-dest.left)+'px,'+(source.top-dest.top)+'px)'},{transform:'translate(0,0)'}],{duration:110,easing:'cubic-bezier(.2,.7,.25,1)'});
  a.onfinish=a.oncancel=()=>{if(slot.dataset.animation===String(id))slot.classList.remove('animating')};
 }
 function renderBoard(move){
  if(!game||!draft)return;
  createGrid();const plan=canInput()&&planning(),projection=plan?PLAN.project(game,queue,draft.human):PLAN.copyPosition(game);
  const last=game.history({verbose:true}).at(-1),legal=chosen?new Set(plan?PLAN.targets(projection,chosen,draft.human):game.moves({square:chosen,verbose:true}).map(m=>m.to)):new Set();
  const marked={};queue.forEach((q,i)=>{marked[q.from]=marked[q.from]||[];marked[q.to]=marked[q.to]||[];marked[q.to].push(i+1)});
  for(const [sq,t] of Object.entries(tiles)){
   const p=projection[sq],key=p?p.color+p.type+db.pieceTheme:'';
   const d=t.d;d.classList.toggle('hl',!!(last&&(last.from===sq||last.to===sq)));
   d.classList.toggle('selected',sq===chosen);d.classList.toggle('queued',!!marked[sq]);
   d.setAttribute('aria-label',sq+(p?' '+(p.color==='w'?'white ':'black ')+({k:'king',q:'queen',r:'rook',b:'bishop',n:'knight',p:'pawn'}[p.type]):''));
   if(t.key!==key){t.slot.replaceChildren();if(p)t.slot.innerHTML=piece(p);t.key=key}
   t.mark.hidden=!(marked[sq]?.length);t.mark.textContent=marked[sq]?.join(',')||'';
   const dot=legal.has(sq)?(p?'legal-capture':'legal-dot'):'';
   if(t.dot&&t.dot.className!==dot){t.dot.remove();t.dot=null}if(dot&&!t.dot){t.dot=element('span',dot);d.append(t.dot)}
  }
  if(move){
   // The projected queue can already show a future destination. Animate only
   // the actual moving piece still visible at its actual destination.
   const v=projection[move.to];if(v?.color===move.color)animateMove(move.from,move.to);
   if(move.isKingsideCastle?.()||move.isQueensideCastle?.()){
    const k=move.to[0]==='g',r=move.to[1];animateMove((k?'h':'a')+r,(k?'f':'d')+r)
   }
  }
 }
 window.redrawPlay=()=>renderBoard();
 function renderQueue(){
  $('premovePanel').hidden=!!draft.result;
  $('premoveText').textContent=queue.length?'Premoves '+queue.length+'/'+MAX_QUEUE:'Queue up to '+MAX_QUEUE+' premoves while Stockfish thinks';
  $('undoPremove').hidden=$('clearPremoves').hidden=!queue.length;
  const list=$('premoveList');list.replaceChildren();queue.forEach((m,i)=>list.append(element('span','premove-chip',(i+1)+'. '+m.from+'→'+m.to+(m.promotion?'='+m.promotion.toUpperCase():''))))
 }
 function render(move){
  $('playSetup').hidden=!!draft;$('playGame').hidden=!draft;if(!draft)return;
  $('playOpponent').textContent=label(draft.elo);
  $('playTop').textContent='Stockfish 19 · '+draft.elo+(draft.elo<1320?' est.':' target');
  $('playBottom').textContent=(db.user||'You')+' · '+(draft.human==='w'?'White':'Black');
  $('playLevelInfo').textContent=note(draft.elo);
  $('playStatus').textContent=problem||(draft.result?(draft.reason+' · '+draft.result):paused?(thinking?'Pausing…':'Paused — tap Resume'):thinking?'Stockfish is thinking…':game.turn()===draft.human?(queue.length?'Executing premove…':game.inCheck()?'Your move · Check':'Your move'):'Opponent’s turn');
  $('playPause').textContent=paused?'Resume':'Pause';$('playPause').disabled=thinking&&paused;$('playPause').hidden=!!draft.result;
  $('playResign').hidden=!!draft.result;$('playResign').disabled=thinking&&paused;
  $('playRematch').hidden=!draft.result;$('playReview').hidden=!draft.result||!draft.archiveId;
  const moves=$('playMoves'),key=draft.moves.join(' ');if(key!==lastMovesKey){lastMovesKey=key;moves.replaceChildren();for(const [i,san] of game.history().entries())moves.append(element('span','play-san',(i%2===0?Math.floor(i/2+1)+'. ':'')+san));moves.scrollLeft=moves.scrollWidth}
  renderQueue();renderBoard(move)
 }
 function setupNote(){$('strengthNote').textContent=note(Number($('opponentLevel').value))}
 $('opponentLevel').onchange=setupNote;setupNote();
 $('beginPlay').onclick=()=>{
  if(thinking||running){toast('Wait for the engine to finish the current task.');return}
  let color=$('playColor').value;if(color==='random')color=Math.random()<.5?'w':'b';
  game=new Chess();draft={elo:Number($('opponentLevel').value),human:color,moves:[],result:null};paused=false;clearQueue();problem='';lastMovesKey='';$('playMoves').replaceChildren();storeDraft();render();playTurn()
 };
 window.showPlay=()=>{render();if(!paused)playTurn()};
 window.pausePlay=()=>{
  if(!draft||draft.result||paused)return;
  paused=true;clearQueue();if(thinking&&E)E.stop();if(!$('play').hidden)render();
 };
 window.playResult=r=>{
  if(!r||Number(r.request)!==request)return;thinking=false;
  if(paused||!draft||draft.result||$('play').hidden){render();return}
  try{commit(applyUci(game,r.move))}catch(e){paused=true;clearQueue();problem='Engine returned an invalid move. Resume to retry.';render()}
 };
 window.playError=r=>{
  if(!r||Number(r.request)!==request)return;thinking=false;
  if(!draft||draft.result){render();return}
  paused=true;clearQueue();problem=String(r.message||'Opponent paused');render();
 };
 $('undoPremove').onclick=()=>{queue.pop();chosen='';if(!queue.length){clearTimeout(autoTimer);autoTimer=0}render()};
 $('clearPremoves').onclick=()=>{clearQueue();render()};
 $('tabPlay').onclick=()=>show('play');$('playAppearance').onclick=openAppearance;$('playLook').onclick=openAppearance;
 $('playPause').onclick=()=>{if(paused){if(thinking)return;paused=false;problem='';render();playTurn()}else window.pausePlay()};
 $('playResign').onclick=()=>$('resignDialog').showModal();
 $('confirmResign').onclick=()=>{$('resignDialog').close();if(thinking&&E)E.stop();finish(draft.human==='w'?'0-1':'1-0','Resigned')};
 $('playRematch').onclick=()=>{if(thinking){toast('Wait for the engine to stop.');return}draft=null;game=null;paused=false;clearQueue();problem='';storeDraft();render()};
 $('playReview').onclick=()=>{let g=db.games.find(x=>x.id===draft.archiveId);if(g){if(thinking){toast('Wait for the engine to stop.');return}openGame(g)}};
 // Drag-to-move in addition to tap-to-move. No action on a canceled gesture.
 const board=$('playBoard');
 board.addEventListener('pointerdown',e=>{if(!canInput()||e.button!==0)return;const d=e.target.closest('.square');if(!d)return;const pos=planning()?PLAN.project(game,queue,draft.human):null,p=pos?pos[d.dataset.square]:game.get(d.dataset.square);if(p?.color!==draft.human)return;drag={sq:d.dataset.square,x:e.clientX,y:e.clientY,id:e.pointerId}});
 board.addEventListener('pointermove',e=>{if(drag&&drag.id===e.pointerId&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>8){drag.moved=true;chosen=drag.sq;renderBoard();try{board.setPointerCapture(e.pointerId)}catch(_){}}});
 board.addEventListener('pointerup',e=>{const d=drag;drag=null;if(!d||!d.moved)return;const t=document.elementFromPoint(e.clientX,e.clientY)?.closest('.square');ignoreClick=Date.now()+300;if(t&&board.contains(t)&&t.dataset.square!==d.sq){chosen=d.sq;select(t.dataset.square)}});
 board.addEventListener('pointercancel',()=>{drag=null;chosen='';renderBoard()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&!$('play').hidden)window.pausePlay()});
})();
