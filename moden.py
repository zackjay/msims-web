# Reka bentuk moden: "jelajah sektor" yang berubah mengikut skrol, animasi muncul, bar kemajuan.
# Dijalankan di dalam ruang nama build.py (guna SECTORS, PRODUCTS, IMG, img, ST, slug, count).

JL_IMG = {
    "padi": ("sawah-jentanam-menanam",
             "Rice transplanter planting seedlings in a flooded paddy field inside the MSIMS simulator",
             "Jentanam padi menanam anak padi di sawah berair di dalam simulator MSIMS"),
    "ikan": IMG["VR Trawl Crew"],
    "sawit": ("sawit-grabber-sisi",
              "Grabber tractor with its arm raised beside a trailer in an oil palm estate, inside the SIM-SAWIT simulator",
              "Traktor grabber dengan lengan terangkat di sisi treler di ladang sawit, di dalam simulator SIM-SAWIT"),
}
JL_SHORT = {"padi": ("Agriculture", "Pertanian"), "ikan": ("Fisheries", "Perikanan"), "sawit": ("Oil palm", "Sawit"),
            "maritim": ("Maritime &amp; ports", "Maritim &amp; pelabuhan"), "bina": ("Construction", "Binaan")}

_n = len(SECTORS)
_panes, _steps = [], []
for _i, (_k, _en, _ms, _who_en, _who_ms, _what_en, _what_ms) in enumerate(SECTORS):
    if _k in JL_IMG:
        _f, _a, _b = JL_IMG[_k]
        _vis = img(_f, _a, _b, sizes="(max-width:900px) 100vw, 640px")
    else:
        _vis = '<div class="jl-art"><i></i><i></i><i></i></div>'
    _panes.append(f'''        <div class="jl-pane{' on' if _i == 0 else ''}" data-s="{_k}">{_vis}
          <p class="jl-cap"><b>{_i + 1:02d}</b><span>[[{JL_SHORT[_k][0]}||{JL_SHORT[_k][1]}]]</span></p>
        </div>''')
    _rows = "\n".join(
        f'''          <li><a href="#{slug(p[3][0])}"><span class="nm">[[{p[3][0]}||{p[3][1]}]]</span><span class="st st-{p[2]}">[[{ST[p[2]][0]}||{ST[p[2]][1]}]]</span></a></li>'''
        for p in PRODUCTS if p[0] == _k)
    _steps.append(f'''      <article class="jl-step{' on' if _i == 0 else ''}" data-s="{_k}">
        <p class="jl-no">{_i + 1:02d} / {_n:02d}</p>
        <h3>[[{_en}||{_ms}]]</h3>
        <p class="who">[[<span class="lbl">Built for the needs of</span>{_who_en}||<span class="lbl">Dibina untuk keperluan</span>{_who_ms}]]</p>
        <ul class="jl-list">
{_rows}
        </ul>
        <button class="btn ghost small" data-go="{_k}">[[View {count[_k]} in the catalogue||Lihat {count[_k]} dalam katalog]]</button>
      </article>''')

JELAJAH = f'''    <div class="jl" id="jelajah">
      <div class="jl-media" aria-hidden="true">
        <div class="jl-frame">
{chr(10).join(_panes)}
          <div class="jl-prog"><i></i></div>
        </div>
      </div>
      <div class="jl-steps">
{chr(10).join(_steps)}
      </div>
    </div>'''

