/* Cấu hình hóa đơn: màu từng mẫu, logo theo đơn vị (khớp bằng mã số thuế, thiếu MST thì khớp tên) */
HD.PALETTES = {
  blue: { n: 'Xanh dương', ink: '#08007b', line: '#7396c6', head: '#a4c1e2', sub: '#e0eaf5', deep: '#1f4e8c' },
  green: { n: 'Xanh lá', ink: '#0f3d2a', line: '#6fa58a', head: '#b5dac6', sub: '#e6f3ec', deep: '#1c6b47' },
  orange: { n: 'Cam', ink: '#4a2500', line: '#cf9a62', head: '#f3cfa6', sub: '#fcf0e2', deep: '#a04f0c' },
  red: { n: 'Đỏ', ink: '#5a0f18', line: '#cc8288', head: '#efc0c3', sub: '#fbebec', deep: '#9c2230' },
  purple: { n: 'Tím', ink: '#2f1760', line: '#9c86c9', head: '#cfc1ea', sub: '#f0ebf9', deep: '#5b3a9e' },
  gray: { n: 'Xám', ink: '#1b1f24', line: '#868e97', head: '#e6e9ec', sub: '#f4f5f6', deep: '#3d444c' }
};
HD.cfgDefault = () => ({
  tpl: { sale: { color: 'blue', logo: 'seller' }, dc: { color: 'blue', logo: 'seller' }, ds: { color: 'green', logo: 'auto' } },
  brands: [{ tax: '0300430412', name: 'CÔNG TY TNHH MỘT THÀNH VIÊN THOÁT NƯỚC ĐÔ THỊ THÀNH PHỐ HỒ CHÍ MINH', logo: 'assets/logo-udc.png' }]
});
HD.cfg = HD.cfgDefault; // app.js thay bằng cấu hình đã lưu

