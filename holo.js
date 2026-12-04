/* Grafik gerakan "imbasan hologram" rig simulator (kanvas 2D, tanpa fail video).
   Tatabahasa gaya: rangka dawai diimbas, kotak sasaran mengunci bahagian, nilai bergolek lalu dikunci. */
(function(){
  var c=document.getElementById("holo");if(!c||!c.getContext)return;
  var x=c.getContext("2d"),W=0,H=0,K=1,rm=window.matchMedia&&matchMedia("(prefers-reduced-motion:reduce)").matches;
  var HUE="150,182,255",ACC="255,180,58",FD='"Saira Condensed","Arial Narrow",sans-serif',FM='"JetBrains Mono",ui-monospace,monospace';
  function ms(){return (document.documentElement.lang||"en").toLowerCase().indexOf("ms")===0;}
  /* ---- model: senarai segmen [x1,y1,z1,x2,y2,z2]; y ke atas, -z ke hadapan (skrin) ---- */
  function box(a,cx,cy,cz,w,h,d){var X=[cx-w/2,cx+w/2],Y=[cy-h/2,cy+h/2],Z=[cz-d/2,cz+d/2],i,j;
    for(i=0;i<2;i++)for(j=0;j<2;j++){a.push([X[0],Y[i],Z[j],X[1],Y[i],Z[j]],[X[i],Y[0],Z[j],X[i],Y[1],Z[j]],[X[i],Y[j],Z[0],X[i],Y[j],Z[1]]);}}
  function rect(a,p){for(var i=0;i<4;i++){var q=p[i],r=p[(i+1)%4];a.push([q[0],q[1],q[2],r[0],r[1],r[2]]);}}
  function ring(a,cx,cy,cz,r,n,tilt){var p=null,i,t,q;for(i=0;i<=n;i++){t=i/n*Math.PI*2;q=[cx+Math.cos(t)*r,cy+Math.sin(t)*r*Math.cos(tilt),cz+Math.sin(t)*r*Math.sin(tilt)];if(p)a.push([p[0],p[1],p[2],q[0],q[1],q[2]]);p=q;}}
  var PY=.42,base=[],plat=[],seat=[],ctrl=[],scr=[];
  rect(base,[[-.85,0,-.65],[.85,0,-.65],[.85,0,.65],[-.85,0,.65]]);base.push([-.85,0,0,.85,0,0],[0,0,-.65,0,0,.65]);
  rect(plat,[[-.65,PY,-.5],[.65,PY,-.5],[.65,PY,.5],[-.65,PY,.5]]);plat.push([-.65,PY,0,.65,PY,0],[-.22,PY,-.5,-.22,PY,.5],[.22,PY,-.5,.22,PY,.5]);
  box(seat,0,PY+.11,.22,.5,.14,.5);box(seat,0,PY+.5,.5,.46,.6,.08);box(seat,0,PY+.9,.5,.24,.16,.07);seat.push([0,PY,.22,0,PY+.04,.22]);
  ctrl.push([0,PY,-.32,0,PY+.22,-.3],[0,PY+.22,-.3,0,PY+.47,-.1]);ring(ctrl,0,PY+.47,-.1,.17,20,.95);
  ctrl.push([0,PY+.47,-.1,.15,PY+.52,-.03],[0,PY+.47,-.1,-.15,PY+.52,-.03],[0,PY+.47,-.1,0,PY+.37,-.24]);
  rect(ctrl,[[-.2,PY+.02,-.44],[-.08,PY+.02,-.44],[-.08,PY+.12,-.36],[-.2,PY+.12,-.36]]);rect(ctrl,[[.08,PY+.02,-.44],[.2,PY+.02,-.44],[.2,PY+.12,-.36],[.08,PY+.12,-.36]]);
  box(ctrl,.47,PY+.05,.12,.14,.1,.2);ctrl.push([.47,PY+.1,.12,.47,PY+.36,.08]);ring(ctrl,.47,PY+.38,.08,.035,8,1.2);
  box(ctrl,-.47,PY+.05,.12,.14,.1,.2);ctrl.push([-.47,PY+.1,.12,-.47,PY+.36,.08]);ring(ctrl,-.47,PY+.38,.08,.035,8,1.2);
  scr.push([0,0,-.65,0,.9,-.86],[-.3,0,-.65,0,.5,-.78],[.3,0,-.65,0,.5,-.78]);
  rect(scr,[[-.42,.9,-.86],[.42,.9,-.86],[.42,1.38,-.86],[-.42,1.38,-.86]]);
  rect(scr,[[.42,.9,-.86],[1.02,.9,-.46],[1.02,1.38,-.46],[.42,1.38,-.86]]);rect(scr,[[-.42,.9,-.86],[-1.02,.9,-.46],[-1.02,1.38,-.46],[-.42,1.38,-.86]]);
  scr.push([-.3,1.02,-.86,.3,1.02,-.86],[-.3,1.14,-.86,.12,1.14,-.86]);
  var CORN=[[-.65,-.5],[.65,-.5],[.65,.5],[-.65,.5]],BC=[[-.85,-.65],[.85,-.65],[.85,.65],[-.85,.65]];
  /* ---- sasaran: [label EN, label BM, nilai EN, nilai BM, sauh(x,y,z), bergerak?, bahagian panas] ---- */
  var TG=[["MOTION BASE","MOTION BASE","4 DOF","4 DOF",[.72,.2,.55],0,"ba"],
          ["MOTION TELEMETRY","TELEMETRI GERAKAN","60 HZ","60 HZ",[-.72,.22,.55],0,"a"],
          ["CUSTOM HARDWARE","CUSTOM HARDWARE","FORCE FEEDBACK","FORCE FEEDBACK",[0,PY+.47,-.1],1,"c"],
          ["AUTO SCORING","MARKAH AUTOMATIK","100 MARKS","100 MARKAH",[0,1.14,-.86],0,"s"],
          ["RUNS OFFLINE","TANPA INTERNET","0 INTERNET","0 INTERNET",[0,PY+.5,.5],1,"p"]];
  var T0=3,TD=2.6,TEND=T0+TG.length*TD,TALL=TEND+1.6,LOOP=TALL+1.6,GL="0123456789ABCDEFX#%/+=<>";
  function ease(t){t=t<0?0:t>1?1:t;return 1-Math.pow(1-t,3);}
  var yaw=0,pose=[0,0,0],cx0=0,cy0=0,F=1;
  function mov(p){var X=p[0],Y=p[1]-PY,Z=p[2],cp=Math.cos(pose[0]),sp=Math.sin(pose[0]),cr=Math.cos(pose[1]),sr=Math.sin(pose[1]);
    var y1=Y*cp-Z*sp,z1=Y*sp+Z*cp,x2=X*cr-y1*sr,y2=X*sr+y1*cr;return [x2,y2+PY+pose[2],z1];}
  function prj(p){var X=p[0],Y=p[1]-.62,Z=p[2],cy=Math.cos(yaw),sy=Math.sin(yaw),x1=X*cy+Z*sy,z1=-X*sy+Z*cy,cp=Math.cos(.34),sp=Math.sin(.34);
    var y2=Y*cp-z1*sp,z2=Y*sp+z1*cp,d=5.4+z2,s=F/d;return [cx0+x1*s,cy0-y2*s,z2];}
  function seg(a,b,al,lw,col){x.strokeStyle="rgba("+(col||HUE)+","+al+")";x.lineWidth=lw;x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(b[0],b[1]);x.stroke();}
  function wire(list,moving,scanY,hot){for(var i=0;i<list.length;i++){var l=list[i],a=[l[0],l[1],l[2]],b=[l[3],l[4],l[5]];
      if(moving){a=mov(a);b=mov(b);}
      if(a[1]>scanY&&b[1]>scanY)continue;
      if(a[1]>scanY||b[1]>scanY){var lo=a[1]<b[1]?a:b,hi=a[1]<b[1]?b:a,u=(scanY-lo[1])/(hi[1]-lo[1]||1);hi=[lo[0]+(hi[0]-lo[0])*u,scanY,lo[2]+(hi[2]-lo[2])*u];a=lo;b=hi;}
      var A=prj(a),B=prj(b),fog=Math.max(.25,Math.min(1,.62-(A[2]+B[2])*.28));
      if(hot){seg(A,B,.22*hot,4.5*K);seg(A,B,.35+.6*hot,1.5*K,"235,242,255");}
      else{seg(A,B,.1*fog,3.6*K);seg(A,B,.78*fog,1.2*K);}}}
  function circ(y,r,n,al,lw,dash,rot,col){x.setLineDash(dash?[6*K,7*K]:[]);x.strokeStyle="rgba("+(col||HUE)+","+al+")";x.lineWidth=lw;x.beginPath();
    for(var i=0;i<=n;i++){var t=i/n*Math.PI*2+(rot||0),p=prj([Math.cos(t)*r,y,Math.sin(t)*r]);i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]);}x.stroke();x.setLineDash([]);}
  function plate(px,py,w,h,al){x.fillStyle="rgba(4,9,24,"+(.82*al)+")";x.fillRect(px,py,w,h);x.strokeStyle="rgba("+HUE+","+(.45*al)+")";x.lineWidth=1;x.strokeRect(px+.5,py+.5,w-1,h-1);
    x.strokeStyle="rgba("+HUE+","+al+")";x.beginPath();x.moveTo(px,py+7*K);x.lineTo(px,py);x.lineTo(px+7*K,py);x.moveTo(px+w-7*K,py+h);x.lineTo(px+w,py+h);x.lineTo(px+w,py+h-7*K);x.stroke();}
  function roll(v,u,fr){var n=v.length,o="",i,k,lk;for(i=0;i<n;i++){k=n-1-i;lk=.3+k*(.6/n);if(v[i]===" "||u>=lk)o+=v[i];else o+=GL[(fr*7+i*13+((fr*i)%5))%GL.length];}return o;}
  function draw(t){
    var fr=Math.floor(t*24);t=fr/24;var m=ms(),i,p;
    var scanIn=ease(t/2.8),er=t>TALL?ease((t-TALL)/1.4):0,scanY=er?1.6*(1-er):1.6*scanIn;
    var ti=t<T0||t>=TEND?-1:Math.floor((t-T0)/TD),tu=ti<0?0:(t-T0-ti*TD);
    var amp=(ti===0||ti===1)?2.1:1,on=scanIn>=1&&!er?1:0;
    pose=[.045*amp*Math.sin(t*1.5)*on,.04*amp*Math.sin(t*1.1+1)*on,.028*amp*Math.sin(t*1.9+.5)*on];
    yaw=-.62+.5*Math.sin(t*.22)+(ti===3?.25*ease(tu/.8)*(1-ease((tu-2)/.6)):0);
    x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height);x.setTransform(c.width/W,0,0,c.height/H,0,0);
    var wide=W>=620;cx0=W*(wide?.4:.5);cy0=H*(wide?.6:.56);F=Math.min(W*(wide?1.42:1.95),H*(wide?2.25:2.45));
    /* pentas */
    var g=x.createRadialGradient(cx0,cy0,10,cx0,cy0,Math.max(W,H)*.75);g.addColorStop(0,"rgba(40,66,150,.42)");g.addColorStop(.55,"rgba(10,18,48,.25)");g.addColorStop(1,"rgba(2,5,14,.9)");
    x.fillStyle="#040916";x.fillRect(0,0,W,H);x.fillStyle=g;x.fillRect(0,0,W,H);
    var st=26*K,ox=((yaw*46)%st+st)%st;x.fillStyle="rgba("+HUE+",.16)";for(var gy=st/2;gy<H;gy+=st)for(var gx=ox;gx<W;gx+=st)x.fillRect(gx,gy,1.2,1.2);
    x.globalCompositeOperation="lighter";
    /* pad projektor */
    circ(0,1.32,56,.55*scanIn,1.3*K);circ(0,1.5,56,.3*scanIn,1*K,1,t*.25);circ(0,.5,36,.16*scanIn,1*K);
    for(i=0;i<24;i++){var a=i/24*Math.PI*2+t*.25;seg(prj([Math.cos(a)*1.32,0,Math.sin(a)*1.32]),prj([Math.cos(a)*1.4,0,Math.sin(a)*1.4]),.4*scanIn,1*K);}
    /* rangka dawai */
    var hp=ti<0?"":TG[ti][6],hh=ti<0?0:Math.min(1,ease(tu/.3))*(1-ease((tu-2.2)/.4));
    var all=hp==="p";
    wire(base,0,scanY,(hp.indexOf("b")>=0||all)?hh*.8:0);wire(scr,0,scanY,(hp==="s"||all)?hh:0);
    wire(plat,1,scanY,(hp.indexOf("b")>=0||all)?hh*.8:0);wire(seat,1,scanY,all?hh*.7:0);wire(ctrl,1,scanY,(hp==="c"||all)?hh:0);
    var act=[];for(i=0;i<4;i++)act.push([BC[i][0],0,BC[i][1],0,0,0]);
    for(i=0;i<4;i++){var tp=mov([CORN[i][0],PY,CORN[i][1]]),bs=[BC[i][0],0,BC[i][1]];if(scanY>.05){var e=[tp[0],Math.min(tp[1],scanY),tp[2]],A=prj(bs),B=prj(e),ah=(hp.indexOf("a")>=0||all)?hh:0;
        if(ah){seg(A,B,.25*ah,5*K);seg(A,B,.4+.55*ah,1.8*K,"235,242,255");}else{seg(A,B,.12,4*K);seg(A,B,.7,1.6*K);}}}
    /* muka imbasan */
    if((scanIn<1||er)&&scanY>.02){circ(scanY,1.18,48,.9,1.6*K,0,0,"235,242,255");circ(scanY,1.18,48,.25,5*K);}
    x.globalCompositeOperation="source-over";
    /* HUD: pendakap, pembaris, teks */
    var mrg=14*K,bl=22*K;x.strokeStyle="rgba("+HUE+",.75)";x.lineWidth=1.4;x.beginPath();
    x.moveTo(mrg,mrg+bl);x.lineTo(mrg,mrg);x.lineTo(mrg+bl,mrg);x.moveTo(W-mrg-bl,mrg);x.lineTo(W-mrg,mrg);x.lineTo(W-mrg,mrg+bl);
    x.moveTo(mrg,H-mrg-bl);x.lineTo(mrg,H-mrg);x.lineTo(mrg+bl,H-mrg);x.moveTo(W-mrg-bl,H-mrg);x.lineTo(W-mrg,H-mrg);x.lineTo(W-mrg,H-mrg-bl);x.stroke();
    x.strokeStyle="rgba("+HUE+",.35)";x.lineWidth=1;x.beginPath();var ro=((yaw*160)%(12*K)+12*K)%(12*K);
    for(var rx=mrg+bl+ro,n=0;rx<W-mrg-bl;rx+=12*K,n++){x.moveTo(rx,H-mrg);x.lineTo(rx,H-mrg-(n%5?4:8)*K);}x.stroke();
    x.textBaseline="middle";x.textAlign="left";x.font="600 "+(12*K)+"px "+FM;x.fillStyle="rgba("+HUE+",.9)";
    x.fillText("MSIMS // SIM RIG · "+(m?"IMBAS":"SCAN"),mrg+bl+8*K,mrg+7*K);
    var stt=scanIn<1?(m?"MENGIMBAS ":"SCANNING ")+Math.round(scanIn*100)+"%":er?(m?"SET SEMULA":"RESET"):ti>=0?(m?"KUNCI 0":"LOCK 0")+(ti+1)+"/05":(m?"SEMUA SISTEM SEDIA":"ALL SYSTEMS READY");
    x.textAlign="right";x.fillText(stt,W-mrg-bl-8*K,mrg+7*K);
    x.textAlign="left";x.font="500 "+(11*K)+"px "+FM;x.fillStyle="rgba("+HUE+",.7)";
    function sg(v,u){return (v>=0?"+":"−")+Math.abs(v).toFixed(1)+u;}
    x.fillText("PITCH "+sg(pose[0]*57.3,"°")+"   ROLL "+sg(pose[1]*57.3,"°")+"   HEAVE "+sg(pose[2]*1000,"mm"),mrg+bl+8*K,H-mrg-16*K);
    /* rel cip: nilai yang sudah dikunci */
    var cw=(wide?176:128)*K,ch=34*K,rx0=W-mrg-8*K-cw,ry0=mrg+30*K,done=t>=TEND?TG.length:ti<0?0:ti+(tu>2.2?1:0);
    if(er)done=TG.length;
    for(i=0;i<done&&i<TG.length;i++){var sl=(i===ti&&tu>2.2)?ease((tu-2.2)/.35):1,al=sl*(er?1-er:1),py=ry0+i*(ch+7*K),px=rx0+(1-sl)*40*K;
      plate(px,py,cw,ch,al);x.textAlign="left";x.font="700 "+(wide?17:13)*K+"px "+FD;x.fillStyle="rgba("+ACC+","+al+")";x.fillText(TG[i][m?3:2],px+9*K,py+ch*.36);
      x.font="500 "+(wide?9.5:8)*K+"px "+FM;x.fillStyle="rgba("+HUE+","+(.85*al)+")";x.fillText(TG[i][m?1:0],px+9*K,py+ch*.76);}
    /* sasaran aktif: kotak kunci, garis penunjuk, kad nilai bergolek */
    if(ti>=0&&tu<2.25){var T=TG[ti],an=prj(T[5]?mov(T[4]):T[4]),lk=ease(tu/.22),sz=(44+60*(1-lk))*K,rot=(1-lk)*Math.PI/4,fl=tu>.22&&tu<.36;
      x.save();x.translate(an[0],an[1]);x.rotate(rot);x.strokeStyle=fl?"rgba(255,255,255,.95)":"rgba("+HUE+","+(.35+.6*lk)+")";x.lineWidth=1.6;var q=sz/2,cl=sz*.28;x.beginPath();
      [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(function(s){x.moveTo(s[0]*q,s[1]*(q-cl));x.lineTo(s[0]*q,s[1]*q);x.lineTo(s[0]*(q-cl),s[1]*q);});x.stroke();x.restore();
      var lu=ease((tu-.3)/.5);if(lu>0){var kw=(wide?250:176)*K,kh=(wide?70:54)*K,kx=wide?W*.56:(W-kw)/2,ky=wide?H*.2:H-mrg-34*K-kh;
        if(wide){var e1=[an[0]+(kx-an[0])*.35,ky+kh/2],p1=[an[0]+(e1[0]-an[0])*Math.min(1,lu*2),an[1]+(e1[1]-an[1])*Math.min(1,lu*2)];
          x.strokeStyle="rgba("+HUE+",.9)";x.lineWidth=1.2;x.beginPath();x.arc(an[0],an[1],4*K,0,7);x.moveTo(an[0],an[1]);x.lineTo(p1[0],p1[1]);if(lu>.5)x.lineTo(e1[0]+(kx-e1[0])*(lu-.5)*2,e1[1]);x.stroke();}
        var ca=ease((tu-.55)/.3);if(ca>0){plate(kx,ky,kw,kh,ca);var locked=tu>=1.47,val=roll(T[m?3:2],tu-.55,fr),big=(wide?30:22)*K;
          x.textAlign="left";x.font="500 "+(wide?10.5:9)*K+"px "+FM;x.fillStyle="rgba("+HUE+","+(.9*ca)+")";x.fillText(T[m?1:0],kx+12*K,ky+kh*.25);
          x.font="700 "+big+"px "+FD;var fit=x.measureText(T[m?3:2]).width;if(fit>kw-24*K)x.font="700 "+(big*(kw-24*K)/fit)+"px "+FD;
          x.fillStyle=locked?(tu<1.53?"rgba(255,255,255,1)":"rgba("+ACC+","+ca+")"):"rgba(225,235,255,"+ca+")";x.fillText(val,kx+12*K,ky+kh*.66);}}}
  }
  function size(){var r=c.getBoundingClientRect(),d=Math.min(2,window.devicePixelRatio||1);W=Math.max(280,r.width);H=r.height||W*.6;K=Math.max(.62,Math.min(1.25,W/860));c.width=Math.round(W*d);c.height=Math.round(H*d);}
  var t0=null,vis=false,raf=0,last=-1;
  function loop(now){raf=0;if(!vis)return;if(t0===null)t0=now;var t=((now-t0)/1000)%LOOP,f=Math.floor(t*24);if(f!==last){last=f;draw(t);}raf=requestAnimationFrame(loop);}
  size();
  if(rm){draw(TEND+.8);window.addEventListener("resize",function(){size();draw(TEND+.8);});return;}
  if("ResizeObserver" in window)new ResizeObserver(function(){size();last=-1;if(!vis)draw(TEND+.8);}).observe(c);else window.addEventListener("resize",function(){size();last=-1;});
  window.__holo=function(t){size();draw(t);};
  if("IntersectionObserver" in window){new IntersectionObserver(function(es){vis=es[0].isIntersecting;if(vis&&!raf)raf=requestAnimationFrame(loop);},{threshold:.2}).observe(c);}
  else{vis=true;raf=requestAnimationFrame(loop);}
  draw(0);
})();
