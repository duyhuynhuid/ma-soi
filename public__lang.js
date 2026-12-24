function englishCue(v){
 if(v.say?.reminder==='minute')return 'One minute left for discussion.'
 if(v.say?.reminder==='lastDiscussion')return 'Five seconds left. Quiet please, get ready to vote.'
 if(v.say?.reminder==='lastVote')return 'Five seconds left to vote.'
 if(v.say?.extended)return 'Continue the discussion.'

 const names=(v.deaths||[]).map(id=>v.players.find(x=>x.id===id)?.name).join(' and ')
 const outcome=names?names+' eliminated.':'No eliminations.'
 if(v.phase==='night'){
 const {k,role}=v.step
 if(k==='sleep')return 'Night falls. Hold your phone against your chest and close your eyes.'
 if(k==='laydown')return 'Keep your eyes closed. Set your phones face down.'
 const r=({identity:'Everyone',pair:'Everyone',answer:'Departed players'})[role]||WW.ROLES[role]?.name||'Players'
 if(v.step.alert==='warn')return r+', ten seconds left.'
 if(v.step.alert==='short')return r+', wake up. You have ten seconds.'
 if(k==='close')return r+', hide your phone and close your eyes.'
 return r+', wake up. '+({identity:'Check your own role privately.',pair:'Check your own phone for a partner.',answer:'Answer if asked.',r0:'Choose two lovers.',wolf:'Choose victims together.',guard:'Who will you protect?',hunter:'Keep your target or choose another.',seer:'Who will you inspect?',witch:'Will you use a potion?'}[role]||'')
 }
 return ({reveal:v.left?'Everyone is ready. Close your eyes soon.':'Cards dealt. Hold to see your role, release and confirm.',day:'Open your eyes. '+outcome+(v.say?.oneMinuteStart?' One minute left for discussion.':' Discuss your suspicions.'),vote:'Time to vote on your phones.',verdict:outcome,end:(v.say?.sfx==='bell'?'Open your eyes. ':'')+outcome+' '+winText(v.winner)})[v.phase]||''
}
const words=`Chưa có máy nào làm loa. Bật loa trên một máy để app đọc lời dẫn.|Enable a speaker on one device for narration.
Đang làm loa. Chạm để tắt|Speaker on · Tap to mute
Dùng máy này làm loa|Enable speaker
Máy này đang làm loa.|Speaker enabled.
Chờ chủ phòng chia bài.|Waiting for the host to deal.
Dùng bộ vai gợi ý|Reset to suggested roles
Bắt đầu đêm (còn người chưa xem)|Start night (some cards unseen)
Bắt đầu đêm đầu tiên|Start the first night
Chờ chủ phòng bắt đầu đêm.|Waiting for night.
người đã xem bài. Che màn hình lại khi xem nhé.|cards seen. Keep your screen private.
Nhấn giữ để xem vai của bạn|Hold to see your role
Chạm lần nữa để dừng|Tap again to stop
Đêm này|Tonight
Đêm nay che ai?|Protect whom?
Đêm nay Sói không cắn ai.|No bite tonight.
Đang không ngắm ai|No target
Không ngắm ai|Clear target
Không che ai|Clear protection
Vừa che đêm trước|Protected last night
Chọn khác nhau thì lấy số đông, bằng nhau thì bốc ngẫu nhiên.|Majority decides. Ties are resolved randomly.
Nhớ kết quả rồi úp máy lại.|Remember this and hide your screen.
Đang cứu. Chạm để thôi|Saving · Tap to undo
Dùng bình cứu|Use cure
Bình cứu đã dùng, bạn không còn thấy ai bị cắn.|Cure spent. Victims are hidden.
Bình độc đã dùng.|Poison spent.
chạm lại tên để thôi|tap again to cancel
chọn người nếu muốn dùng|choose a target to use it
Đêm qua, cả làng đều bình an.|Nobody died last night.
Bạn đã ra đi. Đừng tiết lộ gì cho người còn sống nhé.|You are out. Keep silent.
Bạn đã ra đi nên không bỏ phiếu.|You are out and cannot vote.
Đổi được cho đến khi hết giờ. Phiếu của từng người sẽ công khai sau khi đếm.|Change your vote before time runs out. Votes are revealed after counting.
Đêm sắp xuống. Cầm máy lên và chuẩn bị nhắm mắt.|Night approaches. Hold your phone and get ready to close your eyes.
Chờ chủ phòng mở ván mới.|Waiting for a new game.
Bạn là Sói duy nhất.|You are the only wolf.
Úp máy xuống trước mặt|Put your phone face down
Vai người đã ra đi|Roles of the dead
Thời gian mỗi vai|Turn length
Thêm 1 phút|Add one minute
Số phiếu bằng nhau.|Tied vote.
Không ai bị loại|Nobody eliminated
Bỏ phiếu ngay|Vote now
Bỏ phiếu trắng|Skip vote
Phiếu trắng|Skipped
đã bỏ phiếu.|voted.
Chọn một người|Choose someone
Mã phòng|Room code
Rời phòng|Leave
Chủ phòng|Host
Mất mạng|Offline
Bộ vai|Roles
Dân Làng|Villager
Luật phòng|Rules
Thảo luận|Discussion
Nhanh|Fast
Vừa|Normal
Chậm|Slow
Giữ kín|Hidden
Công bố|Reveal
Chia bài|Deal
Vai của bạn|Your role
Dừng ván|Stop game
Nhắm mắt|Eyes closed
Ngắm ai?|Aim at whom?
Cắn ai?|Bite whom?
Soi ai?|Inspect whom?
Dùng thuốc?|Use potions?
Đồng bọn|Pack
Đang ngắm|Aiming at
không phải Sói|is not a wolf
là Sói|is a wolf
bị Sói cắn.|was bitten.
Bình cứu|Cure
Bình độc|Poison
đã dùng|spent
còn|available
Loại ai?|Vote someone out
Đã ra đi|Out
đã ra đi|eliminated
Chơi ván mới|Play again
Diễn biến|Game history
bị loại|eliminated
cũng ra đi.|also died.
Đêm qua, |Last night, 
 đã ra đi.| died.
 và | and 
Ngày |Day 
Đêm |Night 
Soi |Inspect 
Bạn|You
Sói|Wolf
 người| players
 phút| min
Phòng |Room `.split('\n').map(x=>x.split('|'))
function translateUI(h,v){
 if(!EN)return h
 if(v.error)h=h.replace(WWUI.esc(v.error),v.players.length<(v.manual?5:3)?'Not enough players.':'Check the number of roles and wolves.')
 if(v.say)h=h.replace(WWUI.esc(v.say.text),WWUI.esc(englishCue(v)))
 return h.replace(/>([^<>]+)</g,(w,t)=>{
 if(v.players.some(p=>WWUI.esc(p.name)===t))return w
 for(const [a,b] of words)t=t.replaceAll(a,b)
 return '>'+t+'<'
 })
}
function translateError(m=''){
 for(const [a,b] of [['Không tìm thấy','Room not found. Check the code.'],['Tên này','Name already taken.'],['Ván đang','Game in progress.'],['Mã khôi','Invalid recovery key.'],['Phòng đã đủ','Room full.'],['Bạn chưa','Enter a name.'],['Chưa đến','Wait for your turn.'],['Chỉ','Host access required.'],['Đã qua','Turn ended.'],['Đêm trước','Choose a different player.']])if(m.startsWith(a))return b
 return 'Action unavailable. Please check your selection.'
}
