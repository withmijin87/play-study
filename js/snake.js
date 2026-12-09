/* ================= SNAKE GAME (꼬마 뱀) =================
   - 문제는 풍선 게임과 같은 생성기(bQuestion)를 씀 → 모든 과목 지원
   - 정답 먹기: 몸 +2칸, 점수 / 오답 먹기: 몸 -2칸, 하트 -1
   - 벽은 반대편으로 통과, 내 꼬리를 물면 하트 -1 (꼬리는 잘려요)
   - 하트 3개를 다 잃으면 끝 */
var S=null;
var SN_GROW=2, SN_SHRINK=2, SN_MIN=2, SN_START=4;
var SN_DIRS={up:[0,-1], down:[0,1], left:[-1,0], right:[1,0]};

function sTickMs(){
  var d = 330 * Math.max(0.62, 1 - 0.05*Math.floor(S.correct/4));
  if(S.kind==='math') d *= [1,1,1.08,1.25][cfg.lv];
  if(S.kind==='frac') d *= 1.1;
  if(GEN_CFG[S.kind]) d *= GEN_CFG[S.kind].bdur;
  return d;
}
function sDrawHearts(){ var h=''; for(var i=0;i<3;i++) h+='<span class="'+(i<S.hearts?'':'off')+'">❤️</span>'; $('sHearts').innerHTML=h; }
function sNote(t){ var n=$('sNote'); n.textContent=t; n.classList.remove('show','stay'); void n.offsetWidth; n.classList.add('show'); }

/* ---------- 판 크기 ---------- */
function sLayout(){
  var bd=$('sBoard'), W=bd.clientWidth, H=bd.clientHeight;
  if(!S.cols){
    S.cols = W<420 ? 10 : 12;
    var c0=W/S.cols; S.rows=Math.max(8, Math.floor(H/c0));
  }
  S.cell=Math.floor(Math.min(W/S.cols, H/S.rows));
  S.ox=Math.floor((W-S.cell*S.cols)/2); S.oy=Math.floor((H-S.cell*S.rows)/2);
  var cv=$('sCv'), dpr=window.devicePixelRatio||1;
  cv.style.width=W+'px'; cv.style.height=H+'px';
  if(cv.width!==Math.round(W*dpr) || cv.height!==Math.round(H*dpr)){ cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr); }
  S.W=W; S.H=H;
  S.foods.forEach(sPlaceFood);
}

/* ---------- 시작 ---------- */
function newSnake(){
  var pool = WORDS.filter(function(x){ return cfg.letters.has(GL(x)); }); if(cfg.kind==='word') preloadWords(pool);
  if(S) S.token++;
  S={kind:cfg.kind, pool:pool, deck:[], hearts:3, score:0, correct:0, combo:0, maxCombo:0, maxLen:SN_START, wrong:[],
     foods:[], q:null, over:false, started:false, token:(S?S.token:0)+1, cols:0, rows:0,
     dir:'right', queue:[], grow:0, acc:0, lastTs:0, hurtUntil:0, okUntil:0};
  $('bPrompt').innerHTML=''; /* 같은 id(bqm) 겹침 방지 */
  $('sBoard').querySelectorAll('.sfood').forEach(function(e){ e.remove(); });
  $('sScore').textContent='0'; $('sCombo').textContent=''; $('sLen').textContent=SN_START;
  sDrawHearts(); invReset('snake'); rvStart(); show('sgame');
  sLayout();
  var y=Math.floor(S.rows/2), x0=Math.max(SN_START, Math.floor(S.cols/2)-1);
  S.body=[]; for(var i=0;i<SN_START;i++) S.body.push([x0-i, y]);
  S.prev=S.body.map(function(p){ return p.slice(); });
  var n=$('sNote'); n.textContent='방향을 눌러 출발해요!'; n.classList.remove('show'); n.classList.add('stay');
  sWave();
  S.lastTs=performance.now();
  requestAnimationFrame(sLoop);
}

