/* Xuất Excel dạng tờ hóa đơn: khổ A4 dọc, kẻ khung như mẫu, mỗi hóa đơn một trang tính.
   Mọi ô là giá trị thường (không công thức) để copy sang nơi khác không bị lỗi. */
(function () {
  const { amount, totals, words, RATES, validDate } = HD, xl = HD.xl;
  const PX = [43, 89, 190, 79, 79, 115, 121], PAGE = 748; // bề rộng cột theo tờ mẫu; chiều cao in được, tính bằng pt
  const LEGAL = 'Bản nháp để đối chiếu nội dung, không có giá trị pháp lý và không dùng để kê khai thuế';
  const span = (a, b) => PX.slice(a - 1, b).reduce((x, y) => x + y, 0);
  const pen = document.createElement('canvas').getContext('2d');
  function lines(text, px, pt, bold) { // ô gộp không tự giãn dòng nên phải tính trước
    pen.font = (bold ? 'bold ' : '') + pt * 4 / 3 + 'px Arial, "Liberation Sans", sans-serif';
    const max = (px - 10) / 1.06; let n = 0;
    String(text == null ? '' : text).split('\n').forEach(p => {
      let w = 0; n++;
      p.split(/(?<=\s)/).forEach(t => { const k = pen.measureText(t).width; if (w && w + pen.measureText(t.trimEnd()).width > max) { n++; w = 0; } w += k; while (w > max) { n++; w -= max; } });
    });
    return n;
  }
  const high = (n, min) => Math.max(min || 18, n * 13.5 + 5);

  async function picture(url) { // đưa mọi loại ảnh về PNG; web không cho phép đọc ảnh thì trả về null
    if (!url) return null;
    try {
      const im = new Image(); im.crossOrigin = 'anonymous'; im.src = url;
      await Promise.race([im.decode(), new Promise((_, no) => setTimeout(() => no(new Error('chậm')), 8000))]);
      const w = im.naturalWidth || 300, h = im.naturalHeight || 200, z = Math.min(1, 600 / Math.max(w, h)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * z)); c.height = Math.max(1, Math.round(h * z)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      return { data: c.toDataURL('image/png'), w: c.width, h: c.height };
    } catch (e) { return null; }
  }

  function draw(wb, name, r, pic) {
    const p = HD.look(r).p, sale = r.kind === 'sale', ds = r.kind === 'ds', t = totals(r), C = h => ({ argb: 'FF' + h.replace('#', '').toUpperCase() });
    const ink = C(p.ink), thin = { style: 'thin', color: C(p.line) }, WHITE = { argb: 'FFFFFFFF' };
    const ws = wb.addWorksheet(name, { views: [{ showGridLines: false }], properties: { tabColor: C(p.deep) } });
    PX.forEach((w, i) => { ws.getColumn(i + 1).width = (w - 5) / 7; });
    let n = 1, used = 0;
    const row = h => { ws.getRow(n).height = h; used += h; };
    /* o: b đậm, i nghiêng, s cỡ chữ, bg nền, c màu chữ, h/v căn, f định dạng số, e cạnh kẻ (t r b l) */
    function put(a, b, v, o = {}, last) {
      const end = last || n; if (a !== b || end !== n) ws.mergeCells(n, a, end, b);
      for (let y = n; y <= end; y++) for (let x = a; x <= b; x++) {
        const e = o.e || '', bd = {};
        if (e.includes('t') && y === n) bd.top = thin; if (e.includes('b') && y === end) bd.bottom = thin;
        if (e.includes('l') && x === a) bd.left = thin; if (e.includes('r') && x === b) bd.right = thin;
        ws.getCell(y, x).style = { font: { name: 'Arial', size: o.s || 10, bold: !!o.b, italic: !!o.i, color: o.c || ink }, fill: { type: 'pattern', pattern: 'solid', fgColor: o.bg || WHITE },
          alignment: { horizontal: o.h || 'left', vertical: o.v || 'middle', wrapText: o.w !== false }, border: bd, numFmt: o.f || (typeof v === 'number' ? '#,##0' : '@') };
      }
      if (v != null && v !== '') ws.getCell(n, a).value = v;
    }
    const duo = (vi, en, o = {}) => ({ richText: [{ text: vi + ' ', font: { name: 'Arial', size: o.s || 10, bold: !!o.b, color: o.c || ink } }, { text: '(' + en + ')' + (o.end == null ? ':' : o.end), font: { name: 'Arial', size: (o.s || 10) - 1, italic: true, color: o.c || ink } }] });

    /* Đầu hóa đơn */
    const hb = C(ds ? p.deep : p.head), hc = ds ? WHITE : ink, H = { bg: hb, c: hc }, d = validDate(r.date) ? r.date.split('/') : ['....', '....', '........'];
    put(1, 2, null, { bg: ds ? WHITE : hb }, 3);
    row(27); put(3, 5, 'HÓA ĐƠN GIÁ TRỊ GIA TĂNG', { ...H, s: 15, b: 1, h: 'center', w: false });
    put(6, 6, 'Mẫu số - Ký hiệu:', { ...H, s: 9, w: false }); put(7, 7, sale && r.serial ? r.serial : 'chưa cấp', { ...H, b: sale && r.serial, i: !(sale && r.serial) }); n++;
    row(20); put(3, 5, '(VAT INVOICE)', { ...H, s: 13, h: 'center' });
    put(6, 6, 'Số (Invoice No.):', { ...H, s: 9, w: false }); put(7, 7, sale && r.no ? r.no : 'chưa cấp', { ...H, b: sale && r.no, i: !(sale && r.no) }); n++;
    row(23); put(3, 5, `Ngày (day) ${d[0]} tháng (month) ${d[1]} năm (year) ${d[2]}`, { ...H, h: 'center', w: false, s: 9.5 }); put(6, 7, sale ? '' : 'BẢN NHÁP (DRAFT)', { ...H, b: 1 }); n++;
    if (pic) {
      const z = Math.min(112 / pic.w, 76 / pic.h), w = pic.w * z, h = pic.h * z, E = 9525, x = (132 - w) / 2, y = (93 - h) / 2;
      ws.addImage(wb.addImage({ base64: pic.data, extension: 'png' }), { tl: x < 43 ? { nativeCol: 0, nativeColOff: Math.round(x * E), nativeRow: 0, nativeRowOff: Math.round(y * E) } : { nativeCol: 1, nativeColOff: Math.round((x - 43) * E), nativeRow: 0, nativeRowOff: Math.round(y * E) }, ext: { width: w, height: h }, editAs: 'oneCell' });
    }
    const band = (v, o) => { row(high(lines(v, span(1, 7), 10, o.b))); put(1, 7, v, { e: 'tb', ...o }); n++; };
    if (ds) band(LEGAL, { b: 1, h: 'center', bg: C(p.sub) });
    else { row(20); put(1, 2, 'Mã cơ quan thuế:', { e: 'tb' }); put(3, 7, sale ? r.cqt || (r.serial[1] === 'K' ? 'không áp dụng, hóa đơn không có mã' : 'chưa có, hóa đơn chưa phát hành') : 'bản nháp, chưa phát hành', { e: 'tb', b: sale && r.cqt, i: !(sale && r.cqt) }); n++; }
    if (sale && r.ref) band(`${r.ref.type === 'replace' ? 'Thay thế' : 'Điều chỉnh'} cho hóa đơn Mẫu số ${r.ref.serial.slice(0, 1)} ký hiệu ${r.ref.serial.slice(1)} số ${r.ref.no} ngày ${r.ref.date.split('/').join(' / ')}`, { b: 1 });

    /* Hai bên: nhãn ở cột A-B, nội dung ở cột C-G để copy riêng từng ô */
    const info = (list) => list.forEach(([vi, en, v], i) => { const k = i === list.length - 1 ? 'b' : ''; row(high(lines(v, span(3, 7), 10, true), 17)); put(1, 2, duo(vi, en), { e: k, v: 'top', w: false }); put(3, 7, v, { b: 1, e: k, v: 'top' }); n++; });
    const seller = [['Đơn vị bán', 'Seller', r.seller.name], ['MST', 'Tax Code', r.seller.tax], ['Địa chỉ', 'Address', r.seller.addr], ['Điện thoại', 'Tel.', r.seller.tel], ['STK', 'Account No.', r.seller.acc]];
    const buyer = [['Người mua', 'Buyer', r.buyer.person], ['Đơn vị', 'Co. name', r.buyer.name], ['MST', 'Tax Code', r.buyer.tax], ['Địa chỉ', 'Address', r.buyer.addr], ['HTTT', 'Pay. method', r.pay], ['STK', 'Account No.', r.buyer.acc]];
    if (ds) { band('Bên mua: đề nghị nhà cung cấp ghi đúng các thông tin này', { b: 1, bg: C(p.head) }); info(buyer); band('Bên bán: nhà cung cấp', { b: 1, bg: C(p.head) }); info(seller); }
    else { info(seller); info(buyer); }

    /* Bảng hàng */
    const top = n, T = { bg: C(p.head), e: 'trbl', h: 'center' };
    row(32); [[1, 1, 'STT', 'No.'], [2, 3, 'Tên hàng hóa, dịch vụ', 'Description'], [4, 4, 'ĐVT', 'Unit'], [5, 5, 'SL', 'Quantity'], [6, 6, 'Đơn giá', 'Unit Price'], [7, 7, 'Thành tiền', 'Amount']].forEach(([a, b, vi, en]) => {
      const v = duo(vi, en, { b: 1, end: '' }); v.richText[0].text = vi + '\n'; put(a, b, v, T);
    }); n++;
    row(17); [[1, 1, '1'], [2, 3, '2'], [4, 4, '3'], [5, 5, '4'], [6, 6, '5'], [7, 7, '6 = 4 x 5']].forEach(([a, b, v]) => put(a, b, v, { ...T, s: 9 })); n++;
    const dec = v => v == null || Number.isInteger(v) ? '#,##0' : '#,##0.####', B = { e: 'trbl' };
    const line = (i, it) => {
      row(it ? high(Math.max(lines(it.name, span(2, 3), 10), lines(it.unit, PX[3], 10)), 19) : 19);
      put(1, 1, it ? i + 1 : null, { ...B, h: 'center' }); put(2, 3, it && it.name, B); put(4, 4, it && it.unit, { ...B, h: 'center' });
      put(5, 5, it && it.qty, { ...B, h: 'right', f: dec(it && it.qty), w: false }); put(6, 6, it && it.price, { ...B, h: 'right', f: dec(it && it.price), w: false }); put(7, 7, it && amount(it), { ...B, h: 'right', f: '#,##0', w: false }); n++;
    };
    r.items.forEach((it, i) => line(i, it));
    const say = words(t.total), extra = sale ? [] : [['Email nhận hóa đơn:', r.email], ['Yêu cầu khi xuất:', r.note]].filter(x => x[1]);
    const tail = 60 + high(lines(say, span(3, 7), 10, true), 20) + extra.reduce((s, x) => s + high(lines(x[1], span(3, 7), 10, true), 18), 0) + 22 + 75 + 34;
    for (let i = r.items.length; i < 7 && used + 19 + tail <= PAGE; i++) line(i, null);

    /* Cộng tiền */
    const M = { bg: C(p.sub), e: 'trbl' }, V = { ...M, b: 1, h: 'right', f: '#,##0', w: false };
    row(20); put(1, 6, duo('Cộng tiền hàng', 'Sub total'), { ...M, h: 'right' }); put(7, 7, t.sub, V); n++;
    row(20); put(1, 2, 'Thuế suất GTGT:', { ...M, e: 'tbl' }); put(3, 3, RATES[r.rate] || r.rate, { ...M, e: 'tbr', b: 1 }); put(4, 6, duo('Tiền thuế GTGT', 'VAT amount'), { ...M, h: 'right' }); put(7, 7, t.vat, V); n++;
    row(20); put(1, 6, duo('Tổng cộng tiền thanh toán', 'Total payment'), { ...M, h: 'right' }); put(7, 7, t.total, V); n++;
    row(high(lines(say, span(3, 7), 10, true), 20)); put(1, 2, 'Số tiền bằng chữ:', { ...M, e: 'tbl', v: 'top' }); put(3, 7, say, { ...M, e: 'tbr', b: 1, v: 'top' }); n++;
    extra.forEach(([l, v]) => { row(high(lines(v, span(3, 7), 10, true))); put(1, 2, l, { e: 'b', v: 'top', w: false }); put(3, 7, v, { e: 'b', b: 1, v: 'top' }); n++; });

    /* Chữ ký, phần trống giãn cho đủ trang A4 */
    row(22); put(1, 3, ds ? 'Bên mua đề nghị' : duo('Người mua hàng', 'Buyer', { b: 1, s: 11, end: '' }), { b: 1, s: 11, h: 'center', v: 'bottom' }); put(4, 7, ds ? 'Nhà cung cấp xác nhận' : duo('Người bán hàng', 'Seller', { b: 1, s: 11, end: '' }), { b: 1, s: 11, h: 'center', v: 'bottom' }); n++;
    const ok = sale && r.issued && (r.cqt || r.serial[1] === 'K') && validDate(r.signDate), one = used + 75 + 34 <= PAGE, room = 75;
    row(room);
    put(1, 3, ds ? '(Ký, ghi rõ họ tên)' : null, { i: 1, s: 9, h: 'center', v: 'top' });
    put(4, 7, ds ? '(Ký, ghi rõ họ tên)' : ok ? `Đã được ký điện tử bởi\n${r.seller.name}\nNgày ký: ${r.signDate}` : sale ? 'Chưa ký điện tử' : 'Bản nháp, chưa ký điện tử', { i: !ok, b: ok, s: 9, h: 'center', v: ok ? 'middle' : 'top', bg: ok ? { argb: 'FFDFF0D8' } : null }); n++;
    if (one && PAGE - used - 34 > 4) { row(Math.min(400, PAGE - used - 34)); put(1, 7, null); n++; }
    row(34); put(1, 7, sale ? 'Bản mẫu để nhận biết, không gửi cơ quan thuế, không thay cho hóa đơn điện tử gốc' : ds ? '(Cần kiểm tra đối chiếu trước khi xuất hóa đơn)' : LEGAL, { s: 9, i: 1, b: r.kind === 'dc', h: 'center' });

    /* Khung ngoài */
    const out = { style: ds ? 'medium' : 'double', color: C(p.deep) }, edge = (y, x, k) => { const c = ws.getCell(y, x); c.style = { ...c.style, border: { ...c.style.border, [k]: out } }; };
    for (let y = 1; y <= n; y++) { edge(y, 1, 'left'); edge(y, 7, 'right'); }
    for (let x = 1; x <= 7; x++) { edge(1, x, 'top'); edge(n, x, 'bottom'); }
    Object.assign(ws.pageSetup, { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: one ? 1 : 0, horizontalCentered: true, printArea: `A1:G${n}`, margins: { left: .4, right: .4, top: .4, bottom: .5, header: .2, footer: .2 } });
    if (!one) { ws.pageSetup.printTitlesRow = `${top}:${top + 1}`; ws.headerFooter.oddFooter = '&C&9Trang &P/&N'; }
  }

  async function invoiceBuffer(list, who) {
    if (!window.ExcelJS) throw new Error('chưa tải được bộ tạo file, hãy tải lại trang');
    const wb = new ExcelJS.Workbook(), seen = new Set(), pics = new Map(); let miss = 0;
    for (let i = 0; i < list.length; i++) {
      const r = list[i], u = HD.look(r).logo; if (!pics.has(u)) pics.set(u, await picture(u));
      if (u && !pics.get(u)) miss++;
      const clean = String(who(r)).replace(/[\[\]:*?/\\']/g, ' ').replace(/\s+/g, ' ').trim();
      let nm = list.length > 1 ? (i + 1 + '. ' + clean).slice(0, 31).trim() : 'Hóa đơn'; if (seen.has(nm)) nm = 'Hóa đơn ' + (i + 1); seen.add(nm);
      draw(wb, nm, r, pics.get(u));
    }
    return { buf: await wb.xlsx.writeBuffer(), miss };
  }
  Object.assign(xl, { invoiceBuffer, invoice: async (list, name, who) => { const o = await invoiceBuffer(list, who); xl.download(o.buf, name); return o.miss; } });
})();
