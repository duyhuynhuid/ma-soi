/* Giọng Việt đóng gói sẵn, dự phòng bằng giọng trình duyệt. */
(function (g) {
  let ctx, on = false, last = 0;
  const vi = () => g.speechSynthesis?.getVoices().filter(v => v.lang.startsWith(document.documentElement.lang)) || [];
  g.speechSynthesis?.getVoices();
  let media=null;
  // Keep the same player across turns so the first tap authorizes later clips.
  function useMedia(){
    if(media)return;
    media=new Audio();
    media.setAttribute('playsinline','');
    media.preload='auto';
    try{if(g.navigator?.audioSession)g.navigator.audioSession.type='playback'}catch{}
  }
  function stopMedia(){
    clearTimeout(timer);
    if(!media)return;
    media.onplaying=media.onended=media.onerror=null;
    media.pause();
  }
  function playMedia(keys,token){
    let index=0;
    function next(){
      if(token!==generation)return;
      if(index===keys.length){stopMedia();finish(token);return}
      const n=++index;
      function fail(){
        if(token!==generation||n!==index)return;
        index++;
        stopMedia();finish(token,false);
      }
      media.onplaying=()=>{
        if(token!==generation||n!==index)return;
        clearTimeout(timer);
        timer=setTimeout(fail,Math.max(20000,(media.duration||0)*1500+3000));
        status('speaking');
      };
      media.onended=()=>{if(token===generation&&n===index){clearTimeout(timer);next()}};
      media.onerror=fail;
      timer=setTimeout(fail,6000);
      try{
        media.src='data:audio/mpeg;base64,'+g.WWVoice[keys[n-1]];
        media.play()?.catch(fail);
      }catch{fail()}
    }
    status('starting');
    next();
  }
  function unlock() { // phải gọi từ một cú chạm, trình duyệt mới cho phát tiếng
    on = true;
    try{if(g.navigator?.audioSession)g.navigator.audioSession.type='playback'}catch{}
    const AC = g.AudioContext || g.webkitAudioContext;
    if (AC && !ctx) {
      try{ctx = new AC()}catch{return}
    }
    if(level&&ctx){
      // Preload on the speaker only, before the first night.
      for(const name of ['night','day','rooster'])Promise.resolve(loadTrack(name)).then(x=>{if(x)buffers.set(name,x)});
    }
    ctx?.resume().catch(()=>{if(!media)status('error')});
    if(ctx){
      const pulse=ctx.createBufferSource();
      pulse.buffer=ctx.createBuffer(1,1,ctx.sampleRate);pulse.connect(ctx.destination);pulse.start();
    }
  }
  function tone(type, pts, vol, len) {
    if (!ctx) return; const o = ctx.createOscillator(), v = ctx.createGain(), t = ctx.currentTime;
    o.type = type; pts.forEach(([at, hz], i) => i ? o.frequency.exponentialRampToValueAtTime(hz, t + at) : o.frequency.setValueAtTime(hz, t));
    v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(vol, t + Math.min(.4, len * .1)); v.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(v).connect(ctx.destination); o.start(t); o.stop(t + len);
  }
  // Sound follows public phases only. Nothing here consumes a private choice.
  const videos={night:'GM8s7-xAbU0',day:'eX3ioEkKpH0'};
  const buffers=new Map();
  let scene='',level=55,mix=null,crow=null,panel=null,player=null,observer=null,videoOn=false,cycle=0,ytReady=null;
  let useYT=true;
  try{
    const saved=g.localStorage?.getItem('ww.nightVolume');
    if(saved!=null&&/^\d{1,3}$/.test(saved))level=Math.min(100,+saved);
    useYT=g.localStorage?.getItem('ww.music')!=='local';
  }catch{}
  function fade(bus,target,time){
    const gain=bus.gain, now=ctx.currentTime;
    gain.cancelScheduledValues(now);gain.setTargetAtTime(target,now,time);
  }
  function balance(){
    const gain=level/100*(speaking ? .27 : 1);
    if(mix)fade(mix.bus,gain*(scene==='day' ? .66 : videoOn ? 0 : 1),speaking ? .09 : .4);
    try{player?.setVolume?.(Math.round(gain*60))}catch{}
  }
  function silence(immediate=false){
    if(!mix)return;
    const {src,bus}=mix;mix=null;
    if(immediate){bus.gain.cancelScheduledValues(ctx.currentTime);bus.gain.value=0}
    else fade(bus,0,.18);
    src.stop(ctx.currentTime+(immediate?0:1.15));
  }
  function loadTrack(name){
    if(!ctx)return Promise.resolve(null);
    if(!buffers.has(name)){
      const local={night:g.WWNightURL,day:g.WWDayURL,rooster:g.WWRoosterURL};
      buffers.set(name,(async()=>{
        const res=await fetch(local[name]||'/'+name+'.mp3');
        if(!res.ok)throw Error('Audio unavailable');
        return ctx.decodeAudioData(await res.arrayBuffer());
      })().catch(()=>{buffers.delete(name);return null}));
    }
    return buffers.get(name);
  }
  function startTrack(){
    if(!ctx||!on||!scene||!level||mix)return;
    const name=scene;
    function start(track){
      if(!track||name!==scene||!on||!level||mix)return;
      const src=ctx.createBufferSource(),bus=ctx.createGain();
      src.buffer=track;src.loop=true;src.loopStart=.046;src.loopEnd=Math.min(track.duration,(scene==='night'?96:64)+.046);
      bus.gain.value=0;src.connect(bus);bus.connect(ctx.destination);
      src.onended=()=>{src.disconnect();bus.disconnect()};
      mix={src,bus};src.start(0,src.loopStart);balance();
    }
    if(buffers.get(name)?.duration)start(buffers.get(name));
    else Promise.resolve(loadTrack(name)).then(track=>{if(track)buffers.set(name,track);start(track)});
  }
  function rooster(){
    if(!level||!ctx)return 0;
    const track=buffers.get('rooster');
    if(!track?.duration){Promise.resolve(loadTrack('rooster')).then(x=>{if(x)buffers.set('rooster',x)});return 0}
    const src=ctx.createBufferSource(),bus=ctx.createGain();
    src.buffer=track;bus.gain.value=level/100*.84;src.connect(bus);bus.connect(ctx.destination);
    crow=src;src.onended=()=>{if(crow===src)crow=null;src.disconnect();bus.disconnect()};
    src.start();return Math.min(2100,track.duration*1000);
  }
  function removeVideo(){
    cycle++;observer?.disconnect();observer=null;
    try{player?.destroy?.()}catch{}
    player=null;videoOn=false;panel?.remove();panel=null;balance();
  }
  function youtube(){
    if(g.YT?.Player)return Promise.resolve(g.YT);
    if(!ytReady)ytReady=new Promise((ok,no)=>{
      const script=document.createElement('script'),old=g.onYouTubeIframeAPIReady;
      g.onYouTubeIframeAPIReady=()=>{ok(g.YT);old?.()};
      script.onerror=no;script.src='https://www.youtube.com/iframe_api';document.head.append(script);
    });
    return ytReady;
  }
  function videoPanel(){
    if(!scene||!level||!on||!g.document?.createElement)return;
    const host=document.getElementById('nightLevel')||document.querySelector('.ww');
    if(!host)return;
    const en=document.documentElement.lang==='en',id=videos[scene],epoch=cycle;
    panel=document.createElement('section');panel.style.cssText='width:100%;flex:none;max-width:480px;margin:0 auto;font-size:13px';
    const line=document.createElement('div'),button=document.createElement('button');
    button.type='button';button.style.cssText='width:100%;margin:6px 0;font-size:14px';
    button.textContent=useYT?(en?'Use built-in audio':'Dùng âm nền có sẵn'):(en?'Play YouTube':'Phát từ YouTube');
    button.onclick=()=>{useYT=!useYT;try{g.localStorage.setItem('ww.music',useYT?'youtube':'local')}catch{}removeVideo();videoPanel()};
    function label(text){if(cycle===epoch)line.textContent=text}
    const fallback=en?'Built-in audio playing':'Đang dùng âm nền có sẵn';
    panel.append(line,button);host.append(panel);label(fallback);
    if(!useYT||!/^https?:$/.test(location.protocol)||!navigator.onLine)return;
    const slot=document.createElement('div');slot.style.cssText='width:100%;min-height:202px;aspect-ratio:16/9';
    const frame=document.createElement('div');slot.append(frame);panel.append(slot);
    let visible=false,attempted=false;
    function local(){if(cycle!==epoch)return;videoOn=false;balance();label(fallback)}
    function tryPlay(){
      if(epoch!==cycle||!visible||document.hidden||!player?.playVideo||attempted)return;
      attempted=true;balance();player.playVideo();
    }
    if(g.IntersectionObserver){
      observer=new IntersectionObserver(entries=>{visible=entries[0].intersectionRatio>=.5;tryPlay()},{threshold:[0,.5]});
      observer.observe(slot);
    }else visible=true;
    youtube().then(YT=>{
      if(cycle!==epoch)return;
      player=new YT.Player(frame,{width:'100%',height:'100%',videoId:id,
        playerVars:{playsinline:1,controls:1,origin:location.origin,loop:1,playlist:id},
        events:{onReady:e=>{e.target.getIframe().style.minHeight='202px';balance();tryPlay()},
        onStateChange:e=>{
          if(epoch!==cycle)return;
          if(e.data===1&&!e.target.isMuted()){videoOn=true;balance();label(en?'YouTube audio':'Đang phát từ YouTube')}
          else if(e.data!==1||e.target.isMuted())local();
        },onAutoplayBlocked:local,onError:local}});
    }).catch(()=>{slot.remove();local()});
  }
  function setScene(next){
    if(next===scene)return false;
    silence();removeVideo();if(crow){crow.stop();crow=null}
    scene=next;
    if(scene){startTrack();videoPanel()}
    return true;
  }
  function volume(value){
    if(value!==undefined&&Number.isFinite(+value)){
      level=Math.round(Math.min(100,Math.max(0,+value)));
      try{g.localStorage.setItem('ww.nightVolume',String(level))}catch{}
      if(!level){silence();removeVideo();if(crow){crow.stop();crow=null}}
      else{if(mix)balance();else startTrack();if(!panel)videoPanel()}
    }
    return level;
  }
  function volumeControl(en){
    return '<label style="display:flex;align-items:center;gap:10px;font-size:14px;min-height:42px;flex-wrap:wrap"><span>'+
      (en?'Day and night ambience':'Âm nền ngày và đêm')+'</span><input type="range" min="0" max="100" step="5" value="'+level+'" data-night-volume style="flex:1;min-width:80px;width:110px;min-height:38px;background:none;border:0;padding:0;accent-color:#d6aa70"><output style="min-width:42px;text-align:right">'+level+'%</output></label>';
  }
  g.document?.addEventListener?.('input',e=>{
    if(!e.target.matches?.('[data-night-volume]'))return;
    e.target.nextElementSibling.textContent=volume(e.target.value)+'%';
    if(on&&ctx&&ctx.state!=='running')ctx.resume().catch(()=>{});
  });
  function resumeNight(){
    if(on&&ctx&&ctx.state!=='running')ctx.resume().catch(()=>{});
  }
  g.document?.addEventListener?.('visibilitychange',()=>{if(!document.hidden)resumeNight()});
  g.document?.addEventListener?.('touchend',resumeNight,{passive:true});
  const bell = () => { [523, 1046, 1571].forEach((h, i) => tone('sine', [[0, h], [2, h]], .08 / (i + 1), 2.2)); };
  // Only public cues may reach the speaker. Never speak a player's private view.
  let generation=0, active=[], utterance=null, speaking=false, timer=0;
  const cache=new Map();
  const vietnamese=()=>document.documentElement.lang!=='en';
  function status(state){
    g.dispatchEvent(new CustomEvent('narrator',{detail:state}));
  }
  function cancel(){
    generation++;
    stopMedia();
    clearTimeout(timer);
    for(const node of active){node.onended=null;try{node.stop()}catch{}}
    active=[];speaking=false;
    if(utterance){utterance=null;g.speechSynthesis?.cancel()}
  }
  function reset(){cancel();setScene('');last=null}
  function cueKeys(v){
    if(v.phase==='lobby')return ['lobby'];
    if(v.phase==='reveal')return [v.left?'ready':'deal'];
    if(v.phase==='night'){
      const {k,role}=v.step;
      return [role?k+'_'+role:k];
    }
    if(v.phase==='vote')return [v.repeat?'repeat':'vote'];
    const morning=v.phase==='day'||(v.phase==='end'&&v.say?.text?.startsWith('Trời sáng'));
    const sequence=morning?['dawn']:[];
    const lost=(v.deaths||[]).map(id=>{
      const index=v.players.findIndex(p=>p.id===id);
      const byName='name_'+v.players[index]?.name;
      return g.WWVoice?.[byName]?byName:'seat_'+(index+1);
    });
    if(lost.length){
      if(lost.length<=6&&lost.every(k=>g.WWVoice?.[k]))sequence.push('lost',...lost);
      else sequence.push('look');
    }else sequence.push(morning?'safe':v.tally?.cancelled?'cancel':v.tally?.tie?'tied':'none');
    if(v.phase==='day')sequence.push('discuss');
    if(v.phase==='end')sequence.push('win_'+v.winner);
    return sequence;
  }
  function decode(key){
    if(!cache.has(key)){
      const raw=atob(g.WWVoice[key]);
      const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
      const result=ctx.decodeAudioData(bytes.buffer);
      cache.set(key,result);
      result.catch(()=>cache.delete(key));
      if(cache.size>22)cache.delete(cache.keys().next().value);
    }
    return cache.get(key);
  }
  function finish(token,ok=true){
    if(token!==generation)return;
    speaking=false;active=[];utterance=null;balance();
    status(ok?'ready':'error');
  }
  function native(v,token){
    if(!g.speechSynthesis||!g.SpeechSynthesisUtterance){finish(token,false);return}
    const text=vietnamese()?v.say?.text||'Mời cả làng vào phòng.':v.say?englishCue(v):'Welcome. Please join the room.';
    const u=utterance=new SpeechSynthesisUtterance(text);
    u.lang=vietnamese()?'vi-VN':'en-US';u.rate=.95;
    const voice=vi()[0];if(voice)u.voice=voice;
    u.onstart=()=>{if(token===generation)status('speaking')};
    u.onend=()=>finish(token);u.onerror=()=>finish(token,false);
    g.speechSynthesis.resume();g.speechSynthesis.speak(u);
  }
  async function play(v,force=false){
    if(!v||!on)return;
    const changed=setScene(v.phase==='night'?'night':['day','vote','verdict'].includes(v.phase)?'day':'');
    const dawnDelay=changed&&v.phase==='day'?rooster():0;
    if(v.manual&&v.isHost)return;
    const stamp=v.code+'-'+(v.match||'')+'-'+v.phase+'-'+(v.say?.id||0);
    if(!force&&stamp===last)return;
    cancel();last=stamp;
    const token=generation;

    if(!v.say&&v.phase!=='lobby'){balance();return}
    speaking=true;balance();
    if(dawnDelay){
      await new Promise(done=>setTimeout(done,dawnDelay));
      if(token!==generation||!on)return;
    }
    const keys=cueKeys(v);
    if(media&&vietnamese()&&keys.every(k=>g.WWVoice?.[k]))return playMedia(keys,token);
    if(!ctx||!vietnamese()||!keys.every(k=>g.WWVoice?.[k]))return native(v,token);
    try{
      const buffers=await Promise.all(keys.map(decode));
      if(token!==generation||!on)return;
      if(ctx.state!=='running'){
        const result=await Promise.race([ctx.resume().then(()=>ctx.state==='running'),new Promise(resolve=>setTimeout(()=>resolve(false),900))]);
        if(token!==generation)return;
        if(!result){last=null;finish(token,false);return}
      }
      const fx=force||v.phase==='day'?'':v.say?.sfx;
      if(fx==='bell')bell();
      let at=ctx.currentTime+(fx ? .45 : .035);
      for(const buffer of buffers){
        const src=ctx.createBufferSource();
        src.buffer=buffer;src.playbackRate.value=.96;
        src.connect(ctx.destination);active.push(src);
        src.start(at);at+=buffer.duration/src.playbackRate.value+.12;
      }
      active.at(-1).onended=()=>finish(token);
      status('speaking');
    }catch(err){if(token===generation&&on)native(v,token)}
  }
  function stop(){
    on=false;silence(true);reset();

    status('off');
  }
  function replay(v){unlock();return play(v,true)}
  function busy(){return on&&speaking&&(!!media||!ctx||ctx.state==='running')}
  g.WWAudio={volume,volumeControl,useMedia,unlock,play,replay,stop,reset,busy,isOn:()=>on,hasVoice:()=>!!(vietnamese()&&g.WWVoice&&(media||ctx))||vi().length>0,cueKeys};
})(globalThis);