/* ---------- 문제 / 먹이 ---------- */
function sWave(){
  if(S.over) return;
  S.foods.forEach(function(f){ f.el.remove(); }); S.foods=[];
  var q=bQuestion(S); S.q=q;
  q.prompt=q.prompt.replace(/id="bqm"/g,'id="sqm"').replace(/그림 풍선을 터뜨려요/g,'그림을 먹어요').replace(/ 풍선을 터뜨려요/g,'를 먹어요').replace(/풍선/g,'먹이');
  $('sPrompt').innerHTML=q.prompt; rvTag(!!q._rv, $('sPrompt'));
  $('sPrompt').querySelectorAll('[data-say]').forEach(function(e){ e.onclick=function(){ speak(q.say); }; });
  if(q.autoSay){ var tk=S.token; setTimeout(function(){ if(S.token===tk && S.q===q) speak(q.say); }, 250); }
  var items=q.choices.map(function(c){ return {key:c.key, html:c.html, ok:c.key===q.key}; });
  if(S.hearts<3 && Math.random()<0.2) items.push({heart:true, html:'<span class="bl-t" style="font-size:34px">❤️</span>'});
  items.forEach(function(it){ sAddFood(it); });
}
function sFree(fx,fy){
  /* 2x2 칸이 몸·다른 먹이와 겹치지 않고, 머리에서 충분히 떨어져 있는지 */
  var h=S.body[0], d=SN_DIRS[S.dir];
  for(var k=0;k<4;k++){
    var cx=fx+(k%2), cy=fy+(k>>1);
    if(S.body.some(function(p){ return p[0]===cx && p[1]===cy; })) return false;
    if(Math.abs(cx-h[0])+Math.abs(cy-h[1])<4) return false;
    for(var a=1;a<=4;a++){ var ax=(h[0]+d[0]*a+S.cols)%S.cols, ay=(h[1]+d[1]*a+S.rows)%S.rows; if(ax===cx && ay===cy) return false; }
  }
  return !S.foods.some(function(f){ return Math.abs(f.x-fx)<3 && Math.abs(f.y-fy)<3; });
}
function sAddFood(it){
  var spot=null;
  for(var t=0;t<300 && !spot;t++){ var fx=ri(0,S.cols-2), fy=ri(0,S.rows-2); if(sFree(fx,fy)) spot=[fx,fy]; }
  if(!spot){ for(var t2=0;t2<300 && !spot;t2++){ var gx=ri(0,S.cols-2), gy=ri(0,S.rows-2);
    if(!S.foods.some(function(f){ return Math.abs(f.x-gx)<2 && Math.abs(f.y-gy)<2; })) spot=[gx,gy]; } }
  if(!spot) return;
  var el=document.createElement('div'); el.className='sfood'+(it.heart?' heart':'');
  el.innerHTML='<span class="sf-in">'+it.html+'</span>';
  var f={x:spot[0], y:spot[1], it:it, el:el, dead:false};
  $('sBoard').appendChild(el); S.foods.push(f); sPlaceFood(f);
  var imgs=el.querySelectorAll('img'); imgs.forEach(function(im){ if(!im.complete) im.onload=function(){ sFit(f); }; });
}
function sPlaceFood(f){
  var sz=S.cell*2;
  f.el.style.left=(S.ox+f.x*S.cell+2)+'px'; f.el.style.top=(S.oy+f.y*S.cell+2)+'px';
  f.el.style.width=f.el.style.height=(sz-4)+'px'; f.el.style.setProperty('--ts',(sz-4)+'px');
  sFit(f);
}
function sFit(f){
  var inn=f.el.querySelector('.sf-in'); if(!inn) return;
  inn.style.transform='none';
  var room=S.cell*2-14, w=inn.offsetWidth, h=inn.offsetHeight;
  if(w && h){ var k=Math.min(1, room/w, room/h); inn.style.transform='scale('+k.toFixed(3)+')'; }
}
function sFoodAt(x,y){ for(var i=0;i<S.foods.length;i++){ var f=S.foods[i]; if(!f.dead && x>=f.x && x<=f.x+1 && y>=f.y && y<=f.y+1) return f; } return null; }
function sKillFood(f, cls){
  f.dead=true; f.el.classList.add(cls||'gone');
  setTimeout(function(){ f.el.remove(); }, cls==='bad'?450:280);
  S.foods=S.foods.filter(function(o){ return o!==f; });
}

