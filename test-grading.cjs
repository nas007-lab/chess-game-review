const assert=require('assert'),vm=require('vm'),fs=require('fs'),G=require('./app/assets/grading.js');
const ctx={window:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync('app/assets/chess.js','utf8'),ctx);const Chess=ctx.window.Chess;
const c=new Chess('4k3/8/8/4p3/3N4/8/8/4K3 w - - 0 1');
const m=c.move('Nf5'); // Pawn can accept a knight offer on f5.
const r={best:{uci:'d4f5',cp:50,depth:16,pv:'d4f5 e5f4'},actual:{uci:'d4f5',cp:50,depth:16,pv:'d4f5 e5f4'},second:{uci:'d4b5',cp:-200,depth:16,pv:'d4b5'},verified:true};
// An illegal/incomplete acceptance line cannot win a Brilliant badge.
assert(!G.soundSacrifice(m,r,Chess));
assert.equal(G.gradeMove(m,r,1500,null,false,Chess).grade,'Great');
assert.equal(G.gradeMove(m,{...r,verified:false},1500,null,false,Chess).grade,'Best');
assert.equal(G.gradeMove(m,{...r,second:null},1500,null,false,Chess).grade,'Best');
assert.equal(G.gradeMove(m,{...r,second:{...r.second,depth:15}},1500,null,false,Chess).grade,'Best');
// Positive synthetic fixture: the accepted offer leaves a real piece deficit.
const pos=new Chess('4k3/8/4p3/8/3N4/8/8/4K3 w - - 0 1');
const offer=pos.move('Nf5');
const pv='d4f5 e6f5 e1e2 e8f7 e2e3';
const sound={...r,actual:{...r.actual,pv},best:{...r.best,pv}};
assert(G.soundSacrifice(offer,sound,Chess));
assert.equal(G.gradeMove(offer,sound,1500,null,false,Chess).grade,'Brilliant');
const alreadyWinning={...sound,second:{...sound.second,cp:650}};
assert.notEqual(G.gradeMove(offer,alreadyWinning,1500,null,false,Chess).grade,'Brilliant');
assert.equal(G.ordinary(.015,false),'Excellent');assert.equal(G.ordinary(.03,false),'Good');assert.equal(G.ordinary(.07,false),'Inaccuracy');assert.equal(G.ordinary(.15,false),'Mistake');assert.equal(G.ordinary(.25,false),'Blunder');
const perfect={loss:0,grade:'Best',best:{cp:20},actual:{cp:20},second:{cp:0}},bad={loss:.25,grade:'Blunder',best:{cp:120},actual:{cp:-200},second:{cp:100}};
assert.equal(G.accuracy([perfect]),'100.0');assert.ok(Number(G.accuracy([perfect,bad]))<80);
assert.equal(G.accuracy([{...perfect,grade:'Book'}]),'—');
console.log('PASS conservative special awards, no unconfirmed Great/Brilliant, expected-point bands, accuracy severity and book exclusion.');
