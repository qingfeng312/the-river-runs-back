'use strict';

// One reader, one dock. Only the local edition supplies a different notebook.
(() => {
  const byId = id => document.getElementById(id);
  const one = s => document.querySelector(s);
  const source = byId('page-data');
  if (!source || byId('qf-launch')) return;
  const {breeze: words} = JSON.parse(source.textContent);
  const pref = new URLSearchParams(location.search).get('reader') || '';
  const prefs = /^l?q?h?$/.test(pref) ? pref : '';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let side = prefs.includes('l') ? 'left' : 'right';
  let less = prefs.includes('q');
  const quiet = () => reduced.matches || less;
  const mediaPath = new URL('../media/', document.currentScript.src);
  const change = () => document.dispatchEvent(new Event('breeze-settings'));
  const el = (tag, klass, label) => {
    const node = document.createElement(tag);
    if (klass) node.className = klass;
    if (label) node.textContent = label;
    return node;
  };
  function button(action,label,handler,klass='qf-button') {
    const b = el('button',klass,label);
    b.dataset.qfAction = action;
    b.type = 'button';
    b.addEventListener('click',handler);
    return b;
  }
  function sprite(name) {
    const s=el('span','qf-sprite');
    s.setAttribute('aria-hidden','true');
    s.dataset.qfPose=name;
    return s;
  }
  const mast=one('.mast'), movie=byId('cinema'), navigation=one('.menu');
  const maker=byId('maker'), stage=one('.draft-frame'), river=one('.launch-water');
  const line=one('.maker-line'), replay=byId('bow-again'), practice=byId('sword-again');
  const letterButton=one('.read-letter'), tune=byId('shells');
  const dock=el('aside','qf-dock'), actor=sprite('idle');
  dock.setAttribute('aria-label',words.name);
  const launch=button('launch','',() => openNotebook(false,launch),'qf-launch');
  launch.id='qf-launch';
  launch.title=words.launch;
  launch.setAttribute('aria-label',words.launch);
  launch.setAttribute('aria-controls','qf-dialog');
  launch.setAttribute('aria-haspopup','dialog');
  launch.append(actor,el('span','qf-name',words.name));
  const bubble=el('span','qf-bubble',words.wakeText);
  bubble.hidden=true;
  dock.append(launch,bubble);
  const restNote=el('div','qf-rest-note',words.napHint);
  restNote.setAttribute('role','status');
  restNote.hidden=true;
  const wake=button('wake',words.wake,()=>{
    dock.hidden=false;
    wake.hidden=true;
    restNote.hidden=true;
    refreshMotion();
    update(true);
    launch.focus({preventScroll:true});
    change();
  },'qf-wake');
  wake.id='qf-wake';
  wake.hidden=!(dock.hidden=prefs.includes('h'));
  one('footer .width').append(wake);
  const dialog=el('dialog','qf-dialog');
  dialog.id='qf-dialog';
  dialog.setAttribute('aria-labelledby','qf-title');
  const close=button('close','×',()=>dialog.close(),'qf-close');
  close.setAttribute('aria-label',words.close);
  const title=el('h2','qf-title'), content=el('div','qf-content'), paper=el('div','qf-paper');
  title.id='qf-title'; title.tabIndex=-1;
  paper.append(title,content);
  dialog.append(close,paper);
  document.body.append(dock,dialog,restNote);
  let plugin, review=false, trigger, returnFocus, drag, lastDrag=-Infinity, speech, restTimer;
  let route='', lastTopic='', activeShow='', userScene='';
  let slideSeen=false, boatSeen=false, swordSeen=false, onStage=false;
  let sleepTimer, deskTimer, sequence, drawFrame, dialogTimer, generation=0;
  const pieces=Array.from(document.querySelectorAll('.trilogy > .part'));
  const music=byId('music'), trial=byId('trial'), faq=byId('faq'), credits=byId('credits');
  const trace=byId('trace'), charms=byId('charms'), people=byId('people'), shore=byId('river');
  const opening=byId('opening'), play=byId('footage'), album=byId('objects');
  const blocked=()=>document.hidden || dock.hidden || dialog.open || movie.open || navigation.getAttribute('aria-expanded')==='true';
  const resources = new Map();
  const atlas = {
    'ink':['idle'], desk:['wave','read','turn','sketch','sleep','wake'],
    shore:['listen','two','map','jade','portrait','shell'],
    sword:['draw','land','rise','coil','slash','elbow'],
    actions:['run','stride','drop','kneel','sorry','bow'],
    river:['lamp','plank','invite','answer','fold','boat']
  };
  const files={};
  for (const [key,names] of Object.entries(atlas)) {
    const name='breeze'+(key==='desk'?'':'-'+key)+'.webp';
    for(const pose of names) files[pose]=name;
  }
  // Only warm the next relevant atlas. The original pose remains if a later image fails.
  function ready(pose) {
    const name=files[pose];
    if(!resources.has(name)){
      const im=new Image();
      im.decoding='async';
      im.src=new URL(name,mediaPath).href;
      const status={im,ok:im.complete&&!!im.naturalWidth};
      status.loading=im.decode().then(()=>status.ok=true,()=>status.ok=!!im.naturalWidth);
      resources.set(name,status);
    }
    return resources.get(name);
  }
  if ('IntersectionObserver' in window) {
    const ahead=new Map([[shore,'read'],[pieces[1],'map'],[opening,'listen'],[play,'draw'],[trace,'lamp'],[trial,'run'],[maker,'draw']]);
    const watch=new IntersectionObserver(entries=>{
      for(const e of entries) if(e.isIntersecting&&!dock.hidden){
        ready(ahead.get(e.target));
        if(e.target===maker)stage.classList.add('near');
        watch.unobserve(e.target);
      }
    },{rootMargin:'80% 0px'});
    for(const target of ahead.keys()) if(target) watch.observe(target);
  }
  // Hold the preparatory poses too. Only pause to rest after the third set.
  const form=[['draw',500],['land',405],['rise',490],['coil',535],['slash',710]];
  const sword=[...form,...form,...form,['elbow',0]];
  const apology=[['run',112],['stride',120],['run',110],['stride',125],['drop',125],['kneel',400],['sorry',245],['bow',860],['sorry',240],['sketch',0]];
  const delivery=[['fold',880],['boat',0]];
  const sheetText={
    run:'actionWait',stride:'actionWait',drop:'actionSlide',kneel:'actionSlide',sorry:'actionSlide',
    bow:'actionBow',sketch:'actionDraw',draw:'actionSword',land:'actionSword',rise:'actionSword',
    coil:'actionSword',slash:'actionSword',elbow:'actionFinish'
  };
  const reducedPose={intro:'idle',sword:'slash',slide:'bow',farewell:'boat',end:'boat',book:'read',leaf:'turn',wake:'sketch'};
  const scripts={
    intro:[['idle',1050],['wave',1250],['idle',0]],book:[['read',900],['turn',680],['read',0]],
    leaf:[['turn',680],['read',0]],sword,slide:apology,farewell:delivery,
    // A jump straight to the end still has a short, complete greeting before the boat.
    end:[['run',110],['stride',110],['drop',86],['kneel',258],['sorry',125],['bow',465],['fold',610],['boat',0]],
    wake:[['wake',840],['sketch',0]]
  };
  function stopActor() {
    generation++;
    clearTimeout(sequence);
    activeShow='';
    actor.getAnimations?.().forEach(a=>a.cancel());
    dock.removeAttribute('data-qf-act');
    dock.removeAttribute('data-qf-round');
    bubble.hidden=true;
  }
  function settle(pose) {
    if(actor.dataset.qfPose!==pose) actor.dataset.qfPose=pose;
    if(pose==='bow') slideSeen=true;
    if(pose==='boat') boatSeen=true;
    if(pose==='elbow'||(pose==='slash'&&quiet())) swordSeen=true;
    if((route==='maker'||onStage)&&sheetText[pose]){
      const count=dock.dataset.qfRound;
      const prefix=count&&sheetText[pose]==='actionSword'?count+' / 3　':'';
      const text=prefix+words[sheetText[pose]];
      if(text!==line.textContent)line.textContent=text;
    }
  }
  function tell(key,force=false) {
    if(blocked()||(!force && lastTopic===key))return;
    stopActor();
    lastTopic=key;
    const stamp=generation;
    const frames=quiet()?[[reducedPose[key]||key,0]]:(scripts[key]||[[key,0]]);
    const image=ready(frames[0][0]);
    const start=()=>{
      if(blocked()||stamp!==generation)return;
      if(!image.ok){
        dock.toggleAttribute('data-image-error',!resources.get(files[actor.dataset.qfPose])?.ok);
        const last=key==='sword'?'elbow':key==='slide'?'bow':frames.at(-1)[0];
        if(sheetText[last]) line.textContent=words[sheetText[last]];
        return;
      }
      dock.removeAttribute('data-image-error');
      if(frames.length>1)activeShow=key;
      dock.dataset.qfAct=key;
      if((key==='slide'||key==='end')&&!quiet()){
        const distance=onStage?Math.min(178,stage.clientWidth*.4):(side==='left'?-1:1)*Math.min(88,innerWidth*.20);
        const time=key==='slide'?1100:620;
        actor.animate?.([
          {translate:distance+'px 0',offset:0},
          {translate:(distance*.64)+'px -3%',offset:.24},
          {translate:(distance*.4)+'px 0',offset:.51,easing:'cubic-bezier(.12,.6,.15,1)'},
          {translate:'0 0',offset:1}
        ],{duration:time,easing:'linear'});
      }
      const frame=i=>{
        if(stamp!==generation||blocked())return;
        const [pose,hold]=frames[i];
        if(key==='sword'&&frames.length>1) dock.dataset.qfRound=String(Math.min(3,1+Math.floor(i/form.length)));
        if(ready(pose).ok)settle(pose);
        if(key==='slide'&&route==='farewell'&&i>=7) {
          sequence=setTimeout(()=>tell('farewell',true),pose==='bow'?380:80);
          return;
        }
        if(i+1<frames.length){
          const next=ready(frames[i+1][0]);
          sequence=setTimeout(()=>next.ok?frame(i+1):next.loading.then(()=>frame(i+1)),hold);
        }else{
          activeShow='';
          if(key==='wake') bubble.hidden=true;
        }
      };
      frame(0);
    };
    if(image.ok) start();
    else image.loading.then(start);
  }
  function idle() {
    clearTimeout(sleepTimer);clearTimeout(deskTimer);
    if(blocked()||quiet())return;
    if(route==='home'){
      deskTimer=setTimeout(()=>{ if(!activeShow&&!blocked()&&route==='home')tell('sketch'); },4800);
    }
    sleepTimer=setTimeout(()=>{
      if(!blocked()&& !activeShow && !['ending','farewell','maker'].includes(route) && tune.paused)tell('sleep');
    },17000);
  }

  // Treat each subject as a span of the page, including nested disclosures and
  // short sections. The bottom is reachable even when the footer is shorter than the view.
  function current() {
    const h=innerHeight, bar=mast.getBoundingClientRect().bottom;
    const focus=bar+(h-bar)*.45;
    const rect=node=>node.getBoundingClientRect();
    const reached=(node,at=focus)=>{
      const r=rect(node);
      return r.height>0 && r.top<=at && r.bottom>bar+4;
    };
    const bottom=scrollY+h>=document.documentElement.scrollHeight-3;
    const water=rect(river);
    if(bottom||water.top+water.height*.5<focus||reached(credits))return 'farewell';
    if(reached(maker))return 'maker';
    const song=rect(music);
    // A short listening strip can fit entirely above the middle of a tall phone.
    const visibleSong=Math.min(h,song.bottom)-Math.max(bar,song.top);
    if(reached(music)&&visibleSong>=Math.min(song.height*.66,(h-bar)*.4))return 'music';
    if(reached(trial)){
      const q=rect(faq), t=rect(trial);
      return (q.top <= focus && (q.top-t.top>h*.21 || faq.querySelector('details[open]') || t.top < -t.height*.26))?'faq':'trial';
    }
    if(reached(music))return 'music';
    if(reached(people))return 'people';
    if(reached(charms))return 'charms';
    if(trace.open&&reached(trace))return 'trace';
    if(reached(play))return 'footage';
    if(reached(opening))return 'opening';
    if(album.open&&reached(album))return 'album';
    if(reached(shore)){
      if(reached(pieces[2]))return 'rapids';
      if(reached(pieces[1]))return 'winter';
      return 'river';
    }
    return 'home';
  }
  function partKey(where) {
    const answered=one('.knock').classList.contains('answered');
    switch(where){
      case 'home':return scrollY<8&&!route&&!location.hash?'intro':'idle';
      case 'river':return 'book';
      case 'winter':case 'album':return 'map';
      case 'rapids':return 'leaf';
      case 'opening':return answered?'two':'listen';
      case 'footage':return userScene||(quiet()||!swordSeen?'sword':'elbow');
      case 'trace':return 'lamp';
      case 'charms':return 'jade';
      case 'people':return 'portrait';
      case 'music':return 'shell';
      case 'trial':return 'invite';
      case 'faq':return 'answer';
      case 'maker':return slideSeen?'sketch':'slide';
      case 'farewell':return boatSeen?'boat':slideSeen?'farewell':'end';
    }
  }


  // One motion loop for the margin, the desk and the boat. A scroll event
  // updates the destination only. It never interrupts a frame in progress.
  const clamp=(value,lo,hi)=>Math.max(lo,Math.min(value,hi));
  const track={frame:0,painted:0,at:null,goal:null,velocity:[0,0,0],lastY:scrollY,
    scrollTime:-Infinity,origin:null,lastShift:0,deadline:0,rest:0,bounds:[0,0]};
  function setTransit(on){
    if(on===dock.hasAttribute('data-travel'))return;
    dock.toggleAttribute('data-travel',on);
  }
  function paintDock(){
    const [x,y,size]=track.at, [w,h]=track.bounds;
    const left=clamp(x-size/2,0,w-size);
    const top=clamp(y-size/2,0,h-size);
    // Keep subpixel positions. The native atlas and click target move together.
    dock.style.transform='translate3d('+left.toFixed(2)+'px,'+top.toFixed(2)+'px,0) scale('+(size/track.base).toFixed(5)+')';
  }
  function travel(now){
    track.frame=0;
    if(drag||blocked()){track.painted=0;return}
    const dt=clamp((now-track.painted)/1000,1/165,1/30);
    track.painted=now;
    // Critically damped, with time measured in seconds. Limit steps if a
    // wheel detent / trackpad fling / suspended tab spans a large distance.
    // Use a slightly quicker last stretch to a clear, stationary gap.
    // A long move on a small screen must not leave a stationary user waiting.
    const rate=now<track.deadline?24:31, decay=Math.exp(-rate*dt);
    const next=[], speed=[], delta=[];
    for(let i=0;i<3;i++){
      const error=track.at[i]-track.goal[i], v=track.velocity[i];
      const a=v+error*rate;
      delta[i]=(error+a*dt)*decay-error;
      speed[i]=(v-a*dt*rate)*decay;
    }
    const maxStep=Math.min(22,dt*clamp(track.bounds[1]*1.65,1230,1440));
    const ratio=Math.min(1,maxStep/Math.max(.001,Math.hypot(delta[0],delta[1])));
    const sizeRatio=Math.min(1,Math.min(8,dt*500)/Math.max(.001,Math.abs(delta[2])));
    let stable=true;
    for(let i=0;i<3;i++){
      const gain=i===2?sizeRatio:ratio;
      next[i]=track.at[i]+delta[i]*gain;
      track.velocity[i]=speed[i]*gain;
      if(Math.abs(next[i]-track.goal[i])>.45||Math.abs(track.velocity[i])>12)stable=false;
    }
    track.at=stable?track.goal.slice():next;
    if(stable)track.velocity.fill(0);
    paintDock();
    if(stable){
      track.painted=0;
      // Stay transparent to taps until the post-scroll layout has chosen a
      // safe gap. The spring can settle before that timer or its next paint.
      if (!track.deadline && !drawFrame) setTransit(false);
    }else track.frame=requestAnimationFrame(travel);
  }
  function dockAt(slot,w,h){
    track.bounds=[w,h];
    const goal=track.goal=[slot.x+slot.size/2,slot.y+slot.size/2,slot.size];
    if(track.base!==slot.size){
      track.base=slot.size;
      dock.style.setProperty('--size',slot.size+'px');
      if(track.at)paintDock();
    }
    if(!track.at||quiet()||track.instant){
      cancelAnimationFrame(track.frame);
      track.instant=false;
      track.painted=track.frame=0;
      track.at=goal.slice();
      track.velocity.fill(0);
      paintDock();
      setTransit(false);
      return;
    }
    const moving=goal.some((v,i)=>Math.abs(v-track.at[i])>.12||Math.abs(track.velocity[i])>2);
    setTransit(moving||track.deadline!==0);
    if(track.frame)return;
    if(!moving){paintDock();return}
    track.painted=performance.now();
    // The layout box may just have changed from pocket size to page size.
    // Apply the inverse scale immediately, before the next browser paint.
    paintDock();
    track.frame=requestAnimationFrame(travel);
  }
  function followScroll(){
    const y=scrollY, dy=y-track.lastY;
    track.lastY=y;
    if(!dy||blocked()||drag||quiet()||!track.at)return;
    const now=performance.now(), h=innerHeight;
    if(now>=track.deadline||!track.origin){
      track.origin={x:track.at[0],y:track.at[1],size:track.at[2],distance:0,
        side:track.at[0]<innerWidth/2?'left':'right'};
      track.lastShift=0;
    }
    track.origin.distance+=Math.abs(dy);
    const cap=clamp(h*.105,46,84);
    track.lastShift=clamp(track.lastShift*Math.exp((track.scrollTime-now)/180)-dy*.43,-cap,cap);
    track.scrollTime=now;
    track.deadline=now+143;
    // While scrolling, do not hunt for a new gap between each line of type.
    // Hit testing passes through to the page until we reach a safe landing.
    setTransit(true);
    clearTimeout(track.rest);
    track.rest=setTimeout(()=>{track.deadline=0;schedule()},150);
  }
  function readingLine(w,h,bar,size){
    const floor=h-(w>760?13:8), range=Math.max(1,document.documentElement.scrollHeight-h);
    const progress=clamp(scrollY/range,0,1);
    const mid=bar+size/2+8+(floor-bar-size-8)*(.47+progress*.34);
    const ground=Math.min(floor,one('.hero').getBoundingClientRect().bottom-8)-size/2;
    return route==='home'?Math.max(mid,ground):mid;
  }
  function movingSlot(w,h,bar,nominal){
    const start=track.origin;
    const entering=start.size>nominal*1.25;
    const size=clamp(Math.round(entering?nominal:start.size),45,nominal);
    const useRight=entering||Math.abs(start.x-w/2)<w*.22?side==='right':start.side==='right';
    const mid=readingLine(w,h,bar,size);
    // Stay on the same bank for a whole gesture, even through narrow gaps.
    const blend=entering?1:Math.min(1,start.distance/(h*.86));
    const y=start.y+(mid-start.y)*blend+track.lastShift;
    return {size,x:useRight?w-size-6:6,y:clamp(y-size/2,bar+3,h-size-9),flip:!useRight};
  }

  // Keep the whole hit area off links and controls. On small screens we look for
  // a gap between text lines first, then try the other margin or the space in the mast.
  const controls=Array.from(document.querySelectorAll(
    '.study-label, .hero a, main a, main button, main summary, footer a, footer button, footer summary, .paging, .jewels .jade-row, .leaf-image'));
  const paragraphs=Array.from(document.querySelectorAll(
    'main p,main h2,main h3,main h4,main blockquote,main dt,main dd,.picnote,.aud-bottom,.clipnote,.pitch,.status,.test-notice,.claim,h1,.genre,.credits span,footer p,.part-name,.concept,.eyebrow'));
  const viewport=()=>({w:document.documentElement.clientWidth,h:innerHeight});
  function nearDock(n,bar,h) {
    const box=n.getBoundingClientRect();
    return box.width>0 && box.height>0 && box.top<h && box.bottom>bar ? box : null;
  }
  function clearMargin(w,h,bar,nominal) {
    const guard=controls.map(n=>nearDock(n,bar,h)).filter(Boolean);
    const ink=[];
    const limit=nominal + 12;
    for (const n of paragraphs) {
      const r=nearDock(n,bar,h);
      if(!r || (r.left>limit && r.right<w-limit)) continue;
      const range=document.createRange();
      range.selectNodeContents(n);
      const lines=range.getClientRects();
      for(const b of lines) if(b.width>0 && b.height>0 && (b.left<limit || b.right>w-limit)) ink.push(b);
    }
    const floor=h-(w>760?13:8)-Math.max(0,parseFloat(getComputedStyle(dock).paddingBottom)||0);
    // Among safe places, prefer a nearby one. Avoid switching size and
    // crossing the page for the sake of a slightly better vertical position.
    const mid=readingLine(w,h,bar,nominal);
    const nearby=track.at&&track.at[2]<=nominal*1.25&&!quiet()&&route!=='home';
    const center=nearby?mid+clamp(track.at[1]-mid,-h*.24,h*.24)*.82:mid;
    const right=side==='right';
    if(w<761&&route==='home'&&h>=w){
      // The child and otter occupy the right and lower centre of this painting.
      // Only the dark wood at its upper left is suitable for an overlaid figure.
      const title=one('h1').getBoundingClientRect();
      guard.push({top:0,left:w*.23,bottom:title.top,right:w});
      guard.push({top:title.top-w*.18,left:0,bottom:title.top,right:w*.23});
    }
    const ordered=[...ink,...guard].sort((a,b)=>a.top-b.top);
    let best=null, score=Infinity;
    for(const size of [...new Set([nominal,Math.max(49,Math.round(nominal*.8)),45])]){
      for(const useRight of [right,!right]){
        const x=useRight?w-size-6:6;
        let lo=bar+3;
        const offer=hi=>{
          if(hi-lo<size)return;
          const y=clamp(center-size/2,lo,hi-size);
          const resize=nearby?Math.abs(track.at[2]-size)*.6:0;
          const cost=Math.abs(y+size/2-center)+(nominal-size)*2.1+resize+(useRight===right?0:h+nominal*5);
          if(cost<score){score=cost;best={size,x,y,flip:!useRight}}
        };
        for(const r of ordered){
          if(r.right<=x-2||r.left>=x+size+2||r.bottom<=lo-3)continue;
          offer(Math.min(floor,r.top-3));
          lo=Math.max(lo,r.bottom+3);
          if(lo+size>floor)break;
        }
        offer(floor);
      }
    }
    if(best)return best;
    const leftEnd=one('.mast .brand img').getBoundingClientRect().right;
    const rightStart=one('.mast .top-actions').getBoundingClientRect().left;
    if(w<=860&&rightStart-leftEnd>=46){
      return {x:Math.round((leftEnd+rightStart-44)*.5),y:Math.max(0,(bar-44)*.5),size:44,flip:false,parked:true};
    }
    // A wide mast always has its own outer gutter.
    return {x:right?w-45:1,y:Math.max(1,(bar-44)*.5),size:44,flip:!right,parked:true};
  }
  function position(where) {
    if(drag||blocked())return;
    const {w,h}=viewport();
    const bar=mast.getBoundingClientRect().bottom;
    const nominal=Math.round(Math.min(h*.24,w<570?(w<356?74:86):w<950?97:Math.min(143,Math.max(106,w*.081))));
    const target=where==='maker'?stage:where==='farewell'?river:null;
    let slot;
    if(target){
      const r=target.getBoundingClientRect(), available=Math.min(r.bottom,h-5)-Math.max(r.top,bar);
      if(available>=Math.min(nominal+10,r.height*.64)){
        const size=Math.round(Math.min(available-6,r.width*.73,r.height-(target===stage?32:6)));
        const x=Math.max(4,Math.min(w-size-4,r.left+(r.width-size)*.5));
        const y=Math.min(h-5,r.bottom-3)-size;
        slot={size,x,y,flip:false,stage:true};
      }
    }
    if(!slot){
      slot=track.origin&&performance.now()<track.deadline&&!quiet()?
        movingSlot(w,h,bar,nominal):clearMargin(w,h,bar,nominal);
    }
    onStage=!!slot.stage;
    dock.toggleAttribute('data-qf-parked',!!slot.parked);
    dock.toggleAttribute('data-small',slot.size<62);
    dock.toggleAttribute('data-flip',!!slot.flip);
    dock.toggleAttribute('data-on-page',onStage);
    if(where==='farewell'&&onStage){
      dock.style.setProperty('--paper-drift',Math.round(Math.min(river.clientWidth*.34,Math.max(0,slot.x-7)))+'px');
    }
    dockAt(slot,w,h);
    stage.classList.toggle('occupied',where==='maker'&&onStage);
    if((where==='maker'||where==='farewell')&&onStage) dock.classList.remove('arriving-reader');
  }

  function update(force=false) {
    drawFrame=0;
    if(blocked()){
      if(!dock.hasAttribute('data-covered')) {
        track.instant=true;
        clearTimeout(track.rest);
        track.deadline=0;
        dock.setAttribute('data-covered','');
        stopActor();clearTimeout(deskTimer);clearTimeout(sleepTimer);
      }
      return;
    }
    if(dock.hasAttribute('data-covered')){
      dock.removeAttribute('data-covered');
      force=true;
    }
    const next=current();
    const changed=next!==route;
    if(changed||force){
      if(next!=='footage')userScene='';
      const key=partKey(next);
      const was=route;
      route=next;
      dock.dataset.qfSection=next;
      if(was==='home') dock.classList.remove('arriving-reader');
      position(next);
      if(next==='maker'&&slideSeen) line.textContent=words.actionDraw;
      // When the reader moves from the letter to the bank mid-slide,
      // finish that same bow and then fold. Never restart the run halfway.
      if(next!=='farewell'||activeShow!=='slide'||quiet())tell(key,force||changed);
      idle();
    } else position(route);
  }
  function schedule(){
    if(!drawFrame)drawFrame=requestAnimationFrame(()=>update());
  }
  function refreshMotion() {
    dialog.classList.toggle('qf-no-motion',quiet());
    dock.classList.toggle('qf-no-motion',quiet());
    if(quiet())dock.classList.remove('arriving-reader');
    dock.dataset.qfSide=dialog.dataset.qfSide=side;
    maker.classList.toggle('reader-away',dock.hidden);
    const options=byId('qf-options');
    if(options)options.hidden=dock.hidden;
    one('.maker-actions').hidden=dock.hidden;
    letterButton.hidden=false;
  }
  function moveSide(which){
    side=which;
    track.deadline=0;
    refreshMotion();change();schedule();
  }
  function reaction() {
    if(route!=='opening'||blocked())return;
    tell(one('.knock').classList.contains('answered')?'two':'listen');
  }
  new MutationObserver(reaction).observe(one('.knock'),{attributes:true,attributeFilter:['class']});
  function chooseScene() {
    const active=one('.scene-switch [aria-pressed=true]')?.dataset.select;
    const key={lamp:'lamp',fight:'sword',route:'map',leap:'plank'}[active];
    if(!key||blocked())return;
    userScene=key;
    if(current()==='footage') tell(key,true);
    schedule();
  }
  const scenes=one('.scene-switch');
  scenes.addEventListener('click',chooseScene);
  scenes.addEventListener('keydown',e=>{if(['Home','End','ArrowLeft','ArrowRight'].includes(e.key))chooseScene()});
  function pulse(e) {
    if(blocked()||quiet()||!e.target.closest('.folk-switch button, [data-jade], .pagekey, .paging button, .trace-controls button'))return;
    const there=current();
    if(there==='people')tell('portrait',true);
    else if(there==='charms')tell('jade',true);
    else if(there==='album')tell('leaf',true);
    else if(there!=='trace')return;
    actor.animate?.([{translate:'0 0'},{translate:'0 -5px',offset:.35},{translate:'0 0'}],{duration:395,easing:'ease-out'});
  }
  document.addEventListener('click',pulse);
  for(const event of ['play','playing','pause','ended','emptied']){
    tune.addEventListener(event,()=>{
      dock.toggleAttribute('data-listening',!tune.paused&&!tune.ended);
      idle();
    });
  }
  const observe=new MutationObserver(schedule);
  for(const [n,attribute] of [[movie,'open'],[dialog,'open'],[navigation,'aria-expanded']]){
    observe.observe(n,{attributes:true,attributeFilter:[attribute]});
  }
  if('ResizeObserver' in window){
    const resizer=new ResizeObserver(schedule);
    [mast,one('main'),one('footer')].forEach(n=>resizer.observe(n));
  }
  for(const ev of ['resize','pageshow','load','hashchange'])window.addEventListener(ev,schedule,{passive:true});
  document.addEventListener('toggle',schedule,true);
  document.addEventListener('visibilitychange',()=>update(true));
  window.addEventListener('scroll',()=>{
    followScroll();
    schedule();
    if(actor.dataset.qfPose==='sleep')tell(partKey(route),true);
    idle();
  },{passive:true});
  reduced.addEventListener?.('change',()=>{refreshMotion();update(true)});
  document.addEventListener('pointerdown',idle,{passive:true});
  document.addEventListener('keydown',idle);
  function wakeUp(){
    if(blocked()||quiet()||actor.dataset.qfPose!=='sleep')return;
    tell('wake',true);
    if(!dock.hasAttribute('data-qf-parked'))bubble.hidden=false;
    clearTimeout(speech);
    speech=setTimeout(()=>bubble.hidden=true,2000);
    idle();
  }
  document.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch'||actor.dataset.qfPose!=='sleep')return;
    const r=launch.getBoundingClientRect();
    if(e.clientX>r.left-42&&e.clientX<r.right+42&&e.clientY>r.top-42&&e.clientY<r.bottom+42)wakeUp();
  },{passive:true});
  launch.addEventListener('focus',wakeUp);
  launch.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch'||onStage)return;
    drag={x:e.clientX,y:e.clientY};
    launch.setPointerCapture?.(e.pointerId);
  });
  launch.addEventListener('pointerup',e=>{
    if(!drag)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    drag=null;
    if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)){
      lastDrag=performance.now();
      moveSide(dx<0?'left':'right');
    }
    schedule();
  });
  launch.addEventListener('pointercancel',()=>{drag=null;schedule()});
  function encore(key) {
    if(blocked())return;
    if(current()!=='maker'||!onStage)stage.scrollIntoView({block:'center',behavior:'instant'});
    route='maker';
    dock.dataset.qfSection=route;
    position(route);
    tell(key,true);
    idle();
  }
  replay.addEventListener('click',()=>encore('slide'));
  practice.addEventListener('click',()=>encore('sword'));
  letterButton.addEventListener('click',()=>openNotebook(true,letterButton));


  // Shared notebook shell. No remote services or persistent identifiers.
  function view(name,heading) {
    clearTimeout(dialogTimer);
    plugin?.stop();
    dialog.dataset.qfView=name;
    title.textContent=heading;
    content.replaceChildren();
    dialog.scrollTop=0;
    if(dialog.open)title.focus({preventScroll:true});
  }
  function openPageSection(id,feedback=false) {
    const section=byId(id);
    if(!section)return;
    if(feedback&&section.tagName==='DETAILS')section.open=true;
    const target=section.querySelector(feedback?'summary':'h2')||section;
    if(target.tabIndex<0)target.tabIndex=-1;
    returnFocus=false;
    dialog.close();
    target.focus({preventScroll:true});
    section.scrollIntoView({behavior:quiet()?'instant':'smooth',block:'start'});
  }
  function rest(){
    returnFocus=false;
    dock.hidden=true;
    stage.classList.remove('occupied');
    line.textContent=words.actionDraw;
    wake.hidden=false;
    restNote.hidden=false;
    clearTimeout(restTimer);
    restTimer=setTimeout(()=>restNote.hidden=true,2600);
    refreshMotion();
    const fromMenu=dialog.open;
    if(fromMenu)dialog.close();
    stopActor();
    const target=fromMenu?(byId(route)?.querySelector('h2,h3,summary')||one('.brand')):wake;
    if(target.tabIndex<0)target.tabIndex=-1;
    target.focus({preventScroll:true});
    change();
  }
  function settings(workshop=false) {
    const box=el('div','qf-settings');
    const choice=button('motion',less?words.fullMotion:words.motion,()=>{
      less=!less;
      choice.textContent=less?words.fullMotion:words.motion;
      choice.setAttribute('aria-pressed',String(less));
      refreshMotion();change();update(true);
    },'qf-quiet');
    choice.hidden=reduced.matches;
    choice.setAttribute('aria-pressed',String(less));
    if(workshop)box.append(button('trial',words.trial,()=>openPageSection('trial'),'qf-quiet'));
    box.append(button('swap',words.swap,()=>moveSide(side==='left'?'right':'left'),'qf-quiet'),
      choice,button('rest',words.rest,rest,'qf-quiet'));
    if(!workshop){
      box.id='qf-options';
      box.setAttribute('role','group');
      box.setAttribute('aria-label',words.name);
      box.prepend(el('strong','',words.name));
      reduced.addEventListener?.('change',()=>choice.hidden=reduced.matches);
    }
    return box;
  }
  function showHome(){
    if(review)return plugin.home();
    view('home',words.name);
    const links=el('div','qf-links');
    links.append(button('feedback',words.feedback,()=>openPageSection('faq-feedback',true),'qf-topic'),
      button('note',words.noteLink,showLetter,'qf-topic'));
    content.append(links);
  }
  function showLetter(){
    if(review)return plugin.note();
    const frames=apology.slice(0,8);
    view('note',words.makerTitle);
    const scene=el('div','qf-scene qf-bow');
    const man=sprite(frames[0][0]);
    const label=el('p','qf-stage');
    scene.append(man,label);
    function playAgain(){
      clearTimeout(dialogTimer);
      scene.classList.remove('qf-sliding');
      if(!quiet()){void scene.offsetWidth;scene.classList.add('qf-sliding')}
      const frame=i=>{
        const [pose,hold]=frames[i];
        man.dataset.qfPose=pose;
        label.textContent=words[sheetText[pose]];
        if(i+1<frames.length)dialogTimer=setTimeout(()=>frame(i+1),hold);
      };
      frame(quiet()?frames.length-1:0);
    }
    const row=el('div','qf-scenes-link');
    row.append(button('bow',words.replayBow,playAgain,'qf-quiet'));
    const body=el('article','qf-letter-body');
    const part=el('div','qf-paragraph');
    for(const key of ['makerGreeting','makerReason','makerArt','makerOrigin','makerWish','endLine']){
      if(key==='makerOrigin')part.append(sprite('read'));
      part.append(el('p','',words[key]));
    }
    const end=el('div','qf-farewell');
    end.append(sprite('boat'));
    body.append(part,end,el('p','qf-signature',words.studio));
    content.append(scene,row,body,button('home',words.return,showHome));
    playAgain();
  }
  function openNotebook(letter=false,from=launch,workshop=false) {
    if(dialog.open||movie.open||performance.now()-lastDrag<380)return;
    trigger=from; returnFocus=true;
    review=!!plugin&&workshop;
    dialog.toggleAttribute('data-workshop',review);
    const original=launch.getBoundingClientRect();
    dialog.toggleAttribute('data-align-left',!onStage?original.left+original.width*.5<innerWidth*.5:side==='left');
    clearTimeout(sleepTimer);clearTimeout(deskTimer);stopActor();
    plugin?.reset();
    if(letter)showLetter();else showHome();
    dialog.showModal();
    title.focus({preventScroll:true});
    schedule();
  }
  dialog.addEventListener('close',()=>{
    if(dialog.open)return;
    clearTimeout(dialogTimer);
    plugin?.stop();plugin?.reset();
    content.replaceChildren();
    // Make the dock visible again before restoring focus to it. A hidden
    // opener cannot receive focus during the native dialog close sequence.
    update(true);
    if(returnFocus&&trigger?.isConnected)trigger.focus({preventScroll:true});
    schedule();
  });

  window.RiverBreeze={
    preferences:()=>[side==='left'?'l':'',less?'q':'',dock.hidden?'h':''].join(''),
    install(edition) {
      plugin=edition;
      return {element:el,button,sprite,dialog,title,content,view,settings:()=>settings(true),openPageSection,
        quiet,openNotebook,apology:apology.slice(0,8),sword};
    }
  };
  if(!one('.study-label')){
    const options=settings();
    byId('about').append(options);
    controls.push(...options.querySelectorAll('button'));
    paragraphs.push(options.querySelector('strong'));
  }
  refreshMotion();
  if(!location.hash&&!quiet()&&!dock.hidden){
    dock.classList.add('arriving-reader');
    setTimeout(()=>dock.classList.remove('arriving-reader'),1380);
  }
  update(true);
  requestAnimationFrame(schedule);
  change();
})();

