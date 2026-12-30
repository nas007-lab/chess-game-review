package app.chessgamereview;
import android.app.Activity;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import android.content.*;
import android.net.Uri;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

public class MainActivity extends Activity {
 WebView web;
 ExecutorService engineThread=Executors.newSingleThreadExecutor(), netThread=Executors.newSingleThreadExecutor();
 volatile Process process; volatile boolean cancelled; volatile boolean busy; volatile long job;
 String pending=""; boolean ready=false;
 final int PICK=12;
 @Override public void onCreate(Bundle b){
  super.onCreate(b);
  FrameLayout root=new FrameLayout(this);
  root.setBackgroundColor(0xff141414);
  if(android.os.Build.VERSION.SDK_INT>=30){getWindow().setDecorFitsSystemWindows(false);root.setOnApplyWindowInsetsListener((v,i)->{android.graphics.Insets z=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());v.setPadding(z.left,z.top,z.right,z.bottom);return i;});}
  web=new WebView(this);web.setBackgroundColor(0xff141414);root.addView(web,new FrameLayout.LayoutParams(-1,-1));
  WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setAllowFileAccessFromFileURLs(false);s.setAllowUniversalAccessFromFileURLs(false);
  web.addJavascriptInterface(new Bridge(),"Native");web.setWebViewClient(new WebViewClient(){@Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return true;}});
  setContentView(root);root.requestApplyInsets();readIntent(getIntent());web.loadUrl("file:///android_asset/index.html");
 }
 @Override protected void onNewIntent(Intent i){super.onNewIntent(i);setIntent(i);readIntent(i);}
 void call(String method,Object data){final String val=data==null?"null":data instanceof String?JSONObject.quote((String)data):data.toString();runOnUiThread(()->{if(web!=null)web.evaluateJavascript("window."+method+"("+val+")",null);});}
 void readIntent(Intent i){if(i==null)return;String t=i.getStringExtra(Intent.EXTRA_TEXT);Uri u=i.getParcelableExtra(Intent.EXTRA_STREAM);if(u==null)u=i.getData();if(t!=null&&!t.isEmpty())deliver(t);else if(u!=null&&"content".equals(u.getScheme()))readUri(u);}
 void deliver(String s){runOnUiThread(()->{if(ready)call("shared",s);else pending=s;});}
 void readUri(Uri u){netThread.execute(()->{try(InputStream in=getContentResolver().openInputStream(u)){deliver(read(in,8_000_000));}catch(Exception e){call("failure","Cannot read PGN: "+e.getMessage());}});}
 static String read(InputStream in,int max)throws Exception{ByteArrayOutputStream o=new ByteArrayOutputStream();byte[] b=new byte[16384];int n;while((n=in.read(b))!=-1){if(o.size()+n>max)throw new IOException("File is too large");o.write(b,0,n);}return o.toString("UTF-8");}
 @Override protected void onActivityResult(int r,int c,Intent d){super.onActivityResult(r,c,d);if(r==PICK&&c==RESULT_OK&&d!=null&&d.getData()!=null)readUri(d.getData());}
 @Override public void onBackPressed(){if(web==null){super.onBackPressed();return;}web.evaluateJavascript("window.androidBack && window.androidBack()",v->{if(!"true".equals(v))MainActivity.super.onBackPressed();});}
 @Override protected void onDestroy(){cancel();engineThread.shutdownNow();netThread.shutdownNow();if(web!=null){web.destroy();web=null;}super.onDestroy();}
 void cancel(){cancelled=true;Process p=process;if(p!=null)p.destroy();}
 final class Bridge{
  @JavascriptInterface public String load(){File f=new File(getFilesDir(),"archive.json");if(!f.exists())return "";try(InputStream in=new FileInputStream(f)){return read(in,50_000_000);}catch(Exception e){return "";}}
  @JavascriptInterface public boolean save(String data){if(data.length()>50_000_000)return false;File f=new File(getFilesDir(),"archive.json");android.util.AtomicFile a=new android.util.AtomicFile(f);FileOutputStream o=null;try{o=a.startWrite();o.write(data.getBytes(StandardCharsets.UTF_8));a.finishWrite(o);return true;}catch(Exception e){if(o!=null)a.failWrite(o);return false;}}
  @JavascriptInterface public void sharePgn(String pgn){if(pgn==null||pgn.length()>1000000)return;runOnUiThread(()->{Intent i=new Intent(Intent.ACTION_SEND);i.setType("text/plain");i.putExtra(Intent.EXTRA_TEXT,pgn);startActivity(Intent.createChooser(i,"Share completed game PGN"));});}
  @JavascriptInterface public void init(){runOnUiThread(()->{ready=true;if(!pending.isEmpty()){call("shared",pending);pending="";}});}
  @JavascriptInterface public void pick(){runOnUiThread(()->{Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);i.setType("*/*");i.addCategory(Intent.CATEGORY_OPENABLE);startActivityForResult(i,PICK);});}
  @JavascriptInterface public void open(String s){if(s.startsWith("https://www.chess.com/")||s.startsWith("https://stockfishchess.org/"))runOnUiThread(()->{try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(s)));}catch(Exception ignored){}});}
  @JavascriptInterface public void sync(String username,int months){if(!username.matches("[A-Za-z0-9_-]{1,40}")){call("failure","Enter a valid Chess.com username.");return;}netThread.execute(()->syncGames(username,Math.min(120,Math.max(1,months))));}
  @JavascriptInterface public void analyze(String game,int nodes,int threads){if(busy){call("failure","A review is already running.");return;}busy=true;cancelled=false;long id=++job;engineThread.execute(()->runReview(game,Math.max(5000,Math.min(300000,nodes)),Math.max(1,Math.min(4,threads)),id));}
  @JavascriptInterface public void playMove(String movesJson,int elo,int request){
   if(busy){call("playError",playReply(request,"Engine busy. Try again after the review finishes."));return;}
   if(elo!=800&&elo!=1200&&elo!=1600&&elo!=2000&&elo!=2200&&elo!=2300&&elo!=2400&&elo!=2500){call("playError",playReply(request,"Invalid opponent rating."));return;}
   busy=true;cancelled=false;
   engineThread.execute(()->runPlay(movesJson,elo,request));
  }
  @JavascriptInterface public void stop(){cancel();}
 }
 JSONObject get(String path)throws Exception{
  URL u=new URL("https://api.chess.com"+path);HttpURLConnection c=(HttpURLConnection)u.openConnection();c.setInstanceFollowRedirects(false);c.setConnectTimeout(18000);c.setReadTimeout(30000);c.setRequestProperty("User-Agent","ChessGameReview/1.9 (post-game analysis)");c.setRequestProperty("Accept","application/json");
  try{int status=c.getResponseCode();if(status!=200)throw new IOException("Chess.com returned HTTP "+status+(status==429?" — please try again later":""));try(InputStream in=c.getInputStream()){return new JSONObject(read(in,20_000_000));}}finally{c.disconnect();}
 }
 void syncGames(String user,int months){try{
  String base="/pub/player/"+user.toLowerCase(Locale.ROOT)+"/games/";
  JSONArray archives=get(base+"archives").getJSONArray("archives");int count=0;
  for(int i=archives.length()-1;i>=Math.max(0,archives.length()-months);i--){
   String url=archives.getString(i);String suffix=url.substring(url.length()-7);if(!suffix.matches("[0-9]{4}/[0-9]{2}"))continue;
   JSONObject response=get(base+suffix);JSONArray games=response.getJSONArray("games"), data=new JSONArray();
   for(int a=0;a<games.length();a++){JSONObject g=games.getJSONObject(a);if(!"chess".equals(g.optString("rules"))||g.optString("pgn").isEmpty()||g.optLong("end_time",0)<=0)continue;JSONObject x=new JSONObject();x.put("pgn",g.getString("pgn"));x.put("url",g.optString("url"));x.put("end",g.optLong("end_time"));x.put("timeClass",g.optString("time_class"));data.put(x);if(data.length()>=25){JSONObject chunk=new JSONObject();chunk.put("games",data);chunk.put("month",suffix);call("synced",chunk);count+=data.length();data=new JSONArray();}}
   if(data.length()>0){count+=data.length();JSONObject chunk=new JSONObject();chunk.put("games",data);chunk.put("month",suffix);call("synced",chunk);}
   Thread.sleep(250);
  }
  JSONObject end=new JSONObject();end.put("count",count);end.put("user",user);call("syncDone",end);
 }catch(Exception e){call("failure","Import: "+e.getMessage());}}
 static class Line {
  int cp=0,mate=0,w=0,d=0,l=0,depth=0,mp=1;String uci="",pv="";boolean score=false,bound=false;
  JSONObject json()throws Exception{return new JSONObject().put("cp",cp).put("mate",mate).put("w",w).put("d",d).put("l",l).put("depth",depth).put("uci",uci).put("pv",pv);}
 }
 class Uci implements Closeable {
  final Process p; final BufferedReader r; final BufferedWriter w;
  Uci(int threads)throws Exception{
   String exe=getApplicationInfo().nativeLibraryDir+"/libstockfish.so";
   p=new ProcessBuilder(exe).directory(getFilesDir()).redirectErrorStream(true).start();process=p;
   r=new BufferedReader(new InputStreamReader(p.getInputStream(),StandardCharsets.UTF_8));w=new BufferedWriter(new OutputStreamWriter(p.getOutputStream(),StandardCharsets.UTF_8));
   cmd("uci");boolean sf=false;String x;while((x=r.readLine())!=null){if(x.equals("id name Stockfish 19"))sf=true;if(x.equals("uciok"))break;}if(!sf||x==null)throw new IOException("Stockfish 19 failed to start.");
   cmd("setoption name Threads value "+threads);cmd("setoption name Hash value 64");cmd("setoption name UCI_ShowWDL value true");cmd("isready");while((x=r.readLine())!=null&&!x.equals("readyok")){}if(x==null)throw new IOException("Engine ended unexpectedly.");
  }
  void cmd(String x)throws IOException{w.write(x);w.newLine();w.flush();}
  Line[] find(String pos,int nodes,int pv,String search)throws Exception{
   if(cancelled)throw new InterruptedException();cmd("setoption name MultiPV value "+pv);cmd(pos);cmd("go nodes "+nodes+(search.isEmpty()?"":" searchmoves "+search));
   Line[] lines=new Line[pv];String x, best="";
   while((x=r.readLine())!=null){
    if(cancelled)throw new InterruptedException();
    if(x.startsWith("bestmove ")){best=x.split(" ")[1];break;}
    if(!x.startsWith("info ")||!x.contains(" score ")||!x.contains(" pv "))continue;
    Line l=new Line();String[] a=x.split(" ");for(int k=1;k<a.length-1;k++){
     try{if(a[k].equals("depth"))l.depth=Integer.parseInt(a[++k]);else if(a[k].equals("multipv"))l.mp=Integer.parseInt(a[++k]);else if(a[k].equals("score")){String kind=a[++k];int v=Integer.parseInt(a[++k]);if(kind.equals("cp")){l.cp=v;l.score=true;}else if(kind.equals("mate")){l.mate=v;l.cp=v>0?10000:-10000;l.score=true;}}else if(a[k].equals("lowerbound")||a[k].equals("upperbound"))l.bound=true;else if(a[k].equals("wdl")){l.w=Integer.parseInt(a[++k]);l.d=Integer.parseInt(a[++k]);l.l=Integer.parseInt(a[++k]);}else if(a[k].equals("pv")){l.uci=a[k+1];l.pv=String.join(" ",Arrays.copyOfRange(a,k+1,a.length));break;}}catch(Exception ignored){}
    }
    if(l.score&&!l.bound&&l.mp>=1&&l.mp<=pv)lines[l.mp-1]=l;
   }
   if(x==null||lines[0]==null)throw new IOException("Engine stopped before producing an evaluation. "+best);
   return lines;
  }
  public void close(){try{cmd("quit");}catch(Exception ignored){}p.destroy();process=null;}
 }
 JSONObject playReply(int request,String message){
  JSONObject answer=new JSONObject();try{answer.put("request",request).put("message",message);}catch(Exception ignored){}return answer;
 }
 void runPlay(String movesJson,int elo,int request){
  JSONObject response=null;String error=null;
  try{
   JSONArray moves=new JSONArray(movesJson);if(moves.length()>600)throw new IOException("Game exceeds 600 half moves.");
   StringBuilder position=new StringBuilder("position startpos");
   if(moves.length()>0)position.append(" moves");
   for(int i=0;i<moves.length();i++){String m=moves.getString(i);if(!m.matches("[a-h][1-8][a-h][1-8][qrbn]?"))throw new IOException("Invalid move.");position.append(" ").append(m);}
   if(cancelled)throw new InterruptedException();
   try(Uci engine=new Uci(1)){
    if(cancelled)throw new InterruptedException();
    // Use Stockfish's own strength-limiting selection, without synthetic blunders
    // or post-selection overrides. The 800/1200 profiles use shallow searches below
    // Stockfish's minimum supported UCI_Elo; these are explicitly experimental.
    engine.cmd("setoption name UCI_LimitStrength value true");
    engine.cmd("setoption name UCI_Elo value "+Math.max(1320,elo));
    engine.cmd("ucinewgame");engine.cmd("isready");
    String line;while((line=engine.r.readLine())!=null&&!line.equals("readyok")){if(cancelled)throw new InterruptedException();}
    if(line==null)throw new IOException("Engine did not become ready.");
    engine.cmd(position.toString());
    engine.cmd(elo==800?"go depth 2":elo==1200?"go depth 5":"go movetime 2200");
    while((line=engine.r.readLine())!=null){
      if(cancelled)throw new InterruptedException();
      if(line.startsWith("bestmove ")){
        String move=line.split(" ")[1];
        if(!move.matches("[a-h][1-8][a-h][1-8][qrbn]?"))throw new IOException("No legal move returned.");
        response=new JSONObject().put("request",request).put("move",move);break;
      }
    }
    if(response==null)throw new IOException("Engine stopped before selecting a move.");
   }
  }catch(Exception e){error=cancelled?"Opponent paused.":(e.getMessage()==null?"Engine error":e.getMessage());}
  finally{Process p=process;if(p!=null)p.destroy();process=null;busy=false;}
  if(error!=null)call("playError",playReply(request,error));else call("playResult",response);
 }
 void runReview(String json,int nodes,int threads,long id){
  try{
   JSONObject game=new JSONObject(json);JSONArray moves=game.getJSONArray("moves");String fen=game.optString("fen","");if(fen.contains("\n")||fen.contains("\r")||!fen.matches("[a-zA-Z0-9/ -]+"))throw new IOException("Invalid starting position.");
   String position="position fen "+fen+" moves";
   if(moves.length()>600)throw new IOException("Review is limited to 600 half-moves.");
   try(Uci engine=new Uci(threads)){
    for(int i=0;i<moves.length();i++){
     String m=moves.getString(i);if(!m.matches("[a-h][1-8][a-h][1-8][qrbn]?"))throw new IOException("Invalid move.");
     String current=position.endsWith(" moves")?position.substring(0,position.length()-6):position;
     Line[] best=engine.find(current,nodes,2,"");Line actual=null;
     for(Line l:best)if(l!=null&&m.equals(l.uci))actual=l;
     if(actual==null)actual=engine.find(current,nodes,1,m)[0];
     // Resolve uncertain ratings, significant alternatives and every candidate
     // non-best move using a second, deeper search. Special awards require it.
     boolean verified=false;
     if(best.length>1&&best[1]!=null&&(Math.abs(best[0].cp-best[1].cp)>=65||!best[0].uci.equals(m)||best[0].depth<13||actual.depth<13)){
       int deeper=Math.min(900000,nodes*3);
       best=engine.find(current,deeper,2,"");actual=null;
       for(Line line:best)if(line!=null&&m.equals(line.uci))actual=line;
       if(actual==null)actual=engine.find(current,deeper,1,m)[0];
       verified=true;
     }
     JSONObject result=new JSONObject().put("verified",verified).put("i",i).put("total",moves.length()).put("best",best[0].json()).put("actual",actual.json());
     if(best.length>1&&best[1]!=null)result.put("second",best[1].json());
     call("evaluation",result);
     position+=" "+m;
    }
   }
   call("reviewDone",new JSONObject().put("cancelled",false));
  }catch(Exception e){if(cancelled)call("reviewDone","Stopped. Partial review retained.");else call("reviewError",e.getMessage()==null?"Engine error":e.getMessage());}
  finally{Process p=process;if(p!=null)p.destroy();process=null;busy=false;}
 }
}
