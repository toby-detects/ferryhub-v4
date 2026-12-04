(() => {
  const $ = id => document.getElementById(id);
  const form = $('rform'), cardsEl = $('cards');
  const CATS = [['regular', 'Regular'], ['student', 'Student'], ['senior', 'Senior Citizen'], ['child', 'Child'], ['pwd', 'PWD']];
  const CLS = [['local', 'Local'], ['tourist', 'Tourist']];
  const CAT_KEY = new Set(CATS.map(c => c[0]));
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const esc = UI.esc;
  const me = UI.profile(), PORT = me.port, OTHER = PORT === 'ANILAO' ? 'TINGLOY' : 'ANILAO';
  const P = [];
  let seq = 0, reqSlots = 0, submissionKey = uuid(), busy = false;

  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    return '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
  }
  function addDays(n) {
    const [y, m, d] = Time.today().split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
  }
  function clearField(p, key) {
    const w = p.card && p.card.querySelector(`[data-f="${key}"]`);
    if (w) V.setErr(w, '');
  }
  function note(msg) {
    const n = $('result');
    n.hidden = !msg; n.className = 'notice bad'; n.textContent = msg;
    if (msg) n.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function setBusy(on) {
    busy = on;
    const b = $('submit');
    b.disabled = on; b.textContent = on ? 'Registering…' : 'Register passengers';
    $('clear').disabled = on; $('addPax').disabled = on;
  }

  if (!PORT || !['ANILAO', 'TINGLOY'].includes(PORT)) {
    $('scope').textContent = 'Your account has no valid port assigned. Ask an administrator to assign a port before registering passengers.';
    $('submit').disabled = true; $('addPax').disabled = true;
    return;
  }

  $('fromPort').textContent = UI.portLabel(PORT);
  $('toPort').textContent = UI.portLabel(OTHER);
  $('scope').textContent = `Register a passenger in person at ${UI.portLabel(PORT)}.`;
  $('date').min = Time.today(); $('date').max = addDays(60); $('date').value = Time.today();

  function cardHtml(p, n) {
    const id = k => `${k}-${p.id}`, cat = p.category;
    return `<fieldset class="pcard" data-pid="${p.id}">
      <legend>Passenger <span class="pn">${n}</span></legend>
      <button type="button" class="iconbtn remove" data-remove aria-label="Remove passenger ${n}">&#10005;</button>
      <div class="pfields">
        <div class="field" data-f="category"><label for="${id('cat')}">Category <i>*</i></label>
          <select id="${id('cat')}" name="category">${CATS.map(([v, l]) => `<option value="${v}"${v === cat ? ' selected' : ''}>${l}</option>`).join('')}</select><p class="err" hidden></p></div>
        <div class="field span2" data-f="name"><label for="${id('nm')}">Full name <i>*</i></label>
          <input id="${id('nm')}" name="name" maxlength="100" autocomplete="off" placeholder="First name Middle name Last name"><p class="err" hidden></p></div>
        <div class="field" data-f="age"><label for="${id('ag')}">Age <i>*</i></label>
          <input id="${id('ag')}" name="age" type="number" min="1" max="120" inputmode="numeric"><p class="err" hidden></p></div>
        <div class="field" data-f="cls"><label for="${id('cl')}">Local or Tourist <i>*</i></label>
          <select id="${id('cl')}" name="cls"><option value="">Select</option>${CLS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select><p class="err" hidden></p></div>
        <div class="field span3" data-f="email"><label for="${id('em')}">Email <i>*</i></label>
          <input id="${id('em')}" name="email" type="email" inputmode="email" autocomplete="email" maxlength="254"><p class="err" hidden></p></div>
        <p class="hint span4 childHint" hidden>Email is not required for a child passenger.</p>
      </div>
      <p class="addrhead">Address</p>
      <div class="addr">
        <div class="field" data-f="rg"><label for="${id('rg')}">Region <i>*</i></label><select id="${id('rg')}" name="rg"></select><p class="err" hidden></p></div>
        <div class="field" data-f="pv"><label for="${id('pv')}">Province <i>*</i></label><select id="${id('pv')}" name="pv"></select><p class="err" hidden></p></div>
        <div class="field" data-f="ct"><label for="${id('ct')}">City / Municipality <i>*</i></label><select id="${id('ct')}" name="ct"></select><p class="err" hidden></p></div>
        <div class="field" data-f="bg"><label for="${id('bg')}">Barangay <i>*</i></label><select id="${id('bg')}" name="bg"></select><p class="err" hidden></p></div>
        <div class="field wide" data-f="street"><label for="${id('st')}">House no., street <small>(optional)</small></label>
          <input id="${id('st')}" name="street" maxlength="120" autocomplete="off"><p class="err" hidden></p></div>
      </div>
    </fieldset>`;
  }

  function syncChild(p) {
    const kid = p.category === 'child';
    p.card.querySelector('[data-f="email"]').hidden = kid;
    p.card.querySelector('.childHint').hidden = !kid;
    const em = p.card.querySelector('[name="email"]');
    em.disabled = kid;
    if (kid) { em.value = ''; p.email = ''; clearField(p, 'email'); }
  }

  function bindCard(p) {
    const q = s => p.card.querySelector(s);
    const cat = q('[name="category"]');
    cat.addEventListener('change', () => { p.category = cat.value; clearField(p, 'category'); syncChild(p); });
    ['name', 'age', 'cls', 'email'].forEach(name => {
      const el = q(`[name="${name}"]`);
      const h = () => { p[name] = el.value; clearField(p, name); };
      el.addEventListener('input', h); el.addEventListener('change', h);
    });
    const street = q('[name="street"]');
    street.addEventListener('input', () => { p.street = street.value; clearField(p, 'street'); });
    p.ab = bindAddress(p.card, p, idx => {
      const keys = ['rg', 'pv', 'ct', 'bg'];
      for (let i = idx; i < keys.length; i++) clearField(p, keys[i]);
    });
    p.ab.init();
    syncChild(p);
  }

  function addPax() {
    const p = { id: ++seq, category: 'regular', name: '', age: '', cls: '', email: '', street: '', rc: '', rn: '', pc: '', pn: '', cc: '', cn: '', bc: '', bn: '' };
    P.push(p);
    cardsEl.insertAdjacentHTML('beforeend', cardHtml(p, P.length));
    p.card = cardsEl.querySelector(`[data-pid="${p.id}"]`);
    bindCard(p);
    renumber();
  }

  function renumber() {
    [...cardsEl.querySelectorAll('.pcard')].forEach((card, i) => {
      card.querySelector('.pn').textContent = i + 1;
      const b = card.querySelector('[data-remove]');
      b.hidden = P.length === 1;
      b.setAttribute('aria-label', `Remove passenger ${i + 1}`);
    });
    $('paxCount').textContent = P.length ? `(${P.length})` : '';
  }

  cardsEl.addEventListener('click', e => {
    const b = e.target.closest('[data-remove]'); if (!b || P.length === 1) return;
    const pid = Number(b.closest('.pcard').dataset.pid), i = P.findIndex(x => x.id === pid);
    if (i < 0) return;
    P[i].card.remove(); P.splice(i, 1); renumber();
  });

  function read(p) {
    const q = s => p.card.querySelector(s);
    p.category = q('[name="category"]').value;
    ['name', 'age', 'cls', 'email', 'street'].forEach(k => { p[k] = q(`[name="${k}"]`).value; });
  }

  function check(p) {
    const e = {};
    const n = String(p.name || '').trim().replace(/\s+/g, ' ');
    if (!n) e.name = 'Enter the full name.';
    else if (n.length < 2) e.name = 'Enter the full name.';
    else if (n.length > 100) e.name = 'The name is too long.';
    else if (/\d/.test(n)) e.name = 'The name cannot contain numbers.';
    const age = String(p.age || '').trim();
    if (!age) e.age = 'Enter the age.';
    else if (!V.int(p.age) || +p.age < 1 || +p.age > 120) e.age = 'Enter an age from 1 to 120.';
    else if (p.category === 'senior' && +p.age < 60) e.age = 'Senior citizens must be 60 or older.';
    else if (p.category === 'child' && +p.age > 11) e.age = 'Children must be 11 or younger.';
    if (!CAT_KEY.has(p.category)) e.category = 'Choose a category.';
    if (!p.cls) e.cls = 'Choose Local or Tourist.';
    if (p.category !== 'child') {
      const m = String(p.email || '').trim();
      if (!m) e.email = 'Enter the email address.';
      else if (m.length > 254 || !EMAIL.test(m)) e.email = 'Enter a valid email address.';
    }
    if (!p.rc) e.rg = 'Choose a region.';
    if (!p.pc) e.pv = 'Choose a province.';
    if (!p.cc) e.ct = 'Choose a city or municipality.';
    if (!p.bc) e.bg = 'Choose a barangay.';
    if (String(p.street || '').length > 120) e.street = 'House no. / street is too long.';
    return e;
  }

  function showErrors(p) {
    read(p);
    const er = check(p);
    ['category', 'name', 'age', 'cls', 'email', 'rg', 'pv', 'ct', 'bg', 'street'].forEach(k => {
      const w = p.card.querySelector(`[data-f="${k}"]`);
      if (w) V.setErr(w, er[k] || '');
    });
    return er;
  }

  async function loadSlots() {
    const date = $('date').value, sel = $('time'), id = ++reqSlots;
    V.setErr(sel.closest('.field'), '');
    $('slotNote').textContent = '';
    if (!date) { sel.innerHTML = '<option value="">Select a date first</option>'; sel.disabled = true; return; }
    sel.disabled = true; sel.innerHTML = '<option value="">Loading departure times…</option>';
    try {
      const r = await fetch('/api/slots?port=' + encodeURIComponent(PORT) + '&date=' + encodeURIComponent(date), { headers: { Accept: 'application/json' } });
      const j = await r.json().catch(() => ({}));
      if (id !== reqSlots) return;
      if (!r.ok) throw new Error(j.message || 'Could not load departure times.');
      const list = Array.isArray(j.slots) ? j.slots : [];
      if (!list.length) {
        sel.innerHTML = '<option value="">No available departures</option>';
        $('slotNote').textContent = 'There are no open departure times for this date. Choose another date.';
        return;
      }
      sel.innerHTML = '<option value="">Select a departure time</option>' + list.map(s =>
        `<option value="${esc(s.time)}">${Time.label(s.time)} — ${s.remaining} seat${s.remaining === 1 ? '' : 's'} left</option>`).join('');
      sel.disabled = false;
      $('slotNote').textContent = `${list.length} open departure time${list.length === 1 ? '' : 's'} for ${Time.longDate(date)}.`;
    } catch (e) {
      if (id !== reqSlots) return;
      sel.innerHTML = '<option value="">Could not load times</option>';
      $('slotNote').textContent = e && e.message ? e.message : 'Could not load departure times.';
    }
  }

  function payload() {
    return {
      submission_key: submissionKey,
      travel_date: $('date').value,
      depart_time: $('time').value,
      passengers: P.map(p => {
        read(p);
        return {
          category: p.category,
          name: String(p.name || '').trim().replace(/\s+/g, ' '),
          age: Number(p.age),
          classification: p.cls,
          email: p.category === 'child' ? '' : String(p.email || '').trim().toLowerCase(),
          street: String(p.street || '').trim(),
          address: {
            region: { code: p.rc, name: p.rn }, province: { code: p.pc, name: p.pn },
            city: { code: p.cc, name: p.cn }, barangay: { code: p.bc, name: p.bn }
          }
        };
      })
    };
  }

  function resetForm() {
    P.forEach(p => p.card.remove()); P.length = 0;
    cardsEl.innerHTML = ''; $('result').hidden = true;
    submissionKey = uuid();
    $('date').value = Time.today();
    $('time').innerHTML = '<option value="">Select a date first</option>'; $('time').disabled = true;
    addPax(); loadSlots();
  }

  $('date').addEventListener('change', () => { V.setErr($('date').closest('.field'), ''); loadSlots(); });
  $('time').addEventListener('change', () => V.setErr($('time').closest('.field'), ''));
  $('addPax').addEventListener('click', () => { if (busy) return; if (P.length < 20) addPax(); else UI.toast('A registration can have up to 20 passengers.', 'warn'); });
  $('clear').addEventListener('click', () => { if (!busy) resetForm(); });
  $('done').addEventListener('close', resetForm);
  $('doneNext').addEventListener('click', () => $('done').close());

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    note('');
    const date = $('date').value, time = $('time').value;
    const dateBad = !date || date < Time.today() || date > addDays(60);
    V.setErr($('date').closest('.field'), !date ? 'Choose a departure date.' : dateBad ? 'Choose a date from today up to 60 days ahead.' : '');
    V.setErr($('time').closest('.field'), !time ? 'Choose a departure time.' : '');
    let first = null, firstKey = '';
    P.forEach(p => {
      const er = showErrors(p);
      const keys = Object.keys(er);
      if (keys.length && !first) { first = p; firstKey = keys[0]; }
    });
    if (dateBad || !time) {
      const el = dateBad ? $('date') : $('time');
      el.focus(); note(dateBad ? 'Choose a departure date from today up to 60 days ahead.' : 'Choose a departure time.'); return;
    }
    if (first) {
      const w = first.card.querySelector(`[data-f="${firstKey}"]`);
      const el = w && w.querySelector('input:not([disabled]),select:not([disabled]),textarea,button');
      if (el) el.focus();
      if (w) w.scrollIntoView({ block: 'center', behavior: 'smooth' });
      note('Complete the highlighted passenger details.'); return;
    }
    if (P.every(p => p.category === 'child')) { note('A registration needs at least one passenger who is not a child.'); return; }

    setBusy(true);
    try {
      const out = await Staff.api('passengers.register', { method: 'POST', body: payload() });
      $('doneReg').textContent = out.regNo;
      $('doneTrip').textContent = `${UI.portLabel(PORT)} → ${UI.portLabel(OTHER)}, ${Time.longDate(date)}, ${Time.label(time)}`;
      $('donePax').textContent = `${P.length} passenger${P.length === 1 ? '' : 's'}`;
      $('doneTicket').href = '../../pages/ticket.html?t=' + encodeURIComponent(out.token);
      $('done').showModal();
      submissionKey = uuid();
    } catch (err) {
      note(UI.err(err));
    } finally { setBusy(false); }
  });

  addPax();
  loadSlots();
})();
