/* Vẽ màn hình của MỘT điện thoại từ dữ liệu engine.view(). Dùng chung cho app thật và bản chơi thử. */
(function (g) {
  const { ROLES, SPECIAL } = g.WW;
  const T=(a,b)=>document.documentElement.lang==='en'?b:a;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ICON = {
    wolf: '<path d="M14 8 34 30h32L86 8l6 44-20 24-22 18-22-18L8 52z"/><path d="m26 48 16 8-13 5zM74 48l-16 8 13 5zM42 78h16l-8 8z" fill="var(--hole)"/>',
    guard: '<path d="M50 6 88 18v30c0 24-18 38-38 46C30 86 12 72 12 48V18z"/><path d="M45 24h10v18h16v10H55v24H45V52H29V42h16z" fill="var(--hole)"/>',
    hunter: '<path d="M50 6a44 44 0 1 0 .1 0zm0 12a32 32 0 1 1-.1 0z" fill-rule="evenodd"/><path d="M46 0h8v34h-8zM46 66h8v34h-8zM0 46h34v8H0zM66 46h34v8H66z"/><circle cx="50" cy="50" r="6"/>',
    seer: '<path d="M4 54c14-24 30-34 46-34s32 10 46 34C82 76 66 86 50 86S18 76 4 54z"/><circle cx="50" cy="53" r="21" fill="var(--hole)"/><circle cx="50" cy="53" r="11"/><path d="M46 2h8v12h-8zM18 10l7-4 6 11-7 4zM82 10l-7-4-6 11 7 4z"/>',
    witch: '<path d="M38 6h24v10h-4v22l26 42c5 8 0 14-8 14H24c-8 0-13-6-8-14l26-42V16h-4z"/><path d="M36 62h28l12 20H24z" fill="var(--hole)"/><circle cx="44" cy="74" r="4"/><circle cx="56" cy="70" r="3"/>',
    villager: '<path d="M50 8 92 46H80v46H20V46H8z"/><path d="M42 62h16v30H42zM30 50h12v10H30zM58 50h12v10H58z" fill="var(--hole)"/>',
    back: '<path d="M62 6a45 45 0 1 0 28 70A40 40 0 0 1 62 6z"/>',
  };
  const icon = (k, hole) => `<svg viewBox="0 0 100 100" fill="currentColor" style="--hole:${hole}" aria-hidden="true">${ICON[k]}</svg>`;
  const mmss = ms => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const HERO = `<div class="hero"><svg viewBox="0 0 400 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <rect width="400" height="420" fill="#8f1610"/><circle cx="200" cy="190" r="142" fill="#f2b13c"/><circle cx="200" cy="190" r="142" fill="#e0922a" clip-path="url(#ms)"/><clipPath id="ms"><circle cx="262" cy="226" r="150"/></clipPath>
    <path d="M0 330 60 290l50 34 70-48 60 44 70-38 90 48v90H0z" fill="#5c120d"/>
    <g fill="#2a0907"><path d="M118 116 152 152h96l34-36 12 84-40 54-54 48-54-48-40-54z"/></g>
    <path d="m150 196 34 17-27 11zM250 196l-34 17 27 11zM182 262h36l-18 18z" fill="#f2b13c"/>
    <path d="M0 420V352l34-28 34 28v14h26v-30l30-24 30 24v44h42v-34l36-28 36 28v20h30v-38l28-22 28 22v36h46v62z" fill="#1c0504"/>
    <path d="M26 360h14v16H26zM118 346h12v14h-12zM230 356h14v14h-14zM320 344h12v14h-12z" fill="#f2b13c"/></svg></div>`;

  function mount(root, o) {
    // o: send(action), speakerOn(), toggleSpeaker(), qr(code), leave()
    let timeOpen=false;let v = null, html = '', holding = false, toastT = 0, end = 0, pend = null, open = false;
    root.classList.add('ww'); root.innerHTML = '<div class="toast" role="status" hidden></div>';
    const toast = root.firstChild, body = document.createElement('div'); body.style.display = 'contents'; root.prepend(body);
    const nm = id => esc(v.players.find(p => p.id === id)?.name);
    const actionClock=()=>v.phase==='night'&&!v.manual&&v.step?.k==='turn';
    const top = t => actionClock()?`<h2>${t}</h2>`:`<div class="top"><h2>${t}</h2><span class="clock" data-clock></span></div>`;
    const spk = () => `<button data-a="speaker" aria-pressed="${o.speakerOn()}">${o.speakerOn() ? 'Đang làm loa. Chạm để tắt' : 'Dùng máy này làm loa'}</button>${o.speakerOn()&&o.replay?btn('replay',T('Nghe lại lời quản trò','Replay narration')):''}`;
    const btn = (a, t, main, dis) => `<button data-a="${a}" ${main ? 'class="main"' : ''} ${dis ? 'disabled' : ''}>${t}</button>`;
    const pickList = (sel, ban, note, act = 'pick') => `<div class="names">${v.players.filter(p => p.alive).map(p => {
      const no = ban(p); return `<button data-a="${act}" data-id="${esc(p.id)}" class="${sel === p.id ? 'sel' : ''}" aria-pressed="${sel === p.id}" ${no ? 'disabled' : ''}><span class="n">${esc(p.name)}</span><small>${note?.(p) || ''}</small></button>`; }).join('')}</div>`;

    // Keep the daytime trigger mounted and stationary throughout a hold.
    const peek=document.createElement('div');
    peek.className='dayPeek';peek.hidden=true;root.append(peek);
    let peekHTML='';
    function closePeek(){
      peek.hidden=true;
      if(peekHTML){peek.replaceChildren();peekHTML=''}
    }
    function showPeek(){
      if(!holding||!v.me?.role||!(v.phase==='day'||(v.manual&&v.phase==='verdict')))return closePeek();
      let content=card(true,true);
      if(g.translateUI)content=g.translateUI(content,v);
      if(peekHTML!==content){peek.innerHTML=content;peekHTML=content}
      peek.hidden=false;
    }
    function card(mini,preview=false) {
      const m = v.me; if (!m?.role) return '';
      if (!holding || (mini&&!preview)) return `<button class="hold ${mini ? 'mini' : ''}" data-hold>${mini ? '' : icon('back', '#8f1610')}<span>Nhấn giữ để xem vai của bạn</span></button>`;
      const x = [];
      if(m.partner)x.push(T('Người yêu · ','Partner · ')+nm(m.partner)+(m.mixed?T(' · Hai bạn cần sống sót cuối cùng.',' · Be the last two alive.'):''));
      if(m.silent)x.push(T('Bạn phải im lặng trong ngày đầu.','Stay silent on day one.'));
      if(m.notes?.length)x.push(m.notes.slice(-2).map(local).join('<br>'));
      if (m.pack) x.push(m.pack.length ? 'Đồng bọn: ' + m.pack.map(nm).join(', ') : 'Bạn là Sói duy nhất.');
      if (m.checks?.length) x.push(m.checks.slice(-3).map(c => `Đêm ${c.n}: ${nm(c.id)} ${c.wolf ? 'là Sói' : 'không phải Sói'}`).join('<br>'));
      if (m.target) x.push('Đang ngắm: ' + nm(m.target));
      if (m.potions) x.push(`Bình cứu: ${m.potions.heal ? 'còn' : 'đã dùng'}. Bình độc: ${m.potions.poison ? 'còn' : 'đã dùng'}.`);
      if(preview){
        const role=ROLES[m.role];
        return `<div class="peekCard" role="group" aria-label="${esc(role.name)}">
          <img class="peekArt" src="${g.ART?.[m.role]||'art/'+m.role+'.webp'}" draggable="false" alt="">
          <div class="peekCopy"><h2>${esc(role.name)}</h2><p>${esc(role.desc)}</p>
          ${x.length?`<div class="peekInfo">${x.join('<br>')}</div>`:''}</div>
          <span class="peekHint">${T('Thả tay để ẩn bài','Release to hide')}</span>
        </div>`;
      }
      return `<button style="--art:url(${g.ART?.[m.role]||'art/'+m.role+'.webp'})" class="hold up ${mini ? 'mini' : ''}" data-hold>${icon(m.role, '#ffe3b0')}<b>${ROLES[m.role].name}</b><span class="small">${ROLES[m.role].desc}</span>${x.length ? `<span class="small"><strong>${x.join('<br>')}</strong></span>` : ''}</button>`;
    }
    const board = () => `<ul class="names">${v.players.map(p => `<li class="${p.alive ? '' : 'dead'} ${p.online ? '' : 'off'}"><span class="n">${v.players.indexOf(p)+1}. ${esc(p.name)}</span><small>${p.role ? (p.original&&p.original!==p.role?ROLES[p.original].name+' → ':'')+ROLES[p.role].name : !p.alive ? 'Đã ra đi' : p.online ? '' : 'Mất mạng'}</small></li>`).join('')}</ul>`;
    const hostMenu = () => v.isHost ? `<details ${open ? 'open' : ''}><summary>Chủ phòng</summary><div class="row">${v.phase === 'day' ? btn('more', 'Thêm 1 phút') : ''}${btn('stop', pend === 'stop' ? 'Chạm lần nữa để dừng' : 'Dừng ván')}</div></details>` : '';

    const local = pair=>pair?esc(T(pair[0],pair[1])):'';
    function specialTurn(t){
      const k=t.role,me=v.me;
      const name=ROLES[k]?.name||({pair:T('Đôi tình nhân','Lovers'),identity:T('Vai của bạn','Your card'),answer:T('Lời nhắn','Spirit message')})[k];
      const title=top(name);
      if(t.spent)return title+'<p>'+T('Bạn đã dùng kỹ năng này.','Power spent.')+'</p>';
      if(t.read){
        if(k==='pair')return title+'<p class="news">'+T('Bạn ghép đôi với ','Your partner is ')+nm(me.partner)+'</p><p>'+T('Nếu một người ra đi, người kia cũng ra đi.','You die together.')+'</p>';
        if(k==='identity')return title+'<p class="news">'+ROLES[me.role].name+'</p><p>'+ROLES[me.role].desc+'</p>';
        return title+'<p class="news">'+local(t.info)+'</p>';
      }
      let h=title+'<p>'+(t.question?esc(t.question):ROLES[k]?.desc||'')+'</p>';
      if(t.result){
        const result={caught:T('Đã bị phát hiện','You were caught'),none:T('Không thấy ai','No one'),same:T('Cùng phe','Same team'),different:T('Khác phe','Different teams'),unknown:T('Không rõ','Unknown')};
        return h+'<p class="news">'+(result[t.result]||nm(t.result))+'</p>'
      }
      if(t.marked?.length)h+='<p>'+T('Đã tẩm dầu · ','Marked · ')+t.marked.map(nm).join(', ')+'</p>';
      if(t.targets){
        if(t.max===2)h+='<p>'+t.picks.length+'/2 · '+t.picks.map(nm).join(', ')+'</p>';
        h+='<div class="names">'+t.targets.map(i=>`<button data-a="pick" data-id="${i}" class="${t.picks.includes(i)?'sel':''}">${nm(i)}</button>`).join('')+'</div>';
        if(!t.targets.length)h+='<p>'+T('Không có mục tiêu phù hợp.','No eligible target.')+'</p>'
      }
      if(t.write&&(k==='r8'||t.picks.length))h+=`<input id="letter" autocomplete="off" maxlength="120" placeholder="${T('Viết lời nhắn','Write a message')}" value="${esc(t.message)}">${btn('letter',T('Ghi nhận','Save'),1)}${t.message?'<p>✓ '+esc(t.message)+'</p>':''}`;
      const titles={use:T('Dùng kỹ năng','Use power'),wolf:T('Theo Sói','Join pack'),village:T('Theo Dân','Join village'),peek:T('Hé mắt','Peek'),yes:T('Có','Yes'),no:T('Không','No'),ignite:T('Châm lửa','Ignite')};
      for(const option of t.options||[])h+=`<button data-a="choice" data-id="${option}" class="${t.choice===option?'main':''}">${t.choice===option?'✓ ':''}${titles[option]}</button>`;
      return h;
    }
    function daytime(){
      let h=(v.notices||[]).map(x=>'<p class="news">'+local(x)+'</p>').join('');
      if(v.mayors?.length)h+='<p>'+T('Trưởng Làng · ','Mayor · ')+v.mayors.map(nm).join(', ')+T(' · 2 phiếu',' · 2 votes')+'</p>';
      if(v.me?.alive&&(v.roles.r5||v.roles.r6||v.roles.r28||v.roles.r36)){
        h+=btn('private',privateOpen?T('Ẩn kỹ năng','Hide power'):T('Kỹ năng riêng','Private power'));
        if(privateOpen&&!v.me.power)h+='<p class="dim small">'+T('Không có kỹ năng cần dùng lúc này.','No power available now.')+'</p>';
      }
      if(privateOpen&&v.me?.power)h+=btn('power',({r5:T('Công khai Trưởng Làng · 2 phiếu','Reveal as Mayor · 2 votes'),r6:T('Hủy lượt bỏ phiếu','Cancel ballot'),r28:T('Mở thêm một lần bỏ phiếu','Request second ballot')})[v.me.role]);
      if(v.extraVote)h+='<p>'+T('Sẽ có thêm một lượt bỏ phiếu.','A second vote will follow.')+'</p>';
      return h
    }
    let extrasOpen=false,group='all',filterText='',expanded='',privateOpen=false;
    function roleControls(c,h,total,n){
      const main=v.manual?['wolf',...SPECIAL]:WW.CORE;
      const extra=library.filter(x=>!main.includes(x.id)&&x.id!=='villager'&&(!v.manual||x.deck===0||x.deck===v.deck));
      const renderRole=k=>{
        const count=c[k]||0;
        return `<div class="set ability" data-key="${k}"><button class="roleInfo" data-a="hint" data-id="${k}" aria-expanded="${expanded===k}"><img class="avatar" src="${g.ART?.[k]||'art/'+k+'.webp'}"><span>${ROLES[k].name} <small>ⓘ</small></span></button>${h?`<span class="step"><button data-a="role" data-r="${k}" data-n="${count-1}" ${!count?'disabled':''} aria-label="− ${ROLES[k].name}">−</button><b>${count}</b><button data-a="role" data-r="${k}" data-n="${count+1}" ${k!=='wolf'&&count?'disabled':''} aria-label="+ ${ROLES[k].name}">+</button></span>`:`<b>${count}</b>`}${expanded===k?`<p class="dim small">${ROLES[k].desc}</p>`:''}</div>`
      };
      const selected=extra.filter(x=>c[x.id]);
      return `<div class="rolebox"><div class="top"><h2>${T('Bộ vai','Deck')}</h2><small>${T('Đã chọn','Selected')} ${total}/${n}</small></div>
      <p class="dim small">${v.manual?T('Quản trò trực tiếp','Human moderator'):T('Ứng dụng tự gọi vai và xử lý kết quả. Ghế trống được chia Dân Làng.','Automatic narration and results. Remaining seats become villagers.')}</p>
      ${main.map(renderRole).join('')}
      <div class="set"><span><img class="avatar" src="${g.ART?.villager||'art/villager.webp'}">${T('Dân Làng','Villager')}</span><b style="padding-right:${h?52:0}px">${Math.max(0,n-total)}</b></div>
      ${selected.length&&!extrasOpen?selected.map(x=>renderRole(x.id)).join(''):''}
      ${h?`<button data-a="extras" class="showMore">${extrasOpen?'−':'+'} ${T('Vai mở rộng','More roles')} · ${selected.length}/${extra.length}</button>`:''}
      ${extrasOpen?`<div class="picker"><input id="findRole" type="search" placeholder="${T('Tìm vai','Find role')}" value="${esc(filterText)}"><div class="pills">${[['all',T('Tất cả','All')],['v',T('Dân','Village')],['w',T('Sói','Wolves')],['s',T('Độc lập','Solo')]].map(([key,label])=>`<button data-a="group" data-id="${key}" aria-pressed="${group===key}">${label}</button>`).join('')}</div><div class="extraList">${extra.map(x=>renderRole(x.id)).join('')}</div><p hidden id="noMatch">${T('Không có vai phù hợp.','No matching roles.')}</p></div>`:''}
      ${h&&!v.autoRoles?btn('autoRoles',T('Dùng bộ vai gợi ý','Suggested deck')):''}</div>`;
    }
    function applyFilter(){
      const plain=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase();
      let matches=0;
      for(const row of root.querySelectorAll('.extraList .ability')){
        const x=library.find(y=>y.id===row.dataset.key);
        row.hidden=!(group==='all'||x.team===group)||!plain(ROLES[x.id].name).includes(plain(filterText.trim()));
        if(!row.hidden)matches++;
      }
      const none=root.querySelector('#noMatch');if(none)none.hidden=matches>0;
    }
    root.addEventListener('input',e=>{if(e.target.id==='findRole'){filterText=e.target.value;applyFilter()}});


    const S = {
      lobby() {
        const n = v.players.length, c = v.roles, total = Object.values(c).reduce((s,n)=>s+n,0), h = v.isHost;
        const sel = (k, val, opts) => `<select data-cfg="${k}" aria-label="${k.startsWith('roleTime:')?esc(WW.ROLES[k.split(':')[1]].name):k}" ${h ? '' : 'disabled'}>${opts.map(([a, t]) => `<option value="${a}" ${String(a) === String(val) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
        
        const seconds=[10,15,20,25,30,40,45,60,75,90,120].map(x=>[x,x+T(' giây',' s')]);
        const timed=[...new Set((WW.sequence||WW.ORDER).filter(k=>WW.ROLES[k]&&(k==='wolf'||c[k])))];
        const customTimes=timed.length?`<details data-times ${timeOpen?'open':''}><summary>${T('Chỉnh riêng từng vai','Individual role times')}</summary>${timed.map(k=>`<div class="set"><span>${esc(WW.ROLES[k].name)}</span>${sel('roleTime:'+k,v.cfg.secs[k]||0,[[0,T('Theo chung','Default')],...seconds])}</div>`).join('')}</details>`:'';
        return `${!v.manual&&!v.me?'<p class="dim">'+T('Loa quản trò · Không nhận bài','Narrator speaker · No card')+'</p>':''}<div class="roomTitle">${v.manual?T('Quản trò trực tiếp','Human moderator')+' · '+decks[v.deck]:T('Phòng chờ','Lobby')}</div><div class="top"><div><p class="dim">Mã phòng</p><div class="code">${esc(v.code)}</div></div>${o.qr ? `<div class="qr">${o.qr(v.code)}</div>` : ''}</div>
          ${o.invite?btn('invite',T('Chia sẻ liên kết phòng','Share room link')):''}
          <div class="top"><h2>${n}${v.capacity?'/'+v.capacity:''} người</h2>${o.leave ? btn('leave', 'Rời phòng') : ''}</div>
          <ul class="names">${v.players.map(p => `<li class="${p.online ? '' : 'off'}"><span class="n">${esc(p.name)}</span><small>${p.host ? 'Chủ phòng' : p.online ? '' : 'Mất mạng'}</small>${h && !p.host ? `<button class="x" data-a="kick" data-id="${esc(p.id)}" aria-label="Mời ${esc(p.name)} ra">✕</button>` : ''}</li>`).join('')}</ul>
          ${roleControls(c,h,total,n)}
          ${v.manual?'':`<div><h2 style="margin-bottom:8px">Luật phòng</h2>
          ${c.r0?`<div class="set"><span>${T('Cặp khác phe','Mixed lovers')}</span>${sel('lovers',+v.cfg.lovers,[[1,T('Thắng riêng','Win alone')],[0,T('Theo phe','By team')]])}</div>`:''}
          <div class="set"><span>${T('Lượt hành động đêm','Night action')}</span>${sel('pace',v.cfg.pace||20,seconds)}</div>
          ${customTimes}
          <div class="set"><span>Thảo luận</span>${sel('discuss',v.cfg.discuss,[30,60,90,120,180,240,300,480,600,900].map(x=>[x,x%60===0?x/60+T(' phút',' min'):x+T(' giây',' s')]))}</div>
          <div class="set"><span>${T('Thời gian bỏ phiếu','Voting time')}</span>${sel('vote',v.cfg.vote,seconds)}</div>
          <div class="set"><span>Vai người đã ra đi</span>${sel('revealDead', v.cfg.revealDead ? 1 : 0, [[0, 'Giữ kín'], [1, 'Công bố']])}</div></div>
          ${spk()}${v.hasSpeaker ? '' : '<p class="dim small">Chưa có máy nào làm loa. Bật loa trên một máy để app đọc lời dẫn.</p>'}`}
          ${v.recovery?`<details ${open?'open':''}><summary>${T('Xem mã khôi phục riêng','Show private recovery key')}</summary><strong>${v.recovery}</strong><p>${T('Cất riêng mã này. Người có mã có thể lấy quyền và ghế của bạn.','Keep this private. The key transfers your seat and host access.')}</p></details>`:''}
          ${h ? (v.error ? `<p class="err">${esc(v.error)}</p>` : '') + btn('start', 'Chia bài', 1, v.error) : '<p class="dim">Chờ chủ phòng chia bài.</p>'}`;
      },
      reveal() {
        const ok = v.players.filter(p => p.confirmed).length, n = v.players.length;
        const ready=v.me?.confirmed;
        const pending=v.players.filter(p=>!p.confirmed).map(p=>esc(p.name));
        const status=!v.me?spk():ready?'<p class="dim">'+T('✓ Bạn đã xác nhận','✓ Role confirmed')+'</p>':
          btn('confirmRole',T('Tôi đã hiểu nhiệm vụ của mình','I understand my role'),1,!v.me.seen||holding);
        return `${top(v.me?'Vai của bạn':T('Loa quản trò','Narrator speaker'))}${card()}${status}
          <p class="dim">${ok}/${n} ${T('người đã xác nhận','players confirmed')}</p>
          ${v.isHost ? (pending.length?'<p class="small">'+T('Chờ xác nhận · ','Waiting for · ')+pending.join(', ')+'</p>':'')+
            btn('night', ok<n ? T('Chờ mọi người xác nhận','Waiting for confirmation') : T('Bắt đầu đêm đầu tiên','Start first night'),1,ok<n) : ready?'<p>Chờ chủ phòng bắt đầu đêm.</p>':''}${hostMenu()}`;
      },
      night() {
        const t = v.turn;
        if(!t&&v.step.k==='turn'&&v.step.role==='pair')return '<div class="shut">'+T('Bạn không được ghép đôi.','You are not paired.')+'</div>';
        if (!t) return `<div class="shut"><p class="big" style="font-size:34px">${v.step.k === 'laydown' ? 'Úp máy xuống trước mặt' : 'Nhắm mắt'}</p></div>`;
        if(!['hunter','guard','wolf','seer','witch'].includes(t.role))return specialTurn(t);
        const me = v.me.id, H = { guard: 'Đêm nay che ai?', hunter: 'Ngắm ai?', wolf: 'Cắn ai?', seer: 'Soi ai?', witch: 'Dùng thuốc?' }[t.role];
        let b = '';
        if (t.role === 'guard') b = pickList(t.pick, p => p.id === t.banned, p => p.id === t.banned ? 'Vừa che đêm trước' : p.id === me ? 'Bạn' : '') + (t.pick ? btn('none', 'Không che ai') : '');
        if (t.role === 'hunter') b = pickList(t.pick, p => p.id === me, p => p.id === me ? 'Bạn' : '') + btn('none', t.pick ? 'Không ngắm ai' : 'Đang không ngắm ai', 0, !t.pick);
        if(t.role==='wolf'){
          const others=v.players.filter(p=>p.alive&&p.id!==me&&!v.me.pack.includes(p.id));
          b=`<p class="small">${T('Đồng đội · ','Pack · ')}${v.me.pack.filter(i=>v.players.some(p=>p.id===i&&p.alive)).map(nm).join(', ')||T('Chỉ mình bạn','Just you')}</p><p>${t.max===2?T('Sói Con đã ra đi. Chọn tối đa hai người khác nhau.','The cub fell. Choose two different victims.'):T('Chọn một người.','Choose one victim.')} · ${t.picks.length}/${t.max}</p><div class="names">${others.map(p=>{
            const names=Object.entries(t.bites).filter(([w,x])=>w!==me&&[x].flat().includes(p.id)).map(([w])=>nm(w));
            return `<button data-a="pick" data-id="${p.id}" class="${t.picks.includes(p.id)?'sel':''}"><span>${nm(p.id)}</span><small>${names.join(', ')}</small></button>`
          }).join('')}</div>`+btn('none',T('Bỏ chọn','Clear'));
        }
        if (t.role === 'seer') {
          if(t.result==='unknown')return top(H)+'<p>'+T('Không nhận được kết quả.','No result.')+'</p>';
          const c = t.pick && v.me.checks.find(x => x.id === t.pick && x.n === v.night);
          b = c ? `<p class="big" style="font-size:36px">${nm(c.id)} ${c.wolf ? 'là Sói' : 'không phải Sói'}</p><p>Nhớ kết quả rồi úp máy lại.</p>`
            : pickList(pend, p => p.id === me, p => p.id === me ? 'Bạn' : '', 'arm') + btn('check', pend ? `Soi ${nm(pend)}` : 'Chọn một người', 1, !pend);
        }
        if (t.role === 'witch') b = (t.canHeal ? (t.victims.length ? '<p>'+T('Chỉ cứu được một người.','Save one victim.')+'</p>'+t.victims.map(id=>`<button data-a="heal" data-id="${id}" class="${t.heal===id?'main':''}">${t.heal===id?'✓ ':''}${T('Cứu ','Save ')}${nm(id)}</button>`).join('') : '<p>Đêm nay Sói không cắn ai.</p>') : '<p>Bình cứu đã dùng, bạn không còn thấy ai bị cắn.</p>')
          + (t.canPoison ? `<p>Bình độc${t.pick ? ': chạm lại tên để thôi' : ', chọn người nếu muốn dùng'}</p>` + pickList(t.pick, p => p.id === me, p => p.id === me ? 'Bạn' : '') : '<p>Bình độc đã dùng.</p>');
        return top(H) + b;
      },
      day() {
        const d = v.deaths;
        return `${top('Ngày ' + v.night)}<p class="news">${d.length ? 'Đêm qua, ' + d.map(nm).join(' và ') + ' đã ra đi.' : 'Đêm qua, cả làng đều bình an.'}</p>
          ${v.me && !v.me.alive ? '<p>Bạn đã ra đi. Đừng tiết lộ gì cho người còn sống nhé.</p>' : ''}${daytime()}${board()}<div class="grow"></div>${card(1)}
          ${v.isHost ? btn('tovote', 'Bỏ phiếu ngay', 1) : ''}${hostMenu()}${o.speakerOn() || v.hasSpeaker ? '' : spk()}`;
      },
      vote() {
        const n = v.eligible??v.players.filter(p => p.alive).length, m = v.me;
        return `${top('Loại ai?')}${daytime()}<p>${v.voted.length}/${n} người đã bỏ phiếu.</p>` + (m?.alive&&!m.frozen ? pickList(m.vote, p => p.id === m.id, p => p.id === m.id ? 'Bạn' : '', 'vote')
          + `<button data-a="vote" data-id="skip" class="${m.vote === 'skip' ? 'main' : ''}">Bỏ phiếu trắng</button><p class="small dim">Đổi được cho đến khi hết giờ. Phiếu của từng người sẽ công khai sau khi đếm.</p>` : m?.alive?'<p>'+T('Bạn mất quyền bỏ phiếu hôm nay.','You cannot vote today.')+'</p>':'<p class="news">Bạn đã ra đi nên không bỏ phiếu.</p>');
      },
      verdict() {
        const t = v.tally;
        return `${top(t.cancelled?T('Đã hủy bỏ phiếu','Vote cancelled'):t.out ? nm(t.out)+' đã ra đi':'Không ai bị loại')}${v.deaths.filter(i=>i!==t.out).map(i=>`<p>${nm(i)} cũng ra đi.</p>`).join('')}${t.tie?'<p>Số phiếu bằng nhau.</p>':''}
          ${tally(t.votes)}<div class="grow"></div><p>${v.extraVote?T('Chuẩn bị bỏ phiếu lần hai.','A second ballot follows.'):'Đêm sắp xuống. Cầm máy lên và chuẩn bị nhắm mắt.'}</p>`;
      },
      end() {
        const W = g.winText?g.winText(v.winner):{ lovers:'Đôi tình nhân thắng',solo:'Chiến thắng độc lập',wolf: 'Phe Sói thắng', village: 'Phe Dân thắng', draw: 'Ván hòa' }[v.winner];
        const L = g.historyText?g.historyText(v):v.log.map(x => {
          if (x.t === 'day') return `<p><strong>Ngày ${x.n}.</strong> ${x.out ? nm(x.out) + ' bị loại.' : 'Không ai bị loại.'}${x.shot ? ` Thợ Săn kéo theo ${nm(x.shot)}.` : ''}</p>`;
          const s = [x.guard && 'Bảo Vệ che ' + nm(x.guard), x.target && 'Thợ Săn ngắm ' + nm(x.target), x.bite ? 'Sói cắn ' + nm(x.bite) : 'Sói không cắn ai', x.check && 'Tiên Tri soi ' + nm(x.check), x.heal && 'Phù Thủy cứu ' + nm(x.bite), x.poison && 'Phù Thủy đầu độc ' + nm(x.poison)].filter(Boolean);
          return `<p><strong>Đêm ${x.n}.</strong> ${s.join('. ')}. ${x.dead.length ? 'Đã ra đi: ' + x.dead.map(nm).join(', ') + (x.shot ? ` (${nm(x.shot)} vì Thợ Săn)` : '') : 'Cả làng bình an'}.</p>`;
        }).join('');
        return `<h1>${W}</h1>${v.winners?.length?'<p>'+v.winners.map(nm).join(', ')+'</p>':''}${board()}<h2>Diễn biến</h2><div class="logs">${L}</div><div class="grow"></div>${v.isHost ? btn('again', 'Chơi ván mới', 1) : '<p class="dim">Chờ chủ phòng mở ván mới.</p>'}${o.leave?btn('leave',T('Về trang chủ','Home')):''}`;
      },
    };
    const tally = votes => { const by = {}; for (const [w, x] of Object.entries(votes)) (by[x] ||= []).push(w);
    const score=ids=>ids.reduce((n,id)=>n+(v.tally.weights?.[id]||1),0); return `<div class="logs">${Object.entries(by).sort((a,b)=>score(b[1])-score(a[1])).map(([x, w]) => `<p><strong>${x === 'skip' ? 'Phiếu trắng' : nm(x)}: ${score(w)}</strong><br><span class="dim">${w.map(id=>nm(id)+(v.tally.weights?.[id]===2?' ×2':'')).join(', ')}</span></p>`).join('')}</div>`; };

    function manualScreen(){
      if(v.phase==='lobby'||v.phase==='end')return S[v.phase]()
      const night=v.phase==='night',isDay=v.phase==='day',seen=v.players.filter(p=>p.confirmed).length
      if(!v.isHost){
        if(v.phase==='reveal')return S.reveal()
        if(night)return '<div class="shut">'+T('Nhắm mắt','Close your eyes')+'</div>'
        return top((isDay?T('Ngày ','Day '):T('Kết quả ','Result '))+v.night)+news()+board()+card(1)
      }
      function news(){return '<p class="news">'+(v.deaths?.length?T('Bị loại · ','Out · ')+v.deaths.map(nm).join(', '):T('Không ai bị loại','Nobody was eliminated'))+'</p>'}
      const finish=()=>`<details ${open?'open':''}><summary>${T('Kết thúc ván','End game')}</summary><div class="names">${['village','wolf','solo','draw'].map(k=>`<button data-a="finish" data-id="${k}">${winText(k)}</button>`).join('')}</div></details>`
      if(v.phase==='reveal')return top(T('Quản trò','Moderator'))+board()+
        (seen<v.players.length?'<p class="small">'+T('Chờ xác nhận · ','Waiting for · ')+v.players.filter(p=>!p.confirmed).map(p=>esc(p.name)).join(', ')+'</p>':'')+`<p>${seen}/${v.players.length} ${T('đã xác nhận','confirmed')}</p>`+btn('night',T('Bắt đầu đêm','Start night'),1,seen<v.players.length)+hostMenu()
      if(v.phase==='verdict')return news()+board()+btn('night',T('Đêm tiếp theo','Next night'),1)+finish()+hostMenu()
      const calls=night?`<p>${T('Gọi từng vai tại bàn','Call roles aloud')}</p><div class="names">${[...new Set([...WW.ORDER,...Object.keys(v.roles)])].filter(k=>v.roles[k]).map(k=>`<button data-a="call" data-id="${k}" class="${v.step.role===k?'sel':''}">${ROLES[k].name}</button>`).join('')}</div>${v.step.role?'<p>'+ROLES[v.step.role].desc+'</p>':''}`:news()
      return top((night?T('Đêm ','Night '):T('Ngày ','Day '))+v.night)+calls+`<p>${T('Chọn tất cả người bị loại','Mark all eliminations')}</p><div class="names">${v.players.filter(p=>p.alive).map(p=>`<button data-a="mark" data-id="${p.id}" class="${v.pending.includes(p.id)?'sel':''}"><span>${nm(p.id)}<br><small>${ROLES[p.role].name}</small></span></button>`).join('')}</div>`+(v.preview?`<p>${T('Sẽ loại · ','Eliminate · ')}${v.pending.map(nm).join(', ')||T('Không ai','Nobody')}</p>`+btn('publish',T('Công bố','Publish'),1):btn('preview',T('Xem trước','Preview'),1))+(night?'':finish()+hostMenu())
    }

    function draw() {
      if (!v) return;
      const cls = v.phase === 'night' ? 'night' : ['lobby', 'reveal'].includes(v.phase) || (v.phase === 'end' && v.winner === 'wolf') ? '' : 'day';
      root.classList.toggle('night', cls === 'night'); root.classList.toggle('day', cls === 'day');
      let h = v.manual && (v.me||v.phase==='lobby') ? manualScreen() : v.me || v.phase === 'lobby' ? S[v.phase]() : speakerScreen();
      if(o.replay&&v.me&&!v.manual&&v.phase!=='lobby'){
        if(o.speakerOn())h+=btn('replay',T('Nghe lại lời quản trò','Replay narration'));
        else if(v.isHost&&!v.hasSpeaker&&v.phase!=='day')h+=spk();
      }
      if(g.translateUI)h=g.translateUI(h,v);
      if(o.replay&&v.manual&&v.isHost&&v.phase!=='end')
        h+=btn('speaker',o.speakerOn()?T('Tắt âm nền','Turn ambience off'):T('Bật âm nền ngày và đêm','Turn night ambience on'));
      if(o.replay&&o.speakerOn()&&v.phase!=='end'&&g.WWAudio?.volumeControl)
        h+=g.WWAudio.volumeControl(document.documentElement.lang==='en');
      if(actionClock()&&(v.turn||!v.me)){
        h+=`<div class="nightTimer"><span data-remaining>${T('Còn lại','Remaining')}</span><strong role="timer" data-clock></strong></div>`;
      }
      if (h !== html) {
        const pos=root.querySelector('.extraList')?.scrollTop||0;
        html=h;body.innerHTML=h;
        if(extrasOpen){applyFilter();const list=root.querySelector('.extraList');if(list)list.scrollTop=pos}
      }
      showPeek();clock();
    }
    const speakerScreen = () => {
      if(v.isHost&&!v.manual){
        if(v.phase==='reveal')return S.reveal();
        if(v.phase==='end')return S.end();
      }
      return `<div class="shut"><h1>Phòng ${esc(v.code)}</h1><p class="news">${esc(v.say?.text || 'Máy này đang làm loa.')}</p>${spk()}${v.isHost&&v.phase==='day'?btn('tovote','Bỏ phiếu ngay',1):''}${v.isHost&&['day','vote','verdict'].includes(v.phase)?hostMenu():''}${o.leave&&(!v.isHost||v.manual)?btn('leave',T('Rời phòng','Leave')):''}</div>`;
    };
    const clock = () => { const c = body.querySelector('[data-clock]'); if (c) { const ms=o.remaining?o.remaining():Math.max(0,(end-performance.now())*(o.speed?.()||1));
      if(actionClock()){
        const box=c.parentElement,urgent=ms<=10000;
        box.classList.toggle('urgent',urgent);
        const label=box.querySelector('[data-remaining]');
        if(label){const msg=ms<=0?T('Hết giờ','Time up'):urgent?T('Sắp hết giờ','Time running out'):T('Còn lại','Remaining');if(label.textContent!==msg)label.textContent=msg}
      }
      const t = end||actionClock()? mmss(ms) : ''; if (c.textContent !== t) c.textContent = t; } };
    const timer = o.frozen ? 0 : setInterval(clock, 250);

    const say = m => { toast.textContent = m; toast.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => toast.hidden = true, 3500); };
    async function send(a) { try { await o.send(a); } catch (e) { say(e.message || 'Không gửi được. Thử lại nhé.'); } }
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b || b.disabled || !v) return;
      const a = b.dataset.a, id = b.dataset.id, t = v.turn;
      if(a==='invite')return o.invite(v.code).then(msg=>{if(msg)say(msg)});
      if(a==='hint'){expanded=expanded===id?'':id;return draw()}
      if(a==='private'){privateOpen=!privateOpen;return draw()}
      if(a==='extras'){extrasOpen=!extrasOpen;filterText='';group='all';return draw()}
      if(a==='group'){group=id;return draw()}
      if(a==='letter')return send({t:'pick',text:root.querySelector('#letter').value});
      if(a==='choice')return send({t:'pick',choice:id});
      if(a==='power'&&!confirm(b.textContent+'?'))return;
      if (a === 'pick') return send({ t: 'pick', text:root.querySelector('#letter')?.value,id: t?.role === 'witch' && t.pick === id ? null : id });
      if (a === 'none') return send({ t: 'pick', id: null });
      if (a === 'arm') { pend = id; return draw(); }
      if (a === 'check') { const x = pend; pend = null; return send({ t: 'pick', id: x }); }
      if (a === 'heal') return send({ t: 'pick', heal: t.heal===id?false:id });
      if (a === 'role') return send({ t: 'role', role: b.dataset.r, n: +b.dataset.n });
      if(a==='replay')return o.replay();
      if (a === 'speaker') return Promise.resolve(o.toggleSpeaker()).then(draw, x => say(x.message));
      if (a === 'leave') {if(v.manual&&v.isHost&&v.phase==='lobby'&&!confirm(T('Đóng phòng cho cả bàn?','Close the room for everyone?')))return;return o.leave()}
      if(a==='finish'&&!confirm(winText(id)+'?'))return; if (a === 'stop' && pend !== 'stop') { pend = 'stop'; open = true; draw(); setTimeout(() => { if (pend === 'stop') { pend = null; draw(); } }, 3000); return; }
      send({ t: a, id });
    });
    root.addEventListener('toggle', e => { if(e.target.matches('[data-times]'))timeOpen=e.target.open;else if(e.target.matches('details'))open=e.target.open; }, true);
    root.addEventListener('change', e => { const k = e.target.dataset.cfg; if(k){const [key,role]=k.split(':');send({t:'cfg',k:key,role,v:+e.target.value})} });
    const hold = on => { if (holding === on) return; holding = on; if(!on)drag=null; draw(); if (on && v.phase === 'reveal' && !v.me.seen) send({ t: 'seen' }); };
    let drag=null;
    root.addEventListener('pointerdown', e => {
      const trigger=e.target.closest('[data-hold]');
      if(!trigger||e.isPrimary===false||e.button!==0)return;
      e.preventDefault();
      if(trigger.classList.contains('mini')){
        if(trigger.hasPointerCapture && !trigger.hasPointerCapture(e.pointerId) && e.isTrusted)trigger.setPointerCapture(e.pointerId);
        drag={id:e.pointerId,y:e.clientY};
      }
      hold(true);
    });
    root.addEventListener('pointermove',e=>{
      if(!holding||peek.hidden||drag?.id!==e.pointerId)return;
      const copy=peek.querySelector('.peekCopy');
      if(copy)copy.scrollTop+=drag.y-e.clientY;
      drag.y=e.clientY;
    });
    root.addEventListener('lostpointercapture',e=>{if(drag?.id===e.pointerId)hold(false)});
    for (const x of ['pointerup', 'pointercancel', 'blur', 'pagehide', 'visibilitychange']) (x === 'visibilitychange' ? document : g).addEventListener(x, () => hold(false));
    root.addEventListener('contextmenu', e => { if (e.target.closest('[data-hold]')) e.preventDefault(); });
    root.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && e.target.closest('[data-hold]')) { e.preventDefault(); hold(true); body.querySelector('[data-hold]')?.focus(); } });
    root.addEventListener('keyup', () => hold(false));
    return {
      update(nv) {
        const changed = !v || v.phase !== nv.phase || v.step?.role !== nv.step?.role;
        if (changed) { privateOpen=false;root.scrollTop=0;toast.hidden=true; pend = null; open = false; if (v?.phase !== nv.phase) { expanded='';extrasOpen=false;holding = false; root.scrollTop = 0; } }
        v = nv; end = v.left ? performance.now() + v.left / (o.speed?.() || 1) : 0; draw();
      }, reset() { closePeek();drag=null;pend = null; holding = false; html = ''; root.scrollTop = 0; }, toast: say, redraw: draw, destroy() { holding=false;closePeek();clearInterval(timer); },
    };
  }
  g.WWUI = { mount, esc, HERO, icon };
})(globalThis);