MODEN_CSS = r'''
/* ---------- moden: skrol & animasi ---------- */
/* bar atas (logo, menu, tukar bahasa) sentiasa kekal di atas skrin */
html{scroll-padding-top:calc(var(--top-h,76px) + 14px)}
body{overflow-x:clip;padding-top:var(--top-h,76px)}
.top{position:fixed;top:0;left:0;right:0;z-index:50}
.sp{position:fixed;inset:0 0 auto 0;height:3px;z-index:60;transform-origin:0 50%;transform:scaleX(var(--p,0));background:linear-gradient(90deg,var(--brand),var(--amber));pointer-events:none}
body::before{content:"";position:fixed;inset:-20vh -10vw;z-index:-1;pointer-events:none;
  background:radial-gradient(42vw 42vw at calc(12% + var(--p,0)*60%) calc(18% + var(--p,0)*30%),rgba(78,122,255,.20),transparent 62%),
             radial-gradient(36vw 36vw at calc(88% - var(--p,0)*55%) calc(72% - var(--p,0)*25%),rgba(255,180,58,.09),transparent 60%)}
.top{transition:box-shadow .3s,background .3s}
.top.scrolled{background:rgba(5,11,28,.72);box-shadow:0 10px 30px -18px rgba(0,0,0,.9)}
.btn{border-radius:999px;transition:transform .2s,box-shadow .2s,background .2s,border-color .2s}
.btn:hover{transform:translateY(-2px);box-shadow:0 10px 24px -12px rgba(255,180,58,.55)}
.btn.ghost:hover{box-shadow:0 10px 24px -14px rgba(78,122,255,.7)}
.console{border-radius:18px;overflow:hidden;box-shadow:0 30px 80px -40px rgba(78,122,255,.55)}
.js-rv .hero .console{transform:translateY(calc(var(--sy,0)*-.05px));will-change:transform}
h2{background:linear-gradient(92deg,#fff 30%,#b9c8ff 95%);-webkit-background-clip:text;background-clip:text;color:transparent}
.js-rv [data-rv]{opacity:0;transform:translateY(28px);transition:opacity .75s cubic-bezier(.2,.7,.2,1),transform .75s cubic-bezier(.2,.7,.2,1);transition-delay:var(--d,0ms)}
.js-rv [data-rv].in{opacity:1;transform:none}

/* katalog: kad bersudut bulat dengan jarak */
.prods{gap:18px;border:0;background:none}
.prod{border:1px solid var(--line);border-radius:18px;overflow:hidden;background:linear-gradient(180deg,rgba(22,34,74,.55),rgba(8,14,34,.78));transition:transform .35s cubic-bezier(.2,.7,.2,1),border-color .35s,box-shadow .35s}
.prod:hover{transform:translateY(-6px);border-color:rgba(78,122,255,.75);box-shadow:0 24px 60px -30px rgba(78,122,255,.75)}
.prod .thumb{transition:filter .5s;filter:saturate(.92) brightness(.94)}
.prod:hover .thumb{filter:saturate(1.08) brightness(1.04)}
.filters button{border-radius:999px}
.slides{border-radius:18px;overflow:hidden}

/* latar belakang: jaringan yang bertindak balas kepada tetikus */
#bgfx{position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none}
.bgspot{position:fixed;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(560px circle at var(--mx,50%) var(--my,35%),rgba(78,122,255,.26),transparent 70%)}
.plat-bg{background:rgba(14,24,58,.52)}

/* soalan lazim: akordion */
.faq details{border-top:1px solid var(--line)}
.faq summary{cursor:pointer;list-style:none;position:relative;padding:16px 36px 16px 0;font:600 1.05rem/1.35 var(--f-body);color:var(--ink)}
.faq summary::-webkit-details-marker{display:none}
.faq summary::after{content:"+";position:absolute;right:4px;top:50%;transform:translateY(-50%);color:var(--amber);font:500 1.5rem/1 var(--f-mono);transition:transform .25s}
.faq details[open] summary::after{transform:translateY(-50%) rotate(45deg)}
.faq details p{margin:0 0 16px;color:var(--muted);font-size:.98rem;line-height:1.55}

/* jelajah sektor */
.jl{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);gap:clamp(24px,5vw,72px);align-items:start;margin-top:clamp(24px,4vw,48px)}
.jl-media{position:sticky;top:96px;height:calc(100vh - 128px);min-height:360px;display:flex;align-items:center}
.jl-frame{position:relative;width:100%;aspect-ratio:3/2;max-height:100%;border-radius:22px;overflow:hidden;border:1px solid var(--line);background:#081230;box-shadow:0 40px 90px -45px rgba(78,122,255,.7)}
.jl-pane{position:absolute;inset:0;opacity:0;transform:scale(1.06);transition:opacity .7s ease,transform 1.2s cubic-bezier(.2,.7,.2,1)}
.jl-pane.on{opacity:1;transform:none}
.jl-pane img{width:100%;height:100%;object-fit:cover;display:block}
.jl-pane::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,11,28,0) 45%,rgba(5,11,28,.88))}
.jl-cap{position:absolute;left:22px;bottom:18px;z-index:2;margin:0;display:flex;align-items:baseline;gap:14px;font:600 clamp(1.3rem,2.4vw,2rem)/1 var(--f-head,var(--f-body));letter-spacing:.02em;text-transform:uppercase;color:#fff}
.jl-cap b{font:500 .8rem/1 var(--f-mono);color:var(--amber);letter-spacing:.14em}
.jl-art{position:absolute;inset:0;background:radial-gradient(60% 70% at 70% 30%,rgba(78,122,255,.5),transparent 70%),linear-gradient(160deg,#0b1a48,#050b1c);overflow:hidden}
.jl-art::before{content:"";position:absolute;inset:-40% -20% -10% -20%;background-image:linear-gradient(rgba(120,160,255,.28) 1px,transparent 1px),linear-gradient(90deg,rgba(120,160,255,.28) 1px,transparent 1px);background-size:44px 44px;transform:perspective(520px) rotateX(62deg) translateY(12%);animation:jlgrid 9s linear infinite}
.jl-art i{position:absolute;border:1px solid rgba(255,180,58,.55);border-radius:50%;left:62%;top:34%;width:14%;aspect-ratio:1;transform:translate(-50%,-50%);animation:jlping 3.6s ease-out infinite}
.jl-art i:nth-child(2){animation-delay:1.2s}.jl-art i:nth-child(3){animation-delay:2.4s}
@keyframes jlgrid{to{background-position:0 44px,0 0}}
@keyframes jlping{from{opacity:.9;transform:translate(-50%,-50%) scale(.4)}to{opacity:0;transform:translate(-50%,-50%) scale(3.2)}}
.jl-prog{position:absolute;left:0;right:0;top:0;height:3px;background:rgba(255,255,255,.12);z-index:3}
.jl-prog i{display:block;height:100%;width:100%;transform-origin:0 50%;transform:scaleX(var(--jp,.2));background:var(--amber);transition:transform .6s cubic-bezier(.2,.7,.2,1)}
.jl-step{min-height:78vh;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;gap:14px;padding:6vh 0;opacity:.32;transition:opacity .5s}
.jl-step.on{opacity:1}
.jl-step h3{margin:0;font-size:clamp(1.7rem,3.2vw,2.6rem);line-height:1.08}
.jl-no{margin:0;font:500 .78rem/1 var(--f-mono);letter-spacing:.16em;color:var(--amber)}
.jl-step .who{margin:0;color:var(--muted);max-width:52ch}
.jl-step .lbl{display:block;font:500 .7rem/1.6 var(--f-mono);letter-spacing:.14em;text-transform:uppercase;color:var(--brand)}
.jl-list{list-style:none;margin:6px 0 4px;padding:0;width:100%;border-top:1px solid var(--line)}
.jl-list li{border-bottom:1px solid var(--line);transform:translateX(-14px);opacity:0;transition:transform .55s cubic-bezier(.2,.7,.2,1),opacity .55s}
.jl-step.on .jl-list li{transform:none;opacity:1}
.jl-step.on .jl-list li:nth-child(2){transition-delay:70ms}.jl-step.on .jl-list li:nth-child(3){transition-delay:140ms}.jl-step.on .jl-list li:nth-child(4){transition-delay:210ms}.jl-step.on .jl-list li:nth-child(5){transition-delay:280ms}.jl-step.on .jl-list li:nth-child(6){transition-delay:350ms}.jl-step.on .jl-list li:nth-child(7){transition-delay:420ms}
.jl-list a{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:.72em .2em;text-decoration:none;color:var(--ink);transition:padding .25s,color .25s}
.jl-list a:hover{padding-left:.7em;color:#fff}
.jl-list .nm{font-weight:600}
.jl-list .st{flex:none}
@media (max-width:900px){
  .jl{grid-template-columns:1fr;gap:0}
  .jl-media{top:64px;height:auto;min-height:0;z-index:5;padding:10px 0;background:linear-gradient(180deg,var(--bg) 82%,rgba(5,11,28,0))}
  .jl-frame{aspect-ratio:16/9;border-radius:16px}
  .jl-step{min-height:62vh;padding:5vh 0}
}
@media (prefers-reduced-motion:reduce){
  .jl-pane,.jl-step,.jl-list li,.prod,.btn{transition:none}
  .jl-list li{transform:none;opacity:1}.jl-step{opacity:1}
  .jl-art::before,.jl-art i{animation:none}
}
'''

