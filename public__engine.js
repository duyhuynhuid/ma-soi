/* Bộ luật Ma Sói. Chạy ở máy chủ (Node) và cả trong bản chơi thử (trình duyệt).
   Không dùng đồng hồ thật: mọi hàm nhận `now` (mili giây) từ bên ngoài. */
(function (g) {
  const ROLES = {
    wolf: { name: 'Ma Sói', team: 'wolf', desc: 'Mỗi đêm cùng đồng bọn chọn một người để cắn.' },
    guard: { name: 'Bảo Vệ', team: 'village', desc: 'Mỗi đêm che một người khỏi Sói cắn. Không che cùng một người hai đêm liền.' },
    hunter: { name: 'Thợ Săn', team: 'village', desc: 'Mỗi đêm ngắm một người. Khi bạn ra đi, người đang bị ngắm cũng ra đi.' },
    seer: { name: 'Tiên Tri', team: 'village', desc: 'Mỗi đêm soi một người để biết họ có phải Sói không.' },
    witch: { name: 'Phù Thủy', team: 'village', desc: 'Có một bình cứu và một bình độc, mỗi bình dùng một lần cả ván.' },
    villager: { name: 'Dân Làng', team: 'village', desc: 'Không có chức năng ban đêm. Ban ngày hãy tìm ra Sói.' },
  };
  const library = g.library || (typeof require==='function'?require('./library.js'):[]);
  for(const x of library) if(x.name) ROLES[x.id]=x;
  const ORDER = ['guard', 'hunter', 'wolf', 'seer', 'witch'];
  const SPECIAL = ['guard', 'hunter', 'seer', 'witch'];
  const MIN = 3, MAX = Number.MAX_SAFE_INTEGER;
  const CALL = { guard: 'Bảo Vệ', hunter: 'Thợ Săn', wolf: 'Ma Sói', seer: 'Tiên Tri', witch: 'Phù Thủy' };
  const ASK = {
    guard: 'Bảo Vệ thức dậy. Đêm nay bạn muốn bảo vệ ai?',
    hunter: 'Thợ Săn thức dậy. Bạn giữ mục tiêu cũ hay ngắm người khác?',
    wolf: 'Ma Sói thức dậy. Hãy nhìn nhau và chọn một người để cắn.',
    seer: 'Tiên Tri thức dậy. Bạn muốn soi ai?',
    witch: 'Phù Thủy thức dậy. Bạn có muốn dùng bình cứu hay bình độc không?',
  };

  const secureRandom=g.crypto||(typeof require==='function'?require('node:crypto').webcrypto:null);
  const rnd = n => {
    const max = Math.floor(4294967296 / n) * n, a = new Uint32Array(1);
    do secureRandom.getRandomValues(a); while (a[0] >= max);
    return a[0] % n;
  };
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const fail = m => { const e = new Error(m); e.user = true; throw e; };

  function suggest(n,manual=false,deck=0) {
    if(manual)return {wolf:n>=16?4:n>=12?3:n>=7?2:1,seer:1,guard:1,hunter:+(n>=6),witch:+(n>=7)};
    const count=Math.max(1,Math.floor((n+1)/4)),boss=+(n>=9),cub=+(n>=11);
    const roles={wolf:count-boss-cub,boss,r2:cub,half:+(n>=12),seer:1,guard:+(n>=5),hunter:+(n>=6),witch:+(n>=7),r0:+(n>=8)};
    if(deck===1&&n>=5){roles.r13=1;roles.seer=0;if(n>=8){roles.r17=1;roles.wolf--}if(n>=10)roles.r24=1}
    if(deck===2&&n>=5){roles.r40=1;roles.guard=0;if(n>=8){roles.r43=1;roles.wolf--}if(n>=10)roles.r32=1}
    return roles;
  }
  function createRoom(code) {
    return {
      code, hostId: null, players: [], speakers: [], phase: 'lobby', endsAt: 0, night: 0, log: [], sayId: 0, say: null,
      roles: suggest(MIN), autoRoles: true,
      cfg: { lovers:true, discuss: 300, vote: 30, revealDead: false, pace:20, secs: {} },
    };
  }
  const P = (r, id) => r.players.find(p => p.id === id);
  const alive = r => r.players.filter(p => p.alive);
  const nameOf = (r, id) => P(r, id)?.name || '';
  const isAlive = (r, id) => !!P(r, id)?.alive;

  function addPlayer(r, id, name) {
    if (r.phase !== 'lobby') fail('Ván đang chơi. Chờ ván sau rồi vào nhé.');
    if (r.players.length >= (r.capacity||MAX)) fail('Phòng đã đủ ' + (r.capacity||MAX) + ' người.');
    name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 14);
    if (!name) fail('Bạn chưa nhập tên.');
    if (r.players.some(p => p.name.toLowerCase() === name.toLowerCase())) fail('Tên này có người dùng rồi. Chọn tên khác nhé.');
    r.players.push({ id, name, online: true, speaker: false, alive: true, role: null, seen: false, confirmed: false });
    r.hostId ||= id;
    if (r.autoRoles) r.roles = suggest(Math.max(MIN, r.players.length),r.manual,r.deck);
  }
  function roleError(r) {
    const n=r.players.length,c=r.roles,total=Object.values(c).reduce((a,b)=>a+b,0),min=r.manual?5:MIN;
    if(n<min)return 'Cần ít nhất '+min+' người, còn thiếu '+(min-n)+'.';
    if(total>n)return 'Cần bớt '+(total-n)+' lá bài.';
    const count=Object.entries(c).reduce((v,[k,num])=>v+(wolfRoles.has(k)?num:0),0);
    if(!count)return 'Cần ít nhất một Sói đi săn.';
    if(count*2>=n)return 'Nhiều Sói quá, Sói sẽ thắng ngay.';
    return '';
  }

  const say = (r, text, sfx) => { r.say = { id: ++r.sayId, text, sfx: sfx || '' }; };
  const go = (r, phase, secs, now) => { r.phase = phase; r.endsAt = secs ? now + secs * 1000 : 0; };

  function start(r) {
    const e = roleError(r); if (e) fail(e);
    r.match=Date.now()+'-'+rnd(1000000); r.pending=[]; const deck = [];
    for (const k of Object.keys(r.roles)) for (let i = 0; i < r.roles[k]; i++) deck.push(k);
    while (deck.length < r.players.length) deck.push('villager');
    shuffle(deck);
    r.players.forEach((p, i) => Object.assign(p, { alive: true, role: deck[i], seen: false, confirmed: false }));
    Object.assign(r, { night: 0, log: [], winner: null, lastGuard: null, target: null, heal: true, poison: true, checks: [], deaths: [], votes: {}, tally: null });
    resetPowers(r);
    go(r, 'reveal', 0, 0);
    say(r, 'Bài đã chia. Nhấn giữ để xem vai, sau đó thả tay và bấm xác nhận.');
  }

  // Ordinary wolves and villagers may repeat. A named power has one owner.
  const CORE = ['wolf','boss','r2','half','seer','guard','hunter','witch','r0'];
  const wolfRoles = new Set(['wolf','boss','r2','r15','r16','r17','r18','r19','r20','r21','r22','r37','r43']);
  const isWolf = p => !!p && wolfRoles.has(p.role);
  const faction = p => isWolf(p) && p.role!=='r15' ? 'wolf' :
    ['r4','r14','r15','r29','r30','r31','r45'].includes(p.role) ? 'solo' : 'village';
  const firstOnly = new Set(['r41','r33','r0','pair','r31','r32','r40','r45','r26']);
  const sequence = ['r41','identity','r33','r0','pair','r32','r31','r40','r45','r26','r46','r39','r9','r25','guard','hunter','r44','r18','r21','wolf','r16','r15','r22','seer','r13','r10','r14','r24','r8','r23','answer','r29','witch','r7'];
  const labels = {identity:'Cả làng',pair:'Đôi tình nhân',answer:'Những người đã khuất'};
  const roleName = k => labels[k]||ROLES[k]?.name||k;
  const byRole = (r,k) => alive(r).find(p=>p.role===k);
  const playerNames = (r,list) => list.map(i=>nameOf(r,i)).join(', ');
  const canHunt = (r,p) => isWolf(p) && (p.role!=='r37'||alive(r).filter(isWolf).length<=2);
  const asList = x => Array.isArray(x)?x:x?[x]:[];
  function note(p,vi,en){if(p)p.notes=[...(p.notes||[]),[vi,en]].slice(-5)}
  function changeRole(r,p,k){
    p.role=k; p.used=false;p.notes=[];p.link=null;p.publicMayor=false;
    note(p,'Vai mới của bạn là '+roleName(k),'New role · '+library.find(x=>x.id===k)?.en);
    if(k==='hunter')r.target=null;
    if(k==='seer')r.checks=[];
    if(k==='guard')r.lastGuard=null;
    if(k==='witch')r.heal=r.poison=true;
  }
  function resetPowers(r){
    Object.assign(r,{pair:[],bonus:false,delayed:null,winners:[],charmed:[],oil:[],notices:[],previousOut:null,repeat:false,extraVote:false,skipVote:false,knight:null});
    for(const p of r.players)Object.assign(p,{original:p.role,used:false,link:null,publicMayor:false,notes:[],frozen:0,exposed:false});
  }
  function beginNight(r,now){
    r.night++;
    if(isAlive(r,r.delayed))changeRole(r,P(r,r.delayed),'wolf');
    r.delayed=null;
    // A timeout keeps the last valid selection. Fresh state skips optional
    // actions, preserves potions and retains only a living hunter target.
    r.act={moves:{},bites:{},victims:[],limit:r.bonus?2:1,guard:null,bite:null,check:null,heal:false,poison:null,kill:[],swap:[],blocked:null,immune:[],flags:[],events:[]};
    r.bonus=false;r.repeat=false;r.extraVote=false;r.skipVote=false;r.notices=[];
    if(r.target&&!isAlive(r,r.target))r.target=null;
    r.deaths=[];r.tally=null;r.votes={};r.queue=[{k:'sleep'}];
    const enabled=k=>!!r.roles[k]||(k==='seer'&&r.roles.r35);
    for(const role of sequence){
      if(firstOnly.has(role)&&r.night!==1)continue;
      if(role==='identity'&&!(r.roles.r41||r.night>1&&(r.roles.half||r.roles.r38||r.roles.r34||r.roles.r3||r.roles.r32||r.roles.r35||r.roles.r36||r.roles.r16)))continue;
      const included={pair:!!r.roles.r0,answer:!!r.roles.r23,wolf:true,identity:true};
      if(!(included[role]??enabled(role)))continue;
      if(role==='r15'&&r.night%2)continue;
      if(r.cfg.revealDead&&!['wolf','pair','answer','identity'].includes(role)&&!byRole(r,role))continue;
      r.queue.push({k:'turn',role},{k:'close',role});
    }
    r.queue.push({k:'laydown'});nextStep(r,now);
  }
  function nextStep(r,now){
    const s=r.step=r.queue.shift();
    if(!s)return dawn(r,now);
    const k=s.role;
    if(s.k==='sleep'){go(r,'night',11,now);say(r,'Trời tối rồi. Cầm điện thoại úp vào người và nhắm mắt lại.','howl')}
    if(s.k==='turn'){
      const seconds=k==='identity'?8:k==='pair'?10:(r.cfg.secs[k]||r.cfg.pace);
      go(r,'night',seconds,now);
      if(k!=='identity'&&k!=='pair'&&seconds===10){
        s.alert='short';say(r,roleName(k)+' thức dậy. Bạn có 10 giây.');return;
      }
      const cue={r0:'Thần Tình Yêu thức dậy. Chọn hai người để ghép đôi.',pair:'Cả làng nhìn riêng màn hình để kiểm tra ghép đôi, sau đó nhắm mắt.',identity:'Cả làng hé mắt nhìn riêng màn hình để kiểm tra vai của mình.',answer:'Người đã khuất mở mắt. Nếu được hỏi, hãy trả lời.'};
      say(r,cue[k]||ASK[k]||roleName(k)+' thức dậy. Hãy xem hướng dẫn trên điện thoại.');
    }
    if(s.k==='close'){resolveTurn(r,k);go(r,'night',5,now);say(r,roleName(k)+' úp máy và nhắm mắt lại.')}
    if(s.k==='laydown'){go(r,'night',10,now);say(r,'Tất cả vẫn nhắm mắt, úp điện thoại xuống trước mặt.')}
  }
  function settleBite(r){
    const a=r.act,counts={},elder=byRole(r,'r17');
    for(const ids of Object.values(a.bites))for(const id of asList(ids))counts[id]=(counts[id]||0)+1;
    const list=shuffle(Object.keys(counts)),priority=asList(a.bites[elder?.id]);
    list.sort((x,y)=>counts[y]-counts[x]||Number(priority.includes(y))-Number(priority.includes(x)));
    a.victims=[...new Set(list.slice(0,a.limit).map(i=>redirect(r,i,byRole(r,'wolf')||alive(r).find(isWolf))).filter(Boolean))];
    a.bite=a.victims[0]||null;
  }
  function redirect(r,id,actor){
    if(!id)return null;
    const a=r.act;
    if(a.swap.includes(id))id=a.swap.find(x=>x!==id);
    const p=P(r,id);
    if(!p||a.immune.includes(id)||(p.role==='r27'&&r.night===1))return null;
    if(a.mirror===id&&actor&&actor.id!==id){a.mirror=null;p.used=true;return actor.id}
    return id;
  }
  const canAct=(r,p,k)=>{
    if(!p||r.phase!=='night'||r.step.k!=='turn')return false;
    if(k==='answer')return !p.alive&&r.act.question?.id===p.id;
    if(!p.alive)return false;
    if(k==='identity')return true;
    if(k==='pair')return r.pair.includes(p.id);
    if(p.id===r.act.blocked)return false;
    if(k==='wolf')return canHunt(r,p)||p.role==='r11';
    return p.role===k;
  };
  const singleUse=['r7','r16','r18','r21','r22','r25','r39','r46'];
  const binary=['r18','r21','r39','r46'];
  function panel(r,p){
    const a=r.act,k=r.step.role,m=a.moves[k]||{},id=p.id;
    if(!canAct(r,p,k))return null;
    const t={role:k,picks:m.ids||[],choice:m.choice||'',max:1};
    if(k==='identity'||k==='pair'||k==='r10'||k==='r26'){t.read=true;return t}
    if(k==='answer'){t.question=a.question.text;t.options=['yes','no'];return t}
    if(k==='wolf'&&p.role==='r11'){t.role='r11';t.options=['peek'];t.result=a.peek;return t}
    if(singleUse.includes(k)&&p.used){t.spent=true;return t}
    if(binary.includes(k))t.options=['use'];
    else if(k==='r33')t.options=['village','wolf'];
    else if(k==='r8'){t.message=m.text||'';t.write=true}
    else if(k==='wolf'){t.max=a.limit;t.picks=asList(a.bites[id]);t.pick=t.picks[0];t.bites=a.bites}
    else if(k==='guard'){t.pick=a.guard;t.banned=r.lastGuard}
    else if(k==='hunter')t.pick=r.target;
    else if(k==='seer'){t.pick=a.check;t.fog=!!a.fog;t.result=a.result}
    else if(k==='witch'){
      t.victims=r.heal?a.victims:[];t.bitten=t.victims[0]||null;t.canHeal=r.heal;t.canPoison=r.poison;t.heal=a.heal;t.pick=a.poison;
    }else{
      if(['r0','r13','r14','r25'].includes(k))t.max=2;
      if(k==='r13')t.result=a.compare;
      if(k==='r29'){t.marked=r.oil.filter(x=>isAlive(r,x));if(t.marked.length)t.options=['ignite']}
      if(k==='r23'){t.write=true;t.message=m.text||''}
      t.targets=r.players.filter(q=>{
        if(k==='r23')return !q.alive;
        if(!q.alive)return false;
        if(k==='r7')return q.id===a.poison;
        if(k==='r16')return a.victims.includes(q.id)&&!isWolf(q);
        if(k==='r15')return isWolf(q)&&q.id!==id;
        if(k==='r14'&&r.charmed.includes(q.id)||k==='r29'&&r.oil.includes(q.id))return false;
        return q.id!==id||['r0','r25','r24'].includes(k);
      }).map(q=>q.id);
    }
    return t;
  }
  function pick(r,p,b){
    const k=r.step?.role;
    if(!canAct(r,p,k))fail('Chưa đến lượt bạn.');
    const a=r.act,id=b.id||null,t=panel(r,p);
    if(t.spent||t.read)fail('Không còn thao tác.');
    if(id&&typeof id!=='string')fail('Ghế không hợp lệ.');
    if(k!=='r23'&&id&&!isAlive(r,id))fail('Người này đã ra đi.');
    if(k==='guard'){if(id&&id===r.lastGuard)fail('Đêm trước bạn đã che người này.');a.guard=id;return}
    if(k==='hunter'){if(id===p.id)fail('Không thể tự ngắm.');r.target=id;a.aimed=true;return}
    if(k==='wolf'&&p.role!=='r11'){
      if(id&&isWolf(P(r,id)))fail('Không cắn đồng bọn.');
      if(!id)delete a.bites[p.id];
      else if(a.limit===1)a.bites[p.id]=id;
      else a.bites[p.id]=toggle(t.picks,id,2);
      return
    }
    if(k==='seer'){
      if(a.check||!id||id===p.id)fail('Chỉ soi một người khác mỗi đêm.');
      a.check=id;
      const actual=redirect(r,id,p),q=P(r,actual);
      if(!q||a.fog){a.result='unknown';return}
      const wolf=isWolf(q)&&q.role!=='boss'&&!(q.role==='r43'&&r.night%2===0)&&!(q.role==='r19'&&!q.exposed);
      q.exposed=true;a.result=wolf?'wolf':'village';r.checks.push({n:r.night,id,wolf});return
    }
    if(k==='witch'){
      if(b.heal!==undefined){
        const target=b.heal===true?a.bite:b.heal;
        if(b.heal&&(!r.heal||!target||!a.victims.includes(target)))fail('Không dùng được bình cứu.');
        a.heal=target||false;
      }else{if(id&&(!r.poison||id===p.id))fail('Không dùng được bình độc.');a.poison=id}
      return
    }
    if(t.role==='r11'){
      if(b.choice!=='peek'||a.peek)fail('Chỉ hé mắt một lần.');
      const wolves=alive(r).filter(isWolf);
      a.peek=rnd(3)===0?'caught':wolves[rnd(wolves.length)]?.id||'none';
      if(a.peek==='caught')a.kill.push(p.id);
      return
    }
    if(k==='r13'&&a.compare)fail('Đêm nay đã so sánh.');
    const m=a.moves[k]||{ids:[]};
    if(b.choice){
      if(!t.options?.includes(b.choice))fail('Lựa chọn không hợp lệ.');
      m.choice=m.choice===b.choice?'':b.choice;m.ids=[];
    }else if(id){
      if(!t.targets?.includes(id))fail('Không chọn được người này.');
      m.ids=toggle(m.ids,id,t.max);m.choice='';
    }else if(!t.write) m.ids=[];
    if(t.write&&typeof b.text==='string')m.text=b.text.trim().slice(0,120);
    a.moves[k]=m;
    if(k==='r13'&&m.ids.length===2){
      const pair=m.ids.map(i=>P(r,redirect(r,i,p)));
      a.compare=pair.some(x=>!x)?'unknown':faction(pair[0])===faction(pair[1])?'same':'different';
      note(p,playerNames(r,m.ids)+' · '+({same:'cùng phe',different:'khác phe',unknown:'không rõ'})[a.compare],playerNames(r,m.ids)+' · '+a.compare);
    }
  }
  function toggle(ids,id,max){return ids.includes(id)?ids.filter(i=>i!==id):[...ids,id].slice(-max)}
  function resolveTurn(r,k){
    const a=r.act,m=a.moves[k]||{ids:[]},p=byRole(r,k);
    if(k==='wolf'){settleBite(r);return}
    if(k==='answer'){
      if(m.choice)note(byRole(r,'r23'),m.choice==='yes'?'Người đã khuất trả lời Có':'Người đã khuất trả lời Không','Spirit · '+m.choice);
      return
    }
    if(!p||a.blocked===p.id)return;
    const chosen=m.ids.slice();
    if(k==='r0'&&chosen.length<2){
      const rest=shuffle(alive(r).filter(x=>!chosen.includes(x.id)&&x.role!=='r27'));
      while(chosen.length<2&&rest.length)chosen.push(rest.pop().id);
    }
    const ids=chosen.map(i=>k==='r23'?i:redirect(r,i,p)).filter(Boolean),[id,second]=ids,q=P(r,id);
    if(m.choice||ids.length)a.events.push({k,ids,choice:m.choice});
    if(singleUse.includes(k)&&!['r39','r16','r7','r25'].includes(k)&&(id||m.choice))p.used=true;
    switch(k){
      case 'r41': if(q){const old=q.role;changeRole(r,q,'r41');changeRole(r,p,old)}break;
      case 'r33':changeRole(r,p,m.choice==='wolf'?'wolf':'villager');break;
      case 'r0':if(id&&second){r.pair=ids;note(p,'Đã ghép '+playerNames(r,ids),'Linked '+playerNames(r,ids))}break;
      case 'r31':case 'r32':case 'r40':case 'r45':
        p.link=id||shuffle(alive(r).filter(x=>x!==p&&x.role!=='r27'))[0]?.id;
        if(p.link)note(p,'Đã chọn '+nameOf(r,p.link),'Selected '+nameOf(r,p.link));break;
      case 'r46':if(m.choice)a.immune.push(p.id),p.frozen=r.night;break;
      case 'r39':if(m.choice)a.mirror=p.id;break;
      case 'r9':if(q&&!isWolf(q))a.blocked=id;break;
      case 'r25':if(second){a.swap=ids;p.used=true}break;
      case 'guard':a.guard=redirect(r,a.guard,p);break;
      case 'hunter':if(r.target&&a.aimed)r.target=redirect(r,r.target,p);break;
      case 'r44':a.visit=id;break;
      case 'r18':a.fog=!!m.choice;break;
      case 'r21':a.pierce=!!m.choice;break;
      case 'r16':if(id&&a.victims.includes(id)){a.infect=id;p.used=true}break;
      case 'r15':if(id)a.kill.push(id);break;
      case 'r22':if(q)q.frozen=r.night;break;
      case 'r14':r.charmed=[...new Set([...r.charmed,...ids])];break;
      case 'r24':if(q)r.notices.push([q.name+' nhận được bánh.',q.name+' received bread.']);break;
      case 'r8':if(m.text)r.notices.push(['Thư ẩn danh · '+m.text,'Anonymous message · '+m.text]);break;
      case 'r23':if(id&&m.text)a.question={id,text:m.text};break;
      case 'r29':if(m.choice==='ignite'){a.kill.push(...r.oil);r.oil=[]}else if(id&&!r.oil.includes(id))r.oil.push(id);break;
      case 'witch':if(a.poison){r.poison=false;a.poison=redirect(r,a.poison,p)}break;
      case 'r7':if(id&&id===a.poison){p.used=true;a.poison=null}break;
    }
  }
  function privateInfo(r,p){
    if(p.role==='r10'){const q=P(r,r.previousOut);return q?[q.name+' · '+roleName(q.role),q.name+' · '+library.find(x=>x.id===q.role)?.en]:['Chưa có ai bị bỏ phiếu loại.','No exile.']}
    if(p.role==='r26'){
      const i=r.players.indexOf(p),n=r.players.length;
      return [r.players[(i+n-1)%n],r.players[(i+1)%n]].some(isWolf)?['Có Sói ngồi cạnh.','A wolf is next to you.']:['Hai ghế cạnh bạn không có Sói.','Neither neighbor is a wolf.']
    }
  }
  // Resolve chained losses once, then resolve succession and victory.
  function kill(r,ids){
    const dead=new Set(ids.filter(i=>isAlive(r,i)));let shot=null;
    for(const id of dead){
      const p=P(r,id);
      if(p.role==='hunter'&&isAlive(r,r.target)&&!dead.has(r.target)){shot=r.target;dead.add(shot)}
      if(r.pair?.includes(id))for(const x of r.pair)if(isAlive(r,x))dead.add(x);
      if(p.role==='r2')r.bonus=true;
    }
    for(const id of dead)P(r,id).alive=false;
    if(dead.has(r.delayed))r.delayed=null;
    if(dead.size&&!r.manual){
      const roles=[...dead].map(i=>P(r,i).role);
      for(const p of alive(r)){
        if(p.role==='r32'&&dead.has(p.link))changeRole(r,p,'wolf');
        if(p.role==='r35'&&roles.includes('seer'))changeRole(r,p,'seer');
        if(p.role==='r36'&&roles.includes('r5'))changeRole(r,p,'r5');
        if(p.role==='r40'&&dead.has(p.link)){
          const f=faction(P(r,p.link));
          note(p,'Phe của người đã chọn · '+({village:'Dân',wolf:'Sói',solo:'Độc lập'})[f],'Partner faction · '+f);
        }
      }
      const copy=byRole(r,'r34');
      if(copy){const source=P(r,[...dead][0]);changeRole(r,copy,source.role);copy.link=source.link}
      if(!alive(r).some(isWolf)&&byRole(r,'r3'))changeRole(r,byRole(r,'r3'),'wolf');
    }
    return {dead:r.players.filter(p=>dead.has(p.id)).map(p=>p.id),shot};
  }
  function dawn(r,now){
    const a=r.act,ids=[...a.kill],converted=[];
    for(const id of a.victims){
      if((id===a.guard&&!a.pierce)||a.heal===id)continue;
      const p=P(r,id);
      if(p.role==='half'){r.delayed=id;note(p,'Đêm sau bạn sẽ gia nhập bầy Sói.','You join the pack next night.');continue}
      if(p.role==='r38'||a.infect===id){changeRole(r,p,'wolf');converted.push(id);continue}
      if(p.role==='r1'&&!p.used){p.used=true;note(p,'Bạn đã mất lượt chống cắn.','Your bite shield is spent.');continue}
      ids.push(id);
      if(a.visit===id&&byRole(r,'r44'))ids.push(byRole(r,'r44').id);
      if(p.role==='r12'){
        const index=r.players.indexOf(p),n=r.players.length;
        const distance=q=>{const d=Math.abs(r.players.indexOf(q)-index);return Math.min(d,n-d)};
        const near=alive(r).filter(isWolf).sort((u,v)=>distance(u)-distance(v))[0];
        if(near)ids.push(near.id);
      }
    }
    if(a.poison)ids.push(a.poison);
    if(a.heal)r.heal=false;
    const {dead,shot}=kill(r,ids.filter(i=>!a.immune.includes(i)&&!(r.night===1&&P(r,i)?.role==='r27')));
    if(!isAlive(r,r.delayed))r.delayed=null;
    r.lastGuard=a.guard;r.deaths=dead;r.previousOut=null;
    r.log.push({t:'night',n:r.night,guard:a.guard,target:r.target,bite:a.bite,victims:a.victims,check:a.check,heal:a.heal,poison:a.poison,dead,shot,converted,delayed:r.delayed,events:a.events,pair:r.night===1?r.pair:[]});
    const news='Trời sáng rồi, mọi người mở mắt. '+(dead.length?'Đêm qua, '+playerNames(r,dead)+' đã ra đi.':'Đêm qua, cả làng đều bình an.');
    if(finish(r,now,news))return;
    go(r,'day',r.cfg.discuss,now);
    r.discussionClosing=false;
    r.minuteAnnounced=r.cfg.discuss===60;
    say(r,news+' Cả làng bắt đầu thảo luận.'+(r.minuteAnnounced?' Thời gian thảo luận còn 1 phút.':''),'bell');
    if(r.minuteAnnounced)r.say.oneMinuteStart=true;
  }
  function finish(r,now,pre,out){
    const live=alive(r),wolves=live.filter(isWolf),couple=live.filter(p=>r.pair.includes(p.id));
    const mixed=r.cfg.lovers&&couple.length===2&&faction(couple[0])!==faction(couple[1]);
    const piper=byRole(r,'r14'),soloHunt=live.filter(p=>['r15','r29'].includes(p.role));
    let win=null,ids=[];
    if(!live.length)win='draw';
    else if(out&&P(r,out).role==='r4'){win='solo';ids=[out]}
    else if(out&&live.some(p=>p.role==='r31'&&p.link===out)){win='solo';ids=live.filter(p=>p.role==='r31'&&p.link===out).map(p=>p.id)}
    else if(mixed&&live.length===2){win='lovers';ids=r.pair.slice()}
    else if(piper&&live.every(p=>p===piper||r.charmed.includes(p.id))){win='solo';ids=[piper.id]}
    else if(soloHunt.length&&live.length===1){win='solo';ids=[live[0].id]}
    else if(!mixed&&!soloHunt.length){
      if(!wolves.length&&!r.delayed)win='village';
      else if(wolves.length*2>=live.length)win='wolf';
    }
    if(!win)return false;
    if(win==='wolf'||win==='village')ids=r.players.filter(p=>faction(p)===win).map(p=>p.id);
    if(win!=='draw')for(const p of live)if(p.role==='r30')ids.push(p.id);
    for(const p of r.players)if(p.role==='r45'&&ids.includes(p.link))ids.push(p.id);
    r.winners=[...new Set(ids)];r.winner=win;go(r,'end',0,now);
    say(r,pre+' '+({wolf:'Phe Sói chiến thắng!',village:'Phe Dân chiến thắng!',solo:'Chiến thắng độc lập!',lovers:'Đôi tình nhân chiến thắng!',draw:'Ván hòa.'})[win],win==='wolf'?'howl':'bell');return true
  }
  const eligible=(r,p)=>p.alive&&p.frozen!==r.night;
  function openVote(r,now){
    r.votes={};r.voteAnnounced=false;go(r,'vote',r.cfg.vote,now);
    say(r,r.repeat?'Mời cả làng bỏ phiếu lần hai.':'Mời mọi người bỏ phiếu trên điện thoại.','bell')
  }
  function closeVote(r,now){
    const n={},weights={};
    for(const [id,to] of Object.entries(r.votes)){
      weights[id]=P(r,id).publicMayor?2:1;
      if(to!=='skip')n[to]=(n[to]||0)+weights[id];
    }
    const max=Math.max(0,...Object.values(n)),leaders=Object.keys(n).filter(i=>n[i]===max);
    const out=!r.skipVote&&leaders.length===1?leaders[0]:null;
    r.tally={votes:{...r.votes},weights,out,tie:!r.skipVote&&leaders.length>1,cancelled:r.skipVote,shot:null};
    r.previousOut=out;
    if(out&&faction(P(r,out))==='village')for(const p of alive(r))if(p.role==='r42'&&r.votes[p.id]===out)p.frozen=r.night+1;
    const {dead,shot}=kill(r,out?[out]:[]);r.deaths=dead;r.tally.shot=shot;
    const news=r.skipVote?'Lượt bỏ phiếu đã bị hủy.':dead.length?playerNames(r,dead)+' đã ra đi.':'Không ai bị loại.';
    r.log.push({t:'day',n:r.night,votes:r.tally.votes,weights,out,shot,dead,cancelled:r.skipVote});
    r.skipVote=false;
    if(finish(r,now,news,out))return;
    go(r,'verdict',12,now);say(r,news);
  }
  function tick(r,now){
    if(!r.endsAt)return false;
    if(now<r.endsAt){
      // Public cue at the same instant for every room member, regardless of picks.
      const s=r.step,left=r.endsAt-now;
      if(!r.manual&&r.phase==='day'&&!r.minuteAnnounced&&left<=60000&&left>57000){
        r.minuteAnnounced=true;
        say(r,'Thời gian thảo luận còn 1 phút.');
        r.say.reminder='minute';return true;
      }
      if(!r.manual&&r.phase==='day'&&!r.discussionClosing&&left<=5000&&left>3500){
        r.discussionClosing=true;
        say(r,'Còn 5 giây. Cả làng im lặng, tập trung bỏ phiếu.');
        r.say.reminder='lastDiscussion';return true;
      }
      if(!r.manual&&r.phase==='vote'&&!r.voteAnnounced&&!r.skipVote&&left<=5000&&left>3500
        &&alive(r).some(p=>eligible(r,p)&&!r.votes[p.id])){
        r.voteAnnounced=true;
        say(r,'Còn 5 giây để bỏ phiếu.');
        r.say.reminder='lastVote';return true;
      }
      if(!r.manual&&r.phase==='night'&&s?.k==='turn'&&!s.alert&&
          !['identity','pair'].includes(s.role)&&left<=10000&&left>8000){
        s.alert='warn';say(r,roleName(s.role)+' còn 10 giây.');return true;
      }
      return false;
    }
    if(r.phase==='night')nextStep(r,now);
    else if(r.phase==='day')openVote(r,now);
    else if(r.phase==='vote')closeVote(r,now);
    else if(r.phase==='verdict'){
      if(r.extraVote){r.extraVote=false;r.repeat=true;openVote(r,now)}
      else beginNight(r,now);
    }
    return true;
  }

  function act(r, id, a, now) {
    if (a.t === 'speaker') {
      const p = P(r, id) || r.speakers.find(s => s.id === id);
      if (p) p.speaker = !!a.on;
      return;
    }
    if(r.manual && r.hostId!==id && !['seen','confirmRole'].includes(a.t))fail('Chỉ quản trò được điều khiển.');
    const me = P(r, id) || (id===r.hostId && r.speakers.find(x=>x.id===id)); if (!me) fail('Bạn không ở trong phòng này.');
    const host = r.hostId === id, needHost = () => host || fail('Chỉ chủ phòng làm được việc này.');
    const at = x => r.phase === x || fail('Đã qua lượt này rồi.');
    if(a.t==='night'&&r.phase==='reveal'&&r.players.some(p=>!p.confirmed))fail('Cần chờ tất cả người chơi xác nhận vai trò.');
    if(!r.manual&&host&&!P(r,id)&&!['role','start','kick','cfg','again','stop','autoRoles','night','more','tovote'].includes(a.t))fail('Máy loa không có ghế chơi.');
    if(r.manual && host){
      const stage=()=>{if(!['night','day'].includes(r.phase))fail('Chưa đến lượt.')};
      if(a.t==='mark'){stage();if(!isAlive(r,a.id))fail('Ghế không hợp lệ.');r.pending=r.pending.includes(a.id)?r.pending.filter(i=>i!==a.id):[...r.pending,a.id];r.preview=false;return}
      if(a.t==='preview'){stage();r.preview=true;return}
      if(a.t==='call'){at('night');if(!Object.hasOwn(r.roles,a.id)||!r.roles[a.id])fail('Vai không hợp lệ.');r.step={k:'turn',role:a.id};say(r,ROLES[a.id].name+' thức dậy.');return}
      if(a.t==='publish'){
        stage();if(!r.preview)fail('Hãy xem trước.');
        const night=r.phase==='night';
        r.deaths=kill(r,r.pending).dead;r.log.push({t:r.phase,n:r.night,manual:true,dead:r.deaths});r.pending=[];r.preview=false;
        if(night){go(r,'day',0,now);say(r,'Trời sáng rồi, mọi người mở mắt.','bell')}
        else{go(r,'verdict',0,now);r.tally={votes:{},out:r.deaths[0]};say(r,'Đã có kết quả.')}
        return
      }
      if(a.t==='finish'){if(!['day','verdict'].includes(r.phase)||!['wolf','village','draw','solo'].includes(a.id))fail('Chưa thể kết thúc.');r.winner=a.id;go(r,'end',0,now);say(r,'Ván đã kết thúc.');return}
      if(a.t==='night'){if(!['reveal','verdict'].includes(r.phase))fail('Chưa thể vào đêm.');r.night++;r.pending=[];r.preview=false;r.step={k:'sleep'};r.deaths=[];go(r,'night',0,now);say(r,'Mọi người nhắm mắt.','howl');return}
      if(!['role','start','kick','cfg','again','stop','autoRoles'].includes(a.t))fail('Thao tác không hợp lệ.')
    }
    switch (a.t) {
      case 'role': {
        needHost(); at('lobby');
        if(!library.some(x=>x.id===a.role&&x.id!=='villager'&&(!r.manual||x.deck===0||x.deck===r.deck)))fail('Vai không hợp lệ.');
        const v=Number(a.n);
        if(!Number.isSafeInteger(v)||v<0||v>(a.role==='wolf'?Math.max(3,r.players.length):1))return;
        r.autoRoles = false; r.roles = { ...r.roles, [a.role]: v }; return;
      }
      case 'autoRoles': needHost(); at('lobby'); r.autoRoles = true; r.roles = suggest(Math.max(MIN, r.players.length),r.manual,r.deck); return;
      case 'cfg': {
        needHost(); at('lobby');
        const v = Number(a.v);
        if(!['lovers','revealDead'].includes(a.k)&&!Number.isSafeInteger(v))fail('Thời gian không hợp lệ.');
        if(a.k==='lovers')r.cfg.lovers=!!a.v;
        else if (a.k === 'revealDead') r.cfg.revealDead = !!a.v;
        else if (a.k === 'discuss' && v >= 30 && v <= 900) r.cfg.discuss = v;
        else if (a.k === 'vote' && v >= 10 && v <= 120) r.cfg.vote = v;
        else if (a.k==='pace' && v>=10 && v<=120) r.cfg.pace=v;
        else if (a.k==='roleTime' && sequence.includes(a.role) && Object.hasOwn(ROLES,a.role) && (v===0||v>=10&&v<=120)){
          if(v)r.cfg.secs[a.role]=v;else delete r.cfg.secs[a.role];
        }else fail('Thời gian không hợp lệ.');
        return;
      }
      case 'kick':
        needHost(); at('lobby'); if (a.id === id) return;
        r.players = r.players.filter(p => p.id !== a.id);
        if (r.autoRoles) r.roles = suggest(Math.max(MIN, r.players.length),r.manual,r.deck);
        return;
      case 'start': needHost(); at('lobby'); return start(r);
      case 'confirmRole':
        at('reveal');
        if(!me.seen)fail('Hãy xem vai của bạn trước khi xác nhận.');
        me.confirmed=true;
        return;
      case 'seen':
        at('reveal');me.seen=true;
        return;
      case 'night': needHost(); at('reveal'); return beginNight(r, now);
      case 'more': needHost(); at('day'); r.endsAt += 60000; r.minuteAnnounced=false; r.discussionClosing=false;
        if(r.say?.reminder==='lastDiscussion'){say(r,'Cả làng tiếp tục thảo luận.');r.say.extended=true;}
        else if(r.say?.reminder==='minute')r.say={id:r.say.id,text:'Cả làng tiếp tục thảo luận.',extended:true};
        else if(r.say?.oneMinuteStart){delete r.say.oneMinuteStart;r.say.text=r.say.text.replace(' Thời gian thảo luận còn 1 phút.','')}
        return;
      case 'tovote': needHost(); at('day'); return openVote(r, now);
      case 'again': needHost(); if (r.phase !== 'end') fail('Ván chưa kết thúc.'); return toLobby(r);
      case 'stop': needHost(); if (r.phase === 'night') fail('Chờ trời sáng rồi hãy dừng ván.'); return toLobby(r);
      case 'power': {
        if(!['day','vote'].includes(r.phase)||!me.alive||me.used)fail('Không dùng được kỹ năng.');
        if(me.role==='r5'&&r.phase==='day')me.publicMayor=true;
        else if(me.role==='r6'&&r.phase==='vote'){r.skipVote=true;r.endsAt=now+1000}
        else if(me.role==='r28'&&r.phase==='vote'&&!r.repeat)r.extraVote=true;
        else fail('Chưa đến lượt bạn.');
        me.used=true;return;
      }
      case 'vote':
        at('vote'); if (!eligible(r,me)) fail('Bạn đã ra đi nên không được bỏ phiếu.');
        if (a.id !== 'skip' && (!isAlive(r, a.id) || a.id === id)) fail('Không chọn được người này.');
        r.votes[id] = a.id;
        if (!r.voteAnnounced && alive(r).every(p => !eligible(r,p)||r.votes[p.id])) r.endsAt = Math.min(r.endsAt, now + 2500);
        return;
      case 'pick':
        if(r.phase!=='night'||r.step?.k!=='turn'||now>=r.endsAt)fail('Đã hết lượt hành động.');
        return pick(r, me, a);
    }
    fail('Thao tác không hợp lệ.');
  }
  function toLobby(r) {
    r.players = r.players.filter(p => p.online || p.id === r.hostId);
    r.players.forEach(p => Object.assign(p, { alive: true, role: null, seen: false, confirmed: false }));
    Object.assign(r, { night: 0, log: [], winner: null, tally: null, deaths: [], step: null, act: null, checks: [], target: null });
    if (r.autoRoles) r.roles = suggest(Math.max(MIN, r.players.length),r.manual,r.deck);
    go(r, 'lobby', 0, 0); r.say = null;
  }

  /* Những gì MỘT người được thấy. Đây là chỗ duy nhất dữ liệu rời máy chủ,
     nên vai người khác không bao giờ được đưa vào đây trước khi hết ván. */
  function view(r, id, now) {
    const me = P(r, id), end = r.phase === 'end', s = r.step;
    const v = {
      code: r.code, phase: r.phase, night: r.night, left: r.endsAt ? Math.max(0, r.endsAt - now) : 0, isHost: r.hostId === id, say: r.say,
      hasSpeaker: [...r.players, ...r.speakers].some(p => p.speaker && p.online !== false),
      players: r.players.map(p => ({ id: p.id, name: p.name, alive: p.alive, online: p.online, host: p.id === r.hostId, confirmed: r.phase === 'reveal' ? p.confirmed : undefined,
        role: end || (r.cfg.revealDead && !p.alive) ? p.role : undefined })),
      roles: r.roles, cfg: r.cfg, me: null,
    };
    if (r.phase === 'lobby') { v.error = roleError(r); v.autoRoles = r.autoRoles; }
    if (r.phase === 'night') v.step = { k: s.k, role: s.role, alert:s.alert };
    if (['day', 'verdict', 'end'].includes(r.phase)) v.deaths = r.deaths;
    if (r.phase === 'vote'){v.voted=Object.keys(r.votes);v.eligible=r.players.filter(p=>eligible(r,p)).length}
    if (r.phase === 'verdict' || end) v.tally = r.tally;
    if (end) { v.winner = r.winner; v.log = r.log; }
    v.match=r.match;v.manual=!!r.manual;v.deck=r.deck||0;v.capacity=r.capacity||null;
    if(v.isHost && r.recovery && r.phase==='lobby')v.recovery=r.recovery;
    if(r.manual){
      if(v.isHost){v.players.forEach(p=>p.role=P(r,p.id).role);v.pending=r.pending||[];v.preview=r.preview;v.me={id,alive:false}}
      else if(me)v.me={id,name:me.name,alive:me.alive,role:me.role,seen:me.seen,confirmed:me.confirmed};
      return v
    }
    if (!me) return v;
    v.me = { id, name: me.name, alive: me.alive, role: me.role, seen: me.seen, confirmed: me.confirmed, vote: r.votes?.[id] };
    if(r.phase==='lobby')return v;
    if(isWolf(me)&&me.alive)v.me.pack=r.players.filter(p=>isWolf(p)&&p.id!==id).map(p=>p.id);
    if(me.role==='seer')v.me.checks=r.checks;
    if(me.role==='hunter'&&me.alive)v.me.target=r.target;
    if(me.role==='witch'&&me.alive)v.me.potions={heal:r.heal,poison:r.poison};
    if(r.pair.includes(id)){
      v.me.partner=r.pair.find(i=>i!==id);
      v.me.mixed=r.cfg.lovers&&faction(me)!==faction(P(r,v.me.partner));
    }
    v.me.notes=me.notes;
    if(me.role==='r20'&&r.night<=1)v.me.silent=true;
    if(r.phase==='night'&&s.k==='turn'){
      const t=panel(r,me);if(t){v.turn=t;if(t.read)t.info=privateInfo(r,me)}
    }
    if(['day','vote','verdict'].includes(r.phase)){
      v.notices=r.notices;v.mayors=r.players.filter(p=>p.publicMayor).map(p=>p.id);
      v.me.frozen=me.frozen===r.night;
      v.me.power=me.alive&&!me.used&&(r.phase==='day'&&me.role==='r5'||r.phase==='vote'&&(me.role==='r6'||me.role==='r28'&&!r.repeat));
      v.extraVote=r.extraVote;v.repeat=r.repeat;
    }
    if(end){v.winners=r.winners;v.players.forEach(p=>p.original=P(r,p.id).original)}
    return v;
  }

  g.WW = { sequence, CORE, isWolf, ROLES, ORDER, SPECIAL, MIN, MAX, createRoom, addPlayer, act, tick, view, suggest, rnd, alive };
  if (typeof module !== 'undefined') module.exports = g.WW;
})(globalThis);
