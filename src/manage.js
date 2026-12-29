/* Bảng quản lý hóa đơn: tìm kiếm, lọc, phân trang, trạng thái và quy tắc sau khi xuất
   Căn cứ: Điều 10 Thông tư 91/2026/TT-BTC. Hóa đơn ở đây là bản mẫu, không gửi cơ quan thuế nên luôn sửa, xóa được.
   Điều chỉnh, thay thế, báo sai sót là bản ghi theo dõi cho hóa đơn gốc trên hệ thống phát hành. */
HD.manage = function (app) {
  const { plain, iso, esc, fmt, num, date, validDate, totals, validate, render, record, party, item, RATES } = HD;
  const $ = q => document.querySelector(q), UI = (window.HD_STORE || '') + 'hdgtgt-ui';
  const base = { q: '', tab: 'all', per: '', from: '', to: '', rate: '', chk: '', fix: '', sort: '', dir: -1, page: 1 };
  let ui = { size: 20, k: {} }, sel = new Set(), box = null, wait;
  try { ui = Object.assign(ui, JSON.parse(localStorage.getItem(UI))); } catch (e) {}
  const S = () => app.state(), kind = () => S().kind, all = () => S().lists[kind()];
  const f = () => ui.k[kind()] || (ui.k[kind()] = Object.assign({}, base));
  const keep = () => { try { localStorage.setItem(UI, JSON.stringify(ui)); } catch (e) {} };
  const byId = id => all().find(r => r.id === id);
  const noCode = r => (r.serial || '')[1] === 'K'; // hóa đơn không có mã của cơ quan thuế
  const log = (r, t) => { (r.log = r.log || []).push({ d: app.today(), t }); };
  const nameOf = r => [r.serial, r.no].filter(Boolean).join(' số ') || 'chưa có số';

  /* ---------- Trạng thái ---------- */
  function fix(r) { // dữ liệu cũ và dữ liệu Excel chưa có cờ đã xuất
    if (r.kind !== 'sale') r.issued = false; // bản nháp không bao giờ là hóa đơn đã xuất
    else if (r.issued == null) r.issued = !!(r.no && r.serial && validDate(r.signDate) && (r.cqt || noCode(r)));
    return r;
  }
  const strip = r => { ['issued', 'ref', 'notice', 'log', 'stage', 'demo', 'from'].forEach(k => delete r[k]); return Object.assign(r, { id: HD.uid(), no: '', cqt: '', lookup: '', signDate: '', issued: false }); };
  const kids = r => S().lists.sale.filter(x => x.ref && x.ref.id === r.id);
  function kidMap() { const m = new Map(); S().lists.sale.forEach(x => { if (x.ref) m.set(x.ref.id, (m.get(x.ref.id) || []).concat(x)); }); return m; }

  function info(r, ks) {
    const sub = [], o = { tab: 'todo', label: 'Chưa xuất', cls: 'wait', sub, fix: [], dead: false };
    if (r.kind !== 'sale') {
      const done = r.kind === 'dc' ? S().lists.sale.some(x => x.from === r.id) : r.stage === 'done';
      if (done) Object.assign(o, { tab: 'done', label: r.kind === 'dc' ? 'Đã chuyển phát hành' : 'Đã nhận hóa đơn', cls: 'ok' });
      else if (r.stage === 'sent') Object.assign(o, { tab: 'sent', label: 'Đã gửi', cls: 'mid' });
      else o.label = 'Chưa gửi';
    }
    if (r.issued) Object.assign(o, { tab: 'issued', label: 'Đã xuất', cls: 'ok' });
    if (r.ref) { sub.push((r.ref.type === 'replace' ? 'Thay thế cho số ' : 'Điều chỉnh cho số ') + r.ref.no); o.fix.push('is-' + r.ref.type); }
    (ks || []).forEach(x => {
      const rep = x.ref.type === 'replace';
      if (!x.issued) return sub.push(rep ? 'Đang lập hóa đơn thay thế' : 'Đang lập hóa đơn điều chỉnh');
      sub.push((rep ? 'Bị thay thế bởi số ' : 'Được điều chỉnh bởi số ') + x.no); o.fix.push(x.ref.type);
      if (rep) { o.dead = true; o.cls = 'off'; o.label = 'Đã bị thay thế'; }
    });
    if (r.notice) { sub.push('Đã báo sai sót 04/SS ngày ' + r.notice); o.fix.push('notice'); }
    o.err = validate(r).length;
    if (o.err) sub.push('Cần sửa ' + o.err + ' mục');
    return o;
  }

  /* Hình thức còn được dùng khi hóa đơn đã xuất bị sai */
  function forms(r) {
    const ks = kids(r), wait = ks.find(x => !x.issued), rep = ks.find(x => x.issued && x.ref.type === 'replace');
    if (rep) return { list: [], why: `Hóa đơn này đã bị thay thế. Hãy xử lý trên hóa đơn thay thế số ${rep.no}.`, to: rep };
    if (wait) return { list: [], why: 'Đang có một hóa đơn điều chỉnh hoặc thay thế chưa xuất cho hóa đơn này. Hãy hoàn tất hoặc xóa bản đó trước.', to: wait };
    if (r.ref && r.ref.type === 'adjust' && !byId(r.ref.id)) return { list: ['adjust'], why: '' };
    if (r.ref && r.ref.type === 'adjust') return { list: [], why: `Đây là hóa đơn điều chỉnh. Hãy lập điều chỉnh tiếp trên hóa đơn gốc số ${r.ref.no}.`, to: byId(r.ref.id) };
    if (r.ref) return { list: ['replace'], why: 'Lần đầu đã xử lý bằng thay thế nên các lần sau cũng phải thay thế.' };
    if (ks.length) return { list: ['adjust'], why: 'Lần đầu đã xử lý bằng điều chỉnh nên các lần sau cũng phải điều chỉnh.' };
    return { list: ['adjust', 'replace'], why: '' };
  }

  /* ---------- Tìm kiếm ---------- */
  function parse(q) {
    const terms = [], tests = [], say = [], add = (t, fn) => { say.push(t); tests.push(fn); return ' '; };
    const y = t => (t ? '/' + t : '');
    let s = plain(q).replace(/"([^"]+)"/g, (_, t) => { terms.push(t.trim()); return ' '; });
    s = s.replace(/(>=|<=|>|<)\s*(\d[\d.,]*)\s*(ty|trieu|tr|nghin|k)?(?![a-z0-9])/g, (m, o, n, u) => {
      const v = num(n) * ({ ty: 1e9, trieu: 1e6, tr: 1e6, nghin: 1e3, k: 1e3 }[u] || 1);
      return add(`Tổng thanh toán ${{ '>': 'trên', '<': 'dưới', '>=': 'từ', '<=': 'đến' }[o]} ${fmt(v)}`, x => o === '>' ? x.t.total > v : o === '<' ? x.t.total < v : o === '>=' ? x.t.total >= v : x.t.total <= v);
    });
    s = s.replace(/(^|\s)thang\s*(1[0-2]|0?[1-9])(?:\/(\d{4}))?(?=\s|$)/g, (_, a, m, n) => add('Tháng ' + +m + y(n), x => +x.d.slice(5, 7) === +m && (!n || x.d.startsWith(n))));
    s = s.replace(/(^|\s)quy\s*([1-4])(?:\/(\d{4}))?(?=\s|$)/g, (_, a, m, n) => add('Quý ' + m + y(n), x => x.d && Math.ceil(+x.d.slice(5, 7) / 3) === +m && (!n || x.d.startsWith(n))));
    s = s.replace(/(^|\s)nam\s*(20\d{2})(?=\s|$)/g, (_, a, n) => add('Năm ' + n, x => x.d.startsWith(n)));
    s = s.replace(/(^|\s)(\d{1,2})\/(\d{1,2})\/(20\d{2})(?=\s|$)/g, (_, a, d, m, n) => { const v = date(d + '/' + m + '/' + n); return add('Ngày ' + v, x => x.d === iso(v)); });
    s = s.replace(/(^|\s)(1[0-2]|0?[1-9])\/(20\d{2})(?=\s|$)/g, (_, a, m, n) => add('Tháng ' + +m + '/' + n, x => x.d.slice(0, 7) === n + '-' + String(m).padStart(2, '0')));
    s.split(/\s+/).forEach(t => t && terms.push(t));
    return { terms, tests, say };
  }
  const hay = x => { const r = x.r; return plain([r.seller.name, r.seller.tax, r.buyer.name, r.buyer.person, r.buyer.tax, r.buyer.addr, r.serial, r.no, r.lookup, r.cqt, r.date, r.email, r.note, x.i.label, x.i.sub.join(' '), fmt(x.t.total), x.t.total, fmt(x.t.sub), x.t.sub, r.items.map(i => i.name).join(' ')].join(' \n ')); };
  function mark(text, terms) { // tô phần khớp, bỏ qua dấu
    const s = String(text || '').normalize('NFC'), p = plain(s), on = new Uint8Array(s.length); let h = '', i = 0;
    if (p.length !== s.length) return esc(s);
    terms.forEach(t => { if (t.length > 1) for (let a = p.indexOf(t); a > -1; a = p.indexOf(t, a + t.length)) on.fill(1, a, a + t.length); });
    while (i < s.length) { let j = i; while (j < s.length && on[j] === on[i]) j++; h += on[i] ? `<mark>${esc(s.slice(i, j))}</mark>` : esc(s.slice(i, j)); i = j; }
    return h;
  }

  function range(v) {
    const n = new Date(), Y = n.getFullYear(), M = n.getMonth(), z = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const r = (a, b) => [z(a), z(b)], q = Math.floor(M / 3) * 3;
    return { m: () => r(new Date(Y, M, 1), new Date(Y, M + 1, 0)), pm: () => r(new Date(Y, M - 1, 1), new Date(Y, M, 0)), q: () => r(new Date(Y, q, 1), new Date(Y, q + 3, 0)), pq: () => r(new Date(Y, q - 3, 1), new Date(Y, q, 0)), y: () => r(new Date(Y, 0, 1), new Date(Y, 11, 31)) }[v]();
  }

  function query() {
    const c = f(), p = parse(c.q), km = kidMap(), [from, to] = c.per && c.per !== 'x' ? range(c.per) : [c.from, c.to];
    const rows = all().map((r, n) => ({ r, n, t: totals(r), d: iso(r.date), i: info(r, km.get(r.id)) })).filter(x =>
      (!from || (x.d && x.d >= from)) && (!to || (x.d && x.d <= to)) && (!c.rate || x.r.rate === c.rate) &&
      (!c.chk || (c.chk === 'bad' ? x.i.err > 0 : !x.i.err)) && (!c.fix || x.i.fix.includes(c.fix)) &&
      p.tests.every(t => t(x)) && (!p.terms.length || (h => p.terms.every(t => h.includes(t)))(hay(x))));
    const count = { all: rows.length }; rows.forEach(x => { count[x.i.tab] = (count[x.i.tab] || 0) + 1; });
    const out = c.tab === 'all' ? rows : rows.filter(x => x.i.tab === c.tab);
    const key = { no: x => x.r.serial + ' ' + x.r.no.padStart(8, '0'), date: x => x.d, who: x => plain(app.who(x.r)), total: x => x.t.total, st: x => x.i.label }[c.sort];
    out.sort((a, b) => { if (!key) return b.n - a.n; const u = key(a), v = key(b); return (u < v ? -1 : u > v ? 1 : 0) * c.dir || b.n - a.n; });
    return { rows: out, count, p };
  }

  /* ---------- Vẽ bảng ---------- */
  const svg = d => `<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IC = {
    view: svg('<path d="M1.8 10S5 4.5 10 4.5 18.2 10 18.2 10 15 15.5 10 15.5 1.8 10 1.8 10z"/><circle cx="10" cy="10" r="2.4"/>'),
    edit: svg('<path d="M3 17l.8-3.6L13.6 3.6l2.8 2.8L6.6 16.2z"/><path d="M11.8 5.4l2.8 2.8"/>'),
    dup: svg('<rect x="7" y="7" width="10" height="10" rx="1"/><path d="M13 7V3H3v10h4"/>'),
    del: svg('<path d="M3.5 5.5h13M8 5.5V3h4v2.5M5 5.5l.8 11.5h8.4L15 5.5M8.3 8.5v5.5M11.7 8.5v5.5"/>'),
    fix: svg('<path d="M10 3L18 16.5H2z"/><path d="M10 8v4M10 14.2v.1"/>')
  };
  const act = (a, t, off) => `<button class="ic" data-a="${a}" title="${t}" aria-label="${t}" ${off ? 'disabled' : ''}>${IC[a]}</button>`;
  const TABS = { sale: [['all', 'Tất cả'], ['todo', 'Chưa xuất'], ['issued', 'Đã xuất']], dc: [['all', 'Tất cả'], ['todo', 'Chưa gửi'], ['sent', 'Đã gửi'], ['done', 'Đã chuyển phát hành']], ds: [['all', 'Tất cả'], ['todo', 'Chưa gửi'], ['sent', 'Đã gửi'], ['done', 'Đã nhận hóa đơn']] };
  function next(r, i) {
    if (r.kind === 'sale') return r.issued ? '' : '<button class="lnk" data-a="issue">Ghi nhận đã xuất</button>';
    if (i.tab === 'todo') return '<button class="lnk" data-a="sent">Đánh dấu đã gửi</button>';
    if (i.tab === 'sent') return r.kind === 'dc' ? '<button class="lnk" data-a="convert">Chuyển sang phát hành</button>' : '<button class="lnk" data-a="done">Đánh dấu đã nhận hóa đơn</button>';
    return '';
  }

  function row(x, terms) {
    const r = x.r, sale = r.kind === 'sale', p = r.kind === 'ds' ? r.seller : r.buyer, more = r.items.length - 1;
    return `<tr data-id="${r.id}" class="${x.i.dead ? 'dead' : ''}"><td class="ck"><input type="checkbox" data-sel aria-label="Chọn" ${sel.has(r.id) ? 'checked' : ''}></td>
      ${sale ? `<td class="no"><b>${r.no ? mark(r.no, terms) : 'Chưa có số'}</b><small>${mark(r.serial, terms)}</small></td>` : ''}
      <td class="dt">${esc(r.date) || '<small>Chưa có ngày</small>'}</td>
      <td class="wh"><button class="nm" data-a="view">${mark(app.who(r), terms)}</button><small>${p.tax ? 'MST ' + mark(p.tax, terms) : 'Chưa có MST'}${r.demo ? ' (dữ liệu thử)' : ''}</small></td>
      <td class="ct"><span>${mark(r.items[0] && r.items[0].name, terms) || '<small>Chưa có nội dung</small>'}</span>${more > 0 ? `<small>và ${more} dòng khác</small>` : ''}</td>
      <td class="n"><b>${fmt(x.t.total)}</b><small>Thuế ${fmt(x.t.vat)}</small></td>
      <td class="st"><span class="tag ${x.i.cls}">${x.i.label}</span>${x.i.sub.map(s => `<small>${mark(s, terms)}</small>`).join('')}${next(r, x.i)}</td>
      <td class="ac">${act('view', 'Xem')}${act('edit', 'Sửa')}${act('dup', 'Nhân bản')}${act('del', 'Xóa')}</td></tr>`;
  }

  function draw() {
    const c = f(), k = kind(), sale = k === 'sale', Q = query(), n = Q.rows.length, pages = Math.max(1, Math.ceil(n / ui.size));
    c.page = Math.max(1, Math.min(c.page, pages)); keep();
    const live = new Set(all().map(r => r.id)); sel.forEach(id => { if (!live.has(id)) sel.delete(id); });
    const at = (c.page - 1) * ui.size, cut = Q.rows.slice(at, at + ui.size);
    $('#mtabs').innerHTML = TABS[k].map(t => `<button role="tab" data-tab="${t[0]}" aria-selected="${c.tab === t[0]}">${t[1]} <span>${fmt(Q.count[t[0]] || 0)}</span></button>`).join('');
    if ($('#mq').value !== c.q) $('#mq').value = c.q;
    ['per', 'rate', 'chk', 'fix', 'from', 'to'].forEach(x => { $('#m' + x).value = c[x]; });
    $('#mrange').hidden = c.per !== 'x'; $('#mfixw').hidden = !sale;
    const dirty = c.q || c.per || c.rate || c.chk || c.fix || c.tab !== 'all';
    $('#mreset').hidden = !dirty;
    $('#msay').hidden = !Q.p.say.length; $('#msay').textContent = 'Đang lọc theo: ' + Q.p.say.join(', ');
    const th = (key, t, cls = '') => `<th class="${cls}" aria-sort="${c.sort === key ? (c.dir > 0 ? 'ascending' : 'descending') : 'none'}"><button data-sort="${key}">${t}<i>${c.sort === key ? (c.dir > 0 ? '▲' : '▼') : ''}</i></button></th>`;
    $('#mhead').innerHTML = `<tr><th class="ck"><input type="checkbox" id="mpage" aria-label="Chọn cả trang" ${cut.length && cut.every(x => sel.has(x.r.id)) ? 'checked' : ''}></th>${sale ? th('no', 'Số hóa đơn') : ''}${th('date', 'Ngày')}${th('who', k === 'ds' ? 'Nhà cung cấp' : 'Khách hàng')}<th>Nội dung</th>${th('total', 'Tổng thanh toán', 'n')}${th('st', 'Trạng thái')}<th class="ac">Thao tác</th></tr>`;
    $('#mbody').innerHTML = cut.map(x => row(x, Q.p.terms)).join('') || `<tr><td class="none" colspan="8">${all().length ? 'Không có hóa đơn nào khớp bộ lọc. <button class="lnk" data-reset>Xóa bộ lọc</button>' : 'Chưa có hóa đơn nào. Bấm Tạo mới hoặc Nhập Excel để bắt đầu.'}</td></tr>`;
    const sum = Q.rows.reduce((a, x) => { if (!x.i.dead) { a[0] += x.t.sub; a[1] += x.t.vat; a[2] += x.t.total; } return a; }, [0, 0, 0]);
    $('#msum').innerHTML = `<span>Tiền hàng <b>${fmt(sum[0])}</b></span><span>Thuế GTGT <b>${fmt(sum[1])}</b></span><span>Tổng thanh toán <b>${fmt(sum[2])}</b></span>${Q.rows.some(x => x.i.dead) ? '<small>Không tính hóa đơn đã bị thay thế</small>' : ''}`;
    const nums = [...new Set([1, c.page - 1, c.page, c.page + 1, pages])].filter(p => p >= 1 && p <= pages).sort((a, b) => a - b);
    $('#mpager').innerHTML = `<span>${n ? `${fmt(at + 1)} đến ${fmt(at + cut.length)} trong ${fmt(n)}` : '0 hóa đơn'}</span><button data-p="${c.page - 1}" ${c.page < 2 ? 'disabled' : ''}>Trước</button>${nums.map((p, i) => `${i && p - nums[i - 1] > 1 ? '<em>…</em>' : ''}<button data-p="${p}" ${p === c.page ? 'aria-current="page"' : ''}>${p}</button>`).join('')}<button data-p="${c.page + 1}" ${c.page >= pages ? 'disabled' : ''}>Sau</button>
      <label>Mỗi trang <select id="msize">${[10, 20, 50, 100].map(v => `<option ${v === ui.size ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`;
    const picked = all().filter(r => sel.has(r.id));
    $('#mbulk').hidden = !picked.length;
    $('#mbulk').innerHTML = `<b>Đã chọn ${picked.length}</b>${picked.length < n ? `<button class="lnk" data-b="all">Chọn cả ${fmt(n)} kết quả</button>` : ''}<span class="sp"></span><button class="btn" data-b="print">In hoặc lưu PDF</button><button class="btn" data-b="xls">Xuất Excel</button><button class="btn" data-b="del">Xóa ${picked.length} ${sale ? 'hóa đơn' : 'bản nháp'}</button><button class="btn" data-b="none">Bỏ chọn</button>`;
    const demo = all().some(r => r.demo);
    $('#mdemo').hidden = !sale || (!demo && all().length > 3); $('#mdemo').textContent = demo ? 'Xóa dữ liệu thử' : 'Thêm 36 hóa đơn thử để xem bảng';
  }
  const reset = () => { ui.k[kind()] = Object.assign({}, base); draw(); };
  const set = o => { Object.assign(f(), { page: 1 }, o); draw(); $('#mscroll').scrollTop = 0; };

  /* ---------- Hộp thoại ---------- */
  function show(html, cls = '') { const d = $('#box'); d.className = cls; d.innerHTML = html; if (!d.open) d.showModal(); }
  const close = () => { box = null; $('#box').close(); };

  function view(r) {
    box = { r }; const i = info(r, kids(r)), rel = kids(r).concat(r.ref ? S().lists.sale.filter(x => x.id === r.ref.id) : []);
    show(`<div class="dh"><h2>${esc(app.who(r))}</h2><p><span class="tag ${i.cls}">${i.label}</span> ${esc(i.sub.join('. '))}</p></div>
      <div class="db"><div class="sheet">${render(r).join('').replace(/ data-go="[^"]*"/g, '')}</div>
      ${rel.length ? `<h3>Hóa đơn liên quan</h3>${rel.map(x => `<button class="lnk" data-open="${x.id}">${esc(nameOf(x))}, ${esc(x.date)}, ${fmt(totals(x).total)}</button>`).join('<br>')}` : ''}
      ${r.ref && r.ref.deal ? `<h3>Văn bản thỏa thuận</h3><p>${esc(r.ref.deal)}</p>` : ''}
      ${r.log && r.log.length ? `<h3>Lịch sử</h3><ul class="log">${r.log.map(l => `<li>${esc(l.d)}: ${esc(l.t)}</li>`).join('')}</ul>` : ''}</div>
      <div class="df"><button class="btn" data-x="close">Đóng</button><button class="btn" data-x="dup">Nhân bản</button><button class="btn" data-x="del">Xóa</button>${r.issued ? '<button class="btn" data-x="fix">Điều chỉnh, thay thế</button>' : ''}<button class="btn" data-x="edit">Sửa</button><button class="btn" data-x="xls">Xuất Excel</button><button class="btn pri" data-x="print">In hoặc lưu PDF</button></div>`, 'peek');
    const w = $('#box .db').clientWidth - 44; $('#box .sheet').style.zoom = Math.min(1, w / 794);
  }

  const inp = (l, k, v, o = '') => `<label class="f ${o.includes('wide') ? '' : 's3'}"><span>${l}</span><input name="${k}" value="${esc(v)}" autocomplete="off"></label>`;
  function unissue(r) { app.undoable('Đã đưa hóa đơn về chưa xuất', () => { r.issued = false; log(r, 'Đưa về chưa xuất'); }); }
  function issue(r) {
    if (r.issued) return unissue(r);
    const own = /^(serial|no|cqt|lookup|signDate|date)$/, bad = validate(r).filter(e => !own.test(e[0]));
    if (bad.length) { app.edit(r, bad[0][0]); return app.toast(`Cần sửa ${bad.length} mục nội dung trước khi ghi nhận đã xuất`); }
    box = { r, mode: 'issue' };
    show(`<div class="dh"><h2>Ghi nhận đã xuất</h2></div><form class="db"><p>Nhập thông tin của hóa đơn gốc để bản mẫu hiển thị giống. Chưa có mã cơ quan thuế thì để trống, khi đó bản mẫu không hiện dấu ký. Sau này vẫn sửa và xóa được.</p>
      <div class="g">${inp('Ký hiệu', 'serial', r.serial)}${inp('Số hóa đơn', 'no', r.no)}${inp('Ngày hóa đơn', 'date', r.date || app.today())}${inp('Ngày ký', 'signDate', r.signDate || app.today())}${inp('Mã của cơ quan thuế', 'cqt', r.cqt, 'wide')}${inp('Mã tra cứu', 'lookup', r.lookup, 'wide')}</div><ul class="errs" id="berr" role="alert"></ul></form>
      <div class="df"><button class="btn" data-x="close">Hủy</button><button class="btn pri" data-x="doissue">Ghi nhận đã xuất</button></div>`);
  }
  const vals = () => Object.fromEntries([...$('#box').querySelectorAll('[name]')].map(e => [e.name, e.type === 'checkbox' ? e.checked : e.value.trim()]));
  const fail = a => { $('#berr').innerHTML = a.map(t => `<li>${esc(t)}</li>`).join(''); };
  const same = (a, b) => a.serial === b.serial && a.no.replace(/^0+/, '') === b.no.replace(/^0+/, '') && a.seller.tax === b.seller.tax;
  function doIssue() {
    const r = box.r, v = vals(), er = [];
    v.serial = v.serial.toUpperCase(); v.cqt = v.cqt.toUpperCase(); v.date = date(v.date); v.signDate = date(v.signDate);
    if (/^\d{1,8}$/.test(v.no)) v.no = v.no.padStart(8, '0'); else er.push('Số hóa đơn gồm 1 đến 8 chữ số');
    const t = Object.assign(app.copy(r), v);
    validate(t).forEach(e => er.push(e[1]));
    if (!v.signDate) er.push('Thiếu ngày ký'); else if (iso(v.signDate) && iso(v.date) && iso(v.signDate) < iso(v.date)) er.push('Ngày ký trước ngày hóa đơn');
    if (S().lists.sale.some(x => x !== r && x.issued && same(x, t))) er.push('Đã có hóa đơn khác cùng ký hiệu và số');
    if (er.length) return fail(er);
    close();
    app.undoable('Đã ghi nhận hóa đơn số ' + v.no + ' là đã xuất', () => { Object.assign(r, v, { issued: true }); log(r, 'Ghi nhận đã xuất, số ' + v.no); });
  }

  function mistake(r) {
    const o = forms(r), dead = kids(r).some(x => x.issued && x.ref.type === 'replace'); box = { r, mode: 'fix' };
    const opt = (v, t, d) => `<label class="opt"><input type="radio" name="how" value="${v}"><b>${t}</b><span>${d}</span></label>`;
    const list = (dead || r.notice ? '' : opt('notice', 'Báo sai sót, không lập lại hóa đơn', 'Chỉ sai tên, địa chỉ, số tiền bằng chữ hoặc nội dung khác. Mã số thuế, hàng hóa, số tiền, thuế suất và tiền thuế đều đúng. Gửi cơ quan thuế Mẫu 04/SS-HĐĐT rồi ghi nhận tại đây.'))
      + (o.list.includes('adjust') ? opt('adjust', 'Lập hóa đơn điều chỉnh', 'Sai mã số thuế, hàng hóa, số tiền, thuế suất, tiền thuế; hoặc khách trả hàng. Chỉ ghi phần chênh lệch: tăng ghi số dương, giảm ghi số âm.') : '')
      + (o.list.includes('replace') ? opt('replace', 'Lập hóa đơn thay thế', 'Lập lại toàn bộ hóa đơn cho đúng. Hóa đơn cũ hết giá trị khi bản thay thế đã xuất. Bắt buộc dùng cách này với hóa đơn máy tính tiền và tài sản phải đăng ký.') : '');
    const undo = !kids(r).length && !r.notice;
    show(`<div class="dh"><h2>Điều chỉnh, thay thế hóa đơn ${esc(nameOf(r))}</h2></div><div class="db"><p>Dùng khi hóa đơn gốc đã gửi cơ quan thuế và bị sai (Điều 10 Thông tư 91/2026/TT-BTC). Nếu chỉ cần sửa bản mẫu này, hãy đóng lại và bấm Sửa.</p>
      ${o.why ? `<p class="why">${esc(o.why)}${o.to ? ` <button class="lnk" data-open="${o.to.id}">Mở hóa đơn đó</button>` : ''}</p>` : ''}${list}
      <div id="extra"></div><ul class="errs" id="berr" role="alert"></ul>
      ${undo ? '<details class="undo"><summary>Hóa đơn gốc thực tế chưa xuất?</summary><button class="btn" data-x="unissue">Đưa về chưa xuất</button></details>' : ''}</div>
      <div class="df"><button class="btn" data-x="close">Đóng</button>${list ? '<button class="btn pri" data-x="dofix">Tiếp tục</button>' : ''}</div>`);
  }
  function doFix() {
    const r = box.r, v = vals(), how = ($('#box [name=how]:checked') || {}).value;
    if (!how) return fail(['Chưa chọn cách xử lý']);
    if (how === 'notice') {
      const d = date(v.sent); if (!validDate(d)) return fail(['Ngày gửi không đúng dạng ngày/tháng/năm']);
      close(); return app.undoable('Đã ghi nhận thông báo sai sót', () => { r.notice = d; log(r, 'Gửi Mẫu 04/SS-HĐĐT ngày ' + d + (v.what ? '. Nội dung sai: ' + v.what : '')); });
    }
    const n = strip(app.copy(r)); Object.assign(n, { date: app.today(), vat: null, ref: { id: r.id, type: how, serial: r.serial, no: r.no, date: r.date, deal: v.deal || '' } });
    if (how === 'adjust') n.items = [item()];
    log(n, (how === 'adjust' ? 'Lập điều chỉnh' : 'Lập thay thế') + ' cho ' + nameOf(r));
    close(); S().lists.sale.push(n); app.edit(n, how === 'adjust' ? 'items.0.name' : 'buyer.name');
    app.toast(how === 'adjust' ? 'Đã tạo hóa đơn điều chỉnh. Chỉ nhập phần chênh lệch, giảm thì ghi số âm.' : 'Đã tạo hóa đơn thay thế từ nội dung cũ. Hãy sửa phần sai.');
  }

  /* ---------- Thao tác ---------- */
  function dup(r) {
    const n = strip(app.copy(r)); if (r.kind === 'sale') n.date = app.today();
    S().lists[r.kind].push(n); app.edit(n); app.toast('Đã nhân bản. Bản mới chưa có số và mã cơ quan thuế.');
  }
  const drop = rs => { const ids = new Set(rs.map(r => r.id)); if (ids.size) app.undoable(`Đã xóa ${ids.size} ${kind() === 'sale' ? 'hóa đơn' : 'bản nháp'}`, () => { S().lists[kind()] = all().filter(r => !ids.has(r.id)); }); };
  const run = { view, issue, dup, fix: mistake, edit: r => app.edit(r), del: r => drop([r]), convert: r => app.convert(r),
    sent: r => app.undoable('Đã đánh dấu đã gửi', () => { r.stage = 'sent'; log(r, 'Đã gửi bản nháp'); }), done: r => app.undoable('Đã đánh dấu đã nhận hóa đơn', () => { r.stage = 'done'; log(r, 'Đã nhận hóa đơn'); }) };

  function demo() {
    if (all().some(r => r.demo)) { const keepIds = new Set(all().filter(r => !r.demo && r.ref).map(r => r.ref.id)); return app.undoable('Đã xóa dữ liệu thử', () => { S().lists.sale = all().filter(r => !r.demo || keepIds.has(r.id)); }); }
    const names = ['Công ty An Phú', 'Công ty Bình Minh', 'Công ty Cát Tường', 'Ban quản lý Đông Hải', 'Công ty Gia Khang', 'Công ty Hòa Phát Đạt', 'Công ty Kim Long'], jobs = ['Nạo vét cống thoát nước', 'Sửa chữa hố ga', 'Duy tu tuyến mương', 'Hút bùn định kỳ', 'Lắp đặt nắp hố ga'], w = [31, 29, 23, 19, 17, 13, 7, 5, 3];
    const mst = n => { for (let a = 990000000 + n * 137; ; a++) { const s = String(a), c = 10 - w.reduce((t, k, i) => t + k * +s[i], 0) % 11; if (c < 10) return s + c; } };
    app.undoable('Đã thêm 36 hóa đơn thử', () => {
      const L = S().lists.sale, me = party(S().profile), now = new Date(), made = [];
      for (let i = 0; i < 36; i++) {
        const t = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (36 - i) * 6), d = date(t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate()), ok = i < 28, k = i % 7, yy = String(t.getFullYear()).slice(2);
        const r = record({ demo: true, issued: ok, serial: '1C' + yy + 'THU', no: ok ? String(i + 1).padStart(8, '0') : '', date: d, signDate: ok ? d : '', cqt: ok ? 'THU' + String(i + 1).padStart(31, '0') : '', lookup: ok ? 'THU' + String(i + 1).padStart(8, '0') : '', rate: i % 5 ? '8' : '10', seller: party(me),
          buyer: party({ name: 'Ví dụ: ' + names[k], tax: i === 33 ? '' : mst(k + 1), addr: i === 34 ? '' : 'Ví dụ: Số ' + (k + 1) + ' Đường số ' + (k + 2) }), items: [item({ name: jobs[i % 5] + ' đợt ' + (i % 3 + 1), unit: 'Lần', qty: 1 + i % 4, price: 3500000 + i * 1750000 })] });
        made.push(r);
      }
      const link = (a, b, type) => { made[b].ref = { id: made[a].id, type, serial: made[a].serial, no: made[a].no, date: made[a].date, deal: '' }; made[b].buyer = party(made[a].buyer); };
      link(20, 22, 'replace'); link(23, 25, 'adjust'); made[25].items = [item({ name: 'Điều chỉnh giảm khối lượng ' + made[23].items[0].name, unit: 'Lần', qty: -1, price: made[23].items[0].price })]; made[25].rate = made[23].rate;
      made[26].notice = made[27].date; L.unshift(...made);
    });
  }

  const debounce = fn => { clearTimeout(wait); wait = setTimeout(fn, 130); };
  $('#mq').oninput = e => { const v = e.target.value; debounce(() => set({ q: v })); };
  ['per', 'rate', 'chk', 'fix', 'from', 'to'].forEach(k => { $('#m' + k).onchange = e => set({ [k]: e.target.value }); });
  $('#mreset').onclick = reset; $('#mdemo').onclick = demo;
  $('#mtabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) set({ tab: b.dataset.tab }); };
  $('#mhead').onclick = e => {
    if (e.target.id === 'mpage') { document.querySelectorAll('#mbody tr[data-id]').forEach(t => e.target.checked ? sel.add(t.dataset.id) : sel.delete(t.dataset.id)); return draw(); }
    const b = e.target.closest('[data-sort]'); if (!b) return; const c = f(), k = b.dataset.sort, first = k === 'who' || k === 'st' ? 1 : -1;
    set(c.sort !== k ? { sort: k, dir: first } : c.dir === first ? { dir: -first } : { sort: '' });
  };
  $('#mbody').onclick = e => {
    if (e.target.closest('[data-reset]')) return reset();
    const t = e.target.closest('tr[data-id]'), r = t && byId(t.dataset.id); if (!r) return;
    if (e.target.matches('[data-sel]')) { e.target.checked ? sel.add(r.id) : sel.delete(r.id); return draw(); }
    if (e.target.closest('.ck') || e.target.closest('button:disabled')) return;
    const b = e.target.closest('[data-a]'); if (b) return run[b.dataset.a](r);
    if (!e.target.closest('.ac') && !String(getSelection())) view(r);
  };
  $('#mpager').onclick = e => { const b = e.target.closest('[data-p]'); if (b) set({ page: +b.dataset.p }); };
  $('#mpager').onchange = e => { if (e.target.id === 'msize') { ui.size = +e.target.value; set({}); } };
  $('#mbulk').onclick = e => {
    const b = e.target.closest('[data-b]'); if (!b) return; const a = b.dataset.b, rs = all().filter(r => sel.has(r.id));
    if (a === 'all') { query().rows.forEach(x => sel.add(x.r.id)); draw(); }
    if (a === 'none') { sel.clear(); draw(); }
    if (a === 'print') app.print(rs);
    if (a === 'xls') app.excel(rs);
    if (a === 'del') drop(rs);
  };
  $('#box').addEventListener('submit', e => { e.preventDefault(); doIssue(); });
  $('#box').addEventListener('close', () => { box = null; });
  $('#box').addEventListener('change', e => {
    if (e.target.name !== 'how') return; fail([]);
    $('#extra').innerHTML = `<div class="g">${e.target.value === 'notice' ? inp('Ngày gửi Mẫu 04/SS-HĐĐT', 'sent', app.today()) + inp('Nội dung sai', 'what', '') : inp('Số, ngày văn bản thỏa thuận với người mua', 'deal', '', 'wide')}</div>${e.target.value === 'notice' ? '' : '<p>Người mua là tổ chức hoặc hộ kinh doanh: phải có văn bản thỏa thuận ghi rõ nội dung sai trước khi lập. Người mua là cá nhân: chỉ cần thông báo.</p>'}`;
  });
  $('#box').addEventListener('click', e => {
    const o = e.target.closest('[data-open]'); if (o) { const t = S().lists.sale.find(x => x.id === o.dataset.open); if (t) view(t); return; }
    const b = e.target.closest('[data-x]'); if (!b || !box) return; const r = box.r, x = b.dataset.x;
    if (x === 'close') close();
    if (x === 'doissue') doIssue();
    if (x === 'dofix') doFix();
    if (x === 'fix') mistake(r);
    if (x === 'edit' || x === 'dup' || x === 'del') { close(); run[x](r); }
    if (x === 'print') { close(); app.print([r]); }
    if (x === 'xls') { close(); app.excelSheet([r]); }
    if (x === 'unissue') { close(); unissue(r); }
  });

  return { draw, fix, strip, issue, mistake, same, rows: () => query().rows.map(x => x.r), columns: r => { const i = info(r, kids(r)); return [i.label, i.sub.join('. ')]; }, converted: r => r.kind === 'dc' && S().lists.sale.some(x => x.from === r.id) };
};
