(function(g){
const base=[
['wolf','Werewolf','Choose a victim with the pack each night.'],
['guard','Guard','Protect someone from a bite. Never guard the same person twice in a row.'],
['hunter','Hunter','Aim each night. If you die, your target dies too.'],
['seer','Seer','Inspect another player each night to find out if they are a wolf.'],
['witch','Witch','You have one cure and one poison for the entire game.'],
['villager','Villager','Listen during the day and vote to uncover the wolves.']]
const extra=`Thần Tình Yêu|Cupid|v|Ghép hai người đêm đầu. Khi một người chết, người kia chết theo.|Link two lovers on the first night. They die together.
Già Làng|Elder|v|Sống sót sau lần đầu bị Sói cắn.|Survive the first wolf bite.
Sói Con|Wolf Cub|w|Khi bạn chết, bầy được cắn thêm một người đêm sau.|Your death grants the pack an extra bite next night.
Kẻ Phản Bội|Traitor|w|Giả làm Dân cho đến khi Sói cuối cùng chết rồi hóa Sói.|Become a wolf when the last wolf falls.
Chán Đời|Jester|s|Thắng riêng nếu bị cả làng bỏ phiếu loại.|Win alone if voted out.
Trưởng Làng|Mayor|v|Công khai chức vụ để phiếu của bạn được tính hai lần.|Reveal your office to double your vote.
Người Gác Chuông|Bell Keeper|v|Một lần trong ván, hủy cuộc bỏ phiếu trước khi đếm.|Cancel one vote before the count.
Thầy Thuốc|Healer|v|Một lần cứu người trúng độc lúc rạng sáng.|Cure one poisoned player at dawn.
Người Đưa Thư|Courier|v|Chuyển một lời nhắn ẩn danh mỗi sáng qua quản trò.|Deliver an anonymous note through the host each morning.
Pháp Sư|Mage|v|Mỗi đêm khóa năng lực một người ngoài bầy Sói.|Block one non-wolf power each night.
Người Giữ Mộ|Gravedigger|v|Biết vai người vừa bị loại khi đêm xuống.|Learn the role of the player voted out.
Cô Bé|Little Girl|v|Khi Sói thức, chạm hé mắt để thấy một Sói ngẫu nhiên. Có 1/3 khả năng bị phát hiện và chết.|Peek during the hunt to see one wolf. There is a one-in-three risk of dying.
Kỵ Sĩ|Knight|v|Sói ngồi gần bạn nhất chết vào bình minh sau khi bạn bị cắn.|After a fatal bite, the nearest wolf dies at dawn.
Thám Tử|Detective|v|So sánh hai người mỗi đêm để biết họ có cùng phe.|Compare two players’ factions each night.
Người Thổi Sáo|Piper|s|Mê hoặc hai người mỗi đêm. Thắng khi ai còn sống cũng bị mê hoặc trừ bạn.|Charm two per night. Win when all other survivors are charmed.
Sói Trắng|White Wolf|s|Mỗi đêm chẵn được cắn một Sói. Thắng nếu sống sót một mình.|Hunt a wolf on even nights. Survive alone.
Sói Đầu Đàn|Alpha|w|Một lần biến nạn nhân bị cắn thành Sói thay vì giết.|Once, turn a victim into a wolf instead of killing them.
Sói Già|Old Wolf|w|Quyết định mục tiêu nếu bầy chia phiếu đều.|Break ties in the pack.
Sói Sương Mù|Mist Wolf|w|Một đêm làm Tiên Tri không nhận được kết quả.|Silence the Seer for one night.
Sói Bóng Tối|Shade Wolf|w|Lần đầu bị soi cho kết quả là Dân.|Appear innocent on the first inspection.
Sói Câm|Silent Wolf|w|Cùng bầy săn đêm nhưng không được nói vào ngày đầu.|Hunt with the pack but stay silent on day one.
Sói Lửa|Ember Wolf|w|Một lần cắn xuyên lớp che của Bảo Vệ.|Bypass the Guard once.
Sói Tuyết|Frost Wolf|w|Một lần đóng băng quyền bỏ phiếu của một người hôm sau.|Freeze one player’s next vote once.
Bà Đồng|Medium|v|Mỗi đêm nhận một câu trả lời có hoặc không từ người chết.|Ask a dead player one yes-or-no question each night.
Người Làm Bánh|Baker|v|Tặng bánh mỗi đêm. Quản trò báo ai được nhận vào sáng hôm sau.|Give bread each night. The host announces the recipient at dawn.
Người Đánh Xe|Coachman|v|Một lần hoán đổi hai mục tiêu của các kỹ năng đêm.|Swap two night targets once.
Người Canh Rừng|Ranger|v|Biết có Sói trong hai ghế sát mình hay không ở đêm đầu.|On night one learn whether a neighbor is a wolf.
Ẩn Sĩ|Hermit|v|Miễn mọi kỹ năng trong đêm đầu, kể cả cứu và cắn.|Ignore all effects on the first night.
Quan Tòa|Judge|v|Một lần mở thêm cuộc bỏ phiếu ngay sau lần đầu.|Call a second ballot once.
Kẻ Đốt Lửa|Arsonist|s|Tẩm dầu một người mỗi đêm hoặc đốt mọi người đã tẩm. Sống sót một mình để thắng.|Mark a player or ignite all marked players. Survive alone.
Du Khách|Traveler|s|Thắng nếu còn sống khi ván kết thúc.|Survive until the game ends.
Kẻ Báo Thù|Avenger|s|Chọn đối thủ đêm đầu. Thắng khi họ bị bỏ phiếu loại.|Pick a rival on night one. Win if they are voted out.
Đứa Trẻ Hoang|Wild Child|s|Theo Dân đến khi thần tượng bạn chọn chết, sau đó theo Sói.|Join the wolves when your chosen idol dies.
Người Sói Lai|Shapeshifter|s|Chọn theo Dân hoặc Sói ngay đêm đầu và giữ kín.|Secretly choose village or pack on night one.
Kẻ Mạo Danh|Impostor|s|Sao chép vai và phe của người đầu tiên chết.|Copy the first fallen player’s role and faction.
Người Học Việc|Apprentice|v|Trở thành Tiên Tri khi Tiên Tri chết.|Take over when the Seer dies.
Người Thừa Kế|Heir|v|Nhận quyền Trưởng Làng nếu người giữ chức bị loại.|Inherit the Mayor’s office when vacant.
Sói Ngủ Đông|Sleeper|w|Chỉ tham gia săn khi bầy còn một Sói khác.|Start hunting when only one other wolf remains.
Kẻ Bị Nguyền|Cursed One|v|Lần đầu bị cắn sẽ hóa Sói và sống sót.|Survive your first bite and become a wolf.
Người Soi Gương|Mirror Keeper|v|Một lần phản lại năng lực nhắm vào bạn cho người dùng.|Reflect a targeted power back once.
Song Sinh|Twin|v|Chọn một người đêm đầu. Biết phe của họ khi họ chết.|Pick a partner and learn their faction when they die.
Kẻ Đổi Mặt|Mask Trader|s|Đêm đầu đổi vai với một người rồi theo phe mới.|Swap roles with someone on night one and join their team.
Người Giữ Lời|Oathkeeper|v|Nếu bỏ phiếu loại nhầm Dân, mất quyền bỏ phiếu ngày sau.|Lose your next vote after voting out a villager.
Sói Hai Mặt|Double Agent|w|Khi bị soi vào đêm chẵn, hiện là Dân.|Appear innocent on even nights.
Lữ Khách Đêm|Night Walker|v|Ngủ nhờ một nhà mỗi đêm. Nếu chủ nhà bị cắn, bạn chết cùng.|Visit a player nightly. Die with them if bitten.
Kẻ Theo Đuôi|Follower|s|Chọn một người đêm đầu và cùng thắng hoặc thua với họ.|Choose a player on night one and share their fate.
Người Hóa Đá|Gargoyle|v|Một đêm tự hóa đá để miễn mọi tác động và mất phiếu hôm sau.|Once, become immune for a night and forfeit your next vote.`
g.library=base.map(([id,en,tip])=>({id,en,tip,team:id==='wolf'?'w':'v',deck:0})).concat(extra.split('\n').map((s,i)=>{let [name,en,team,desc,tip]=s.split('|');return {id:'r'+i,name,en,team,desc,tip,deck:i<6?0:i<32?1:2}}))
g.library.push(
 {id:'boss',name:'Sói Trùm',en:'Wolf Boss',team:'w',deck:0,desc:'Đi săn cùng bầy. Tiên Tri luôn soi bạn ra Dân.',tip:'Hunt with the pack. The Seer always sees a villager.'},
 {id:'half',name:'Bán Sói',en:'Half-Wolf',team:'v',deck:0,desc:'Bạn thuộc phe Dân. Nếu bị cắn mà không được bảo vệ hoặc cứu, bạn sống và gia nhập bầy từ đầu đêm sau.',tip:'Start as a villager. Survive an unprotected, uncured bite and join the pack next night.'})
if(typeof module!=='undefined')module.exports=g.library
})(globalThis)
