(function () {
  const { KINDS, RATES, party, item, record, sample, esc, fmt, num, date, amount, totals, validate, render, xl } = HD;
  const $ = q => document.querySelector(q), KEY = (window.HD_STORE || '') + 'hdgtgt-v1', copy = o => JSON.parse(JSON.stringify(o));
  let C, S, tick, toastT, imp, view = 'table';

  function initial() {
    const s = sample(), profile = party(s.seller), d = Object.assign(copy(s), { id: HD.uid(), kind: 'dc', issued: false, serial: '', no: '', cqt: '', lookup: '', signDate: '' });
    return { kind: 'sale', profile, idx: { sale: 0, dc: 0, ds: 0 }, lists: { sale: [s], dc: [d], ds: [record({ kind: 'ds', buyer: party(profile) })] } };
  }
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  if (!S || !S.lists) S = initial();

  const list = () => S.lists[S.kind], cur = () => list()[S.idx[S.kind]];
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Trình duyệt không lưu được dữ liệu. Hãy xuất Excel để giữ lại.'); } };
  const get = (o, p) => p.split('.').reduce((a, k) => a == null ? a : a[k], o);
  const set = (o, p, v) => { const k = p.split('.'), l = k.pop(); k.reduce((a, x) => a[x], o)[l] = v; };
  const today = () => { const d = new Date(); return date(d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()); };

  function toast(msg, label, fn) {
    clearTimeout(toastT); const t = $('#toast');
    t.innerHTML = `<span>${esc(msg)}</span>${label ? `<button>${esc(label)}</button>` : ''}`; t.hidden = false;
    if (label) t.querySelector('button').onclick = () => { t.hidden = true; fn(); };
    toastT = setTimeout(() => { t.hidden = true; }, label ? 9000 : 4500);
  }
  function undoable(msg, fn) { const old = copy(S); fn(); save(); draw(); toast(msg, 'Hoàn tác', () => { S = old; save(); draw(); }); }

  /* ---------- Form ---------- */
  const NUMS = /^(vat|items\.\d+\.(qty|price|amount))$/, DATES = /^(date|signDate)$/;
  const show = p => { const v = get(cur(), p); return NUMS.test(p) ? fmt(v, 4) : v == null ? '' : v; };
  const F = (label, p, cls = '', o = {}) => `<label class="f ${cls}"><span>${label}</span>${o.area
    ? `<textarea data-f="${p}" rows="2">${esc(show(p))}</textarea>`
    : `<input data-f="${p}" value="${esc(show(p))}" ${NUMS.test(p) ? 'class="n" inputmode="decimal"' : ''} ${o.ph ? `placeholder="${esc(o.ph)}"` : ''} ${o.list ? `list="${o.list}"` : ''} autocomplete="off">`}</label>`;

  function logoRow(r) {
    const b = HD.brandOf(r.seller, S.config.brands), u = b && HD.logoUrl(b.logo);
    return `<div class="lgrow">${u ? `<div class="logo th"><img class="lg" src="${esc(u)}" alt="Logo bên bán" referrerpolicy="no-referrer"></div>` : ''}<button class="lnk" data-act="logo">${u ? 'Đổi logo' : 'Thêm logo cho đơn vị này'}</button></div>`;
  }
  function partySec(k, title, own) {
    return `<section class="sec"><h2>${title}${own ? '<button class="lnk" data-act="profile">Lưu làm thông tin công ty</button>' : ''}</h2>${k === 'seller' ? logoRow(cur()) : ''}<div class="g">
      ${k === 'buyer' ? F('Người mua hàng', 'buyer.person') : ''}${F('Tên đơn vị', k + '.name', '', { area: 1 })}${F('Mã số thuế', k + '.tax', 's3')}${k === 'seller' ? F('Điện thoại', 'seller.tel', 's3') : F('Số tài khoản', 'buyer.acc', 's3')}${F('Địa chỉ', k + '.addr', '', { area: 1 })}${k === 'seller' ? F('Số tài khoản', 'seller.acc') : ''}</div></section>`;
  }

  function drawForm() {
    const r = cur(), sale = r.kind === 'sale';
    const inv = `<section class="sec"><h2>Hóa đơn</h2><div class="g">${sale ? F('Ký hiệu', 'serial', 's2', { ph: '1C26TUD' }) + F('Số', 'no', 's2') : ''}${F('Ngày hóa đơn', 'date', sale ? 's2' : 's3', { ph: 'ngày/tháng/năm' })}${F('Hình thức thanh toán', 'pay', 's3', { list: 'pays' })}
      <label class="f s3"><span>Thuế suất GTGT</span><select data-f="rate">${RATES[r.rate] ? '' : '<option value="">Chọn thuế suất</option>'}${['10', '8', '5', '0', 'KCT', 'KKKNT'].map(k => `<option value="${k}" ${k === r.rate ? 'selected' : ''}>${RATES[k]}</option>`).join('')}</select></label></div></section>`;
    const items = `<section class="sec"><h2>Hàng hóa, dịch vụ</h2>${r.items.map((it, i) => `<div class="itm"><div class="hd2"><span>Dòng ${i + 1}</span>${r.items.length > 1 ? `<button class="lnk" data-act="delitem" data-i="${i}">Xóa dòng</button>` : ''}</div><div class="g">
      ${F('Tên hàng hóa, dịch vụ', `items.${i}.name`, '', { area: 1 })}${F('Đơn vị tính', `items.${i}.unit`, 's3')}${F('Số lượng', `items.${i}.qty`, 's3')}${F('Đơn giá', `items.${i}.price`, 's3')}${F('Thành tiền', `items.${i}.amount`, 's3')}</div></div>`).join('')}
      <button class="btn" data-act="additem">Thêm dòng</button><dl class="tot" id="tot"></dl>
      <div class="g" style="margin-top:12px">${F('Sửa tiền thuế GTGT (để trống thì tự tính)', 'vat')}</div></section>`;
    const tail = sale
      ? `<section class="sec"><h2>Kết quả phát hành</h2><p>Lấy theo hóa đơn gốc. Dấu ký hiện khi hóa đơn ở trạng thái đã xuất, có mã cơ quan thuế và ngày ký.</p><div class="g">${F('Mã của cơ quan thuế', 'cqt')}${F('Mã tra cứu', 'lookup', 's3')}${F('Ngày ký', 'signDate', 's3', { ph: 'ngày/tháng/năm' })}</div></section>`
      : `<section class="sec"><h2>Yêu cầu xuất hóa đơn</h2><div class="g">${F('Email nhận hóa đơn', 'email')}${F('Yêu cầu khi xuất', 'note', '', { area: 1 })}</div></section>`;
    const seller = partySec('seller', r.kind === 'ds' ? 'Bên bán (nhà cung cấp)' : 'Bên bán', r.kind !== 'ds'), buyer = partySec('buyer', r.kind === 'ds' ? 'Bên mua (công ty mình)' : 'Bên mua', r.kind === 'ds');
    $('#form').innerHTML = `<div id="check"></div>${inv}${r.kind === 'ds' ? seller + buyer : buyer}${items}${r.kind === 'ds' ? '' : seller}${tail}`;
  }

  function refresh() { // không dựng lại form để giữ con trỏ
    const r = cur(), t = totals(r), er = validate(r);
    $('#tot').innerHTML = `<dt>Cộng tiền hàng</dt><dd>${fmt(t.sub)}</dd><dt>Tiền thuế GTGT</dt><dd>${fmt(t.vat)}</dd><dt class="t">Tổng cộng tiền thanh toán</dt><dd class="t">${fmt(t.total)}</dd>`;
    r.items.forEach((it, i) => {
      const e = $(`[data-f="items.${i}.amount"]`), auto = it.qty != null && it.price != null;
      e.readOnly = auto; if (auto || document.activeElement !== e) e.value = fmt(amount(it), 4);
    });
    $('[data-f=vat]').placeholder = fmt(t.auto);
    const open = $('#check details') && $('#check details').open;
    $('#check').innerHTML = er.length
      ? `<details class="chkbox" ${open ? 'open' : ''}><summary>Cần sửa ${er.length} mục</summary><ul>${er.map(e => `<li><button class="lnk" data-focus="${e[0]}">${esc(e[1])}</button></li>`).join('')}</ul></details>`
      : '<div class="chkbox ok">Đủ nội dung bắt buộc</div>';
    const bad = new Map(er);
    document.querySelectorAll('#form [data-f]').forEach(e => { const m = e.value && bad.get(e.dataset.f); e.setAttribute('aria-invalid', !!m); e.title = m || ''; });
    drawNav();
  }

  const who = r => (r.kind === 'ds' ? r.seller.name : r.buyer.name || r.buyer.person) || (r.kind === 'ds' ? 'Chưa có nhà cung cấp' : 'Chưa có khách hàng');
  function drawNav() {
    const L = list(), i = S.idx[S.kind], r = cur();
    $('#prev').disabled = i === 0; $('#next').disabled = i >= L.length - 1;
    $('#cur').innerHTML = `<b>${esc(who(r))}</b><span>${KINDS[S.kind]}, ${i + 1}/${L.length}${r.no ? ', số ' + esc(r.no) : ''}</span>`;
  }

  function drawPages() { $('#pages').innerHTML = render(cur()).join(''); fit(); }
  function fit() { const w = $('#view').clientWidth - (innerWidth <= 900 ? 24 : 40); if (w > 0) $('#pages').style.zoom = Math.min(1.15, w / 794); }
  function draw() {
    S.idx[S.kind] = Math.max(0, Math.min(S.idx[S.kind], list().length - 1));
    if (!list().length) view = 'table';
    document.body.dataset.view = view;
    document.body.style.setProperty('--kd', S.kind === 'sale' ? '#c8952c' : HD.look({ kind: S.kind, seller: S.profile, buyer: S.profile }).p.deep);
    document.querySelectorAll('.kinds button').forEach(b => b.setAttribute('aria-selected', b.dataset.k === S.kind));
    if (view === 'table') return M.draw();
    const r = cur();
    $('#convert').textContent = S.kind === 'dc' ? 'Chuyển sang phát hành' : 'Tạo bản nháp gửi khách'; $('#convert').hidden = S.kind === 'ds' || M.converted(r);
    $('#issue').hidden = S.kind !== 'sale'; $('#issue').textContent = r.issued ? 'Đưa về chưa xuất' : 'Ghi nhận đã xuất';
    drawForm(); refresh();
    drawPages();
  }
  function edit(r, field) { S.kind = r.kind; view = 'edit'; go(list().indexOf(r)); if (field) focusField(field); }
  function go(i) { S.idx[S.kind] = i; save(); draw(); $('#form').scrollTop = 0; $('#view').scrollTop = 0; }

  function focusField(p) {
    document.body.dataset.tab = 'form'; tabs();
    const e = document.querySelector(`#form [data-f="${p}"]`); if (!e) return;
    const s = $('#form'); s.scrollTop += e.getBoundingClientRect().top - s.getBoundingClientRect().top - 120;
    e.focus({ preventScroll: true });
  }

  /* ---------- Thao tác ---------- */
  $('#form').addEventListener('input', e => {
    const p = e.target.dataset.f; if (!p || e.target.readOnly) return;
    let v = e.target.value; if (NUMS.test(p)) v = num(v);
    set(cur(), p, v); clearTimeout(tick); tick = setTimeout(() => { save(); refresh(); drawPages(); }, 140);
  });
  $('#form').addEventListener('change', e => {
    const p = e.target.dataset.f; if (!p || e.target.readOnly) return;
    let v = e.target.value;
    if (NUMS.test(p)) { v = num(v); e.target.value = fmt(v, 4); }
    else { v = v.trim(); if (DATES.test(p)) v = date(v); if (p === 'serial' || p === 'cqt') v = v.toUpperCase(); if (p.endsWith('.tax')) v = v.replace(/\s/g, ''); e.target.value = v; }
    set(cur(), p, v); clearTimeout(tick); save(); refresh(); drawPages();
  });
  $('#form').addEventListener('click', e => {
    const f = e.target.closest('[data-focus]'); if (f) return focusField(f.dataset.focus);
    const b = e.target.closest('[data-act]'); if (!b) return;
    const r = cur(), a = b.dataset.act;
    if (a === 'logo') return C.open(r.kind, r.seller);
    if (a === 'additem') { r.items.push(item()); save(); draw(); focusField(`items.${r.items.length - 1}.name`); }
    if (a === 'delitem') { const t = $('#form').scrollTop; undoable('Đã xóa dòng hàng', () => r.items.splice(+b.dataset.i, 1)); $('#form').scrollTop = t; }
    if (a === 'profile') { S.profile = party(Object.assign({}, r[r.kind === 'ds' ? 'buyer' : 'seller'], { person: '' })); save(); toast('Đã lưu. Hóa đơn tạo mới sẽ dùng thông tin này.'); }
  });
  $('#pages').addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) g.dataset.go === 'logo' ? C.open(cur().kind, cur().seller) : focusField(g.dataset.go); });
  $('#prev').onclick = () => go(S.idx[S.kind] - 1);
  $('#next').onclick = () => go(S.idx[S.kind] + 1);
  $('.kinds').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { S.kind = b.dataset.k; view = 'table'; save(); draw(); } };

  $('#new').onclick = () => {
    const k = S.kind, o = { kind: k, date: k === 'sale' ? today() : '', issued: false, serial: k === 'sale' && list().length ? list()[list().length - 1].serial : '' };
    o[k === 'ds' ? 'buyer' : 'seller'] = party(S.profile);
    const r = record(o); list().push(r); edit(r, k === 'ds' ? 'seller.name' : 'buyer.name');
  };
  $('#del').onclick = () => { view = 'table'; undoable('Đã xóa', () => list().splice(S.idx[S.kind], 1)); };
  $('#back').onclick = () => {
    if (document.activeElement) document.activeElement.blur();
    clearTimeout(tick); save(); view = 'table'; draw();
  };
  $('#issue').onclick = () => M.issue(cur());
  function convert(o) {
    const to = o.kind === 'dc' ? 'sale' : 'dc', L = S.lists.sale, r = M.strip(copy(o));
    Object.assign(r, { kind: to, serial: to === 'sale' && L.length ? L[L.length - 1].serial : '' });
    if (to === 'sale') { r.from = o.id; if (!r.date) r.date = today(); }
    S.lists[to].push(r); edit(r);
    toast(to === 'sale' ? 'Đã chuyển sang phát hành. Khi có số và mã cơ quan thuế, bấm Ghi nhận đã xuất.' : 'Đã tạo bản nháp gửi khách hàng.');
  }
  $('#convert').onclick = () => convert(cur());

  function print(rs) {
    const p = $('#print'), old = document.title, r = rs[0];
    p.innerHTML = rs.map(x => render(x).join('')).join('');
    document.title = rs.length > 1 ? KINDS[S.kind] + ' ' + rs.length + ' hoa don' : r.kind === 'sale' ? [r.serial, r.no, r.lookup].filter(Boolean).join('-') || 'Hoa don' : 'Nhap hoa don ' + who(r);
    Promise.all([...p.querySelectorAll('img')].map(i => i.decode().catch(() => {}))).then(() => { window.print(); document.title = old; });
  }
  function askPrint(rs) {
    const n = rs.filter(r => validate(r).length).length;
    if (!n) return print(rs);
    toast(rs.length > 1 ? `Còn ${n} hóa đơn cần sửa` : `Hóa đơn còn ${validate(rs[0]).length} mục cần sửa`, 'Vẫn in', () => print(rs));
  }
  $('#printone').onclick = () => askPrint([cur()]);

  /* ---------- Excel ---------- */
  const guard = fn => { if (!window.XLSX) return toast('Chưa tải được bộ đọc Excel. Hãy tải lại trang.'); Promise.resolve().then(fn).catch(e => toast('Không tạo được file: ' + e.message)); };
  $('#tpl').onclick = () => guard(() => xl.template(S.kind));
  const excelList = rs => guard(() => xl.save(rs, KINDS[S.kind].normalize('NFD').replace(/[\u0300-\u036f]/g, '') + '.xlsx', M.columns));
  const plainName = s => s.replace(/đ/g, 'd').replace(/Đ/g, 'D').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w .-]+/g, ' ').replace(/\s+/g, ' ').trim();
  function excelSheet(rs) { // tờ hóa đơn A4 có kẻ khung
    const r = rs[0], base = r.kind === 'sale' ? 'Hoa don' : 'Hoa don nhap';
    guard(async () => {
      const miss = await xl.invoice(rs, (rs.length > 1 ? base + ' - ' + rs.length + ' ban' : base + ' - ' + plainName(r.no ? r.serial + ' ' + r.no : who(r)).slice(0, 70)) + '.xlsx', who);
      toast(miss ? 'Đã xuất Excel nhưng thiếu logo, vì trang chứa ảnh không cho tải về. Hãy dùng Chọn ảnh từ máy trong Cấu hình hóa đơn.' : 'Đã xuất Excel dạng hóa đơn, khổ A4.');
    });
  }
  let picked = [];
  function excel(rs) { // hỏi kiểu file
    if (!rs.length) return toast('Không có hóa đơn nào để xuất Excel.');
    imp = null; picked = rs;
    $('#dlg').innerHTML = `<div class="dh"><h2>Xuất Excel ${rs.length} ${S.kind === 'sale' ? 'hóa đơn' : 'bản nháp'}</h2></div><div class="db fmts">
      <button data-fmt="sheet"><b>Dạng hóa đơn, khổ A4</b><span>Kẻ khung như mẫu, in vừa trang, dễ copy từng ô. Dùng để gửi khách hàng, nhà cung cấp.${rs.length > 1 ? ' Mỗi hóa đơn một trang tính.' : ''}</span></button>
      <button data-fmt="list"><b>Dạng danh sách</b><span>Mỗi mặt hàng một dòng. Dùng để theo dõi, sửa rồi nhập lại vào phần mềm.</span></button></div>
      <div class="df"><button class="btn" id="cancel">Hủy</button></div>`;
    $('#dlg').showModal();
  }
  $('#xls').onclick = () => excelSheet([cur()]);
  $('#exp').onclick = () => excel(M.rows());
  function drawGuide() {
    const ds = S.kind === 'ds', who = ds ? 'Nhà cung cấp' : 'Khách hàng', g = xl.guide(S.kind);
    $('#dlg').innerHTML = `<div class="dh"><h2>Nhập hóa đơn từ Excel</h2><p>Hóa đơn sẽ vào danh sách ${KINDS[S.kind].toLowerCase()}</p></div><div class="db"><ol class="steps">
      <li><i class="stp">1</i><div><b>Tải file mẫu</b><p>File có sẵn ô chọn thuế suất, trang ví dụ và trang hướng dẫn. Đã có file riêng thì bỏ qua bước này.</p></div><button class="btn" data-tpl>Tải file Excel mẫu</button></li>
      <li><i class="stp">2</i><div><b>Điền mỗi mặt hàng một dòng</b><p>Các dòng cùng Mã nhóm thành một hóa đơn. Trong ví dụ này là hai hóa đơn.</p>
        <table class="mini"><thead><tr><th>Mã nhóm</th><th>${who}</th><th>Tên hàng hóa, dịch vụ</th><th class="n">Số lượng</th><th class="n">Đơn giá</th></tr></thead><tbody><tr class="a"><td>1</td><td>Công ty A</td><td>Nạo vét cống</td><td class="n">2</td><td class="n">1.500.000</td></tr><tr class="a"><td>1</td><td></td><td>Vận chuyển bùn thải</td><td class="n">5</td><td class="n">850.000</td></tr><tr><td>2</td><td>Công ty B</td><td>Sửa chữa hố ga</td><td class="n">1</td><td class="n">4.200.000</td></tr></tbody></table>
        <details><summary>Cách điền từng cột</summary><table class="pv"><thead><tr><th>Cột</th><th>Bắt buộc</th><th>Cách điền</th></tr></thead><tbody>${g.map(c => `<tr><td>${esc(c[0])}</td><td class="bad">${c[1] ? 'Có' : ''}</td><td>${esc(c[2])}</td></tr>`).join('')}</tbody></table></details></div></li>
      <li><i class="stp">3</i><div><b>Chọn file đã điền</b><p>Bạn được xem trước và sửa cột trước khi nhập.</p><button class="dz" data-pick><b>Chọn file Excel</b><span>hoặc kéo thả file vào đây (.xlsx, .xls, .csv)</span></button></div></li></ol></div>
      <div class="df"><button class="btn" id="cancel">Đóng</button></div>`;
  }
  $('#imp').onclick = () => { imp = null; drawGuide(); $('#dlg').showModal(); };
  $('#file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) openFile(f); };
  async function openFile(f) {
    if (!/\.(xlsx|xls|xlsm|csv)$/i.test(f.name)) return toast('Chỉ nhận file .xlsx, .xls hoặc .csv');
    if (!window.XLSX) return toast('Chưa tải được bộ đọc Excel. Hãy tải lại trang.');
    try { imp = await xl.open(f, S.kind); } catch (e) { return toast('Không đọc được file này. Hãy mở bằng Excel và lưu lại dạng .xlsx.'); }
    imp.mode = 'add'; drawImport(); if (!$('#dlg').open) $('#dlg').showModal();
  }
  function drawImport() {
    const sh = imp.sheets[imp.cur], res = imp.res = xl.build(sh, S.kind, S.profile), rs = res.records, top = $('#dlg .db') ? $('#dlg .db').scrollTop : 0;
    const mapOpen = $('#maps') ? $('#maps').open : sh.score < 4, head = Array.from(sh.rows[sh.at] || []);
    const badN = rs.filter(r => validate(r).length).length, isN = rs.map(M.fix).filter(r => r.issued).length, sale = S.kind === 'sale', canLines = view === 'edit';
    const known = rs.filter(r => r.issued && list().some(x => x.issued && M.same(x, r))).length;
    const opt = (v, t) => `<label><input type="radio" name="mode" value="${v}" ${imp.mode === v ? 'checked' : ''}>${t}</label>`;
    $('#dlg').innerHTML = `<div class="dh"><h2>Kiểm tra trước khi nhập</h2><p>${esc(imp.file)} <button class="lnk" data-back>Chọn file khác</button></p></div><div class="db">
      ${imp.sheets.length > 1 ? `<label class="f" style="margin-bottom:14px"><span>Trang tính</span><select id="sheet">${imp.sheets.map((s, i) => `<option value="${i}" ${i === imp.cur ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>` : ''}
      <h3>${rs.length ? `Đọc được ${rs.length} hóa đơn, ${res.lines} dòng hàng${badN ? `. ${badN} hóa đơn còn mục cần sửa sau khi nhập` : ''}` : 'Chưa đọc được hóa đơn nào. Hãy kiểm tra trang tính đã có dữ liệu, hoặc chọn lại cột ở phần Ghép cột.'}</h3>
      ${rs.length ? `<table class="pv"><thead><tr><th>${S.kind === 'ds' ? 'Nhà cung cấp' : 'Khách hàng'}</th><th>Dòng hàng đầu tiên</th><th class="n">Số dòng</th><th class="n">Tổng thanh toán</th><th>Kiểm tra</th></tr></thead><tbody>${rs.slice(0, 6).map(r => `<tr><td>${esc(who(r))}</td><td>${esc(r.items[0].name)}</td><td class="n">${r.items.length}</td><td class="n">${fmt(totals(r).total)}</td><td>${(n => n ? `<span class="tag wait">Cần sửa ${n} mục</span>` : '<span class="tag ok">Đủ nội dung</span>')(validate(r).length)}</td></tr>`).join('')}</tbody></table>${rs.length > 6 ? `<p class="empty" style="padding:8px">Còn ${rs.length - 6} hóa đơn nữa.</p>` : ''}` : ''}
      ${res.warn.length ? `<h3>Cần xem lại</h3><ul class="warns">${res.warn.slice(0, 60).map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}
      ${isN ? `<p>${isN} hóa đơn có đủ số, mã cơ quan thuế và ngày ký nên sẽ được ghi nhận là đã xuất.${known ? ` ${known} hóa đơn trong đó đã có trong danh sách và sẽ được bỏ qua.` : ''}</p>` : ''}
      <h3>Cách nhập</h3><div class="modes">${opt('add', 'Thêm vào danh sách ' + KINDS[S.kind].toLowerCase())}${opt('replace', sale ? 'Thay các hóa đơn chưa xuất, giữ nguyên hóa đơn đã xuất' : 'Thay toàn bộ danh sách ' + KINDS[S.kind].toLowerCase())}${canLines ? opt('lines', 'Chỉ lấy dòng hàng, đưa vào hóa đơn đang mở') : ''}</div>
      <details id="maps" ${mapOpen ? 'open' : ''}><summary style="cursor:pointer;font-weight:600;margin:16px 0 8px">Ghép cột</summary><div class="maps">${xl.COLS.map(c => `<label class="f"><span>${c[1]}</span><select data-m="${c[0]}"><option value="">Không có</option>${head.map((h, i) => h == null || h === '' ? '' : `<option value="${i}" ${sh.map[c[0]] === i ? 'selected' : ''}>${esc(h)}</option>`).join('')}</select></label>`).join('')}</div></details></div>
      <div class="df"><button class="btn" id="cancel">Hủy</button><button class="btn pri" id="apply" ${rs.length ? '' : 'disabled'}>${imp.mode === 'lines' ? `Nhập ${res.lines} dòng hàng` : `Nhập ${rs.length} hóa đơn`}</button></div>`;
    $('#dlg .db').scrollTop = top;
  }
  $('#dlg').addEventListener('change', e => {
    if (!imp) return;
    const t = e.target, sh = imp.sheets[imp.cur];
    if (t.name === 'mode') imp.mode = t.value;
    if (t.id === 'sheet') imp.cur = +t.value;
    if (t.dataset.m) { if (t.value === '') delete sh.map[t.dataset.m]; else sh.map[t.dataset.m] = +t.value; }
    drawImport();
  });
  $('#dlg').addEventListener('click', e => {
    if (e.target.id === 'cancel') return $('#dlg').close();
    const fm = e.target.closest('[data-fmt]'); if (fm) { $('#dlg').close(); return fm.dataset.fmt === 'sheet' ? excelSheet(picked) : excelList(picked); }
    if (e.target.closest('[data-tpl]')) return $('#tpl').click();
    if (e.target.closest('[data-pick]')) return $('#file').click();
    if (e.target.closest('[data-back]')) { imp = null; return drawGuide(); }
    if (e.target.id !== 'apply') return;
    const rs = imp.res.records, m = imp.mode; $('#dlg').close();
    if (m === 'lines') return undoable(`Đã đưa ${imp.res.lines} dòng hàng vào hóa đơn`, () => {
      const r = cur(), keep = r.items.filter(i => i.name || amount(i) != null);
      r.items = keep.concat(...rs.map(x => x.items)); r.vat = null;
    });
    const fresh = rs.filter(r => !(r.issued && list().some(x => x.issued && M.same(x, r)))), skip = rs.length - fresh.length;
    view = 'table';
    undoable(`Đã nhập ${fresh.length} hóa đơn${skip ? `, bỏ qua ${skip} hóa đơn đã có` : ''}`, () => {
      S.lists[S.kind] = (m === 'replace' ? list().filter(r => r.issued) : list()).concat(fresh);
    });
  });
  let depth = 0; const hasFile = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  addEventListener('dragenter', e => { if (hasFile(e)) { depth++; $('#drop').hidden = $('#dlg').open; $('#dlg').classList.add('over'); } });
  addEventListener('dragleave', e => { if (hasFile(e) && --depth <= 0) { depth = 0; $('#drop').hidden = true; $('#dlg').classList.remove('over'); } });
  addEventListener('dragover', e => { if (hasFile(e)) e.preventDefault(); });
  addEventListener('drop', e => { if (!hasFile(e)) return; e.preventDefault(); depth = 0; $('#drop').hidden = true; $('#dlg').classList.remove('over'); if (e.dataTransfer.files[0]) openFile(e.dataTransfer.files[0]); });

  function tabs() { document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === document.body.dataset.tab)); fit(); }
  $('.tabs').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { document.body.dataset.tab = b.dataset.t; tabs(); } };
  addEventListener('resize', fit);
  C = HD.configure({ state: () => S, copy, undoable });
  S.config = C.fill(S.config);
  $('#conf').onclick = () => C.open(S.kind);
  const M = HD.manage({ state: () => S, copy, today, toast, undoable, who, edit, convert, print: askPrint, excel, excelSheet });
  Object.values(S.lists).forEach(l => l.forEach(M.fix));
  draw(); tabs();
})();
