// Premove planning is speculative only. Every queued move is validated again
// against the real, updated game by chess.js before it can enter the game.
(function(root){
 'use strict';
 const file='abcdefgh';
 function square(x,y){return x>=0&&x<8&&y>=1&&y<=8?file[x]+y:null}
 function coord(s){return [file.indexOf(s[0]),+s[1]]}
 function copyPosition(chess){const out={};for(const row of chess.board())for(const p of row)if(p)out[p.square]={type:p.type,color:p.color};return out}
 function targets(pos,from,human){
  const p=pos[from];if(!p||p.color!==human)return [];
  const [x,y]=coord(from),out=[],dir=human==='w'?1:-1;
  function one(dx,dy,allowEmpty=true){const t=square(x+dx,y+dy);if(t&&(!pos[t]||pos[t].color!==human)&&(allowEmpty||pos[t]))out.push(t)}
  function slide(dirs){for(const [dx,dy] of dirs)for(let k=1;k<=7;k++){const t=square(x+dx*k,y+dy*k);if(!t)break;if(!pos[t])out.push(t);else{if(pos[t].color!==human)out.push(t);break}}}
  const ortho=[[1,0],[-1,0],[0,1],[0,-1]],diag=[[1,1],[1,-1],[-1,1],[-1,-1]];
  switch(p.type){
   case 'p':{
    const next=square(x,y+dir),two=square(x,y+2*dir);
    if(next&&!pos[next]){out.push(next);if(y===(human==='w'?2:7)&&two&&!pos[two])out.push(two)}
    // Allow conditional diagonal captures, including anticipated en passant.
    one(-1,dir);one(1,dir);break
   }
   case 'n':for(const [dx,dy] of [[1,2],[-1,2],[1,-2],[-1,-2],[2,1],[-2,1],[2,-1],[-2,-1]])one(dx,dy);break;
   case 'b':slide(diag);break;case 'r':slide(ortho);break;case 'q':slide(ortho.concat(diag));break;
   case 'k':for(const [dx,dy] of ortho.concat(diag))one(dx,dy);
    if(x===4&&y===(human==='w'?1:8)){
      const short=pos['h'+y],long=pos['a'+y];
      if(short&&short.color===human&&short.type==='r'&&!pos['f'+y]&&!pos['g'+y])out.push('g'+y);
      if(long&&long.color===human&&long.type==='r'&&!pos['b'+y]&&!pos['c'+y]&&!pos['d'+y])out.push('c'+y)
    }break;
  }return out
 }
 function apply(pos,m,human){
   const p=pos[m.from];if(!p||p.color!==human||p.type!==m.type||!targets(pos,m.from,human).includes(m.to))return false;
   delete pos[m.from];pos[m.to]={type:m.promotion||p.type,color:human};
   const [x,y]=coord(m.from),[tx]=coord(m.to);if(p.type==='k'&&Math.abs(tx-x)===2){const r=(tx>x?'h':'a')+y,t=(tx>x?'f':'d')+y;pos[t]=pos[r];delete pos[r]}
   return true
 }
 function project(chess,queue,human){const pos=copyPosition(chess);for(const m of queue)if(!apply(pos,m,human))break;return pos}
 const api={targets,project,copyPosition,apply};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PREMOVE_PLAN=api
})(typeof window!=='undefined'?window:globalThis);
