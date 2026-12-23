{
  const app = document.getElementById('app'), { esc, HERO } = WWUI, KEY = 'masoi';
  const store = { get() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, set(x) { try { x ? localStorage.setItem(KEY, JSON.stringify(x)) : localStorage.removeItem(KEY); } catch {} } };
  let me = null, ui = null, es = null, view = null, lock = null, seen = 0;
  const front='https://langmasoi.onrender.com', server='https://ma-soi-63gz.onrender.com';
  const remote=location.origin===front, base=remote?server:'';
  const endpoint=path=>base+'/api/'+path;
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const unavailable=()=>T('Chưa kết nối được máy chủ. Vui lòng thử lại.','Server unavailable. Please retry.');
  const notice=document.createElement('aside');
  notice.hidden=true;
  notice.setAttribute('role','status');
  notice.style.cssText='position:fixed;bottom:calc(14px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:min(92vw,420px);box-sizing:border-box;z-index:9999;border-radius:16px;border:1px solid #a58957;background:#101c2df7;color:#ffdfad;padding:14px 18px;font:15px/1.5 system-ui;box-shadow:0 6px 24px #0006;text-align:center';
  document.body.append(notice);
  function waiting(restoring=false){
    notice.replaceChildren(document.createTextNode(restoring?T('Đang kết nối lại với phòng…','Reconnecting to the room…'):T('Ngôi làng đang thức giấc… Ứng dụng sẽ tự kết nối khi máy chủ sẵn sàng.','Waking up the village… We’ll connect automatically.')));
    const row=document.createElement('div');
    for(const [href,label] of [['/#guide',T('Xem luật','Rules')],['/demo.html',T('Chơi thử','Practice')]]){
      const a=document.createElement('a');a.href=href;a.textContent=label;a.target='_blank';a.rel='noopener';
      a.style.cssText='display:inline-block;color:#fff;padding:6px 10px 0';row.append(a);
    }
    if(restoring&&!view){
      const back=document.createElement('button');back.textContent=T('Trang chủ','Home');
      back.style.cssText='color:white;background:none;border:0;text-decoration:underline;cursor:pointer';
      back.onclick=()=>{store.set(null);WWAudio.stop();history.replaceState(null,'','/');home()};
      row.append(back);
    }
    notice.append(row);notice.hidden=false;
  }
  async function request(path, data){
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);
    try{
      const r=await fetch(endpoint(path),{signal:ctrl.signal,cache:'no-store',...(data?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)}:{})});
      if(r.status>=500||!r.headers.get('content-type')?.includes('application/json'))return null;
      const j=await r.json();
      return {ok:r.ok,j};
    }catch{return null}finally{clearTimeout(timer)}
  }
  let warming,readyAt=0;
  function probe(){
    if(!warming)warming=request('ping').then(r=>{
      if(r?.ok)readyAt=Date.now();
      return !!r?.ok;
    }).finally(()=>{warming=null});
    return warming;
  }
  async function warm(){
    const until=Date.now()+180000;
    for(let i=0; Date.now()<until&&!me; i++){
      if(await probe())return;
      await delay(Math.min(10000,1500*2**i));
    }
  }
  async function api(path,data){
    const entry=['create','join','recover'].includes(path);
    const until=Date.now()+180000;
    const page=location.href;
    const key=entry?Array.from(crypto.getRandomValues(new Uint8Array(20)),x=>x.toString(16).padStart(2,'0')).join(''):'';
    const show=entry?setTimeout(()=>{if(location.href===page&&!me)waiting()},650):0;
    try{
      for(let i=0;;i++){
        if(entry&&location.href!==page)throw Error('');
        if(!entry||Date.now()-readyAt<15000||await probe()){
          if(entry&&location.href!==page)throw Error('');
          const result=await request(path,entry?{...data,requestId:key}:data);
          if(result){
            const {ok,j}=result;
            if(!ok)throw Error((EN&&translateError(j.error))||j.error||unavailable());
            return j;
          }
          readyAt=0;
        }
        if(!entry||Date.now()>=until)throw Error(unavailable());
        await delay(Math.min(8000,1500*2**i));
      }
    }finally{clearTimeout(show);if(entry)notice.hidden=true}
  }
  window.addEventListener('hashchange',()=>{if(!me)notice.hidden=true});
  if(remote)warm();
  // Giữ màn hình luôn bật (cần https). Máy khóa giữa đêm sẽ làm lộ người có chức năng.
  async function awake() { try { if (!lock || lock.released) lock = await navigator.wakeLock?.request('screen'); } catch {} }
  let origin=location.origin===server?front:location.origin;
  if(['localhost','127.0.0.1','[::1]'].includes(location.hostname))fetch('/api/local').then(r=>r.json()).then(x=>{if(x.origin){origin=x.origin;ui?.redraw()}}).catch(()=>{});
  const inviteURL=code=>origin+'/?p='+encodeURIComponent(code);
  async function invite(code){
    const url=inviteURL(code);
    if(navigator.share){
      try{await navigator.share({title:'Ma Sói · '+code,url});return}
      catch(e){if(e.name==='AbortError')return}
    }
    try{await navigator.clipboard.writeText(url);return T('Đã sao chép liên kết phòng','Room link copied')}
    catch{window.prompt(T('Sao chép liên kết phòng','Copy room link'),url)}
  }
  function qr(code) { const q = qrcode(0, 'M'); q.addData(inviteURL(code)); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }

  function home(msg) {
    notice.hidden=true;
    es?.close(); es = null; ui?.destroy(); ui = null; me = null; view = null;
    const root=document.getElementById('app'),old=root.cloneNode(false);root.replaceWith(old);window.__root=old;
    document.body.className='';
    if(msg)history.replaceState(null,'','/#join');
    portal(old,async(path,b)=>{
      const speaker=b.speaker||(path==='create'&&!b.manual);
      if(speaker)WWAudio.unlock();
      try{const s=await api(path,b);s.speaker=!!speaker;store.set(s);awake();connect(s,speaker)}
      catch(e){WWAudio.stop();throw e}
    },msg);
  }
  function connect(s, speaker) {
    me = s; seen=Date.now(); history.replaceState(null, '', '/?p=' + s.code);
    const root = window.__root || app; const el = root.cloneNode(false); el.className = ''; root.replaceWith(el); window.__root = el;
    ui = WWUI.mount(el, {
      send: a => api('act', { ...me, a }), qr, invite, speakerOn: WWAudio.isOn,
      replay:()=>WWAudio.replay(view),
      async toggleSpeaker() { WWAudio.isOn() ? WWAudio.stop() : WWAudio.replay(view); me.speaker=WWAudio.isOn();store.set(me);await api('act', { ...me, a: { t: 'speaker', on: WWAudio.isOn() } }); if (WWAudio.isOn() && !WWAudio.hasVoice()) throw Error(T('Máy này không có giọng tiếng Việt. Nên dùng máy khác làm loa.','No English voice. Try another speaker.')); },
      async leave() { try { await api('leave', me); } catch {} store.set(null); WWAudio.stop(); history.replaceState(null, '', '/'); home(); },
    });
    api('act', { ...me, a: { t: 'speaker', on: !!speaker } }).catch(() => {});
    listen();
    if(!view)waiting(true);
  }
  function listen() {
    es?.close(); if (!me) return;
    const mine = es = new EventSource(`${base}/api/events?code=${me.code}&token=${me.token}`);
    es.onmessage = e => { if (mine !== es) return; notice.hidden=true; seen = Date.now(); const d = JSON.parse(e.data); if (d.gone) { store.set(null); WWAudio.stop(); return home(d.gone); } if (d.v) { view = d.v;
      // Keep public announcements consistent in rooms opened before the update.
      if(view.say&&['day','verdict','end'].includes(view.phase)){
        view.say.text=view.say.text.replace('Đêm qua không ai chết.', 'Đêm qua, cả làng đều bình an.');
        if(view.deaths?.length)view.say.text=view.say.text.replace(/ (đã chết|bị loại)\.(?= |$)/, ' đã ra đi.');
      }
      document.body.className="playing "+view.phase;saveGame(view);ui.update(view); WWAudio.play(view); } };
    es.onerror = () => { if(mine!==es)return;
      mine.close();waiting(true);
      setTimeout(async()=>{if(mine===es){await probe();if(mine===es)listen()}},4000); };
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && me) { awake(); listen(); } });
  document.addEventListener('pointerdown', () => me && awake());
  setInterval(() => { if (!me) return; if (Date.now() - seen > 25000) { seen = Date.now(); listen(); } }, 5000);
  setInterval(() => { if (me) fetch(endpoint('ping')).catch(() => {}); }, 120000); // giữ máy chủ miễn phí không ngủ giữa ván

  const s = store.get(), want = new URLSearchParams(location.search).get('p');
  if (s?.token && !['#guide','#roles','#decks'].includes(location.hash) && (!want || want.toUpperCase() === s.code)) {
    connect(s,false);
    if(s.speaker){
      const resume=e=>{
        if(!me||me.token!==s.token||e.target.closest('[data-a="speaker"]'))return;
        if(!WWAudio.isOn()){WWAudio.unlock();WWAudio.play(view);api('act',{...me,a:{t:'speaker',on:true}}).catch(()=>{})}
      };
      document.addEventListener('pointerdown',resume,{once:true,capture:true});
    }
  }else home();
}
