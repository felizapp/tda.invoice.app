/* Dữ liệu, tính toán, đọc số thành chữ, kiểm tra */
(function () {
  const KINDS = { sale: 'Phát hành', dc: 'Nháp khách hàng', ds: 'Nháp nhà cung cấp' };
  const RATES = { '10': '10%', '8': '8%', '5': '5%', '0': '0%', KCT: 'Không chịu thuế', KKKNT: 'Không kê khai, nộp thuế' };
  const uid = () => Math.random().toString(36).slice(2, 10);
  const party = o => Object.assign({ name: '', tax: '', addr: '', tel: '', acc: '', person: '' }, o);
  const item = o => Object.assign({ name: '', unit: '', qty: null, price: null, amount: null }, o);
  const record = o => Object.assign({
    id: uid(), kind: 'sale', serial: '', no: '', date: '', cqt: '', lookup: '', signDate: '',
    seller: party(), buyer: party(), pay: 'Chuyển khoản', rate: '8', vat: null, items: [item()], email: '', note: ''
  }, o);

  const sample = () => record({
    serial: '1C26TUD', no: '00000198', date: '16/11/2026', signDate: '16/11/2026',
    cqt: '001B23508A57F2422D942A71E2FD301E54', lookup: 'RZMU9KYTRO8', issued: true,
    seller: party({ name: 'CÔNG TY TNHH MỘT THÀNH VIÊN THOÁT NƯỚC ĐÔ THỊ THÀNH PHỐ HỒ CHÍ MINH', tax: '0300430412', addr: '04 Nguyễn Thiện Thuật, Phường Bình Thạnh, Thành phố Hồ Chí Minh, Việt Nam', tel: '(028) 38230800' }),
    buyer: party({ name: 'CÔNG TY TNHH ĐẦU TƯ VÀ XÂY DỰNG MINH TUẤN', tax: '3700472067', addr: 'Số A99 Đường N3, Khu phố Bình Đáng, Phường Bình Hòa, Thành phố Hồ Chí Minh, Việt Nam' }),
    items: [item({ name: 'Tạm ứng 30% giá trị hợp đồng về việc Nạo vét hệ thống thoát nước Khu dân cư Minh Tuấn theo hợp đồng số 01/2026/HĐ ngày 22/10/2026', amount: 397867685 })]
  });

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* Bỏ dấu, chữ thường; giữ nguyên độ dài so với chuỗi NFC */
  const plain = s => String(s == null ? '' : s).normalize('NFC').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  const iso = s => validDate(s) ? s.slice(6) + '-' + s.slice(3, 5) + '-' + s.slice(0, 2) : '';
  const round = n => Math.sign(n) * Math.round(Math.abs(n) + 1e-7);
  const fmt = (n, dec) => n == null || !isFinite(n) ? '' : Number(n).toLocaleString('vi-VN', { maximumFractionDigits: dec == null ? 0 : dec });

  /* Kiểu Việt Nam: chấm ngăn nghìn, phẩy thập phân. Nhận cả kiểu 1,234,567.89 */
  function num(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    let s = String(v).replace(/[^\d.,()-]/g, '');
    const neg = /^\(.*\)$/.test(s) || s.startsWith('-');
    s = s.replace(/[()-]/g, '');
    if (!/\d/.test(s)) return null;
    const d = s.lastIndexOf('.'), c = s.lastIndexOf(',');
    if (d > -1 && c > -1) s = d > c ? s.replace(/,/g, '') : s.replace(/\./g, '').replace(',', '.');
    else if (c > -1) s = (s.match(/,/g).length > 1) ? s.replace(/,/g, '') : s.replace(',', '.');
    else if (d > -1 && /^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    const n = parseFloat(s);
    return isNaN(n) ? null : neg ? -n : n;
  }

  function date(v) {
    if (v == null || v === '') return '';
    let y, m, d, x;
    if (typeof v === 'number' && window.XLSX) { const p = XLSX.SSF.parse_date_code(v); if (!p) return ''; y = p.y; m = p.m; d = p.d; }
    else if ((x = String(v).trim().match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))) { y = +x[1]; m = +x[2]; d = +x[3]; }
    else if ((x = String(v).trim().match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4}|\d{2})$/))) { d = +x[1]; m = +x[2]; y = +x[3]; if (y < 100) y += 2000; }
    else return String(v).trim();
    return String(d).padStart(2, '0') + '/' + String(m).padStart(2, '0') + '/' + y;
  }
  function validDate(s) {
    const x = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s || ''); if (!x) return false;
    const t = new Date(+x[3], +x[2] - 1, +x[1]); return t.getMonth() === +x[2] - 1 && t.getDate() === +x[1];
  }

  const amount = it => it.qty != null && it.price != null ? round(it.qty * it.price) : it.amount;
  function totals(r) {
    const sub = r.items.reduce((s, it) => s + (amount(it) || 0), 0);
    const p = Number(r.rate), auto = isNaN(p) ? 0 : round(sub * p / 100);
    const vat = r.vat != null ? r.vat : auto;
    return { sub, auto, vat, total: sub + vat };
  }

  const D = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  function three(n, full) {
    const h = Math.floor(n / 100), t = Math.floor(n % 100 / 10), u = n % 10, o = [];
    if (h || full) o.push(D[h], 'trăm');
    if (t > 1) { o.push(D[t], 'mươi'); if (u) o.push(u === 1 ? 'mốt' : u === 4 ? 'tư' : u === 5 ? 'lăm' : D[u]); }
    else if (t === 1) { o.push('mười'); if (u) o.push(u === 5 ? 'lăm' : D[u]); }
    else if (u) { if (h || full) o.push('linh'); o.push(D[u]); }
    return o.join(' ');
  }
  function read(n, full) {
    if (n >= 1e9) { const r = n % 1e9; return read(Math.floor(n / 1e9), full) + ' tỷ' + (r ? ' ' + read(r, true) : ''); }
    const o = [];
    [[1e6, 'triệu'], [1e3, 'nghìn'], [1, '']].forEach(([k, w]) => {
      const g = Math.floor(n / k) % 1000;
      if (g) o.push(three(g, full || o.length > 0) + (w ? ' ' + w : ''));
    });
    return o.join(' ');
  }
  function words(n) {
    n = round(n || 0);
    const s = (n < 0 ? 'âm ' : '') + (n === 0 ? 'không' : read(Math.abs(n), false));
    return s.charAt(0).toUpperCase() + s.slice(1) + ' đồng' + (n === 0 ? '' : ' chẵn') + './.';
  }

  function taxOk(s) {
    s = String(s).replace(/\s/g, '');
    if (/^\d{12}$/.test(s)) return true; // số định danh cá nhân
    if (!/^\d{10}(-?\d{3})?$/.test(s)) return false;
    const w = [31, 29, 23, 19, 17, 13, 7, 5, 3];
    return 10 - w.reduce((a, k, i) => a + k * +s[i], 0) % 11 === +s[9];
  }

  /* Trả về [đường dẫn trường, nội dung cần sửa] */
  function validate(r) {
    const e = [], add = (f, m) => e.push([f, m]);
    [['seller', 'bên bán'], ['buyer', 'bên mua']].forEach(([k, n]) => {
      if (!r[k].name && !(k === 'buyer' && r.buyer.person)) add(k + '.name', 'Thiếu tên đơn vị ' + n);
      if (!r[k].tax) { if (!(k === 'buyer' && r.buyer.person && !r.buyer.name)) add(k + '.tax', 'Thiếu mã số thuế ' + n); }
      else if (!taxOk(r[k].tax)) add(k + '.tax', 'Mã số thuế ' + n + ' không hợp lệ');
      if (!r[k].addr) add(k + '.addr', 'Thiếu địa chỉ ' + n);
    });
    if (r.date ? !validDate(r.date) : r.kind === 'sale') add('date', r.date ? 'Ngày hóa đơn không đúng dạng ngày/tháng/năm' : 'Thiếu ngày hóa đơn');
    if (r.kind === 'sale') {
      if (!r.serial) add('serial', 'Thiếu ký hiệu hóa đơn');
      else if (!/^[1-9][CK]\d{2}[A-Z]{3}$/.test(r.serial)) add('serial', 'Ký hiệu hóa đơn không đúng dạng, ví dụ 1C26TUD');
      else if (validDate(r.date) && r.serial.slice(2, 4) !== r.date.slice(-2)) add('serial', 'Năm trong ký hiệu khác năm của ngày hóa đơn');
      if (r.signDate && !validDate(r.signDate)) add('signDate', 'Ngày ký không đúng dạng ngày/tháng/năm');
    }
    if (!RATES[r.rate]) add('rate', 'Chưa chọn thuế suất GTGT');
    r.items.forEach((it, i) => {
      if (!it.name) add('items.' + i + '.name', 'Dòng ' + (i + 1) + ': thiếu tên hàng hóa, dịch vụ');
      if (amount(it) == null) add('items.' + i + '.amount', 'Dòng ' + (i + 1) + ': thiếu thành tiền');
    });
    if (!r.items.length) add('items', 'Hóa đơn chưa có dòng hàng');
    if (r.email && !/^\S+@\S+\.\S+$/.test(r.email)) add('email', 'Email nhận hóa đơn không hợp lệ');
    return e;
  }

  window.HD = { plain, iso, KINDS, RATES, uid, party, item, record, sample, esc, round, fmt, num, date, validDate, amount, totals, words, taxOk, validate };
})();
