/* Deterministic, reversible SVG playback. This factory is also the complete recipient runtime. */
const Animate = (function motionEngine(){
  const NS='http://www.w3.org/2000/svg';
  const clamp=n=>Math.min(1,Math.max(0,n));
  const ease=f=>f*f*(3-2*f);
  const num=n=>Math.round(n*1000)/1000;
  let serial=0;
  function attr(node,key,value){
    if(value==null)node.removeAttribute(key);
    else node.setAttribute(key,value);
  }
  function make(name,attrs,parent){
    const el=document.createElementNS(NS,name);
    for(const [k,v] of Object.entries(attrs))attr(el,k,v);
    if(parent)parent.appendChild(el);
    return el;
  }
  // The generator provides M/L centre lines. Preserve pen lifts, and never count
  // blank space between strokes as distance travelled by the tip.
  function pen(trace){
    const d=trace?.getAttribute('d')||'';
    if(!/^\s*M/.test(d)||/[^ML\d\s.,+eE-]/.test(d))return null;
    const parts=[];
    let total=0,x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
    for(const path of d.split('M')){
      const ns=(path.match(/[-+]?(?:\d*\.)?\d+(?:[eE][-+]?\d+)?/g)||[]).map(Number);
      for(let j=0;j+1<ns.length;j+=2){
        const x=ns[j],y=ns[j+1];
        x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);
        if(!j)continue;
        const a=ns[j-2],b=ns[j-1],dx=x-a,dy=y-b,len=Math.hypot(dx,dy);
        if(len>.0001){parts.push({a,b,dx,dy,len,start:total});total+=len}
      }
    }
    if(!total||!Number.isFinite(total))return null;
    const width=Number(trace.getAttribute('data-width'))||18;
    const pad=width+21;
    const bounds={x:num(x0-pad),y:num(y0-pad),width:num(x1-x0+2*pad),height:num(y1-y0+2*pad)};
    // Short catches of light follow the actual stroke, with a break before turns.
    let hints='';
    for(const [from,to] of [[.045,.24],[.44,.49],[.72,.81]]){
      for(const {a,b,dx,dy,len,start} of parts){
        const u=clamp((total*from-start)/len),v=clamp((total*to-start)/len);
        if(v<=u)continue;
        hints+='M'+num(a+u*dx)+' '+num(b+u*dy)+'L'+num(a+v*dx)+' '+num(b+v*dy);
      }
    }
    function nib(t){
      let path='',x=0,y=0;
      const stop=total*(.48*t+.52*ease(t));
      for(const {a,b,dx,dy,len,start} of parts){
        if(stop<=start)break;
        const u=Math.min(1,(stop-start)/len);
        x=num(a+u*dx);y=num(b+u*dy);
        path+='M'+num(a)+' '+num(b)+'L'+x+' '+y;
      }
      return {path,x,y};
    }
    return {width,bounds,hints,nib};
  }
  function mount(host,svg,timings=[]){
    // Only mount the studio's generated art. Keep every original paint server,
    // use target and new mask local even if multiple stages are on one page.
    const prefix='vb'+(++serial)+'_';
    const markup=svg.replace(/(\sid\s*=\s*["']|\bhref\s*=\s*["']#|url\(\s*["']?#)([\w.:-]+)/g,
      (_,stem,name)=>stem+prefix+name);
    const template=document.createElement('template');
    template.innerHTML=markup;
    const root=template.content.querySelector('svg');
    if(!root)throw new Error('Missing lettering.');
    host.replaceChildren(root);
    const slots=new Map();
    for(const node of root.querySelectorAll('[data-i][data-part]')){
      const i=Number(node.getAttribute('data-i'));
      if(!Number.isInteger(i)||i<0)continue;
      if(!slots.has(i))slots.set(i,[]);
      slots.get(i).push({node,kind:node.getAttribute('data-part'),opacity:node.getAttribute('opacity'),mask:node.getAttribute('mask')});
    }
    if(!slots.size||!timings.length)return ()=>{};
    const traces=new Map();
    for(const node of root.querySelectorAll('path[data-trace]'))traces.set(+node.getAttribute('data-trace'),node);
    const end=Number(timings[timings.length-1].end);
    const defs=make('defs',{},root);
    const glow=make('radialGradient',{id:prefix+'glow'},defs);
    for(const [offset,c,a] of [[0,'#fffee0',.97],[.24,'#ffdcad',.37],[1,'#ffe3b9',0]]){
      make('stop',{offset,'stop-color':c,'stop-opacity':a},glow);
    }
    const items=[];
    for(const [i,nodes] of slots){
      const when=timings[i];if(!when)continue;
      // A saved ligature is one continuous mark across its whole run of letters.
      const span=Number(nodes[0].node.getAttribute('data-span'))||1;
      const start=Number(when.start),stop=Number((timings[i+span-1]||when).end);
      const next=timings[i+span];
      const joinStart=next?Math.max(start,Math.min(end,Number(next.start))-.04):start+.64*(stop-start);
      const joinEnd=next?Math.min(end,joinStart+.125,Number(next.end)):stop;
      const ink=nodes.filter(n=>n.kind==='glyph');
      const anchor=ink[ink.length-1]?.node;
      const stroke=pen(traces.get(i));
      const id=prefix+'paint'+i;
      const coord=anchor?.getAttribute('transform');
      const hints=make('g',{'aria-hidden':'true','pointer-events':'none',transform:coord});
      if(anchor&&stroke){
        const shift=-stroke.width*.27;
        make('path',{d:stroke.hints,fill:'none',stroke:'#f3f2e8','stroke-width':1.2,
          'stroke-linecap':'round',transform:'translate('+num(shift)+' '+num(shift)+')'},hints);
      }else if(anchor){
        // Images stay as a single embedded copy. An unlit impression of the
        // original mark sits beneath a diagonal wash, with no invented outline.
        const obj=anchor.querySelector('image,use');
        if(obj){
          if(!obj.id)obj.id=id+'Source';
          make('use',{href:'#'+obj.id},hints);
        }
      }
      let mask,brush,star,box;
      function begin(){
        if(!anchor||mask)return;
        if(stroke){
          mask=make('mask',{id,maskUnits:'userSpaceOnUse',...stroke.bounds},defs);
          brush=make('path',{fill:'none',stroke:'#fff','stroke-linecap':'round','stroke-linejoin':'round'},mask);
        }else{
          try{box=anchor.getBBox()}catch{box=null}
          if(box&&box.width&&box.height){
            // Mask in each glyph's local coordinates so the same reveal works
            // for skewed type and hand cutouts centred on their own origin.
            const pad=.09*Math.max(box.width,box.height);
            const x=box.x-pad,y=box.y-pad,width=box.width+2*pad,height=box.height+2*pad;
            mask=make('mask',{id,maskUnits:'userSpaceOnUse',x,y,width,height},defs);
            brush=make('path',{fill:'white',transform:'translate('+x+' '+y+') scale('+width+' '+height+')'},mask);
          }else{
            mask=make('mask',{id,maskUnits:'objectBoundingBox',maskContentUnits:'objectBoundingBox',x:0,y:0,width:1,height:1},defs);
            brush=make('path',{fill:'white'},mask);
          }
        }
        for(const {node} of ink)attr(node,'mask','url(#'+id+')');
        star=make('g',{'aria-hidden':'true','pointer-events':'none'});
        make('circle',{r:39,fill:'url(#'+prefix+'glow)'},star);
        make('path',{d:'M-16 0Q-1 -1 0 -21Q1 -1 16 0Q1 1 0 21Q-1 1 -16 0Z',fill:'#fffde3'},star);
        make('circle',{r:2.8,fill:'#fff'},star);
        anchor.parentNode.appendChild(star);
      }
      function finish(){
        if(!mask)return;
        mask.remove();star.remove();
        for(const obj of ink)attr(obj.node,'mask',obj.mask);
        mask=brush=star=null;
      }
      let last=NaN;
      const update=(time,done)=>{
        const f=done||time>=stop?1:time<=start?0:clamp((time-start)/(stop-start));
        const join=done||time>=joinEnd?1:time<=joinStart?0:ease(clamp((time-joinStart)/(joinEnd-joinStart)));
        if(f===last&&(!hasJoin||lastJoin===join))return;
        last=f;lastJoin=join;
        if(anchor&&f>0&&f<1){
          begin();
          let x,y,scale;
          if(stroke){
            const pos=stroke.nib(f);
            attr(brush,'d',pos.path);
            attr(brush,'stroke-width',num((stroke.width+21)*Math.min(1,Math.sqrt(f*10))));
            x=pos.x;y=pos.y;scale=1;
          }else{
            const v=.35*f+.65*ease(f);
            const edge=num(1.23*v);
            attr(brush,'d','M-.01 0H'+edge+'L'+num(edge-.23)+' 1H-.01Z');
            if(box&&box.width&&box.height){
              x=num(box.x+v*box.width);y=num(box.y+v*box.height);
              scale=Math.min(box.width,box.height)/100;
            }else scale=0;
          }
          attr(star,'transform',(coord||'')+' translate('+(x||0)+' '+(y||0)+') scale('+num(scale*Math.sqrt(Math.sin(Math.PI*f)))+')');
        }else finish();
        if(anchor&&f<1&&hints.childElementCount){
          if(!hints.parentNode)anchor.parentNode.insertBefore(hints,anchor);
          attr(hints,'opacity',num((stroke ? .42 : .16)*(1-f)));
        }else hints.remove();
        for(const {node,kind,opacity} of nodes){
          const a=kind==='join'?join:kind==='tail'?ease(clamp((f-.54)/.46)):
            kind==='quote'?ease(clamp((f-.33)/.56)):ease(clamp(f*9));
          attr(node,'opacity',a===1?opacity:num(a*(opacity==null?1:Number(opacity))));
        }
      };
      let lastJoin=NaN;
      const hasJoin=nodes.some(n=>n.kind==='join');
      items.push(update);
    }
    return function draw(time){
      const done=time>=end;
      for(const update of items)update(time,done);
    };
  }
  return {mount,serialize:()=> 'const Animate=('+motionEngine.toString()+')();'};
})();