MODEN_JS = r'''(function(){
  var d=document,root=d.documentElement,rm=window.matchMedia&&matchMedia("(prefers-reduced-motion:reduce)").matches;
  var bar=d.createElement("div");bar.className="sp";bar.setAttribute("aria-hidden","true");d.body.appendChild(bar);
  var top=d.querySelector(".top"),tick=false;
  function onScroll(){
    if(tick)return;tick=true;
    requestAnimationFrame(function(){
      var y=window.scrollY||0,h=root.scrollHeight-window.innerHeight;
      root.style.setProperty("--p",h>0?(y/h).toFixed(4):0);
      if(!rm)root.style.setProperty("--sy",Math.min(y,900));
      if(top)top.classList.toggle("scrolled",y>40);
      tick=false;
    });
  }
  function topH(){if(top)root.style.setProperty("--top-h",top.offsetHeight+"px");}
  topH();window.addEventListener("resize",topH);window.addEventListener("load",topH);
  if(top&&"ResizeObserver" in window)new ResizeObserver(topH).observe(top);
  window.addEventListener("scroll",onScroll,{passive:true});onScroll();

  /* jelajah sektor: gambar dan senarai bertukar mengikut langkah yang sedang dibaca */
  var jl=d.getElementById("jelajah");
  if(jl&&"IntersectionObserver" in window){
    var steps=[].slice.call(jl.querySelectorAll(".jl-step")),panes=[].slice.call(jl.querySelectorAll(".jl-pane"));
    var set=function(k){
      steps.forEach(function(s,i){var on=s.getAttribute("data-s")===k;s.classList.toggle("on",on);if(on)jl.style.setProperty("--jp",(i+1)/steps.length);});
      panes.forEach(function(p){p.classList.toggle("on",p.getAttribute("data-s")===k);});
    };
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting)set(e.target.getAttribute("data-s"));});},{rootMargin:"-45% 0px -45% 0px",threshold:0});
    steps.forEach(function(s){io.observe(s);});
  }

  /* muncul semasa skrol */
  if(rm||!("IntersectionObserver" in window))return;
  var sel=".head,.prod,.slides,#platform .wrap>*:not(.head),#khidmat .wrap>*:not(.head),#klien .wrap>*:not(.head),#soalan .wrap>*,#hubungi .wrap>*:not(.head),.hero .wrap>*";
  var els=[].slice.call(d.querySelectorAll(sel));
  els.forEach(function(el,i){el.setAttribute("data-rv","");if(el.classList.contains("prod"))el.style.setProperty("--d",(i%3)*90+"ms");});
  root.classList.add("js-rv");
  var ro=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add("in");ro.unobserve(e.target);}});},{rootMargin:"0px 0px -8% 0px",threshold:.08});
  els.forEach(function(el){ro.observe(el);});
  setTimeout(function(){els.forEach(function(el){var r=el.getBoundingClientRect();if(r.top<window.innerHeight)el.classList.add("in");});},60);
})();'''

