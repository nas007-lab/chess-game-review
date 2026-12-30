import subprocess,re,json,os
from pathlib import Path
exe=str(next(Path('stockfish').glob('stockfish-*-universal')).resolve())
results=[]
for elo in (800,1200,1600,2000,2200,2300,2400,2500):
 p=subprocess.Popen([exe],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,bufsize=1)
 def send(s):
  p.stdin.write(s+'\n');p.stdin.flush()
 def until(marker):
  lines=[]
  for line in p.stdout:
   line=line.strip();lines.append(line)
   if line.startswith(marker):return lines
  raise RuntimeError('Engine ended '+str(lines[-5:]))
 send('uci');data=until('uciok')
 assert any(l=='id name Stockfish 19' for l in data)
 assert any('option name UCI_Elo' in l and 'min 1320 max 3190' in l for l in data)
 send('setoption name Threads value 1')
 send('setoption name Hash value 64')
 send('setoption name UCI_ShowWDL value true')
 send('setoption name UCI_LimitStrength value true')
 send('setoption name UCI_Elo value '+str(max(1320,elo)))
 send('ucinewgame');send('isready');until('readyok')
 send('position startpos moves e2e4 e7e5 g1f3')
 search='go depth 2' if elo==800 else 'go depth 5' if elo==1200 else 'go movetime 2200'
 send(search)
 data=until('bestmove ')
 move=data[-1].split()[1]
 assert re.fullmatch('[a-h][1-8][a-h][1-8][qrbn]?',move)
 results.append({'target':elo,'uciElo':max(1320,elo),'search':search,'move':move})
 send('quit');p.wait(timeout=4)
 print(elo,move,flush=True)
Path('engine/play-test-results.json').write_text(json.dumps(results,indent=2))
