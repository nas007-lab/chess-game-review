/* Independent, transparent game-quality rating. Not Chess.com's proprietary model. */
(function(root){
  function clamp(x,min,max){return Math.max(min,Math.min(max,x))}
  function gamePerformance(prior, moves) {
    const known=Number.isFinite(prior)&&prior>=100&&prior<=3500;
    const anchor=known?prior:1200;
    // A provisional reference curve, not a population-fitted Elo model.
    const expected=0.075 * Math.exp(-(anchor-1000)/950);
    let lossTotal=0,effective=0,used=0;
    for(const move of moves||[]){
      if(!move||!Number.isFinite(move.loss)||move.grade==='Book')continue;
      let loss=clamp(move.loss,0,1);
      // Only a genuinely forced move is heavily downweighted. Large losses remain informative.
      let weight=1;
      if(loss<0.015){
        if(!move.second)weight=.22;
        else if(Math.abs(move.best?.cp||0)>=550)weight=.45;
      }
      lossTotal+=weight*loss;effective+=weight;used++;
    }
    if(!used||effective<.2)return {rating:null,confidence:'insufficient',moves:used,anchor,known};
    // Shrink short samples towards the player's known starting level, avoiding fake precision.
    const regularized=(lossTotal+5*expected)/(effective+5);
    const shift=clamp(950*Math.log(expected/Math.max(.0005,regularized)),-900,900);
    const value=clamp(Math.round((anchor+shift)/50)*50,100,3500);
    return {rating:value,confidence:effective<5?'low':effective<15?'limited':'normal',moves:used,effective,anchor,known,meanLoss:lossTotal/effective};
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={gamePerformance};
  else root.gamePerformance=gamePerformance;
})(globalThis);
