/* Tạo file Excel có định dạng: file mẫu kèm hướng dẫn, và file xuất danh sách */
(function () {
  const { amount, party, item, record } = HD, xl = HD.xl, NAME = Object.fromEntries(xl.COLS.map(c => [c[0], c[1]])), WIDTH = Object.fromEntries(xl.COLS.map(c => [c[0], c[3]]));
  const GROUPS = [
    ['Hóa đơn', '1F4E8C', 'DCE8F5', ['group', 'serial', 'no', 'date']],
    ['Bên bán', '1C6B47', 'DDF0E5', ['seller.name', 'seller.tax', 'seller.addr', 'seller.tel', 'seller.acc']],
    ['Bên mua', '8A4B08', 'FBEBD6', ['buyer.name', 'buyer.tax', 'buyer.addr', 'buyer.person', 'buyer.acc']],
    ['Hàng hóa, dịch vụ', '120A75', 'E4E3F6', ['item.name', 'item.unit', 'item.qty', 'item.price', 'item.amount']],
    ['Thuế và thanh toán', '7A2230', 'F8E1E4', ['rate', 'vat', 'pay']],
    ['Kết quả phát hành', '3D444C', 'E9ECEF', ['cqt', 'lookup', 'signDate']],
    ['Yêu cầu khi xuất', '3D444C', 'E9ECEF', ['email', 'note']]
  ];
  const HINT = {
    group: 'Các dòng cùng số là một hóa đơn', serial: 'Ví dụ 1C26TUD', no: 'Tối đa 8 chữ số', date: 'ngày/tháng/năm',
    'item.name': 'Mỗi mặt hàng một dòng', 'item.unit': 'Cái, Lần, Bộ...', 'item.qty': 'Chỉ điền số', 'item.price': 'Giá chưa thuế', 'item.amount': 'Để trống nếu đã có số lượng và đơn giá',
    rate: 'Chọn trong danh sách', vat: 'Để trống thì tự tính', pay: 'Chọn hoặc tự gõ', cqt: 'Có thì mẫu mới hiện dấu ký', lookup: 'Nếu có', signDate: 'ngày/tháng/năm', email: 'Nơi nhận hóa đơn', note: 'Nội dung cần lưu ý'
  };
  const PARTY = { name: 'Tên đầy đủ theo đăng ký', tax: '10, 12 hoặc 13 số', addr: 'Địa chỉ theo đăng ký', tel: 'Nếu có', acc: 'Nếu có', person: 'Họ tên người mua, nếu có' };
  const SAMPLE = { group: '1', serial: '1C26TUD', no: '00000198', date: '16/11/2026', 'item.name': 'Nạo vét cống thoát nước', 'item.unit': 'Lần', 'item.qty': '2', 'item.price': '1.500.000', 'item.amount': '3.000.000', rate: '8%', pay: 'Chuyển khoản', signDate: '16/11/2026', 'buyer.tax': '3700472067', 'seller.tax': '0300430412', email: 'ketoan@congty.vn' };
  const own = kind => kind === 'ds' ? 'buyer' : 'seller';
  const need = (k, kind) => ['item.name', 'rate'].includes(k) || (kind === 'sale' && (k === 'date' || k === 'serial')) || (/\.(name|tax|addr)$/.test(k) && k.split('.')[0] === (kind === 'ds' ? 'seller' : 'buyer'));
  const hint = (k, kind) => { const [p, f] = k.split('.'); return HINT[k] || (p === own(kind) && f !== 'person' ? 'Để trống thì lấy công ty đã lưu' : PARTY[f]); };
  function layout(kind, list) {
    const off = kind === 'sale' ? ['email', 'note'] : ['serial', 'no', 'cqt', 'lookup', 'signDate'];
    return GROUPS.map(g => [g[0], g[1], g[2], g[3].filter(k => !off.includes(k) || (list || []).some(r => r[k]))]).filter(g => g[3].length);
  }
  function value(k, r, i, it, j) {
    if (k === 'group') return i + 1;
    if (k.startsWith('item.')) return k === 'item.amount' ? amount(it) : it[k.slice(5)] === '' ? null : it[k.slice(5)];
    if (j) return null;
    if (k === 'rate') return r.rate === '' || isNaN(Number(r.rate)) ? r.rate : r.rate + '%';
    const v = k.includes('.') ? r[k.split('.')[0]][k.split('.')[1]] : r[k];
    return v === '' ? null : v;
  }
  const fill = c => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + c } }), line = c => ({ style: 'thin', color: { argb: 'FF' + c } });
  const box = c => ({ top: line(c), left: line(c), bottom: line(c), right: line(c) });
  const NUM = /^(item\.(qty|price|amount)|vat)$/, MID = /^(group|serial|no|date|signDate|rate|item\.unit)$/;

  function sheet(wb, name, kind, list, o) {
    const gs = layout(kind, list), cols = gs.flatMap(g => g[3].map(k => ({ k, tint: g[2], deep: g[1] }))), extra = o.status ? ['Trạng thái', 'Hóa đơn liên quan'] : [], all = cols.length + extra.length;
    const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', xSplit: 1, ySplit: 5, showGridLines: false }], properties: { tabColor: { argb: 'FF' + o.tab } }, pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '3:5' } });
    const font = f => Object.assign({ name: 'Arial', size: 10 }, f);
    [[1, o.title, 32, { size: 16, bold: true, color: { argb: 'FFFFFFFF' } }], [2, o.note, 24, { size: 10, color: { argb: 'FFFFFFFF' } }]].forEach(([n, t, h, f]) => {
      ws.getRow(n).height = h; for (let c = 1; c <= all; c++) ws.getCell(n, c).fill = fill('120A75');
      Object.assign(ws.getCell(n, 1), { value: t, font: font(f), alignment: { vertical: 'middle', indent: 1 } });
    });
    let c = 1;
    gs.concat(extra.length ? [['Theo dõi', '3D444C', 'E9ECEF', extra]] : []).forEach(g => {
      if (g[3].length > 1) ws.mergeCells(3, c, 3, c + g[3].length - 1);
      Object.assign(ws.getCell(3, c), { value: g[0], font: font({ bold: true, color: { argb: 'FFFFFFFF' } }), fill: fill(g[1]), alignment: { horizontal: 'center', vertical: 'middle' }, border: box('FFFFFF') });
      g[3].forEach(k => {
        const st = extra.includes(k), rq = !st && need(k, kind), W = st ? (k === extra[0] ? 20 : 40) : Math.max(WIDTH[k] + 3, 15);
        ws.getColumn(c).width = W;
        Object.assign(ws.getCell(4, c), { value: st ? 'Chỉ để xem' : hint(k, kind), font: font({ size: 9, italic: true, color: { argb: 'FF566072' } }), fill: fill('FFFFFF'), alignment: { horizontal: 'center', vertical: 'middle', wrapText: true }, border: box('D5DBE3') });
        Object.assign(ws.getCell(5, c), { value: st ? k : NAME[k] + (rq ? ' *' : ''), font: font({ bold: true, color: { argb: rq ? 'FFB3261E' : 'FF1A2030' } }), fill: fill(g[2]), alignment: { horizontal: 'center', vertical: 'middle', wrapText: true }, border: Object.assign(box('AEB8C4'), { bottom: { style: 'medium', color: { argb: 'FF' + g[1] } } }) });
        c++;
      });
    });
    ws.getRow(3).height = 22; ws.getRow(4).height = 40; ws.getRow(5).height = 34;
    let n = 6;
    const put = (vals, shade) => {
      cols.forEach(({ k }, x) => {
        const e = ws.getCell(n, x + 1), v = vals ? vals[x] : null;
        if (v != null) e.value = NUM.test(k) || k === 'group' ? v : String(v);
        e.font = font(); e.border = box('D5DBE3'); if (shade) e.fill = fill('F3F6FA');
        e.alignment = { vertical: 'middle', horizontal: NUM.test(k) ? 'right' : MID.test(k) ? 'center' : 'left', wrapText: /name|addr|note/.test(k) };
        e.numFmt = k === 'item.qty' ? (Number.isInteger(v) ? '#,##0' : 'General') : NUM.test(k) ? '#,##0' : k === 'group' ? '0' : '@';
        if (k === 'rate') e.dataValidation = { type: 'list', allowBlank: true, formulae: ['"10%,8%,5%,0%,KCT,KKKNT"'], showErrorMessage: true, errorTitle: 'Thuế suất', error: 'Hãy chọn một giá trị trong danh sách.' };
        if (k === 'pay') e.dataValidation = { type: 'list', allowBlank: true, formulae: ['"Chuyển khoản,Tiền mặt,Tiền mặt/Chuyển khoản,Đối trừ công nợ"'], showErrorMessage: false };
        if (/^item\.(qty|price|amount)$|^vat$/.test(k) && !vals) e.dataValidation = { type: 'decimal', operator: 'between', allowBlank: true, formulae: [-1e15, 1e15], showErrorMessage: true, errorTitle: 'Chỉ điền số', error: 'Ô này chỉ nhận số, không kèm chữ hoặc đơn vị tiền.' };
      });
      (vals ? vals.slice(cols.length) : []).forEach((v, x) => Object.assign(ws.getCell(n, cols.length + x + 1), { value: v, font: font(), border: box('D5DBE3'), alignment: { vertical: 'middle', wrapText: true } }));
      n++;
    };
    list.forEach((r, i) => r.items.forEach((it, j) => put(cols.map(({ k }) => value(k, r, i, it, j)).concat(o.status ? (j ? [null, null] : o.status(r)) : []), i % 2)));
    for (let i = 0; i < (o.blank || 0); i++) { put(null, false); ws.getRow(n - 1).height = 20; }
    ws.autoFilter = { from: { row: 5, column: 1 }, to: { row: Math.max(5, n - 1), column: all } };
    return ws;
  }

  function guide(kind) { return layout(kind).flatMap(g => g[3].map(k => [NAME[k], need(k, kind), hint(k, kind), SAMPLE[k] || '', g[0]])); }
  function guideSheet(wb, kind) {
    const ws = wb.addWorksheet('Hướng dẫn', { views: [{ showGridLines: false }], properties: { tabColor: { argb: 'FFC8952C' } }, pageSetup: { paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
    [5, 26, 15, 46, 28].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
    const F = f => Object.assign({ name: 'Arial', size: 11 }, f); let n = 1;
    for (let c = 1; c <= 5; c++) ws.getCell(1, c).fill = fill('120A75');
    Object.assign(ws.getCell(1, 1), { value: 'Hướng dẫn điền file', font: F({ size: 16, bold: true, color: { argb: 'FFFFFFFF' } }), alignment: { vertical: 'middle', indent: 1 } }); ws.getRow(1).height = 34;
    n = 3;
    ['Mở trang "Hóa đơn" và điền từ dòng 6. Giữ nguyên dòng tiêu đề số 5.',
      'Mỗi mặt hàng là một dòng. Các dòng có cùng Mã nhóm được gộp thành một hóa đơn.',
      'Thông tin hai bên, ngày và thuế suất chỉ cần điền ở dòng đầu của mỗi hóa đơn.',
      'Có số lượng và đơn giá thì để trống Thành tiền. Chỉ có tổng tiền thì điền thẳng vào Thành tiền.',
      'Mỗi hóa đơn có một thuế suất. KCT là không chịu thuế, KKKNT là không kê khai, nộp thuế.',
      'Lưu file, quay lại phần mềm, bấm Nhập Excel rồi chọn file này.'].forEach((t, i) => {
      Object.assign(ws.getCell(n, 1), { value: i + 1, font: F({ bold: true, color: { argb: 'FFFFFFFF' } }), fill: fill('2A2199'), alignment: { horizontal: 'center', vertical: 'middle' }, border: box('FFFFFF') });
      ws.mergeCells(n, 2, n, 5); Object.assign(ws.getCell(n, 2), { value: t, font: F(), alignment: { vertical: 'middle', wrapText: true, indent: 1 } }); ws.getRow(n++).height = 26;
    });
    n++;
    ['', 'Tên cột', 'Bắt buộc', 'Cách điền', 'Ví dụ'].forEach((t, i) => { if (i) Object.assign(ws.getCell(n, i + 1), { value: t, font: F({ bold: true, color: { argb: 'FFFFFFFF' } }), fill: fill('120A75'), alignment: { vertical: 'middle', indent: 1 }, border: box('AEB8C4') }); });
    ws.getRow(n++).height = 24;
    guide(kind).forEach(g => {
      const tint = GROUPS.find(x => x[0] === g[4])[2];
      [g[0], g[1] ? 'Có' : '', g[2], g[3]].forEach((t, i) => Object.assign(ws.getCell(n, i + 2), { value: t, font: F({ size: 10, bold: i < 2 && g[1], color: { argb: i === 1 ? 'FFB3261E' : 'FF1A2030' } }), fill: fill(i ? 'FFFFFF' : tint), alignment: { vertical: 'middle', wrapText: true, indent: 1 }, border: box('D5DBE3') }));
      ws.getRow(n++).height = 21;
    });
  }

  function examples(kind) {
    const A = party({ name: 'Ví dụ: Công ty A', tax: '3700472067', addr: 'Ví dụ: Số 1 Đường N3' }), B = party({ name: 'Ví dụ: Công ty B', tax: '0300430412', addr: 'Ví dụ: Số 2 Đường N5' }), k = kind === 'ds' ? 'seller' : 'buyer', s = kind === 'sale';
    const mk = (p, d, items, rate) => record({ kind, [k]: p, date: d, rate, serial: s ? '1C26TUD' : '', items });
    return [mk(A, '16/11/2026', [item({ name: 'Nạo vét cống thoát nước', unit: 'Lần', qty: 2, price: 1500000 }), item({ name: 'Vận chuyển bùn thải', unit: 'Chuyến', qty: 5, price: 850000 })], '8'),
      mk(B, '20/11/2026', [item({ name: 'Tạm ứng 30% giá trị hợp đồng số 01/2026', amount: 45000000 })], '10')];
  }
  async function buffer(kind, list, status) {
    if (!window.ExcelJS) throw new Error('chưa tải được bộ tạo file, hãy tải lại trang');
    const wb = new ExcelJS.Workbook(), T = { sale: 'Danh sách hóa đơn', dc: 'Hóa đơn nháp khách hàng', ds: 'Hóa đơn nháp nhà cung cấp' }[kind];
    if (list) sheet(wb, 'Hóa đơn', kind, list, { title: T, note: `${list.length} hóa đơn. Có thể sửa rồi nhập lại vào phần mềm.`, tab: '120A75', status });
    else {
      sheet(wb, 'Hóa đơn', kind, [], { title: 'File nhập: ' + T.toLowerCase(), note: 'Điền từ dòng 6. Cột có dấu * là bắt buộc. Xem trang Ví dụ và Hướng dẫn nếu cần.', tab: '120A75', blank: 200 });
      sheet(wb, 'Ví dụ', kind, examples(kind), { title: 'Ví dụ đã điền', note: 'Hai dòng cùng Mã nhóm 1 là một hóa đơn. Trang này chỉ để xem, hãy điền ở trang Hóa đơn.', tab: '1C6B47' });
      guideSheet(wb, kind);
    }
    return wb.xlsx.writeBuffer();
  }
  function download(buf, name) {
    const a = document.createElement('a'), u = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
  }
  Object.assign(xl, { guide, buffer, download,
    template: async kind => download(await buffer(kind), { sale: 'Mau nhap hoa don.xlsx', dc: 'Mau nhap nhap khach hang.xlsx', ds: 'Mau nhap nhap nha cung cap.xlsx' }[kind]),
    save: async (list, name, status) => download(await buffer(list[0].kind, list, status), name) });
})();
