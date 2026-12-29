/* File Excel mẫu, đọc file, tự ghép cột, gộp dòng thành hóa đơn */
(function () {
  const { party, item, record, num, date, amount, totals } = HD;
  // [trường, tên cột trong file mẫu, tên khác được nhận, độ rộng]
  const COLS = [
    ['group', 'Mã nhóm', 'nhom|ma hoa don|nhom hoa don|stt hoa don', 10],
    ['serial', 'Ký hiệu', 'ky hieu hoa don|mau so ky hieu|serial no|serial', 11],
    ['no', 'Số hóa đơn', 'so hd|invoice no|so', 12],
    ['date', 'Ngày hóa đơn', 'ngay hd|ngay lap|ngay|ngay lap hoa don|date', 14],
    ['seller.name', 'Tên bên bán', 'don vi ban|ten don vi ban|nguoi ban|ten nha cung cap|nha cung cap|seller', 36],
    ['seller.tax', 'MST bên bán', 'ma so thue ben ban|mst nguoi ban|mst nha cung cap|ma so thue nha cung cap', 14],
    ['seller.addr', 'Địa chỉ bên bán', 'dia chi nguoi ban|dia chi nha cung cap', 36],
    ['seller.tel', 'Điện thoại bên bán', 'dien thoai|sdt|dien thoai nha cung cap', 18],
    ['seller.acc', 'STK bên bán', 'so tai khoan ben ban|stk nha cung cap', 20],
    ['buyer.person', 'Người mua hàng', 'ho ten nguoi mua|nguoi mua|ten nguoi mua|buyer', 20],
    ['buyer.name', 'Tên đơn vị mua', 'ten ben mua|don vi mua|ten khach hang|khach hang|ten cong ty|co name', 36],
    ['buyer.tax', 'MST bên mua', 'ma so thue ben mua|mst nguoi mua|mst khach hang|ma so thue khach hang|mst don vi mua', 14],
    ['buyer.addr', 'Địa chỉ bên mua', 'dia chi nguoi mua|dia chi khach hang|dia chi don vi mua', 36],
    ['buyer.acc', 'STK bên mua', 'so tai khoan ben mua|stk nguoi mua|stk khach hang', 20],
    ['pay', 'Hình thức thanh toán', 'httt|hinh thuc tt|pay method', 20],
    ['rate', 'Thuế suất GTGT', 'thue suat|vat|% thue|tax rate|thue suat vat', 15],
    ['item.name', 'Tên hàng hóa, dịch vụ', 'ten hang hoa|ten hang|noi dung|dien giai|hang hoa dich vu|noi dung xuat hoa don|description', 48],
    ['item.unit', 'Đơn vị tính', 'dvt|unit', 12],
    ['item.qty', 'Số lượng', 'sl|quantity|khoi luong', 11],
    ['item.price', 'Đơn giá', 'unit price|don gia chua thue', 14],
    ['item.amount', 'Thành tiền', 'amount|tien hang|thanh tien chua thue|tien truoc thue', 16],
    ['vat', 'Tiền thuế GTGT', 'tien thue|vat amount|thue gtgt', 16],
    ['cqt', 'Mã cơ quan thuế', 'ma cqt|ma cua co quan thue', 38],
    ['lookup', 'Mã tra cứu', 'ma tra cuu hddt', 16],
    ['signDate', 'Ngày ký', 'ngay ky dien tu', 12],
    ['email', 'Email nhận hóa đơn', 'email', 26],
    ['note', 'Yêu cầu khi xuất', 'ghi chu|yeu cau|note', 36]
  ];
  const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim();
  const NAMES = COLS.map(c => [c[0], [norm(c[1]), ...c[2].split('|')]]);

  function mapHeader(cells, kind) {
    const map = {}, used = new Set(), other = kind === 'ds' ? 'seller' : 'buyer';
    const hs = cells.map(norm);
    const plain = { 'ma so thue': other + '.tax', mst: other + '.tax', 'tax code': other + '.tax', 'dia chi': other + '.addr', address: other + '.addr', 'don vi': other + '.name', 'so tai khoan': other + '.acc', stk: other + '.acc' };
    hs.forEach((h, i) => { if (!h) return; const f = NAMES.find(([k, a]) => !(k in map) && a.includes(h)); if (f) { map[f[0]] = i; used.add(i); } });
    hs.forEach((h, i) => { if (!h || used.has(i)) return; const k = plain[h]; if (k && !(k in map)) { map[k] = i; used.add(i); } });
    hs.forEach((h, i) => {
      if (!h || used.has(i)) return;
      const f = NAMES.find(([k, a]) => !(k in map) && a.some(x => x.length > 6 && h.startsWith(x)));
      if (f) { map[f[0]] = i; used.add(i); }
    });
    return map;
  }

  async function open(file, kind) {
    const csv = /\.csv$/i.test(file.name);
    const wb = csv ? XLSX.read(await file.text(), { type: 'string', raw: true }) : XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const sheets = wb.SheetNames.map(name => {
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true, defval: null, blankrows: true });
      let best = 0, at = 0, map = {};
      rows.slice(0, 20).forEach((r, i) => { const m = mapHeader(Array.from(r), kind), n = Object.keys(m).length; if (n > best) { best = n; at = i; map = m; } });
      return { name, rows, at, map, score: best };
    });
    if (!sheets.some(s => s.rows.length)) throw new Error('File không có dữ liệu.');
    return { file: file.name, sheets, cur: sheets.reduce((b, s, i) => s.score > sheets[b].score ? i : b, 0) };
  }

  const text = v => v == null ? '' : String(v).trim();
  const tax = v => typeof v === 'number' ? (String(v).length === 9 ? '0' + v : String(v)) : text(v).replace(/\s/g, '');
  function rate(v) {
    if (v == null || v === '') return null;
    const s = norm(v);
    if (/khong chiu|^kct/.test(s)) return 'KCT';
    if (/khong ke khai|^kkk/.test(s)) return 'KKKNT';
    let n = num(v); if (n == null) return '';
    if (n > 0 && n < 1) n = Math.round(n * 1e4) / 100;
    return HD.RATES[String(n)] ? String(n) : '';
  }

  function build(sheet, kind, profile) {
    const { rows, at, map } = sheet, out = [], byKey = new Map(), warn = [];
    const own = kind === 'ds' ? 'buyer' : 'seller', other = kind === 'ds' ? 'seller' : 'buyer';
    let cur = null, lines = 0;
    rows.slice(at + 1).forEach((r, x) => {
      const n = at + 2 + x, g = k => map[k] == null ? null : r[map[k]];
      if (!Object.keys(map).some(k => text(g(k)) !== '')) return;
      const nm = norm(g('item.name'));
      if (/^(cong tien|tong cong|tong tien|cong)\b/.test(nm)) { warn.push(`Dòng ${n}: bỏ qua dòng cộng "${text(g('item.name'))}"`); return; }
      const grp = text(g('group')), no = text(g('no')), who = text(g(other + '.name')) || text(g('buyer.person'));
      const key = grp ? 'g' + grp : no ? 'n' + text(g('serial')) + '|' + no : '';
      let rec = key ? byKey.get(key) : who || !cur ? null : cur;
      const rt = rate(g('rate'));
      if (!rec) {
        rec = record({ kind, items: [], rate: rt == null ? '8' : rt, date: date(g('date')), serial: text(g('serial')).toUpperCase(), no: typeof g('no') === 'number' ? String(g('no')).padStart(8, '0') : no,
          cqt: text(g('cqt')), lookup: text(g('lookup')), signDate: date(g('signDate')), email: text(g('email')), note: text(g('note')), pay: text(g('pay')) || 'Chuyển khoản', vat: num(g('vat')) });
        ['seller', 'buyer'].forEach(p => {
          const o = party({ name: text(g(p + '.name')), tax: tax(g(p + '.tax')), addr: text(g(p + '.addr')), tel: text(g(p + '.tel')), acc: text(g(p + '.acc')), person: text(g(p + '.person')) });
          if (p === own && !o.name && !o.tax) Object.assign(o, profile, { person: o.person });
          rec[p] = o;
        });
        if (rt == null) warn.push(`Dòng ${n}: không có thuế suất, tạm dùng 8%`);
        if (rt === '') warn.push(`Dòng ${n}: không nhận ra thuế suất "${text(g('rate'))}"`);
        out.push(rec); if (key) byKey.set(key, rec);
      } else if (rt != null && rt !== rec.rate) warn.push(`Dòng ${n}: thuế suất khác dòng đầu của hóa đơn. Mẫu này chỉ có một thuế suất, cần tách hóa đơn`);
      cur = rec;
      const it = item({ name: text(g('item.name')), unit: text(g('item.unit')), qty: num(g('item.qty')), price: num(g('item.price')), amount: num(g('item.amount')) });
      if (it.name || it.amount != null || it.price != null || it.qty != null) {
        const a = amount(it);
        if (it.amount != null && a != null && Math.abs(a - it.amount) > 1) warn.push(`Dòng ${n}: thành tiền trong file là ${HD.fmt(it.amount)}, số lượng x đơn giá ra ${HD.fmt(a)}. Đang dùng ${HD.fmt(a)}`);
        rec.items.push(it); lines++;
      }
    });
    out.forEach(r => { if (r.vat != null && r.vat === totals(r).auto) r.vat = null; if (!r.items.length) r.items.push(item()); });
    return { records: out, lines, warn };
  }

  HD.xl = { COLS, open, build };
})();