/* Link chia sẻ của Google Drive và Dropbox không phải link ảnh, cần đổi sang link ảnh */
HD.logoUrl = v => {
  const s = String(v || '').trim(), g = /drive\.google\.com\/(?:file\/d\/|open\?(?:.*&)?id=|uc\?(?:.*&)?id=)([\w-]+)/.exec(s);
  if (g) return 'https://drive.google.com/thumbnail?id=' + g[1] + '&sz=w600';
  if (/^https:\/\/(www\.)?dropbox\.com\//.test(s)) return s.replace(/([?&])dl=\d/, '$1raw=1').replace(/^([^?]*)$/, '$1?raw=1');
  return /^(https?:\/\/\S+|data:image\/[\w.+-]+;base64,\S+|assets\/[\w./-]+)$/i.test(s) ? s : '';
};
HD.brandOf = (p, brands) => {
  const t = (p.tax || '').replace(/[\s-]/g, ''), n = HD.plain(p.name).trim();
  return (t && brands.find(b => b.tax.replace(/[\s-]/g, '') === t)) || (n && brands.find(b => (!t || !b.tax) && HD.plain(b.name).trim() === n)) || null;
};
HD.look = r => {
  const c = HD.cfg(), t = c.tpl[r.kind], g = p => { const b = HD.brandOf(p, c.brands); return b ? HD.logoUrl(b.logo) : ''; };
  return { key: t.color, p: HD.PALETTES[t.color] || HD.PALETTES.blue, logo: t.logo === 'none' ? '' : t.logo === 'buyer' ? g(r.buyer) : g(r.seller) || (t.logo === 'auto' ? g(r.buyer) : '') };
};
document.addEventListener('error', e => { const b = e.target.closest && e.target.matches('img.lg') && e.target.closest('.logo'); if (b) b.classList.add('bad'); }, true);

HD.configure = function (app) {
  const { esc, KINDS, PALETTES, record, party, item, render, logoUrl, brandOf } = HD, d = document.querySelector('#cfg');
  let draft = null, kind = 'sale', wait;
  const fill = c => { const b = HD.cfgDefault(); if (!c) return b; Object.keys(b.tpl).forEach(k => Object.assign(b.tpl[k], c.tpl && c.tpl[k])); return { tpl: b.tpl, brands: c.brands || b.brands }; };
  HD.cfg = () => draft || app.state().config;

  function known() { // các đơn vị đã có trong dữ liệu, để gợi ý
    const m = new Map(), S = app.state();
    [S.profile].concat(...Object.values(S.lists).map(l => l.flatMap(r => [r.seller, r.buyer]))).forEach(p => { if (p.tax && !m.has(p.tax)) m.set(p.tax, p.name); });
    return m;
  }
  function open(k, p) {
    kind = k; draft = app.copy(app.state().config);
    let at = -1;
    if (p && (p.tax || p.name)) { const b = brandOf(p, draft.brands); at = b ? draft.brands.indexOf(b) : draft.brands.push({ tax: p.tax, name: p.name, logo: '' }) - 1; }
    draw(); d.showModal(); preview();
    if (at > -1) { const e = d.querySelector(`[data-n="${at}"] [data-k=logo]`), b = d.querySelector('.cl'); b.scrollTop += e.getBoundingClientRect().top - b.getBoundingClientRect().top - 90; e.focus({ preventScroll: true }); }
  }
  const thumb = b => { const u = logoUrl(b.logo); return u ? `<img class="lg" src="${esc(u)}" alt="" referrerpolicy="no-referrer">` : '<small>Chưa có</small>'; };
  function draw() {
    const t = draft.tpl[kind], up = b => /^data:/.test(b.logo), top = d.querySelector('.cl') ? d.querySelector('.cl').scrollTop : 0;
    const src = [['seller', 'Logo bên bán'], ['buyer', 'Logo bên mua'], ['auto', 'Logo bên bán, chưa có thì lấy bên mua'], ['none', 'Không hiện logo']];
    d.innerHTML = `<div class="dh"><h2>Cấu hình hóa đơn</h2></div><div class="cb"><div class="cl">
      <div class="ck3" role="tablist">${Object.keys(KINDS).map(k => `<button role="tab" data-kind="${k}" aria-selected="${k === kind}">${KINDS[k]}</button>`).join('')}</div>
      <h3>Màu của mẫu ${KINDS[kind].toLowerCase()}</h3><div class="sw">${Object.entries(PALETTES).map(([k, p]) => `<label><input type="radio" name="color" value="${k}" ${t.color === k ? 'checked' : ''}><i style="background:linear-gradient(90deg,${p.deep} 50%,${p.head} 50%)"></i>${p.n}</label>`).join('')}</div>
      <label class="f"><span>Logo trên mẫu này</span><select data-src>${src.map(s => `<option value="${s[0]}" ${t.logo === s[0] ? 'selected' : ''}>${s[1]}</option>`).join('')}</select></label>
      <h3>Logo theo đơn vị</h3><p>Mỗi khách hàng, nhà cung cấp có một logo riêng. Hóa đơn tự lấy logo theo mã số thuế. Dùng chung cho cả ba mẫu.</p>
      ${draft.brands.map((b, i) => `<div class="br" data-n="${i}"><div class="logo">${thumb(b)}</div><div class="g">
        <label class="f s2"><span>Mã số thuế</span><input data-k="tax" list="taxes" value="${esc(b.tax)}" autocomplete="off"></label><label class="f s4"><span>Tên đơn vị</span><input data-k="name" value="${esc(b.name)}" autocomplete="off"></label>
        <label class="f"><span>Link logo</span><input data-k="logo" inputmode="url" value="${up(b) ? '' : esc(b.logo)}" placeholder="${up(b) ? 'Đang dùng ảnh tải từ máy' : 'https://...'}" autocomplete="off"></label></div>
        <div class="ba"><label class="lnk">Chọn ảnh từ máy<input type="file" accept="image/*" data-up></label><button class="lnk" data-rm>Xóa</button></div></div>`).join('')}
      <button class="btn" data-add>Thêm đơn vị</button><datalist id="taxes">${[...known()].map(([x, n]) => `<option value="${esc(x)}">${esc(n)}</option>`).join('')}</datalist></div>
      <div class="cp"><div class="sheet"></div></div></div>
      <ul class="errs" id="cerr" role="alert"></ul><div class="df"><button class="btn" data-no>Hủy</button><button class="btn pri" data-ok>Lưu cấu hình</button></div>`;
    d.querySelector('.cl').scrollTop = top;
  }
  function preview() {
    const s = d.querySelector('.sheet'), L = app.state().lists[kind]; if (!s) return;
    const r = L[app.state().idx[kind]] || L[0] || record({ kind, seller: party(app.state().profile), items: [item()] });
    s.innerHTML = render(r)[0].replace(/ data-go="[^"]*"/g, '');
    s.style.zoom = Math.max(.2, (d.querySelector('.cp').clientWidth - 32) / 794);
  }
  const row = e => { const x = e.target.closest('[data-n]'); return x && draft.brands[+x.dataset.n]; };
  d.addEventListener('input', e => {
    const k = e.target.dataset.k, b = row(e); if (!k || !b) return;
    b[k] = e.target.value.trim();
    if (k === 'tax' && !b.name && known().get(b.tax)) { b.name = known().get(b.tax); e.target.closest('.br').querySelector('[data-k=name]').value = b.name; }
    clearTimeout(wait); const box = e.target.closest('.br').querySelector('.logo');
    wait = setTimeout(() => { if (!draft) return; if (k === 'logo') { box.classList.remove('bad'); box.innerHTML = thumb(b); } preview(); }, 300);
  });
  d.addEventListener('change', async e => {
    const t = e.target;
    if (t.name === 'color') { draft.tpl[kind].color = t.value; preview(); }
    if (t.matches('[data-src]')) { draft.tpl[kind].logo = t.value; preview(); }
    if (t.matches('[data-up]') && t.files[0]) {
      const b = row(e), url = URL.createObjectURL(t.files[0]), im = new Image(); im.src = url;
      try {
        await im.decode(); const w = im.naturalWidth || 480, h = im.naturalHeight || 480, z = Math.min(1, 480 / Math.max(w, h)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w * z)); c.height = Math.max(1, Math.round(h * z)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        b.logo = c.toDataURL('image/png'); if (draft) { draw(); preview(); }
      } catch (x) { fail(['Không đọc được ảnh này. Hãy dùng file PNG hoặc JPG.']); }
      URL.revokeObjectURL(url);
    }
  });
  const fail = a => { const u = d.querySelector('#cerr'); if (u) u.innerHTML = a.map(x => `<li>${esc(x)}</li>`).join(''); };
  d.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.kind) { kind = b.dataset.kind; draw(); preview(); }
    if ('add' in b.dataset) { draft.brands.push({ tax: '', name: '', logo: '' }); draw(); const l = d.querySelector('.cl'); l.scrollTop = l.scrollHeight; d.querySelector('.br:nth-last-of-type(1) [data-k=tax]').focus({ preventScroll: true }); }
    if ('rm' in b.dataset) { draft.brands.splice(+b.closest('[data-n]').dataset.n, 1); draw(); preview(); }
    if ('no' in b.dataset) d.close();
    if ('ok' in b.dataset) {
      const L = draft.brands.filter(x => x.logo), er = [], seen = new Set();
      L.forEach(x => {
        const n = x.name || x.tax || 'Đơn vị chưa có tên', k = x.tax.replace(/[\s-]/g, '');
        if (!x.tax && !x.name) er.push('Có logo chưa nhập mã số thuế hoặc tên đơn vị');
        if (!logoUrl(x.logo)) er.push(n + ': link logo phải bắt đầu bằng http:// hoặc https://');
        if (k && seen.has(k)) er.push('Mã số thuế ' + x.tax + ' bị lặp'); seen.add(k);
      });
      if (er.length) return fail(er);
      const c = { tpl: draft.tpl, brands: L }; draft = null; d.close();
      app.undoable('Đã lưu cấu hình hóa đơn', () => { app.state().config = c; });
    }
  });
  d.addEventListener('close', () => { draft = null; d.innerHTML = ''; });
  return { open, fill };
};
