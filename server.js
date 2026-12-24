/* Máy chủ Ma Sói. Không cần cài thêm gì: chỉ cần Node 18 trở lên, chạy `node server.js`. */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const WW = require('./public/engine.js');
const PORT = process.env.PORT || 3000, PUB = path.join(__dirname, 'public'), SPEED = Number(process.env.SPEED) || 1; // SPEED chỉ để test
const t0 = Date.now(), clock = () => t0 + (Date.now() - t0) * SPEED;
const lan=Object.values(require('os').networkInterfaces()).flat().find(i=>i.family==='IPv4'&&!i.internal&&/^(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(i.address));
const rooms = new Map(); // mã phòng -> { r, tokens: Map(token -> id), conns: Map(id -> Set(res)), used, hostGone }
const TYPES = { '.mp3':'audio/mpeg', '.webp':'image/webp', '.svg':'image/svg+xml', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2' };
const files = {};
(function load(dir, base) { for (const f of fs.readdirSync(dir, { withFileTypes: true })) f.isDirectory() ? load(path.join(dir, f.name), base + f.name + '/') : files[base + f.name] = fs.readFileSync(path.join(dir, f.name)); })(PUB, '/');

const bad = (m, code = 400) => { const e = new Error(m); e.user = true; e.code = code; throw e; };
const find = c => rooms.get(String(c || '').toUpperCase()) || bad('Không tìm thấy phòng này. Kiểm tra lại mã nhé.', 404);
const who = (R, t) => R.tokens.get(String(t)) || bad('Bạn không còn ở trong phòng này.', 403);
function push(R, audience=null) {
  if(R.owner!==R.r.hostId){R.owner=R.r.hostId;R.r.recovery=crypto.randomBytes(8).toString('hex').toUpperCase()}
  R.used = Date.now();
  for (const [id, set] of R.conns) { if (!set.size || (audience && !audience(id))) continue; const v = WW.view(R.r, id, clock()); v.left /= SPEED; const d = `data: ${JSON.stringify({ v })}\n\n`; for (const res of set) res.write(d); }
}
const person = (R, id) => R.r.players.find(p => p.id === id) || R.r.speakers.find(p => p.id === id);
function drop(R, id, msg) {
  for (const [t, i] of R.tokens) if (i === id) R.tokens.delete(t);
  for (const res of R.conns.get(id) || []) { res.write(`data: ${JSON.stringify({ gone: msg })}\n\n`); res.end(); }
  R.conns.delete(id);
}
function enter(R, b) {
  const id = crypto.randomBytes(6).toString('hex'), token = crypto.randomBytes(18).toString('hex');
  if (b.speaker) { if (R.r.speakers.length >= 5) bad('Phòng đã đủ máy loa.'); R.r.speakers.push({ id, speaker: true, online: true }); }
  else WW.addPlayer(R.r, id, b.name);
  R.tokens.set(token, id); push(R); return { code: R.r.code, token };
}
const API = {
  create(b) {
    if (rooms.size >= 300) bad('Máy chủ đang đầy, thử lại sau nhé.', 503);
    let code; do code = Array.from({ length: 4 }, () => 'ABCDEFGHKMNPQRSTUVWXYZ'[WW.rnd(22)]).join(''); while (rooms.has(code));
    const R = { r: WW.createRoom(code), tokens: new Map(), conns: new Map(), used: Date.now(), hostGone: 0 };
    const r=R.r;r.manual=b.manual===true;
    r.capacity=Number.isSafeInteger(b.capacity)&&b.capacity>=(r.manual?5:WW.MIN)?b.capacity:null;
    r.deck=[1,2].includes(b.deck)?b.deck:0;
    r.roles=WW.suggest(r.manual?5:WW.MIN,r.manual,r.deck);
    const s = enter(R, { name: b.name,speaker:r.manual||b.speaker===true });
    if(r.speakers.length){r.hostId=R.tokens.get(s.token);r.speakers[0].speaker=!r.manual;push(R)}
    rooms.set(code, R); return s;
  },
  recover(b){
    const R=find(b.code),r=R.r;
    if(!r.recovery||r.recovery!==String(b.key||'').trim().toUpperCase())bad('Mã khôi phục không đúng.');
    drop(R,r.hostId,'Đã chuyển quyền sang thiết bị khác.');
    const token=crypto.randomBytes(18).toString('hex');R.tokens.set(token,r.hostId);R.owner=null;
    person(R,r.hostId).online=true;R.hostGone=0;push(R);return {code:r.code,token};
  },
  join: b => enter(find(b.code), b),
  act(b) {
    const R = find(b.code), id = who(R, b.token), a = b.a && typeof b.a === 'object' ? b.a : bad('Thiếu dữ liệu.');
    WW.act(R.r, id, a, clock());
    if (a.t === 'kick' && a.id!==id) drop(R, a.id, 'Chủ phòng đã mời bạn ra.');
    if (a.t === 'again' || a.t === 'stop') for (const i of new Set(R.tokens.values())) if (!person(R, i)) drop(R, i, 'Ván đã kết thúc, bạn vào lại phòng nhé.');
    // Do not signal private taps to other players through event timing.
    if(a.t==='pick'||a.t==='seen'){
      const pack=a.t==='pick'&&R.r.step?.role==='wolf'&&WW.isWolf(person(R,id));
      push(R,other=>other===id||pack&&WW.view(R.r,other,clock()).turn?.role==='wolf');
    }else push(R);
    return {};
  },
  leave(b) {
    const R = find(b.code), id = who(R, b.token), r = R.r;
    if(r.manual && id===r.hostId && r.phase!=='end'){
      for(const i of [...R.tokens.values()])drop(R,i,'Quản trò đã đóng phòng.');
      rooms.delete(r.code);return {}
    }
    if(r.phase==='end'){if(!r.manual&&id===r.hostId&&r.players.some(p=>p.online&&p.id!==id))r.hostId=r.players.find(p=>p.online&&p.id!==id).id;const p=person(R,id);if(p)p.online=false;drop(R,id,'');push(R);return {}}
    if (r.phase !== 'lobby' && r.players.some(p => p.id === id)) return {};
    r.players = r.players.filter(p => p.id !== id); r.speakers = r.speakers.filter(p => p.id !== id); drop(R, id, '');
    if (!r.manual && !r.players.length && !r.speakers.some(p=>p.id===r.hostId)) { rooms.delete(r.code); return {}; }
    if (r.hostId === id) r.hostId = r.players[0].id;
    if (r.autoRoles) r.roles = WW.suggest(Math.max(WW.MIN, r.players.length),r.manual,r.deck);
    push(R); return {};
  },
};
function events(req, res, q) {
  let R, id; const head = { 'content-type': 'text/event-stream', 'cache-control': 'no-cache, no-transform', 'x-accel-buffering': 'no' };
  try { R = find(q.get('code')); id = who(R, q.get('token')); } catch { res.writeHead(200, head); return res.end(`data: ${JSON.stringify({ gone: 'Phòng này đã đóng. Tạo phòng mới nhé.' })}\n\n`); }
  res.writeHead(200, head);
  if (!R.conns.has(id)) R.conns.set(id, new Set());
  R.conns.get(id).add(res); const p = person(R, id); if (p) p.online = true; push(R);
  req.on('close', () => { const s = R.conns.get(id); if (!s) return; s.delete(res); setTimeout(() => { if (!s.size && p && R.conns.get(id) === s) { p.online = false; push(R); } }, 4000); });
}
// Retry lobby submissions without duplicating a room or a seat after a lost response.
const entries=new Map();
setInterval(()=>{for(const [id,item] of entries)if(item.expires<Date.now())entries.delete(id)},30000).unref();
function submitOnce(f,b){
  if(![API.create,API.join,API.recover].includes(f)||typeof b?.requestId!=='string'||!/^[a-f0-9]{40}$/.test(b.requestId))return f(b);
  const old=entries.get(b.requestId);
  if(old){
    if(old.f!==f||old.payload!==JSON.stringify(b))bad('Yêu cầu không khớp.',409);
    return old.value;
  }
  const value=f(b);
  entries.set(b.requestId,{value,f,payload:JSON.stringify(b),expires:Date.now()+300000});
  return value;
}
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'), send = (c, o) => { res.writeHead(c, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
  if(u.pathname.startsWith('/api/')&&req.headers.origin==='https://langmasoi.onrender.com'){
    res.setHeader('Access-Control-Allow-Origin',req.headers.origin);
    res.setHeader('Vary','Origin');
    if(req.method==='OPTIONS'){
      res.writeHead(204,{'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Cache-Control, Pragma, Last-Event-ID','Access-Control-Max-Age':'600'});
      return res.end();
    }
  }
  if(u.pathname==='/api/local' && ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress))return send(200,{origin:lan?'http://'+lan.address+':'+PORT:''});
  if (u.pathname === '/api/ping') return send(200, {});
  if (u.pathname === '/api/events') return events(req, res, u.searchParams);
  if (u.pathname.startsWith('/api/')) {
    const f = Object.hasOwn(API, u.pathname.slice(5)) && API[u.pathname.slice(5)];
    if (!f || req.method !== 'POST') return send(404, { error: 'Không có.' });
    let s = ''; req.setEncoding('utf8');
    req.on('data', d => { s += d; if (s.length > 4000) req.destroy(); });
    req.on('end', () => { try { send(200, submitOnce(f,JSON.parse(s)) || {}); } catch (e) { if (!e.user && !(e instanceof SyntaxError)) console.error(e); send(e.code || 400, { error: e.user ? e.message : 'Có lỗi, thử lại nhé.' }); } });
    return;
  }
  const f = u.pathname === '/' ? '/index.html' : u.pathname;
  if (!Object.hasOwn(files, f)) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': f.startsWith('/fonts/') ? 'public, max-age=31536000' : 'no-cache', 'x-content-type-options': 'nosniff' });
  res.end(files[f]);
});
setInterval(() => {
  for (const [code, R] of rooms) {
    const r = R.r, now = Date.now(); let ch = WW.tick(r, clock());
    // Chủ phòng mất mạng quá 45 giây thì chuyển quyền cho người khác còn mạng.
    const h = person(R,r.hostId);
    if (r.manual || h?.online) R.hostGone = 0; else if (!R.hostGone) R.hostGone = now;
    else if (now - R.hostGone > 45000) { const n = r.players.find(p => p.online); if (n) { r.hostId = n.id; R.hostGone = 0; ch = true; } }
    if (ch) push(R);
    if (now - R.used > 2 * 3600e3) { for (const i of new Set(R.tokens.values())) drop(R, i, 'Phòng đã đóng vì lâu không chơi.'); rooms.delete(code); }
  }
}, 200);
setInterval(() => { for (const R of rooms.values()) for (const s of R.conns.values()) for (const res of s) res.write('data: {}\n\n'); }, 10000);
server.listen(PORT, () => console.log('Ma Sói đang chạy ở cổng ' + PORT));
