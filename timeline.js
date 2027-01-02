// Timeline mode: money in (up) and money out (down), one bar a year, from timelines.json.
// The phone stays upright and the chart is turned on its side: first year at the bottom of the phone, last year at the top.
const CSS=`
#time{--raised:#c98a00;--mine:#2a5fc4;--spent:#c2382a;position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;background:var(--bg);color:var(--ink);container-type:size}
:root[data-theme=dark] #time{--raised:#c98500;--mine:#5b8def;--spent:#d03b6a}
@media(display-mode:standalone){#time{height:100vh}}
#time::after{content:"";position:absolute;inset:0 0 auto;height:env(safe-area-inset-top,0px);background:#16130f}
.tl{position:absolute;inset:0;display:grid;grid-template:auto minmax(0,1fr) 126px/minmax(0,1fr);padding:calc(4px + env(safe-area-inset-top,0px)) 16px 8px}
@container(orientation:portrait){.tl{inset:auto;top:100%;left:0;width:100cqh;height:100cqw;transform-origin:0 0;transform:rotate(-90deg);padding:4px calc(12px + env(safe-area-inset-top,0px)) 6px calc(14px + env(safe-area-inset-bottom,0px))}}
.tl header{all:unset;display:flex;align-items:center;gap:14px}
.tl header::before{content:none}
.tl h2{margin:0;font-size:18px;line-height:1.15;font-weight:800;font-stretch:80%;white-space:nowrap}
.tl .key{display:flex;gap:4px 12px;margin:0 auto 0 0;font-size:13px;font-weight:600;white-space:nowrap}
.tl .key i{display:inline-block;width:10px;height:10px;margin-right:5px;border-radius:2px;background:var(--c)}
.tl button{font:inherit;color:inherit;cursor:pointer;-webkit-user-select:none;user-select:none}
.tl .x{flex:none;height:44px;padding:0 14px;border:1px solid var(--edge);border-radius:6px;background:var(--ctl);font-size:15px;font-weight:700}
.plot{position:relative;margin:4px 0 0 34px;touch-action:none}
.plot .grid{position:absolute;left:0;right:0;height:1px;background:var(--line)}
.plot .grid.zero{background:var(--soft)}
.plot .grid span{position:absolute;right:100%;top:-9px;padding-right:6px;font-size:12px;line-height:18px;color:var(--soft);white-space:nowrap}
.plot .unit{position:absolute;left:0;top:-4px;font-size:12px;line-height:16px;color:var(--soft)}
.cols{position:absolute;inset:0;display:flex}
.cols button{position:relative;flex:1 1 0;padding:0;border:0;background:none;border-radius:4px}
.cols button[aria-pressed=true]{background:color-mix(in srgb,var(--ink) 11%,transparent)}
.cols button:focus-visible{outline-offset:-2px}
.cols i{position:absolute;left:50%;width:min(66%,24px);transform:translateX(-50%);background:var(--c)}
.cols .up{border-radius:4px 4px 0 0}.cols .down{border-radius:0 0 4px 4px}
.cols .y{position:absolute;left:50%;bottom:0;transform:translateX(-50%);font-size:12px;line-height:16px;color:var(--soft)}
.cols [aria-pressed=true] .y{color:var(--ink);font-weight:800}
.cols .v{position:absolute;left:50%;transform:translateX(-50%);font-size:12px;line-height:15px;font-weight:700;white-space:nowrap}
.tags{position:absolute;inset:0;pointer-events:none}
.tags span{position:absolute;padding:1px 6px;border:1px solid var(--edge);border-radius:4px;background:var(--bg);font-size:12px;line-height:16px;font-weight:650;white-space:nowrap}
.tags u{position:absolute;width:1px;background:var(--edge)}
.cap{display:grid;grid-template-columns:44px minmax(0,1fr) 44px;gap:10px;margin-top:6px}
.cap>button{border:1px solid var(--edge);border-radius:6px;background:var(--ctl);font-size:22px}
.cap>button:disabled{opacity:.35}
.box{overflow-y:auto;overscroll-behavior:contain;padding:7px 12px;border:1px solid var(--line);border-radius:6px;background:var(--ctl);font-size:14px;line-height:1.35}
.box h3{display:flex;flex-wrap:wrap;gap:0 14px;margin:0 0 3px;font-size:14px;font-weight:600}
.box h3 b{font-weight:850}
.box p{margin:0}.box p+p{margin-top:2px}
.box .note{color:var(--soft);font-size:13px}
.box a{margin-right:12px}
`;
const KEY=[['raised','Raised from outside'],['mine','Cash from the mine'],['spent','Spent']];
export function initTimeline({T,esc,host,onClose}){
  document.head.insertAdjacentHTML('beforeend',`<style>${CSS}</style>`);
  const box=document.createElement('dialog');box.id='time';document.body.append(box);
  let ys,t,at=-1,most;
  const $=s=>box.querySelector(s),cur=()=>t.currency||'US$',money=n=>n>=1000?`${cur()}${(n/1000).toFixed(1)}B`:`${cur()}${n}M`,bold=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
  const sum=k=>Math.round(ys.reduce((a,y)=>a+y[k],0));
  function pick(i){
    at=i;const y=ys[i];
    box.querySelectorAll('.cols button').forEach((b,n)=>b.setAttribute('aria-pressed',n===i));
    $('.prev').disabled=i<0;$('.next').disabled=i===ys.length-1;
    const src=y?[...new Set(y.source.filter(u=>/^https:\/\//.test(u)))]:[];
    $('.box').innerHTML=y?`<h3><b>${y.year}</b>${KEY.filter(([k])=>y[k]).map(([k,n])=>`<span>${n} <b>${money(y[k])}</b></span>`).join('')}</h3>${y.text.map(s=>`<p>${bold(s)}</p>`).join('')}<p class="note">${y.note?esc(y.note)+' ':''}${src.map((u,n)=>`<a href="${esc(u)}" target="_blank" rel="noopener">Source${src.length>1?' '+(n+1):''}: ${esc(host(u))}</a>`).join('')}</p>`
      :`<h3><b>${ys[0].year} to ${ys.at(-1).year}</b>${KEY.filter(([k])=>sum(k)).map(([k,n])=>`<span>${n} <b>${money(sum(k))}</b></span>`).join('')}</h3><p>Covers ${esc(t.covers)}. Tap a year, or slide along the bars.</p>${t.intro.map(s=>`<p>${bold(s)}</p>`).join('')}`;
    $('.box').scrollTop=0;
  }
  // Labels sit under the bars they belong to. Any that would overlap the one before is left out; its year still has the caption.
  function tags(){
    const el=$('.tags'),W=el.offsetWidth,H=el.offsetHeight;if(!W)return;el.innerHTML='';let end=-9;
    ys.forEach((y,i)=>{
      if(!y.tag)return;
      const x=(i+.5)*W/ys.length,s=document.createElement('span');s.textContent=y.tag;el.append(s);
      const w=s.offsetWidth,l=Math.max(0,Math.min(W-w,x-w/2));
      if(l<end+4){s.remove();return}
      end=l+w;s.style.left=l+'px';s.style.bottom='18px';
      const top=box.querySelectorAll('.cols .down')[i],from=top.offsetTop+top.offsetHeight+(i===most?18:1),u=document.createElement('u');
      u.style.cssText=`left:${x}px;top:${from}px;height:${Math.max(0,H-38-from)}px`;el.append(u);
    });
  }
  function draw(){
    const hi=Math.max(...ys.map(y=>y.raised+y.mine)),lo=Math.max(...ys.map(y=>y.spent)),best=ys.findIndex(y=>y.raised+y.mine===hi);
    most=ys.findIndex(y=>y.spent===lo);
    // Room above for the top figure, and below for the lowest figure, the labels and the years. One scale for both directions.
    const top='16px',span=hi+lo,px=n=>`calc((100% - 74px)*${n/span})`,zero=`(${top} + (100% - 74px)*${hi/span})`;
    const step=[1,2,5,10,20,50,100,200,500,1000].find(s=>span/s<=5),lines=[];for(let v=-Math.floor(lo/step)*step;v<=hi;v+=step)lines.push(v);
    box.setAttribute('aria-label',t.name+' timeline');
    box.innerHTML=`<div class="tl"><header><h2>${esc(t.name)}</h2><p class="key">${KEY.map(([k,n])=>`<span><i style="--c:var(--${k})"></i>${n}</span>`).join('')}</p><button type="button" class="x">Close</button></header>
<div class="plot"><span class="unit"${best<2?` style="left:${(best+1)*100/ys.length}%"`:''}>${cur()}M a year</span>${lines.map(v=>`<div class="grid${v?'':' zero'}" style="top:calc(${top} + (100% - 74px)*${(hi-v)/span})"><span>${v<0?'−'+-v:v}</span></div>`).join('')}<div class="cols">${ys.map((y,i)=>{
      const up=y.raised+y.mine,bar=(k,from)=>y[k]?`<i class="up" style="--c:var(--${k});bottom:calc(100% - ${zero} + (100% - 74px)*${from/span});height:max(2px,${px(y[k])})"></i>`:'';
      return `<button type="button" aria-pressed="false" aria-label="${y.year}: ${KEY.filter(([k])=>y[k]).map(([k,n])=>n+' '+money(y[k])).join(', ')}">${bar('mine',0)}${bar('raised',y.mine)}<i class="down" style="--c:var(--spent);top:calc(${zero} + 1px);height:${y.spent?`max(2px,${px(y.spent)})`:0}"></i>${i===best?`<span class="v" style="bottom:calc(100% - ${zero} + (100% - 74px)*${up/span})">${Math.round(up)}</span>`:''}${i===most?`<span class="v" style="top:calc(${zero} + (100% - 74px)*${y.spent/span} + 2px)">${Math.round(y.spent)}</span>`:''}<span class="y">’${String(y.year).slice(2)}</span></button>`}).join('')}</div><div class="tags" aria-hidden="true"></div></div>
<div class="cap"><button type="button" class="prev" aria-label="Year before">‹</button><div class="box" aria-live="polite"></div><button type="button" class="next" aria-label="Year after">›</button></div></div>`;
    $('.x').onclick=onClose;$('.prev').onclick=()=>pick(at-1);$('.next').onclick=()=>pick(at+1);
    const cols=$('.cols'),bs=[...cols.children];
    const under=e=>bs.indexOf(document.elementFromPoint(e.clientX,e.clientY)?.closest('.cols button'));
    let was=-1,slid=false;
    cols.onpointerdown=e=>{was=under(e);slid=false};
    cols.onpointermove=e=>{if(!e.buttons)return;const i=under(e);if(i>=0&&i!==at&&(slid||i!==was)){slid=true;pick(i)}};
    cols.onclick=e=>{const i=bs.indexOf(e.target.closest('button'));if(i>=0&&!slid)pick(i===at?-1:i);slid=false};
    pick(-1);
  }
  box.addEventListener('cancel',e=>{e.preventDefault();onClose()});
  box.addEventListener('keydown',e=>{
    e.stopPropagation();const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;
    if(d&&at+d>=-1&&at+d<ys.length){e.preventDefault();pick(at+d)}
  });
  addEventListener('resize',()=>box.open&&tags());
  return id=>{
    if(!id||!Object.hasOwn(T,id)){if(box.open)box.close();return false}
    if(box.open)return true;
    t=T[id];ys=t.years;draw();box.showModal();tags();document.fonts?.ready.then(()=>box.open&&tags());return true;
  };
}
