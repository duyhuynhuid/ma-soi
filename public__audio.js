/* Giọng Việt đóng gói sẵn, dự phòng bằng giọng trình duyệt. */
(function (g) {
  let ctx, wind, on = false, last = 0;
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
    if(media)return;
    const AC = g.AudioContext || g.webkitAudioContext;
    if (AC && !ctx) {
      ctx = new AC();
      const b = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate), d = b.getChannelData(0); let x = 0;
      for (let i = 0; i < d.length; i++) { x = x * .985 + (Math.random() * 2 - 1) * .1; d[i] = x; }
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), l = ctx.createOscillator(), lg = ctx.createGain();
      wind = ctx.createGain(); wind.gain.value = 0; s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = .7;
      l.frequency.value = .13; lg.gain.value = 240; l.connect(lg).connect(f.frequency); s.connect(f).connect(wind).connect(ctx.destination); s.start(); l.start();
    }
    ctx?.resume().catch(()=>status('error'));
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
  const howl = () => { tone('triangle', [[0, 230], [.7, 520], [1.9, 490], [3, 260]], .10, 3); };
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
  function reset(){cancel();last=null}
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
    speaking=false;active=[];utterance=null;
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
    if(!v||!on||v.manual&&v.isHost)return;
    const stamp=v.code+'-'+(v.match||'')+'-'+v.phase+'-'+(v.say?.id||0);
    if(!force&&stamp===last)return;
    cancel();last=stamp;
    const token=generation;
    if(wind)wind.gain.setTargetAtTime(v.phase==='night' ? .13 : 0,ctx.currentTime,.25);
    if(!v.say&&v.phase!=='lobby')return;
    speaking=true;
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
      const fx=force?'':v.say?.sfx;
      if(fx==='howl')howl();if(fx==='bell')bell();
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
    on=false;reset();
    if(wind){wind.gain.cancelScheduledValues(ctx.currentTime);wind.gain.value=0}
    status('off');
  }
  function replay(v){unlock();return play(v,true)}
  function busy(){return on&&speaking&&(!ctx||ctx.state==='running')}
  g.WWAudio={useMedia,unlock,play,replay,stop,reset,busy,isOn:()=>on,hasVoice:()=>!!(vietnamese()&&g.WWVoice&&(media||ctx))||vi().length>0,cueKeys};
})(globalThis);

