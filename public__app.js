{
  const app = document.getElementById('app'), { esc, HERO } = WWUI, KEY = 'masoi';
  const store = { get() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, set(x) { try { x ? localStorage.setItem(KEY, JSON.stringify(x)) : localStorage.removeItem(KEY); } catch {} } };
  let me = null, ui = null, es = null, view = null, lock = null, seen = 0;
  async function api(path, data) {
    let r; try { r = await fetch('/api/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }); } catch { throw Error('Mất mạng. Kiểm tra kết nối rồi thử lại.'); }
    const j = await r.json().catch(() => ({})); if (!r.ok) throw Error((EN&&translateError(j.error))||j.error || 'Có lỗi, thử lại nhé.'); return j;
  }
  // Giữ màn hình luôn bật (cần https). Máy khóa giữa đêm sẽ làm lộ người có chức năng.
  async function awake() { try { if (!lock || lock.released) lock = await navigator.wakeLock?.request('screen'); } catch {} }
  let origin=location.origin;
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
    me = s; history.replaceState(null, '', '/?p=' + s.code);
    const root = window.__root || app; const el = root.cloneNode(false); el.className = ''; root.replaceWith(el); window.__root = el;
    ui = WWUI.mount(el, {
      send: a => api('act', { ...me, a }), qr, invite, speakerOn: WWAudio.isOn,
      replay:()=>WWAudio.replay(view),
      async toggleSpeaker() { WWAudio.isOn() ? WWAudio.stop() : WWAudio.replay(view); me.speaker=WWAudio.isOn();store.set(me);await api('act', { ...me, a: { t: 'speaker', on: WWAudio.isOn() } }); if (WWAudio.isOn() && !WWAudio.hasVoice()) throw Error(T('Máy này không có giọng tiếng Việt. Nên dùng máy khác làm loa.','No English voice. Try another speaker.')); },
      async leave() { try { await api('leave', me); } catch {} store.set(null); WWAudio.stop(); history.replaceState(null, '', '/'); home(); },
    });
    api('act', { ...me, a: { t: 'speaker', on: !!speaker } }).catch(() => {});
    listen();
  }
  function listen() {
    es?.close(); if (!me) return;
    const mine = es = new EventSource(`/api/events?code=${me.code}&token=${me.token}`);
    es.onmessage = e => { if (mine !== es) return; seen = Date.now(); const d = JSON.parse(e.data); if (d.gone) { store.set(null); WWAudio.stop(); return home(d.gone); } if (d.v) { view = d.v; document.body.className="playing "+view.phase;saveGame(view);ui.update(view); WWAudio.play(view); } };
    es.onerror = () => { if (mine === es && es.readyState === 2) setTimeout(() => mine === es && listen(), 2000); };
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && me) { awake(); listen(); } });
  document.addEventListener('pointerdown', () => me && awake());
  setInterval(() => { if (!me) return; if (Date.now() - seen > 25000) { seen = Date.now(); listen(); } }, 5000);
  setInterval(() => { if (me) fetch('/api/ping').catch(() => {}); }, 120000); // giữ máy chủ miễn phí không ngủ giữa ván

  const s = store.get(), want = new URLSearchParams(location.search).get('p');
  if (s?.token && (!want || want.toUpperCase() === s.code)) {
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
