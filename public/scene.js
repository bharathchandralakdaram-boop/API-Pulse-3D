const COLORS={blue:'#80bfff',cyan:'#60e4ff',green:'#5beebd',red:'#ff7293',purple:'#b09bff'};
const nodes=[
 {name:'Client',desc:'Builds and sends the HTTP request',position:[-3.5,0,0],color:COLORS.cyan,icon:'⌘'},
 {name:'API Gateway',desc:'Routes the incoming request',position:[-1.15,.25,0],color:COLORS.blue,icon:'⇄'},
 {name:'Service',desc:'Processes and validates the request',position:[1.15,.25,0],color:COLORS.purple,icon:'▦'},
 {name:'Response',desc:'Returns status, headers and body',position:[3.5,0,0],color:COLORS.green,icon:'↳'},
];
export function makeScene(canvas,onSelect) {
 const ctx=canvas.getContext('2d'); let yaw=-.32,pitch=.31,zoom=1,drag=null,selected=1,points=[],mode='idle',stateAt=performance.now(),w=0,h=0,dpr=1,frame;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 function resize(){const r=canvas.getBoundingClientRect();dpr=Math.min(window.devicePixelRatio||1,2);w=r.width;h=r.height;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);}
 const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
 function project([x,y,z]){const x1=x*Math.cos(yaw)-z*Math.sin(yaw),z1=x*Math.sin(yaw)+z*Math.cos(yaw);const y1=y*Math.cos(pitch)-z1*Math.sin(pitch),z2=y*Math.sin(pitch)+z1*Math.cos(pitch);const s=Math.min(w/10.5,h/4.3)*zoom*13/(13+z2);return {x:w/2+x1*s,y:h*.51-y1*s,s,z:z2}}
 function line(a,b,color,width=1){ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
 function poly(v,fill,stroke){ctx.beginPath();ctx.moveTo(v[0].x,v[0].y);for(let i=1;i<v.length;i++)ctx.lineTo(v[i].x,v[i].y);ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke()}
 function lerp(a,b,t){return a.map((v,i)=>v+(b[i]-v)*t)}
 function cube(node,i,t){const p=node.position,sz=.48,c=i===3&&(mode==='error'||mode==='timeout')?COLORS.red:node.color;const y=p[1]+(reduced?0:Math.sin(t*.0016+i)*.045);const v=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(a=>project([p[0]+a[0]*sz,y+a[1]*sz,p[2]+a[2]*sz]));
 const faces=[[0,1,2,3],[4,7,6,5],[0,4,5,1],[3,2,6,7],[0,3,7,4],[1,5,6,2]].map((indices,j)=>({indices,j,z:indices.reduce((sum,k)=>sum+v[k].z,0)/4})).sort((a,b)=>b.z-a.z);
 const pt=project([p[0],y,p[2]]),ground=project([p[0],-1.05,p[2]]);
 const shadow=ctx.createRadialGradient(ground.x,ground.y,0,ground.x,ground.y,pt.s*.9);shadow.addColorStop(0,c+'55');shadow.addColorStop(1,c+'00');ctx.fillStyle=shadow;ctx.fillRect(ground.x-pt.s,ground.y-pt.s,pt.s*2,pt.s*2);
 const platform=[[-.74,0,-.74],[.74,0,-.74],[.74,0,.74],[-.74,0,.74]].map(a=>project([p[0]+a[0],-1.02,a[2]]));poly(platform,c+'15',c+'60');line(ground,project([p[0],y-.48,0]),c+'50',1.3);
 ctx.shadowBlur=i===selected?17:8;ctx.shadowColor=c+'99';
 for(const f of faces)poly(f.indices.map(k=>v[k]),c+(['24','35','18','46','20','38'][f.j]),c+(i===selected?'dd':'88'));
 ctx.shadowBlur=0;
 if(i===selected){const ring=Array.from({length:65},(_,k)=>{const a=k/64*Math.PI*2;return project([p[0]+Math.cos(a)*.87,-.95,Math.sin(a)*.87])});for(let j=1;j<ring.length;j++)line(ring[j-1],ring[j],c+'aa',1.5);}
 ctx.font='600 '+Math.max(14,pt.s*.42)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=c;ctx.fillText(node.icon,pt.x,pt.y);
 const label=project([p[0],-1.34,p[2]]);ctx.font='600 '+(w<440?9:11)+'px system-ui';ctx.fillStyle=i===selected?'#e8f4ff':'#9fb9dc';ctx.fillText(node.name,label.x,label.y);
 return {x:pt.x,y:pt.y,r:pt.s*.75,index:i};
 }
 const stars=Array.from({length:55},(_,i)=>({x:((i*7919)%997)/997,y:((i*2833)%991)/991,s:.4+(i%4)*.17}));
 function draw(now){if(!ctx||!w||!h){frame=requestAnimationFrame(draw);return;}ctx.clearRect(0,0,w,h);
 for(const s of stars){ctx.fillStyle='#91bdfc'+(s.s>.7?'46':'20');ctx.fillRect(s.x*w,s.y*h,s.s,s.s);}
 for(let i=-10;i<=10;i++){line(project([i,-1.08,-5]),project([i,-1.08,5]),'#426a9e25');}
 for(let i=-5;i<=5;i++)line(project([-10,-1.08,i]),project([10,-1.08,i]),'#426a9e25');
 // Routed links and animated packets travel in actual 3-D world coordinates.
 for(let i=0;i<nodes.length-1;i++){
   const a=nodes[i].position,b=nodes[i+1].position;
   const start=project([a[0]+.49,a[1],a[2]]),end=project([b[0]-.49,b[1],b[2]]);
   let color=mode==='error'||mode==='timeout'?(i===2?COLORS.red:COLORS.blue):mode==='success'?COLORS.green:COLORS.blue;
   ctx.shadowColor=color;ctx.shadowBlur=mode==='idle'?3:9;line(start,end,color+'70',2);ctx.shadowBlur=0;
   const progress=reduced?.5:((now-stateAt)*.0008+i*.28)%1;
   const packet=project(lerp([a[0]+.52,a[1],0],[b[0]-.52,b[1],0],progress));
   if(mode!=='idle'){ctx.shadowBlur=15;ctx.shadowColor=color;ctx.fillStyle=color;ctx.beginPath();ctx.arc(packet.x,packet.y,3,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;}
   else {ctx.fillStyle=color+'aa';ctx.beginPath();ctx.arc(packet.x,packet.y,1.7,0,Math.PI*2);ctx.fill();}
 }
 const order=nodes.map((n,i)=>({n,i,z:project(n.position).z})).sort((a,b)=>b.z-a.z);points=order.map(({n,i})=>cube(n,i,now));
 frame=requestAnimationFrame(draw);
 }
 function choose(i){selected=i;onSelect(nodes[i]);}
 canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>2)drag.moved=true;yaw+=dx*.008;pitch=Math.max(-.6,Math.min(1.1,pitch+dy*.007));drag.x=e.clientX;drag.y=e.clientY});
 canvas.addEventListener('pointerup',e=>{if(drag&&!drag.moved){const r=canvas.getBoundingClientRect();const p=[...points].reverse().find(p=>Math.hypot(p.x-(e.clientX-r.left),p.y-(e.clientY-r.top))<p.r);if(p)choose(p.index);}drag=null;});
 canvas.addEventListener('pointercancel',()=>drag=null);
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=Math.max(.67,Math.min(1.6,zoom-e.deltaY*.001));},{passive:false});
 canvas.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','Enter',' '].includes(e.key)){e.preventDefault();if(e.key==='ArrowLeft')yaw-=.15;if(e.key==='ArrowRight')yaw+=.15;if(e.key==='ArrowUp')pitch=Math.min(1.1,pitch+.12);if(e.key==='ArrowDown')pitch=Math.max(-.6,pitch-.12);if(e.key==='+')zoom=Math.min(1.6,zoom+.1);if(e.key==='-')zoom=Math.max(.67,zoom-.1);if(e.key==='Enter'||e.key===' ')choose((selected+1)%nodes.length);}});
 frame=requestAnimationFrame(draw);
 return {status(next){mode=next;stateAt=performance.now()},reset(){yaw=-.32;pitch=.31;zoom=1;choose(1)},destroy(){cancelAnimationFrame(frame);observer.disconnect()}};
}
