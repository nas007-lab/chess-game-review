/* Independent expected-point review model, not an official Chess.com implementation. */
(function(root){
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 const value={p:1,n:3,b:3,r:5,q:9,k:0};
 function point(line,rating){
   if(line.mate)return line.mate>0?1:0;
   // Sharper outcome curve for human games; less saturation for moderate advantages.
   const scale=clamp(325-(rating-700)*.075,155,360);
   return 1/(1+Math.exp(-line.cp/scale));
 }
 function net(c,side){return c.board().flat().reduce((s,p)=>s+(p?(p.color===side?1:-1)*value[p.type]:0),0)}
 function soundSacrifice(m,r,Chess){
   // A genuine piece offer must persist beyond immediate exchanges. Follow the
   // opponent's engine-preferred acceptance and at least two subsequent moves.
   // Do not mistake a routine capture/recapture or compulsory move for a sacrifice.
   const c=new Chess(m.before),start=net(c,m.color),pv=(r.actual.pv||'').trim().split(/\s+/);
   if(pv.length<4||c.moves().length<2)return false;
   let sacrificed=false;
   for(let j=0;j<Math.min(pv.length,5);j++){
     const u=pv[j];let x;
     try{x=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})}catch(e){return false}
     if(j===0&&x.san!==m.san)return false;
     if(j===1){
       // A pawn taking a knight after the knight takes one is an exchange, not a piece offer.
       sacrificed=!!x.captured&&'nbrq'.includes(x.captured)&&net(c,m.color)<=start-2;
       if(!sacrificed)return false;
     }
     if(j>=2&&net(c,m.color)>start-2)return false;
   }
   return sacrificed;
 }
 function ordinary(loss,best){return best?'Best':loss<=.02?'Excellent':loss<=.05?'Good':loss<=.10?'Inaccuracy':loss<=.20?'Mistake':'Blunder'}
 function gradeMove(m,r,rating,previous,book,Chess,recentOpponentError){
   const b=point(r.best,rating),a=point(r.actual,rating),s=r.second?point(r.second,rating):null;
   const loss=Math.max(0,b-a),best=r.best.uci===r.actual.uci;
   let grade=ordinary(loss,best);
   if(book&&loss<=.05)grade='Book';
   else {
     const verified=r.verified===true&&r.second&&r.best.depth===r.second.depth&&r.best.cp>=r.second.cp&&r.best.uci!==r.second.uci;
     // Both awards require a second legal candidate and confirmation at higher effort.
     // Better players must clear a larger gap. A winning alternative disqualifies Brilliant.
     const greatGap=clamp(.15+(rating-1000)*.000035,.13,.23);
     if(verified&&s!==null&&loss<=.012&&a>=.49&&s<.78&&b-s>=.08&&
          r.actual.depth>=11&&soundSacrifice(m,r,Chess))grade='Brilliant';
     else if(verified&&best&&s!==null&&b-s>=greatGap&&
         ((b>=.48&&s<.43)||(b>=.69&&s<.60)||b-s>=.25))grade='Great';
     else if((previous?.loss>=.09||recentOpponentError?.loss>=.15)&&loss>.10&&b>=.70&&a<.66)grade='Miss';
   }
   return {...r,grade,loss,expectedBest:b,expectedActual:a,gradingVersion:3};
 }
 function accuracy(rows){
   const moves=(rows||[]).filter(r=>r&&Number.isFinite(r.loss)&&r.grade!=='Book');
   if(!moves.length)return '—';
   // An expected-point loss is nonlinearly penalized; centipawn loss contributes
   // a secondary bounded penalty even in lopsided positions. Weight severe
   // errors more than small equivalent choices, without making one error dispositive.
   let sum=0,weight=0;
   for(const r of moves){
     const loss=clamp(r.loss,0,1);
     let cp=Math.max(0,(r.best?.cp||0)-(r.actual?.cp||0));
     if(Math.abs(r.best?.cp||0)>1000&&Math.abs(r.actual?.cp||0)>1000&&Math.sign(r.best.cp)===Math.sign(r.actual.cp))cp=0;
     const extra=Math.min(.12,Math.max(0,cp-20)/1200);
     const w=(!r.second&&loss<.005)?.35:1+Math.min(.5,loss*1.5);
     sum+=w*100*Math.exp(-5.4*loss-extra);weight+=w;
   }
   return (sum/weight).toFixed(1);
 }
 const api={point,ordinary,gradeMove,accuracy,soundSacrifice};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ReviewGrading=api;
})(globalThis);
