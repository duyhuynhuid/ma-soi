const EN=(()=>{try{return localStorage.getItem('lang')==='en'}catch{return false}})(), T=(vi,en)=>EN?en:vi;
document.documentElement.lang=T('vi','en');
for(const x of library)if(EN)Object.assign(WW.ROLES[x.id],{name:x.en,desc:x.tip})
const decks=T(['Truyền Thống','Mở Rộng','Hai Mặt'],['Classic','Expanded','Double Face'])
const teams={v:T('Phe Dân','Village'),w:T('Phe Sói','Wolves'),s:T('Độc lập','Independent')}
const archive=()=>{try{return JSON.parse(localStorage.getItem('games')||'[]')}catch{return []}}
function saveGame(v){
 if(v.phase!=='end'||!v.me)return
 try{const games=archive().filter(g=>g.match!==v.match);games.unshift({date:Date.now(),match:v.match,code:v.code,winner:v.winner,winners:v.winners,players:v.players,log:v.log});localStorage.setItem('games',JSON.stringify(games.slice(0,50)))}catch{}
}
const winText=k=>({lovers:T('Đôi tình nhân thắng','Lovers win'),wolf:T('Phe Sói thắng','Wolves win'),village:T('Phe Dân thắng','Village wins'),solo:T('Phe độc lập thắng','Independent win'),draw:T('Ván hòa','Draw')})[k]
function historyText(v){
 const name=id=>WWUI.esc(v.players.find(x=>x.id===id)?.name)
 return v.log.map(x=>{
 const day=x.t==='day',lost=x.dead||(x.out?[x.out,x.shot].filter(Boolean):[])
 const actions=x.manual?[]:day?Object.entries(x.votes||{}).map(([id,to])=>name(id)+' → '+(to==='skip'?T('Trắng','Skip'):name(to))):[['guard','guard'],['target','hunter'],['bite','wolf'],['check','seer'],['poison','witch']].filter(([k])=>x[k]).map(([k,r])=>WW.ROLES[r].name+' → '+name(x[k]))
 if(x.heal)actions.push(T('Cứu ','Saved ')+name(x.heal===true?x.bite:x.heal))
 if(x.victims?.length>1)actions.push(T('Cắn thêm ','Second bite · ')+name(x.victims[1]))
 if(x.pair?.length)actions.push(T('Cặp đôi · ','Lovers · ')+x.pair.map(name).join(' + '))
 if(x.delayed)actions.push(T('Bán Sói bị cắn · ','Half-Wolf bitten · ')+name(x.delayed))
 if(x.converted?.length)actions.push(T('Hóa Sói · ','Turned · ')+x.converted.map(name).join(', '))
 if(x.cancelled)actions.push(T('Hủy bỏ phiếu','Vote cancelled'))
 for(const e of x.events||[])if(e.k!=='r0')actions.push(WW.ROLES[e.k].name+' → '+(e.ids.map(name).join(', ')||esc(e.choice)))
 return `<p><strong>${day?T('Ngày','Day'):T('Đêm','Night')} ${x.n}</strong><br>${actions.length?actions.join(' · ')+'<br>':''}${lost.length?T('Bị loại · ','Eliminated · ')+lost.map(name).join(', '):T('Không ai bị loại','No eliminations')}</p>`
 }).join('')
}
Object.assign(globalThis,{historyText,winText});
function portal(root,enter,msg){
 const esc=WWUI.esc, code=new URLSearchParams(location.search).get('p')?.slice(0,4).toUpperCase()||''
 let deck=0,manual=false,day=false,filter='',set='',search='',name=''
 const nav=[['decks',T('Bộ bài','Decks')],['roles',T('Nhân vật','Roles')],['guide',T('Hướng dẫn','Guide')],['archive',T('Ván đã lưu','Archive')]]
 const plus='<svg viewBox="0 0 24 24"><path d="M12 4v16M4 12h16"/></svg>'
 const arrow='<svg viewBox="0 0 24 24"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>'
 const brand=`<a class="brand" href="#home"><img src="mark.svg">Ma Sói</a>`
 const link=(k,title,c='')=>`<a class="btn ${c}" href="#${k}">${title}</a>`
 const tiles=xs=>xs.map(x=>`<button class="portrait" data-role="${x.id}"><img loading="lazy" src="art/${x.id}.webp" alt=""><span><small>${teams[x.team]}</small>${WW.ROLES[x.id].name}</span></button>`).join('')
 const collection=()=>library.filter(x=>(!filter||x.team===filter)&&(!set||x.deck===+set||x.deck===0)&&WW.ROLES[x.id].name.toLowerCase().includes(search.toLowerCase().trim()))
 const grid=()=>tiles(collection())||T('Không tìm thấy vai.','No matching roles.')
 const instructions=T([['Lập bàn','Từ 3 người, ngồi theo thứ tự vào phòng. Chọn một máy phát lời dẫn hoặc cử một người làm quản trò.'],['Nhận vai bí mật','Quét mã QR hoặc nhập mã phòng. Nhấn giữ lá bài để xem vai rồi thả tay để giấu.'],['Tìm ra Sói','Đêm đến, nhắm mắt và chỉ thức dậy khi được gọi. Ban ngày, cùng tranh luận và bỏ phiếu loại người đáng ngờ.']], [['Set the table','Gather 3 or more players in joining order. Use one phone as narrator or choose a human moderator.'],['Meet your role','Scan the QR or enter the room code. Hold your card to peek, then release to hide it.'],['Find the wolves','Close your eyes until called at night. Debate and vote on a suspect during the day.']])
 const steps=`<div class="columns">${instructions.map(([a,b],i)=>`<article><em>0${i+1}</em><h3>${a}</h3><p>${b}</p></article>`).join('')}</div>`
 const heading=(tag,title)=>`<div class="eyebrow">${tag}</div><h2>${title}</h2>`
 const deckList=()=>`<div class="columns decks">${decks.map((d,i)=>`<article><img src="art/${['wolf','r15','r33'][i]}.webp" alt=""><h3>${d}</h3><p>${[14,40,29][i]} ${T('vai','roles')} · ${T(['Làm quen với luật cổ điển.','Thêm phe độc lập và nhiều kỹ năng.','Thay đổi thân phận giữa ván.'],['Learn the classic rules.','Add independent roles and powers.','Change loyalties mid-game.'])[i]}</p><button data-deck="${i}">${T('Xem bài','Explore')}</button> <button class="gold" data-play="${i}">${T('Chọn bộ','Use deck')}</button></article>`).join('')}</div>`
 function render(){
 const page=location.hash.slice(1)||(code?'join':'home')
 root.className='site'+(day?' sunrise':'')
 const links=nav.map(([k,t])=>`<a class="${page===k?'active':''}" href="#${k}">${t}</a>`).join('')
 let content=''
 if(page==='home')content=`<div class="land"><div class="intro"><div class="eyebrow">${T('Trò chơi suy luận','Social deduction')}</div><h1>${T('Ma Sói','Werewolf')}</h1><h2>${T('Ai đang ẩn mình giữa làng?','Who hunts among us?')}</h2><p>${T('Cả bàn cùng chơi, không ai phải ngồi ngoài.<br>Ứng dụng chia bài, gọi vai và tính kết quả.','Everyone plays. Your phone deals the cards,<br>calls the roles and resolves each round.')}</p><div class="actions">${link('create',plus+T('Tạo phòng','Create room'),'gold')}${link('join',T('Vào phòng','Join room')+arrow)}</div><div class="fine">${T('Từ 3 người　·　Không cần tài khoản','3+ players　·　No account needed')}</div></div><button class="scene" data-scene>${day?T('☾　Cảnh đêm','☾　Night'):T('☼　Cảnh ngày','☼　Day')}</button></div>
 <section class="draw"><button class="reverse" data-draw aria-label="Draw"></button><div>${heading(T('Rút bài thử','Trial draw'),T('Đêm nay bạn là ai?','Who are you tonight?'))}<p>${T('Mỗi lá bài giữ một bí mật. Lật một lá để khám phá vai của bạn.','Each card hides a secret. Turn one over to discover yours.')}</p><button data-draw class="gold">${T('Lật lá bài','Draw a card')}</button></div></section>
 <section>${heading(T('Thư viện','Library'),T('Những gương mặt trong làng','Faces of the village'))}<div class="gallery">${tiles(library.slice(0,6))}</div>${link('roles',T('Xem cả 55 vai','Explore all 55 roles')+arrow)}</section>
 <section>${heading(T('Bộ bài','Decks'),T('Chọn cách chơi','Choose a deck'))}${deckList()}</section><section>${heading(T('Hướng dẫn','Guide'),T('Ba bước vào làng','Three steps to play'))}${steps}${link('guide',T('Đọc luật chơi','Read the rules')+arrow)} <a class="btn" href="demo.html">${T('Chơi thử với máy','Play with bots')}</a></section>`
 else if(['create','join','recover'].includes(page)){
 const create=page==='create',recover=page==='recover'
 content=`<section class="entry"><form id="f"><div class="tabs">${link('join',T('Vào phòng','Join'),!create&&!recover?'gold':'')}${link('create',T('Tạo phòng','Create'),create?'gold':'')}</div><h2>${recover?T('Khôi phục quyền','Restore access'):create?T('Lập bàn chơi','Set up a table'):T('Tham gia bàn','Join the table')}</h2>
 ${create?`<label>${T('Quản trò','Moderator')}<select id="mode"><option value="auto">${T('Tự động · 55 vai','Automatic · 55 roles')}</option><option value="manual" ${manual?'selected':''}>${T('Tôi làm quản trò · từ 5 người','I moderate · 5+ players')}</option></select></label><label id="deckLabel">${T('Bộ vai gợi ý','Suggested deck')}<select id="deck">${decks.map((d,i)=>`<option value="${i}" ${i===deck?'selected':''}>${d}</option>`).join('')}</select></label>`:''}
 ${recover?'':`<label id="deviceLabel" ${create&&manual?'hidden':''}>${T('Máy này dùng để','Use this device as')}<select id="device"><option value="player">${T('Người chơi · nhận bài','Player · receive a card')}</option><option value="speaker">${T('Loa quản trò · không nhận bài','Narrator speaker · no card')}</option></select><small id="deviceHint">${T('Máy này không phát giọng quản trò.','Narration is off on this device.')}</small></label>`}
 ${recover?'':`<label id="nameLabel" ${create&&manual?'hidden':''}>${T('Tên của bạn','Your name')}<input maxlength="14" id="name" autocomplete="nickname" value="${esc(name)}" placeholder="${T('Nhập tên','Enter name')}" ${create&&manual?'':'required'}></label>`}
 ${create?`<label>${T('Số ghế tối đa (tùy chọn)','Seat limit (optional)')}<input type="number" id="capacity" min="${manual?5:3}" step="1" inputmode="numeric" placeholder="${T('Không giới hạn','No limit')}"></label>`:`<label>${T('Mã phòng','Room code')}<input id="code" value="${esc(code)}" maxlength="4" minlength="4" required placeholder="ABCD"></label>`}
 ${recover?`<label>${T('Mã khôi phục','Recovery key')}<input id="key" required autocomplete="off"></label>`:''}
 <button class="gold" id="go">${recover?T('Khôi phục','Recover'):create?T('Tạo phòng','Create room'):T('Vào phòng','Join room')} ${arrow}</button>

 <div id="msg" role="alert">${esc(msg)}</div><a href="#${recover?'create':'recover'}">${recover?T('Quay lại','Back'):T('Khôi phục quyền chủ phòng','Recover host access')}</a></form></section>`
 }else if(page==='roles')content=`<section>${heading(T('Thư viện','Library'),T('Nhân vật','Characters'))}<div class="filters"><input id="search" value="${esc(search)}" placeholder="${T('Tìm nhân vật','Search roles')}"><select id="team"><option value="">${T('Tất cả phe','All teams')}</option>${Object.entries(teams).map(([k,t])=>`<option value="${k}" ${filter===k?'selected':''}>${t}</option>`).join('')}</select><select id="set"><option value="">${T('Tất cả bộ bài','All decks')}</option>${decks.map((t,i)=>`<option value="${i}" ${set===String(i)?'selected':''}>${t}</option>`).join('')}</select></div><div class="gallery" id="grid">${grid()}</div></section>`
 else if(page==='decks')content=`<section>${heading(T('Tự động hoặc trực tiếp','Automatic or manual'),T('Bộ bài','Decks'))}<p>${T('Bộ gợi ý thay đổi theo số người. Khi chơi tự động, bạn có thể trộn cả 55 vai trong phòng chờ.','The suggested setup scales with the group. In automatic mode you can mix all 55 roles in the lobby.')}</p>${deckList()}</section>`
 else if(page==='archive')content=`<section>${heading(T('Trên thiết bị này','On this device'),T('Ván đã lưu','Saved games'))}${archive().map(v=>`<details><summary>${esc(v.code)} · ${new Date(v.date).toLocaleString()} · ${winText(v.winner)}</summary>${v.winners?.length?'<p>'+T('Chiến thắng · ','Winners · ')+v.players.filter(p=>v.winners.includes(p.id)).map(p=>esc(p.name)).join(', ')+'</p>':''}<p>${v.players.map(p=>esc(p.name)+' · '+esc(WW.ROLES[p.role]?.name)).join('<br>')}</p>${historyText(v)}</details>`).join('')||T('Chưa có ván nào. Khi kết thúc ván, kết quả sẽ tự lưu tại đây.','Completed games will appear here.')}</section>`
 else content=`<section>${heading(T('Luật chơi','Rules'),T('Hướng dẫn','How to play'))}${steps}<h3>${T('Ứng dụng dẫn ván','Automatic mode')}</h3><p>${T('Chỉ bật loa trên một máy. Cả bàn cầm điện thoại úp vào người, nhắm mắt. Chỉ mở mắt khi được gọi. Nếu nghe gọi cả làng kiểm tra vai, xem riêng màn hình để biết vai mới. Khi nghe hiệu lệnh, úp máy xuống bàn rồi mới mở mắt.','Enable one speaker. Hold phones against your chest and close your eyes. Wake only when called. During the whole-table role check, look at your own screen. Put phones face down before opening your eyes.')}</p><p>${T('Ban ngày, mỗi người còn sống được đổi phiếu đến khi hết giờ. Hòa phiếu thì không ai bị loại. Dân thắng khi hết Sói. Sói thắng khi đông bằng hoặc hơn số người còn lại. Không ai sống sót thì hòa.','Living players can change their vote until time runs out. Ties eliminate nobody. Village wins when all wolves die. Wolves win at parity or better. No survivors means a draw.')}</p><h3>${T('Vai đặc biệt','Special roles')}</h3><p>${T('Sói Trùm luôn hiện là Dân khi bị soi. Sói Con chết thì đêm kế tiếp bầy chọn hai mục tiêu khác nhau. Phù Thủy chỉ cứu được một người. Bán Sói sống qua vết cắn chưa được chặn và gia nhập bầy vào đầu đêm sau. Thần Tình Yêu ghép đôi đêm đầu. Khi một người chết, người kia chết theo. Chủ phòng có thể chọn cho cặp khác phe thắng riêng khi chỉ còn hai người.','The Wolf Boss appears innocent. After a cub dies the pack can bite two different targets the next night. Only one can be healed. A Half-Wolf survives an unprevented bite and joins the pack the following night. Cupid links two lives. Mixed lovers can win by surviving alone if the host enables it.')}</p><h3>${T('Quản trò trực tiếp','Human moderator')}</h3><p>${T('Quản trò không nhận vai. Chọn bộ bài, thêm vai ở phòng chờ và thống nhất luật với cả nhóm. Gọi vai bằng lời, ghi nhận kỹ năng và phiếu tại bàn. Đánh dấu những người bị loại, kể cả hiệu ứng dây chuyền, xem trước rồi công bố. Quản trò quyết định phe thắng.','The moderator receives no card. Choose a deck, add roles and agree on rules. Call roles aloud, track powers and take votes in person. Mark all eliminations including chain effects, preview and publish. The moderator declares the winner.')}</p><a class="btn gold" href="demo.html">${T('Chơi thử với máy','Play with bots')}</a></section>`
 root.innerHTML=`<header>${brand}<nav>${links}</nav><div class="tools"><button data-language>${T('EN','VI')}</button>${link('create',T('Chơi ngay','Play')+arrow,'red')}<button data-menu aria-label="Menu">☰</button></div></header>${content}<footer>${brand}<div>${links}</div><small><a href="https://commons.wikimedia.org/wiki/File:Rooster_crowing.oga" target="_blank" rel="noopener">Rooster crowing · Georgethewriter</a> · <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a> · ${T('cắt và đổi định dạng','trimmed and converted')}</small></footer><dialog></dialog>`
 msg='';scrollTo(0,0)
 }
 const $=s=>root.querySelector(s)
 function show(x,draw){
 const r=WW.ROLES[x.id],d=$('dialog')
 d.innerHTML=`<button data-close aria-label="Close">×</button><img src="art/${x.id}.webp" alt=""><div><small>${teams[x.team]} · ${T('Hỗ trợ tự động','Automatic mode supported')}</small><h2>${r.name}</h2><p>${r.desc}</p>${draw?`<button data-draw class="gold">${T('Rút lại','Draw again')}</button>`:''}</div>`
 if(!d.open)d.showModal()
 }
 root.onclick=e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset
 if('language'in d){localStorage.lang=T('en','vi');location.reload()}
 if('scene'in d){day=!day;render()}
 if('menu'in d)$('nav').classList.toggle('open')
 if('draw'in d)show(library[WW.rnd(library.length)],true)
 if('close'in d)$('dialog').close()
 if(d.role)show(library.find(x=>x.id===d.role))
 if('deck'in d){set=d.deck;search=filter='';location.hash='roles'}
 if('play'in d){manual=false;deck=+d.play;location.hash='create'}

 }
 root.oninput=e=>{let x=e.target;if(x.id==='name')name=x.value;if(x.id==='mode'){manual=x.value==='manual';$('#deviceLabel').hidden=manual;$('#capacity').min=manual?5:3}
 if(x.id==='device'||x.id==='mode'){
   const human=!!$('#mode')&&manual, speaker=$('#device').value==='speaker';
   $('#nameLabel').hidden=human||speaker;$('#name').required=!human&&!speaker;
   $('#deviceHint').textContent=speaker?($('#mode')?T('Bạn vẫn là chủ phòng. Máy này phát lời dẫn và không chiếm ghế.','You host without taking a seat.'):T('Máy này phát lời dẫn cho cả bàn, không chiếm ghế.','Play narration for the table without taking a seat.')):T('Máy này không phát giọng quản trò.','Narration is off on this device.');
 }
 if(x.id==='deck')deck=+x.value
 if($('#grid')){filter=$('#team').value;set=$('#set').value;search=$('#search').value;$('#grid').innerHTML=grid()}}
 let entering=false;
 async function submit(speaker){
 if(entering)return;entering=true
 const path=$('#key')?'recover':$('#code')?'join':'create'
 const submitButton=$('#go'),message=$('#msg');submitButton.disabled=true;message.textContent=''
 try{await enter(path,{name:$('#name')?.value,code:$('#code')?.value.trim().toUpperCase(),key:$('#key')?.value,manual:path==='create'&&manual,capacity:+$('#capacity')?.value,deck,speaker});window.onhashchange=null}
 catch(e){message.textContent=e.message;submitButton.disabled=false}finally{entering=false}
 }
 root.onsubmit=e=>{e.preventDefault();submit($('#device')?.value==='speaker'&&!($('#mode')&&manual))}
 window.onhashchange=render;render()
}
