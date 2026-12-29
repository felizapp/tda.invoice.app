/* Dựng tờ hóa đơn và tự ngắt trang A4 */
(function () {
  const { esc, fmt, amount, totals, words, RATES, validDate } = HD;
  const LIMIT = 982, MIN_ROWS = 7;

  const val = (v, go) => `<b data-go="${go}">${esc(v) || '&nbsp;'}</b>`;
  const row = (vi, en, v, go) => `<div class="r"><span>${vi} <i>(${en}):</i></span>${val(v, go)}</div>`;

  function dateLine(r) {
    const p = validDate(r.date) ? r.date.split('/') : ['......', '......', '..........'];
    return `<div class="dt" data-go="date">Ngày <i>(day)</i> <b>${p[0]}</b>&nbsp; tháng <i>(month)</i> <b>${p[1]}</b>&nbsp; năm <i>(year)</i> <b>${p[2]}</b></div>`;
  }

  const logoBox = (r, u) => `<div class="logo" data-go="logo">${u ? `<img class="lg" src="${esc(u)}" alt="Logo" referrerpolicy="no-referrer">` : ''}</div>`;
  const sellerRows = r => row('Đơn vị bán', 'Seller', r.seller.name, 'seller.name') + row('MST', 'Tax Code', r.seller.tax, 'seller.tax') + row('Địa chỉ', 'Address', r.seller.addr, 'seller.addr') + row('Điện thoại', 'Tel.', r.seller.tel, 'seller.tel') + row('STK', 'Account No.', r.seller.acc, 'seller.acc');
  const buyerRows = r => row('Người mua', 'Buyer', r.buyer.person, 'buyer.person') + row('Đơn vị', 'Co. name', r.buyer.name, 'buyer.name') + row('MST', 'Tax Code', r.buyer.tax, 'buyer.tax') + row('Địa chỉ', 'Address', r.buyer.addr, 'buyer.addr') + row('HTTT', 'Pay. method', r.pay, 'pay') + row('STK', 'Account No.', r.buyer.acc, 'buyer.acc');
  const LEGAL = 'Bản nháp để đối chiếu nội dung, không có giá trị pháp lý và không dùng để kê khai thuế';
  const NONE = '<span class="none">chưa cấp</span>';

  /* Nháp nhà cung cấp: cùng tiêu đề và vị trí logo với mẫu phát hành; khác ở nền đậm và bên mua đứng trước */
  function headSupplier(r, pg, n, u) {
    return `<div class="hd">${logoBox(r, u)}<div class="tt"><h1>HÓA ĐƠN GIÁ TRỊ GIA TĂNG</h1><div class="en">(VAT INVOICE)</div>${dateLine(r)}</div>
      <div class="no"><div>Mẫu số - Ký hiệu <i>(Serial No.):</i> <b>${NONE}</b></div><div>Số <i>(Invoice No.):</i> <b>${NONE}</b></div>${n > 1 ? `<div>Trang <i>(Page)</i> <b>${pg}/${n}</b></div>` : ''}</div></div>
      <div class="cqt">${LEGAL}</div>
      <div class="ph">Bên mua: đề nghị nhà cung cấp ghi đúng các thông tin này</div><div class="pt">${buyerRows(r)}</div>
      <div class="ph">Bên bán: nhà cung cấp</div><div class="pt">${sellerRows(r)}</div>`;
  }

  function head(r, pg, n) {
    const u = HD.look(r).logo;
    if (r.kind === 'ds') return headSupplier(r, pg, n, u);
    const sale = r.kind === 'sale', none = NONE;
    const pages = n > 1 ? `<div>Trang <i>(Page)</i> <b>${pg}/${n}</b></div>` : '';
    const top = `<div class="hd">${logoBox(r, u)}
      <div class="tt"><h1>HÓA ĐƠN GIÁ TRỊ GIA TĂNG</h1><div class="en">(VAT INVOICE)</div>${dateLine(r)}</div>
      <div class="no"><div data-go="serial">Mẫu số - Ký hiệu <i>(Serial No.):</i> <b>${sale && r.serial ? esc(r.serial) : none}</b></div>
      <div data-go="no">Số <i>(Invoice No.):</i> <b>${sale && r.no ? esc(r.no) : none}</b></div>${pages}</div></div>`;
    const cqt = sale
      ? `<div class="cqt" data-go="cqt">Mã của Cơ quan thuế: <b>${r.cqt ? esc(r.cqt) : `<span class="none">${r.serial[1] === 'K' ? 'không áp dụng, hóa đơn không có mã' : 'chưa có, hóa đơn chưa phát hành'}</span>`}</b></div>`
      : '<div class="cqt">Mã của Cơ quan thuế: <b><span class="none">bản nháp, chưa phát hành</span></b></div>';
    const f = r.ref, d = f && validDate(f.date) ? f.date.split('/') : ['...', '...', '...'];
    const ref = sale && f ? `<div class="cqt"><b>${f.type === 'replace' ? 'Thay thế' : 'Điều chỉnh'} cho hóa đơn Mẫu số ${esc(f.serial.slice(0, 1))} ký hiệu ${esc(f.serial.slice(1))} số ${esc(f.no)} ngày ${d[0]} tháng ${d[1]} năm ${d[2]}</b></div>` : '';
    return top + cqt + ref +
      `<div class="pt">${sellerRows(r)}</div><div class="pt">${buyerRows(r)}</div>`;
  }

  const cols = '<colgroup><col style="width:43px"><col style="width:279px"><col style="width:79px"><col style="width:79px"><col style="width:115px"><col></colgroup>';
  const thead = `<thead><tr><th>STT<i>(No.)</i></th><th>Tên hàng hóa, dịch vụ<i>(Description)</i></th><th>ĐVT<i>(Unit)</i></th><th>SL<i>(Quantity)</i></th><th>Đơn giá<i>(Unit Price)</i></th><th>Thành tiền<i>(Amount)</i></th></tr>
    <tr class="ix"><td>1</td><td>2</td><td>3</td><td>4</td><td>5</td><td>6 = 4 x 5</td></tr></thead>`;
  const line = (it, i) => `<tr class="li"><td class="c">${i + 1}</td><td class="d" data-go="items.${i}.name">${esc(it.name)}</td><td class="c" data-go="items.${i}.unit">${esc(it.unit)}</td><td class="n" data-go="items.${i}.qty">${fmt(it.qty, 4)}</td><td class="n" data-go="items.${i}.price">${fmt(it.price, 4)}</td><td class="n" data-go="items.${i}.amount">${fmt(amount(it))}</td></tr>`;
  const blank = '<tr><td></td><td></td><td></td><td></td><td></td><td></td></tr>';

  function foot(r) {
    const t = totals(r);
    let h = `<table class="sum"><colgroup><col style="width:322px"><col style="width:273px"><col></colgroup>
      <tr><td colspan="2">Cộng tiền hàng &nbsp;<i>(Sub total):</i></td><td>${fmt(t.sub)}</td></tr>
      <tr><td class="rate" data-go="rate">Thuế suất GTGT <i>(Tax rate):</i>&nbsp; <b>${RATES[r.rate] || esc(r.rate)}</b></td><td>Cộng tiền thuế GTGT <i>(VAT amount):</i></td><td data-go="vat">${fmt(t.vat)}</td></tr>
      <tr><td colspan="2">Tổng cộng tiền thanh toán <i>(Total payment):</i></td><td>${fmt(t.total)}</td></tr></table>
      <div class="words">Số tiền viết bằng chữ <i>(Amount in words):</i> <b>${words(t.total)}</b></div>`;
    if (r.kind !== 'sale' && (r.email || r.note)) h += `<div class="req">${r.email ? `<div class="r"><span>Email nhận hóa đơn:</span>${val(r.email, 'email')}</div>` : ''}${r.note ? `<div class="r"><span>Yêu cầu khi xuất:</span>${val(r.note, 'note')}</div>` : ''}</div>`;
    return h;
  }

  function sign(r) {
    if (r.kind === 'ds') return `<div class="sig"><div><h2>Bên mua đề nghị</h2><i>(Ký, ghi rõ họ tên)</i></div><div><h2>Nhà cung cấp xác nhận</h2><i>(Ký, ghi rõ họ tên)</i></div></div>`;
    const ok = r.kind === 'sale' && r.issued && (r.cqt || r.serial[1] === 'K') && validDate(r.signDate);
    return `<div class="sig"><div><h2>Người mua hàng <i>(Buyer)</i></h2></div><div><h2>Người bán hàng <i>(Seller)</i></h2>${ok
      ? `<div class="stamp" data-go="signDate"><svg viewBox="0 0 112 90" aria-hidden="true"><path d="M8 50 L42 80 L100 10" fill="none" stroke="#8bda81" stroke-width="22"/></svg><b>Đã được ký điện tử bởi</b><i>(Signed digitally by)</i><b>${esc(r.seller.name)}</b>Ngày ký: ${esc(r.signDate)}</div>`
      : `<div class="unsigned" data-go="signDate">${r.kind === 'dc' ? 'Bản nháp, chưa ký điện tử' : 'Chưa ký điện tử'}</div>`}</div></div>`;
  }

  const CHK = '(Cần kiểm tra đối chiếu khi lập, giao, nhận hóa đơn)';
  const footer = r => r.kind === 'ds' ? '' : r.kind === 'dc' ? `<div class="chk">${CHK}</div><div class="ft"><b>${LEGAL}</b></div>` : `<div class="chk two">Bản mẫu để nhận biết, không gửi cơ quan thuế, không thay cho hóa đơn điện tử gốc<br>${CHK}</div>
    <div class="ft"><b>Giải pháp Hóa đơn Điện tử</b> được cung cấp bởi <b>Công ty Cổ phần Bkav</b> - MST 0101360697 - ĐT 1900 545414 - <b>http://ehoadon.vn</b><br>Hóa đơn Điện tử (HĐĐT) được tra cứu trực tuyến tại <b>http://tracuu.ehoadon.vn.</b>${r.lookup ? ` Mã tra cứu HĐĐT này: <b>${esc(r.lookup)}</b>` : ''}</div>`;

  function page(r, rows, pg, n, pad) {
    const last = pg === n, k = HD.look(r), p = k.p, sale = r.kind === 'sale', art = r.kind !== 'ds';
    return `<article class="inv ${sale ? 'sale' : 'draft ' + r.kind} ${art ? 'art' : ''}" style="--ink:${p.ink};--line:${p.line};--head:${p.head};--sub:${p.sub};--deep:${p.deep}">${sale ? '' : '<div class="wm">NHÁP</div>'}<div class="box">${head(r, pg, n)}
      <table class="it">${cols}${thead}<tbody>${rows.join('')}${blank.repeat(pad)}</tbody></table>${last ? foot(r) : '<div class="cont">Còn tiếp trang sau</div>'}</div>
      ${last ? sign(r) : ''}${footer(r)}</article>`;
  }

  function measureHost() {
    let m = document.getElementById('measure');
    if (!m) { m = document.createElement('div'); m.id = 'measure'; m.setAttribute('aria-hidden', 'true'); document.body.appendChild(m); }
    return m;
  }

  function render(r) {
    const rows = r.items.map(line), m = measureHost();
    m.innerHTML = page(r, rows, 1, 1, 0);
    const box = m.querySelector('.box').offsetHeight, sig = m.querySelector('.sig').offsetHeight;
    const hs = [...m.querySelectorAll('.li')].map(e => e.offsetHeight), all = hs.reduce((a, b) => a + b, 0);
    const free = LIMIT - box - sig;
    if (free >= 0) {
      const pad = Math.max(0, Math.min(MIN_ROWS - rows.length, Math.floor(free / 24.5)));
      m.innerHTML = '';
      return [page(r, rows, 1, 1, pad)];
    }
    const tail = ['.sum', '.words', '.req'].reduce((s, q) => { const e = m.querySelector(q); return s + (e ? e.offsetHeight : 0); }, 0);
    const base = box - all - tail + 22; // 22: dòng "Trang x/n"
    const capMid = LIMIT - base - 28, capEnd = LIMIT - base - tail - sig;
    m.innerHTML = '';
    const pages = []; let cur = [], h = 0;
    rows.forEach((x, i) => {
      if (cur.length && h + hs[i] > capMid) { pages.push(cur); cur = []; h = 0; }
      cur.push(i); h += hs[i];
    });
    if (h > capEnd && cur.length) { // chừa chỗ cho phần cộng tiền và chữ ký
      const mv = []; let k = 0;
      while (cur.length > 1 && (!mv.length || k + hs[cur[cur.length - 1]] <= Math.min(capEnd, all / 4))) { const i = cur.pop(); mv.unshift(i); k += hs[i]; }
      if (mv.length) { pages.push(cur); cur = mv; }
    }
    pages.push(cur);
    return pages.map((ix, p) => page(r, ix.map(i => rows[i]), p + 1, pages.length, 0));
  }

  HD.render = render;
})();