/* ---------- 조작 ---------- */
function sTurn(d){
  if(!S || S.over || $('sgame').hidden) return;
  if(!S.started){
    if(d==='left') return; /* 시작할 때 뒤로는 못 가요 */
    S.started=true; S.dir=d; S.queue=[]; S.acc=0; S.lastTs=performance.now();
    var n=$('sNote'); n.classList.remove('stay'); n.textContent='';
    return;
  }
  var last=S.queue.length ? S.queue[S.queue.length-1] : S.dir, a=SN_DIRS[last], b=SN_DIRS[d];
  if(d===last || (a[0]+b[0]===0 && a[1]+b[1]===0)) return;
  if(S.queue.length<2) S.queue.push(d);
}
document.querySelectorAll('#sPad .sp-b').forEach(function(b){
  b.addEventListener('pointerdown', function(e){ e.preventDefault(); sTurn(b.dataset.d); buzz(8); });
});
(function(){
  var bd=$('sBoard'), x0=null, y0=0;
  bd.addEventListener('pointerdown', function(e){ x0=e.clientX; y0=e.clientY; try{ bd.setPointerCapture(e.pointerId); }catch(_){} });
  bd.addEventListener('pointermove', function(e){
    if(x0===null) return; var dx=e.clientX-x0, dy=e.clientY-y0;
    if(Math.max(Math.abs(dx),Math.abs(dy))<22) return;
    sTurn(Math.abs(dx)>Math.abs(dy) ? (dx>0?'right':'left') : (dy>0?'down':'up'));
    x0=e.clientX; y0=e.clientY;
  });
  bd.addEventListener('pointerup', function(){ x0=null; });
  bd.addEventListener('pointercancel', function(){ x0=null; });
})();
document.addEventListener('keydown', function(e){
  if($('sgame').hidden || !S) return;
  var m={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right',W:'up',S:'down',A:'left',D:'right'}[e.key];
  if(m){ e.preventDefault(); sTurn(m); }
});

/* ---------- 한 칸 이동 ---------- */
function sStep(){
  if(S.queue.length) S.dir=S.queue.shift();
  var d=SN_DIRS[S.dir], h=S.body[0];
  var nx=(h[0]+d[0]+S.cols)%S.cols, ny=(h[1]+d[1]+S.rows)%S.rows;
  S.prev=S.body.map(function(p){ return p.slice(); });
  S.body.unshift([nx,ny]);
  if(S.grow>0) S.grow--; else S.body.pop();
  while(S.prev.length>S.body.length) S.prev.pop();
  while(S.prev.length<S.body.length) S.prev.push(S.prev[S.prev.length-1].slice());
  /* 내 꼬리 물기 */
  for(var i=1;i<S.body.length;i++){
    if(S.body[i][0]===nx && S.body[i][1]===ny){ sBite(i); break; }
  }
  if(S.over) return;
  var f=sFoodAt(nx,ny); if(f) sEat(f);
}
function sBite(i){
  sfx('ng'); buzz(60);
  S.body=S.body.slice(0,Math.max(SN_MIN,i)); S.prev=S.prev.slice(0,S.body.length); S.grow=0;
  $('sLen').textContent=S.body.length;
  S.combo=0; $('sCombo').textContent='';
  sNote('앗, 꼬리를 물었어요!');
  sLoseHeart();
}
function sEat(f){
  if(f.it.heart){
    sfx('pop'); sKillFood(f); S.hearts=Math.min(3,S.hearts+1); sDrawHearts(); sNote('+❤️'); return;
  }
  if(f.it.ok){
    sfx('pop'); sfx('ok'); buzz(25);
    S.combo++; S.maxCombo=Math.max(S.maxCombo,S.combo); S.correct++;
    if(S.combo%5===0) giveItem();
    var pts=10+Math.min(10,(S.combo-1)*2);
    S.score+=pts; $('sScore').textContent=S.score;
    S.grow+=SN_GROW; S.okUntil=performance.now()+500;
    S.maxLen=Math.max(S.maxLen, S.body.length+S.grow); $('sLen').textContent=S.body.length+S.grow;
    sKillFood(f,'yum'); bShowAnswer(S.q, $('sqm')); rvRight(S.kind, S.q.rec, S.q._rv);
    if(S.q.word) speak(S.q.word.w);
    if(S.combo>=3){ var c=$('sCombo'); c.textContent=S.combo+' COMBO!'; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
    if(S.correct%4===0){ sNote('뱀이 빨라져요!'); sfx('lvl'); }
    else sNote('+'+pts);
    S.foods.slice().forEach(function(o){ sKillFood(o); });
    var tk=S.token, q=S.q; setTimeout(function(){ if(S.token===tk && !S.over && S.q===q) sWave(); }, 650);
  }else{
    sfx('ng'); buzz(60); sKillFood(f,'bad');
    S.combo=0; $('sCombo').textContent='';
    var cut=Math.min(SN_SHRINK, S.grow); S.grow-=cut;
    var left=SN_SHRINK-cut; while(left-->0 && S.body.length>SN_MIN){ S.body.pop(); S.prev.pop(); }
    $('sLen').textContent=S.body.length+S.grow;
    var r=S.q.rec, isM=S.kind!=='word';
    if(!S.q._wr){ S.q._wr=1; rvWrong(S.kind, r); }
    if(!S.wrong.some(function(x){ return isM ? (x.text===r.text && x.r===r.r) : x===r; })) S.wrong.push(r);
    sNote('앗, 오답! 몸이 줄었어요');
    sLoseHeart();
  }
}
function sLoseHeart(){
  S.hurtUntil=performance.now()+450;
  if(useShield()) return;
  S.hearts--; sDrawHearts();
  var h=$('sHearts'); h.classList.remove('hit'); void h.offsetWidth; h.classList.add('hit');
  var p=$('sPrompt'); p.classList.remove('shake'); void p.offsetWidth; p.classList.add('shake');
  if(S.hearts<=0) sGameOver();
}
function hintSnake(){
  if(!S || S.over) return false;
  var w=S.foods.filter(function(f){ return !f.dead && !f.it.ok && !f.it.heart; });
  if(!w.length) return false;
  w.forEach(function(f){ sKillFood(f); });
  return true;
}

/* ---------- 그리기 ---------- */
function sColors(){
  return XM ? {a:'#f1e8d0', b:'#e8dcbc', body:['#d9483f','#f6ecd2'], head:'#b8322f', line:'#1b1a17'}
            : {a:'#e3f4dc', b:'#d4ecca', body:['#5fa883','#7cc49b'], head:'#3f8a66', line:'#2f6e52'};
}
function sDraw(t){
  var cv=$('sCv'), dpr=window.devicePixelRatio||1, c=cv.getContext('2d'); c.setTransform(dpr,0,0,dpr,0,0);
  var C=sColors(), cs=S.cell, now=performance.now();
  c.clearRect(0,0,S.W,S.H);
  for(var y=0;y<S.rows;y++) for(var x=0;x<S.cols;x++){ c.fillStyle=(x+y)%2?C.b:C.a; c.fillRect(S.ox+x*cs, S.oy+y*cs, cs, cs); }
  var hurt=now<S.hurtUntil, ok=now<S.okUntil, dead=S.over;
  var pts=S.body.map(function(p,i){
    var q=S.prev[i]||p, dx=p[0]-q[0], dy=p[1]-q[1];
    if(Math.abs(dx)>1 || Math.abs(dy)>1) return [p[0],p[1]]; /* 벽 통과 순간은 끊어 그림 */
    return [q[0]+dx*t, q[1]+dy*t];
  });
  var px_=function(p){ return [S.ox+(p[0]+.5)*cs, S.oy+(p[1]+.5)*cs]; };
  var bw=cs*0.78, cols=dead ? ['#a9b1b6','#c3c9cc'] : hurt ? ['#e0605a','#f2a0a0'] : C.body;
  c.lineCap='round'; c.lineJoin='round';
  for(var pass=0;pass<2;pass++){
    for(var i=pts.length-1;i>=1;i--){
      var a1=pts[i], a2=pts[i-1]; if(Math.abs(a1[0]-a2[0])>1.01 || Math.abs(a1[1]-a2[1])>1.01) continue;
      var P=px_(a1), Q=px_(a2), w=bw*(1-Math.min(0.25,(i-1)*0.012));
      c.strokeStyle = pass===0 ? (dead?'#7d878d':C.line) : cols[i%2];
      c.lineWidth = pass===0 ? w+3 : w;
      c.beginPath(); c.moveTo(P[0],P[1]); c.lineTo(Q[0],Q[1]); c.stroke();
    }
  }
  var H0=px_(pts[0]);
  c.fillStyle = dead ? '#a9b1b6' : hurt ? '#e0605a' : C.head; c.beginPath(); c.arc(H0[0],H0[1],cs*0.5,0,7); c.fill();
  c.strokeStyle = dead?'#7d878d':C.line; c.lineWidth=1.5; c.stroke();
  /* 머리: 눈 + 혀 */
  var h=pts[0], hx=S.ox+(h[0]+.5)*cs, hy=S.oy+(h[1]+.5)*cs, d=SN_DIRS[S.dir], px=-d[1], py=d[0];
  if(ok && !dead){ c.fillStyle='rgba(255,220,90,.45)'; c.beginPath(); c.arc(hx,hy,cs*0.85,0,7); c.fill(); }
  if(!dead && Math.floor(now/400)%3===0){ c.strokeStyle='#e0303a'; c.lineWidth=2; c.beginPath(); c.moveTo(hx+d[0]*cs*.45,hy+d[1]*cs*.45); c.lineTo(hx+d[0]*cs*.72,hy+d[1]*cs*.72); c.stroke(); }
  [1,-1].forEach(function(s){
    var ex=hx+d[0]*cs*.15+px*s*cs*.2, ey=hy+d[1]*cs*.15+py*s*cs*.2;
    c.fillStyle='#fff'; c.beginPath(); c.arc(ex,ey,cs*.13,0,7); c.fill();
    if(dead){ c.strokeStyle='#1b1a17'; c.lineWidth=1.6; c.beginPath(); c.moveTo(ex-cs*.07,ey-cs*.07); c.lineTo(ex+cs*.07,ey+cs*.07); c.moveTo(ex+cs*.07,ey-cs*.07); c.lineTo(ex-cs*.07,ey+cs*.07); c.stroke(); }
    else { c.fillStyle='#1b1a17'; c.beginPath(); c.arc(ex+d[0]*cs*.04,ey+d[1]*cs*.04,cs*.07,0,7); c.fill(); }
  });
}
function sLoop(ts){
  if(!S || $('sgame').hidden) return;
  var tk=S.token, dt=Math.min(250, ts-S.lastTs); S.lastTs=ts;
  if(S.cell && ($('sBoard').clientWidth!==S.W || $('sBoard').clientHeight!==S.H)) sLayout();
  var tick=sTickMs();
  if(S.started && !S.over){
    S.acc+=dt;
    while(S.acc>=tick && !S.over){ S.acc-=tick; sStep(); }
  }
  sDraw(S.started && !S.over ? Math.min(1,S.acc/tick) : 1);
  if(S.token===tk && !$('sgame').hidden) requestAnimationFrame(sLoop);
}

/* ---------- 끝 ---------- */
function sGameOver(){
  if(S.over) return; S.over=true; sfx('fall'); buzz(120);
  sNote('으앙, 하트가 없어요!');
  var tk=S.token; setTimeout(function(){ if(S.token===tk) sFinish(); }, 1300);
}
function sFinish(){
  var best=getBest(), rec = S.score>best && S.score>0;
  if(rec) setBest(S.score);
  rvFlush(); rvResult();
  saveScore('snake', S.kind, S.score, S.wrong.length);
  $('stampBox').innerHTML = rec ? '<div class="stamp"><span>신기록!</span><em>참 잘했어요</em></div>'
                          : S.correct>=20 ? '<div class="stamp"><span>참</span><em style="font-size:32px">잘했어요</em></div>' : '';
  $('resFloor').innerHTML = S.score+'<small>점</small>';
  $('resSub').textContent = (rec ? '새로운 최고 기록이에요! 🎉 · ' : '최고 기록 '+Math.max(best,S.score)+'점 · ') + '정답 '+S.correct+'개 · 최대 길이 '+S.maxLen+'칸 · 최대 콤보 '+S.maxCombo;
  renderWrongs(S.kind, S.wrong);
  $('bestTxt').textContent = bestText();
  $('againBtn').textContent='다시 하기 ↻';
  $('sPrompt').innerHTML='';
  S.token++;
  show('result');
}
$('sQuit').onclick=function(){ if(S && !S.over){ S.hearts=0; sDrawHearts(); sGameOver(); } };
document.addEventListener('visibilitychange', function(){ if(S && !document.hidden){ S.lastTs=performance.now(); } });

/* ---------- 처음 화면 그림 ---------- */
function drawHeroSnake(cv, ts){
  var dpr=window.devicePixelRatio||1, W=cv.clientWidth, H=cv.clientHeight;
  if(cv.width!==Math.round(W*dpr) || cv.height!==Math.round(H*dpr)){ cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr); }
  var c=cv.getContext('2d'), C=sColors(); c.setTransform(dpr,0,0,dpr,0,0);
  var cs=Math.max(14, Math.round(H/7));
  for(var y=0;y*cs<H;y++) for(var x=0;x*cs<W;x++){ c.fillStyle=(x+y)%2?C.b:C.a; c.fillRect(x*cs,y*cs,cs,cs); }
  var span=W+cs*16, hx=((ts/14)%span)-cs*4, n=12, r=cs*0.42;
  function at(px){ return [px, H*0.55+Math.sin(px/(cs*2.2))*H*0.18]; }
  /* 먹이 */
  var fx=W*0.72, fy=H*0.42, eaten = hx>fx-cs*0.3 && hx<fx+cs*6;
  if(!eaten){ c.font=Math.round(cs*1.1)+'px sans-serif'; c.textAlign='center'; c.textBaseline='middle'; c.fillText(XM?'🎁':'🍎', fx, fy); }
  c.lineCap='round';
  for(var pass=0;pass<2;pass++) for(var i=n-1;i>=1;i--){
    var p=at(hx-i*r*1.5), q=at(hx-(i-1)*r*1.5);
    c.strokeStyle=pass===0?C.line:C.body[i%2]; c.lineWidth=pass===0?r*2+3:r*2;
    c.beginPath(); c.moveTo(p[0],p[1]); c.lineTo(q[0],q[1]); c.stroke();
  }
  var hp=at(hx); c.fillStyle=C.head; c.beginPath(); c.arc(hp[0],hp[1],r*1.15,0,7); c.fill(); c.strokeStyle=C.line; c.lineWidth=1.3; c.stroke();
  var h=at(hx), h2=at(hx+2), ang=Math.atan2(h2[1]-h[1],h2[0]-h[0]);
  [1,-1].forEach(function(s){
    var ex=h[0]+Math.cos(ang)*r*.35-Math.sin(ang)*s*r*.45, ey=h[1]+Math.sin(ang)*r*.35+Math.cos(ang)*s*r*.45;
    c.fillStyle='#fff'; c.beginPath(); c.arc(ex,ey,r*.32,0,7); c.fill();
    c.fillStyle='#1b1a17'; c.beginPath(); c.arc(ex+Math.cos(ang)*r*.1,ey+Math.sin(ang)*r*.1,r*.17,0,7); c.fill();
  });
}