MODEN_JS += r"""
/* Latar belakang: jaringan segi tiga yang membonjol dan menyala di bawah penunjuk tetikus. */
(function(){
  var d=document,root=d.documentElement,rm=window.matchMedia&&matchMedia("(prefers-reduced-motion:reduce)").matches;
  var c=d.createElement("canvas");c.id="bgfx";c.setAttribute("aria-hidden","true");
  var sp=d.createElement("div");sp.className="bgspot";sp.setAttribute("aria-hidden","true");
  d.body.insertBefore(sp,d.body.firstChild);d.body.insertBefore(c,d.body.firstChild);
  var x=c.getContext&&c.getContext("2d");if(!x)return;
  var W=0,H=0,S=84,cols=0,rows=0,px=-1e4,py=0,tx=0,ty=0,has=false,raf=0,t0=performance.now();
  function size(){var r=Math.min(1.5,window.devicePixelRatio||1);W=window.innerWidth;H=window.innerHeight;c.width=Math.round(W*r);c.height=Math.round(H*r);x.setTransform(r,0,0,r,0,0);S=W<700?62:84;cols=Math.ceil(W/S)+3;rows=Math.ceil(H/(S*.86))+3;}
  function frame(now){raf=0;var t=(now-t0)/1000,i,j,k;
    if(!has){tx=W*(.5+.3*Math.sin(t*.23));ty=H*(.45+.27*Math.sin(t*.31+1));}
    if(px<-9e3){px=tx;py=ty;}px+=(tx-px)*.09;py+=(ty-py)*.09;
    root.style.setProperty("--mx",Math.round(px)+"px");root.style.setProperty("--my",Math.round(py)+"px");
    x.clearRect(0,0,W,H);
    var R=W<700?200:320,sy=((window.scrollY||0)*.06)%(S*1.72),ox=-S-(px-W/2)*.02,oy=-S-(py-H/2)*.02-sy,P=[];
    for(j=0;j<rows+2;j++){P[j]=[];for(i=0;i<cols;i++){
      var bx=ox+i*S+(j%2?S/2:0)+Math.sin(t*.5+i*1.7+j*.9)*5,by=oy+j*S*.86+Math.cos(t*.4+i*.8+j*1.3)*5,dx=bx-px,dy=by-py,dd=Math.sqrt(dx*dx+dy*dy),h=dd<R?1-dd/R:0;h*=h;
      if(h&&dd>.01){bx+=dx/dd*h*36;by+=dy/dd*h*36;}
      P[j][i]=[bx,by,h];}}
    var hot=[];x.lineWidth=1;x.strokeStyle="rgba(110,150,255,.1)";x.beginPath();
    for(j=0;j<P.length;j++)for(i=0;i<cols;i++){var a=P[j][i],n=[[i+1,j],[j%2?i+1:i,j+1],[j%2?i:i-1,j+1]];
      for(k=0;k<3;k++){var q=P[n[k][1]]&&P[n[k][1]][n[k][0]];if(!q)continue;var hh=Math.max(a[2],q[2]);
        if(hh>.02)hot.push([a,q,hh]);else{x.moveTo(a[0],a[1]);x.lineTo(q[0],q[1]);}}}
    x.stroke();
    x.lineWidth=1.3;for(k=0;k<hot.length;k++){var e=hot[k];x.strokeStyle=e[2]>.55?"rgba(255,180,58,"+(.2+.7*e[2])+")":"rgba(120,160,255,"+(.12+.8*e[2])+")";x.beginPath();x.moveTo(e[0][0],e[0][1]);x.lineTo(e[1][0],e[1][1]);x.stroke();}
    for(j=0;j<P.length;j++)for(i=0;i<cols;i++){var b=P[j][i];x.fillStyle="rgba(190,210,255,"+(.16+.8*b[2])+")";x.beginPath();x.arc(b[0],b[1],1.1+2.6*b[2],0,6.3);x.fill();}
    if(!rm&&!d.hidden)raf=requestAnimationFrame(frame);
  }
  function go(){if(!raf&&!rm&&!d.hidden)raf=requestAnimationFrame(frame);}
  size();
  if(rm){tx=W*.62;ty=H*.38;has=true;frame(t0);return;}
  window.addEventListener("resize",function(){size();go();});
  window.addEventListener("pointermove",function(e){has=true;tx=e.clientX;ty=e.clientY;},{passive:true});
  d.addEventListener("mouseleave",function(){has=false;});
  d.addEventListener("visibilitychange",go);
  go();
})();
"""
