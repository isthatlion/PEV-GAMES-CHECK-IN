/* Mini PEV Check — screens and navigation. */
'use strict';

const app = document.getElementById('app');
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const nowISO = () => new Date().toISOString();

/* ---------- Crew session (who is using this device) ---------- */
const Session = {
  KEY: 'minipev.crew',
  get() {
    try {
      return JSON.parse(localStorage.getItem(this.KEY));
    } catch {
      return null;
    }
  },
  crewName() {
    return this.get()?.name || 'Crew';
  },
  unlock(name) {
    localStorage.setItem(this.KEY, JSON.stringify({ name, at: nowISO() }));
  },
  lock() {
    localStorage.removeItem(this.KEY);
  },
};

/* ---------- Helpers ---------- */
const roleLabel = (id) => CONFIG.roles.find((r) => r.id === id)?.label || id;
const fullName = (p) => `${p.firstName || ''} ${p.lastName || ''}`.trim() || 'Unnamed';
const fmtTime = (iso) =>
  iso ? new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
const roleBadge = (role) => `<span class="badge role-${esc(role)}">${esc(roleLabel(role))}</span>`;
const checklistFor = (kind) => (kind === 'device' ? CONFIG.deviceChecklist : kind === 'gear' ? CONFIG.gearChecklist : null);
const inspTitle = (kind) => (kind === 'device' ? 'Device inspection' : 'Gear inspection');
const inspState = (c) => (!c ? 'todo' : c.result === 'pass' ? 'done' : 'fail');

function steps(p) {
  const list = [
    { key: 'waiver', short: 'Waiver', label: 'Waiver signed', state: p.waiver ? 'done' : 'todo' },
    { key: 'checkin', short: 'In', label: 'Checked in', state: p.checkedInAt ? 'done' : 'todo' },
  ];
  if (p.role === 'racer') {
    list.push({ key: 'device', short: 'Device', label: 'Device inspection', state: inspState(p.deviceCheck) });
    list.push({ key: 'gear', short: 'Gear', label: 'Gear inspection', state: inspState(p.gearCheck) });
  }
  return list;
}
const isCleared = (p) => steps(p).every((s) => s.state === 'done');

function attentionReason(p) {
  if (p.deviceCheck?.result === 'fail') return 'Failed device inspection';
  if (p.gearCheck?.result === 'fail') return 'Failed gear inspection';
  if (p.checkedInAt && !p.waiver) return 'Checked in without a waiver';
  if (p.role === 'racer' && p.checkedInAt && (!p.deviceCheck || !p.gearCheck)) return 'Checked in — awaiting inspection';
  return null;
}

const stepPills = (p) =>
  `<div class="pills">${steps(p)
    .map((s) => `<span class="pill st-${s.state}" title="${esc(s.label)}">${s.state === 'done' ? '✓' : s.state === 'fail' ? '✕' : '○'} ${esc(s.short)}</span>`)
    .join('')}</div>`;

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 300);
  }, 2600);
}

function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const ICONS = {
  dashboard: '<path d="M3 13h8V3H3zm0 8h8v-6H3zm10 0h8V11h-8zm0-18v6h8V3z"/>',
  people: '<path d="M16 11a4 4 0 1 0-4-4 4 4 0 0 0 4 4zm-8 0a3 3 0 1 0-3-3 3 3 0 0 0 3 3zm0 2c-2.3 0-7 1.2-7 3.5V19h7v-2.5c0-.9.4-2.1 2-3.1A10 10 0 0 0 8 13zm8 0c-2.7 0-8 1.3-8 4v2h16v-2c0-2.7-5.3-4-8-4z"/>',
  add: '<path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z"/>',
  settings: '<path d="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3h-4l-.4 2.7a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1a7.4 7.4 0 0 0 1.7 1L11 21h4l.4-2.7a7.4 7.4 0 0 0 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 1 1 3.5-3.5 3.5 3.5 0 0 1-3.5 3.5z"/>',
};
const tab = (key, href, label, active) =>
  `<a href="${href}" class="tab ${active === key ? 'on' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[key]}</svg><span>${label}</span></a>`;

function render(active, html) {
  app.innerHTML = `
    <header class="topbar">
      <a class="brand" href="#/">
        <span class="logo">⚡</span>
        <span class="brand-text"><strong>Mini PEV Check</strong><small>${esc(Store.eventName())}</small></span>
      </a>
      <nav class="tabs">
        ${tab('dashboard', '#/', 'Dashboard', active)}
        ${tab('people', '#/people', 'People', active)}
        ${tab('add', '#/add', 'Register', active)}
        ${tab('settings', '#/settings', 'Settings', active)}
      </nav>
    </header>
    <main class="view">${html}</main>`;
}

function notFound() {
  render('', `<div class="card empty"><h2>Not found</h2><p>That person may have been deleted.</p><a class="btn" href="#/people">Back to people</a></div>`);
}

/* ---------- Router ---------- */
let activePad = null;
function route() {
  activePad?.destroy();
  activePad = null;
  window.scrollTo(0, 0);
  if (!Session.get()) return viewLock();
  const [page = '', id, extra] = location.hash.replace(/^#\/?/, '').split('/');
  switch (page) {
    case '': return viewDashboard();
    case 'people': return viewPeople();
    case 'add': return viewForm();
    case 'edit': return viewForm(id);
    case 'person': return viewPerson(id);
    case 'waiver': return viewWaiver(id);
    case 'inspect': return viewInspect(id, extra);
    case 'settings': return viewSettings();
    default: location.hash = '#/';
  }
}
window.addEventListener('hashchange', route);

/* ---------- Lock screen ---------- */
function viewLock() {
  app.innerHTML = `
    <div class="lock">
      <form class="lock-card card" id="lockForm">
        <div class="logo big">⚡</div>
        <h1>Mini PEV Check</h1>
        <p class="muted">Crew access only</p>
        <label>Your name<input name="name" required autocomplete="name" placeholder="e.g. Sam – Gate A"></label>
        <label>Crew passcode<input name="code" type="password" required autocomplete="current-password"></label>
        <p class="error" id="lockErr"></p>
        <button class="btn primary block">Enter</button>
      </form>
    </div>`;
  $('#lockForm').onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    if (String(f.get('code')).trim() !== CONFIG.crewPasscode) {
      $('#lockErr').textContent = 'Wrong passcode';
      return;
    }
    Session.unlock(String(f.get('name')).trim());
    route();
  };
}

/* ---------- Dashboard ---------- */
function stat(label, value, of, tone = '') {
  const pct = of ? Math.round((value / of) * 100) : 0;
  return `<div class="stat card ${tone}">
    <div class="stat-label">${esc(label)}</div>
    <div class="stat-value">${value}${of !== undefined ? `<span> / ${of}</span>` : ''}</div>
    ${of !== undefined ? `<div class="bar"><i style="width:${pct}%"></i></div>` : ''}
  </div>`;
}

function viewDashboard() {
  const people = Store.all();
  const racers = people.filter((p) => p.role === 'racer');
  const count = (list, f) => list.filter(f).length;
  const attention = people.map((p) => ({ p, why: attentionReason(p) })).filter((x) => x.why);

  const roleRows = CONFIG.roles
    .map((r) => {
      const list = people.filter((p) => p.role === r.id);
      return `<tr>
        <td><a href="#/people" data-role="${r.id}">${roleBadge(r.id)}</a></td>
        <td>${list.length}</td>
        <td>${count(list, (p) => p.waiver)}</td>
        <td>${count(list, (p) => p.checkedInAt)}</td>
        <td><strong>${count(list, isCleared)}</strong></td>
      </tr>`;
    })
    .join('');

  render('dashboard', `
    <div class="page-head">
      <h1>${esc(Store.eventName())}</h1>
      <p class="muted">Signed in as ${esc(Session.crewName())}</p>
    </div>
    <div class="stats">
      ${stat('Racers cleared to race', count(racers, isCleared), racers.length, 'hero')}
      ${stat('Waivers signed', count(people, (p) => p.waiver), people.length)}
      ${stat('Checked in', count(people, (p) => p.checkedInAt), people.length)}
      ${stat('Everyone cleared', count(people, isCleared), people.length)}
    </div>
    <div class="quick">
      <a class="btn primary" href="#/add">+ Register person</a>
      <a class="btn" href="#/people">Find person</a>
    </div>

    <h2>By group</h2>
    <div class="card flush">
      <table class="grid">
        <thead><tr><th>Group</th><th>Total</th><th>Waiver</th><th>In</th><th>Cleared</th></tr></thead>
        <tbody>${roleRows}</tbody>
      </table>
    </div>

    <h2>Needs attention ${attention.length ? `<span class="count">${attention.length}</span>` : ''}</h2>
    ${
      attention.length
        ? `<div class="list">${attention
            .map(({ p, why }) => `<a class="row" href="#/person/${p.id}">
              <div class="row-main"><div class="name">${esc(fullName(p))} ${p.bib ? `<span class="bib">#${esc(p.bib)}</span>` : ''}</div>
              <div class="meta">${roleBadge(p.role)} <span class="warn-text">${esc(why)}</span></div></div>
              <span class="chev">›</span></a>`)
            .join('')}</div>`
        : `<div class="card empty"><p>All clear — nothing needs attention.</p></div>`
    }
  `);
  $$('[data-role]').forEach((a) => (a.onclick = () => (peopleFilter.role = a.dataset.role)));
}

/* ---------- People list ---------- */
const peopleFilter = { q: '', role: 'all', status: 'all' };

function filteredPeople() {
  const q = peopleFilter.q.trim().toLowerCase();
  return Store.all()
    .filter((p) => peopleFilter.role === 'all' || p.role === peopleFilter.role)
    .filter((p) => peopleFilter.status === 'all' || (peopleFilter.status === 'cleared') === isCleared(p))
    .filter((p) => !q || [fullName(p), p.bib, p.phone, p.email, p.deviceDesc].some((v) => String(v || '').toLowerCase().includes(q)))
    .sort((a, b) => (a.lastName || '').localeCompare(b.lastName || '') || (a.firstName || '').localeCompare(b.firstName || ''));
}

function personRow(p) {
  return `<a class="row" href="#/person/${p.id}">
    <div class="row-main">
      <div class="name">${esc(fullName(p))} ${p.bib ? `<span class="bib">#${esc(p.bib)}</span>` : ''}</div>
      <div class="meta">${roleBadge(p.role)} ${isCleared(p) ? '<span class="ok-text">Cleared</span>' : ''}</div>
    </div>
    ${stepPills(p)}
  </a>`;
}

function viewPeople() {
  const all = Store.all();
  const chip = (group, value, label, n) =>
    `<button type="button" class="chip ${peopleFilter[group] === value ? 'on' : ''}" data-group="${group}" data-value="${value}">${esc(label)}${n !== undefined ? ` <span>${n}</span>` : ''}</button>`;

  render('people', `
    <div class="page-head row-between">
      <h1>People</h1>
      <a class="btn primary sm" href="#/add">+ Register</a>
    </div>
    <input id="q" class="search" type="search" placeholder="Search name, bib #, phone, device…" value="${esc(peopleFilter.q)}" autocomplete="off">
    <div class="chips">
      ${chip('role', 'all', 'Everyone', all.length)}
      ${CONFIG.roles.map((r) => chip('role', r.id, r.plural, all.filter((p) => p.role === r.id).length)).join('')}
    </div>
    <div class="chips">
      ${chip('status', 'all', 'Any status')}
      ${chip('status', 'pending', 'Not cleared')}
      ${chip('status', 'cleared', 'Cleared')}
    </div>
    <div id="list" class="list"></div>
  `);

  const draw = () => {
    const list = filteredPeople();
    $('#list').innerHTML = list.length
      ? list.map(personRow).join('')
      : `<div class="card empty"><p>${all.length ? 'No one matches.' : 'No one registered yet.'}</p><a class="btn primary" href="#/add">+ Register person</a></div>`;
  };
  $('#q').oninput = (e) => {
    peopleFilter.q = e.target.value;
    draw();
  };
  $$('.chip').forEach(
    (c) =>
      (c.onclick = () => {
        peopleFilter[c.dataset.group] = c.dataset.value;
        $$(`.chip[data-group="${c.dataset.group}"]`).forEach((x) => x.classList.toggle('on', x === c));
        draw();
      })
  );
  draw();
}

/* ---------- Register / edit form ---------- */
function viewForm(id) {
  const p = id ? Store.get(id) : null;
  if (id && !p) return notFound();
  const v = p || { role: 'racer' };
  const val = (k) => `value="${esc(v[k])}"`;

  render(p ? 'people' : 'add', `
    ${p ? `<a class="back" href="#/person/${p.id}">‹ ${esc(fullName(p))}</a>` : ''}
    <div class="page-head"><h1>${p ? 'Edit details' : 'Register person'}</h1></div>
    <form id="pf" class="card form" novalidate>
      <div class="seg" role="radiogroup" aria-label="Role">
        ${CONFIG.roles.map((r) => `<label><input type="radio" name="role" value="${r.id}" ${v.role === r.id ? 'checked' : ''}><span>${r.label}</span></label>`).join('')}
      </div>
      <div class="grid2">
        <label>First name<input name="firstName" required autocomplete="off" ${val('firstName')}></label>
        <label>Last name<input name="lastName" required autocomplete="off" ${val('lastName')}></label>
        <label>Phone<input name="phone" type="tel" autocomplete="off" ${val('phone')}></label>
        <label>Email<input name="email" type="email" autocomplete="off" ${val('email')}></label>
      </div>
      <label class="check"><input type="checkbox" name="isMinor" ${v.isMinor ? 'checked' : ''}> Under 18 — a parent or guardian must sign the waiver</label>
      <div class="grid2" data-show="minor">
        <label>Parent / guardian name<input name="guardianName" ${val('guardianName')}></label>
        <label>Parent / guardian phone<input name="guardianPhone" type="tel" ${val('guardianPhone')}></label>
      </div>

      <h3>Emergency contact</h3>
      <div class="grid2">
        <label>Name<input name="emergencyName" ${val('emergencyName')}></label>
        <label>Phone<input name="emergencyPhone" type="tel" ${val('emergencyPhone')}></label>
      </div>

      <div data-show="racer">
        <h3>Race info</h3>
        <div class="grid2">
          <label>Bib / race number<input name="bib" inputmode="numeric" ${val('bib')}></label>
          <label>Device type
            <select name="deviceType">
              <option value="">Choose…</option>
              ${CONFIG.deviceTypes.map((t) => `<option ${v.deviceType === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
            </select>
          </label>
        </div>
        <label>Device make / model<input name="deviceDesc" placeholder="e.g. Onewheel GT, Evolve Hadean" ${val('deviceDesc')}></label>
      </div>

      <label>Notes<textarea name="notes" rows="2">${esc(v.notes)}</textarea></label>
      <p class="error" id="formErr"></p>
      <div class="form-actions">
        <a class="btn" href="${p ? `#/person/${p.id}` : '#/'}">Cancel</a>
        <button class="btn primary">${p ? 'Save changes' : 'Register'}</button>
      </div>
    </form>`);

  const form = $('#pf');
  const el = (n) => form.elements.namedItem(n);
  const sync = () => {
    const racer = el('role').value === 'racer';
    const minor = el('isMinor').checked;
    $('[data-show=racer]', form).hidden = !racer;
    $('[data-show=minor]', form).hidden = !minor;
    el('emergencyName').required = el('emergencyPhone').required = racer;
    el('bib').required = el('deviceType').required = racer;
    el('guardianName').required = minor;
  };
  form.onchange = sync;
  sync();

  form.onsubmit = (e) => {
    e.preventDefault();
    const missing = $$('input, select', form).filter((i) => i.required && !i.closest('[hidden]') && !i.value.trim());
    $$('.invalid', form).forEach((i) => i.classList.remove('invalid'));
    if (missing.length) {
      missing.forEach((i) => i.classList.add('invalid'));
      missing[0].focus();
      $('#formErr').textContent = 'Please fill in the highlighted fields.';
      return;
    }
    const f = {};
    for (const [k, value] of new FormData(form)) f[k] = String(value).trim();
    f.isMinor = el('isMinor').checked;
    if (!f.isMinor) f.guardianName = f.guardianPhone = '';
    if (f.role !== 'racer') f.bib = f.deviceType = f.deviceDesc = '';
    if (f.bib && Store.all().some((o) => o.id !== p?.id && o.role === 'racer' && o.bib === f.bib)) {
      el('bib').classList.add('invalid');
      $('#formErr').textContent = `Bib #${f.bib} is already taken.`;
      return;
    }
    if (p) {
      Store.update(p.id, f, 'Edited details');
      toast('Saved');
      location.hash = `#/person/${p.id}`;
    } else {
      const n = Store.add(f);
      toast(`${fullName(n)} registered`);
      location.hash = `#/person/${n.id}`;
    }
  };
}

/* ---------- Person detail ---------- */
function waiverCard(p) {
  const w = p.waiver;
  let body;
  if (!w) {
    body = `<p class="muted">Not signed yet.${p.isMinor ? ' Parent or guardian must sign.' : ''}</p>
      <div class="actions">
        <a class="btn primary" href="#/waiver/${p.id}">Sign waiver on this device</a>
        <button class="btn" data-act="paper-waiver">Paper waiver on file</button>
      </div>`;
  } else if (w.type === 'paper') {
    body = `<p>Paper waiver on file — recorded by ${esc(w.recordedBy)} · ${fmtTime(w.signedAt)}</p>
      <div class="actions"><button class="btn sm ghost" data-act="void-waiver">Void waiver</button></div>`;
  } else {
    body = `<p>Signed by <strong>${esc(w.signerName)}</strong>${w.signerIsGuardian ? ' (parent/guardian)' : ''} · ${fmtTime(w.signedAt)}</p>
      <p class="muted small">Witnessed by ${esc(w.witnessedBy)} · version ${esc(w.version)}</p>
      ${w.signature ? `<img class="sig-img" src="${esc(w.signature)}" alt="Signature">` : ''}
      <div class="actions"><button class="btn sm ghost" data-act="void-waiver">Void waiver</button></div>`;
  }
  return stepCard('Waiver', w ? 'done' : 'todo', body);
}

function checkinCard(p) {
  const blocked = CONFIG.requireWaiverBeforeCheckin && !p.waiver;
  const body = p.checkedInAt
    ? `<p>Checked in by ${esc(p.checkedInBy)} · ${fmtTime(p.checkedInAt)}</p>
       <div class="actions"><button class="btn sm ghost" data-act="undo-checkin">Undo check-in</button></div>`
    : `<p class="muted">${blocked ? 'Waiver must be signed before check-in.' : 'Not checked in yet.'}</p>
       <div class="actions"><button class="btn primary" data-act="checkin" ${blocked ? 'disabled' : ''}>Check in now</button></div>`;
  return stepCard('Check-in', p.checkedInAt ? 'done' : 'todo', body);
}

function inspCard(p, kind) {
  const c = p[`${kind}Check`];
  const list = checklistFor(kind);
  const device = kind === 'device' && (p.deviceType || p.deviceDesc)
    ? `<p class="small">${esc([p.deviceType, p.deviceDesc].filter(Boolean).join(' — '))}</p>` : '';
  let body = device;
  if (!c) {
    body += `<p class="muted">Not inspected yet.</p>
      <div class="actions"><a class="btn primary" href="#/inspect/${p.id}/${kind}">Start inspection</a></div>`;
  } else {
    const failed = list.filter((i) => c.items?.[i.id] === 'fail');
    body += `<p><strong class="${c.result === 'pass' ? 'ok-text' : 'bad-text'}">${c.result === 'pass' ? 'PASSED' : 'FAILED'}</strong> · ${esc(c.by)} · ${fmtTime(c.at)}</p>
      ${failed.length ? `<ul class="fail-list">${failed.map((i) => `<li>${esc(i.label)}</li>`).join('')}</ul>` : ''}
      ${c.notes ? `<p class="note">${esc(c.notes)}</p>` : ''}
      <div class="actions"><a class="btn ${c.result === 'fail' ? 'primary' : 'sm ghost'}" href="#/inspect/${p.id}/${kind}">Re-inspect</a></div>`;
  }
  return stepCard(inspTitle(kind), inspState(c), body);
}

function stepCard(title, state, body) {
  const label = { done: 'Done', todo: 'To do', fail: 'Failed' }[state];
  return `<section class="card step st-${state}">
    <div class="step-head"><h3>${esc(title)}</h3><span class="status st-${state}">${label}</span></div>
    ${body}
  </section>`;
}

function infoCard(p) {
  const tel = (n) => (n ? `<a href="tel:${esc(n.replace(/[^\d+]/g, ''))}">${esc(n)}</a>` : '—');
  const rows = [
    ['Phone', tel(p.phone)],
    ['Email', p.email ? `<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>` : '—'],
    ['Emergency', p.emergencyName || p.emergencyPhone ? `${esc(p.emergencyName)} ${tel(p.emergencyPhone)}` : '—'],
  ];
  if (p.isMinor) rows.push(['Guardian', `${esc(p.guardianName)} ${tel(p.guardianPhone)}`]);
  if (p.notes) rows.push(['Notes', esc(p.notes)]);
  rows.push(['Registered', fmtTime(p.createdAt)]);
  return `<section class="card">
    <div class="step-head"><h3>Details</h3><a class="btn sm" href="#/edit/${p.id}">Edit</a></div>
    <dl class="info">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
  </section>`;
}

function viewPerson(id) {
  const p = Store.get(id);
  if (!p) return notFound();
  const cleared = isCleared(p);
  const log = [...(p.log || [])].reverse();

  render('people', `
    <a class="back" href="#/people">‹ People</a>
    <section class="card person-head">
      <div>
        <h1>${esc(fullName(p))}</h1>
        <div class="meta">${roleBadge(p.role)} ${p.bib ? `<span class="bib">#${esc(p.bib)}</span>` : ''} ${p.isMinor ? '<span class="badge minor">Minor</span>' : ''}</div>
      </div>
      <div class="banner ${cleared ? 'ok' : 'no'}">${cleared ? (p.role === 'racer' ? '✓ CLEARED TO RACE' : '✓ CLEARED') : 'NOT CLEARED'}</div>
      ${stepPills(p)}
    </section>
    <div class="step-grid">
      ${waiverCard(p)}
      ${checkinCard(p)}
      ${p.role === 'racer' ? inspCard(p, 'device') + inspCard(p, 'gear') : ''}
    </div>
    ${infoCard(p)}
    <section class="card">
      <h3>Activity</h3>
      <ul class="log">${log.map((l) => `<li><span>${esc(l.action)}</span><small>${esc(l.by)} · ${fmtTime(l.at)}</small></li>`).join('')}</ul>
    </section>
    <div class="danger-zone"><button class="btn sm danger" data-act="delete">Delete person</button></div>
  `);

  $('.view').onclick = (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const name = fullName(p);
    const crew = Session.crewName();
    switch (b.dataset.act) {
      case 'checkin':
        Store.update(id, { checkedInAt: nowISO(), checkedInBy: crew }, 'Checked in');
        toast(`${name} checked in`);
        break;
      case 'undo-checkin':
        if (!confirm(`Undo check-in for ${name}?`)) return;
        Store.update(id, { checkedInAt: null, checkedInBy: null }, 'Check-in undone');
        break;
      case 'paper-waiver':
        if (!confirm(`Confirm a signed paper waiver for ${name} is on file?`)) return;
        Store.update(id, { waiver: { type: 'paper', signedAt: nowISO(), recordedBy: crew, signerName: name, version: CONFIG.waiverVersion } }, 'Paper waiver recorded');
        break;
      case 'void-waiver':
        if (!confirm(`Void ${name}'s waiver? They will need to sign again.`)) return;
        Store.update(id, { waiver: null }, 'Waiver voided');
        break;
      case 'delete':
        if (!confirm(`Delete ${name} and all their records? This can't be undone.`)) return;
        Store.remove(id);
        toast(`${name} deleted`);
        location.hash = '#/people';
        return;
    }
    route();
  };
}

/* ---------- Waiver signing ---------- */
function viewWaiver(id) {
  const p = Store.get(id);
  if (!p) return notFound();
  const text = CONFIG.waivers[p.role] || CONFIG.waivers.default;

  render('people', `
    <a class="back" href="#/person/${p.id}">‹ ${esc(fullName(p))}</a>
    <div class="page-head">
      <h1>${esc(roleLabel(p.role))} waiver</h1>
      <p class="muted">Hand the device to ${p.isMinor ? 'the parent or guardian' : 'the participant'} to read and sign.</p>
    </div>
    <form id="wf" class="card form">
      <p><strong>Event:</strong> ${esc(Store.eventName())}<br><strong>Participant:</strong> ${esc(fullName(p))}${p.isMinor ? ' (minor)' : ''}</p>
      <div class="waiver-text">${esc(text)}</div>
      <label>${p.isMinor ? 'Parent / guardian full name' : 'Your full name'}
        <input name="signer" required value="${esc(p.isMinor ? p.guardianName : fullName(p))}">
      </label>
      <label class="check"><input type="checkbox" name="agree"> I have read and agree to this waiver${p.isMinor ? ` on behalf of ${esc(fullName(p))}` : ''}.</label>
      <div class="sig-label row-between"><span>Signature</span><button type="button" class="btn sm ghost" id="sigClear">Clear</button></div>
      <div class="sig-wrap"><canvas id="sig"></canvas><span class="sig-hint">Sign here with your finger</span></div>
      <p class="error" id="wErr"></p>
      <div class="form-actions">
        <a class="btn" href="#/person/${p.id}">Cancel</a>
        <button class="btn primary">Submit signed waiver</button>
      </div>
    </form>`);

  const form = $('#wf');
  const pad = (activePad = SignaturePad($('#sig')));
  $('#sigClear').onclick = () => pad.clear();
  form.onsubmit = (e) => {
    e.preventDefault();
    const signer = form.elements.namedItem('signer').value.trim();
    const err = !signer ? 'Please enter the signer\'s full name.'
      : !form.elements.namedItem('agree').checked ? 'Please tick the box to agree.'
      : pad.isEmpty() ? 'Please sign in the box.' : '';
    if (err) return ($('#wErr').textContent = err);
    Store.update(
      id,
      {
        waiver: {
          type: 'digital',
          signedAt: nowISO(),
          signerName: signer,
          signerIsGuardian: !!p.isMinor,
          signature: pad.toDataURL(),
          version: CONFIG.waiverVersion,
          witnessedBy: Session.crewName(),
        },
      },
      `Waiver signed by ${signer}`
    );
    toast('Waiver signed — hand the device back to crew');
    location.hash = `#/person/${id}`;
  };
}

/* ---------- Safety inspection ---------- */
function viewInspect(id, kind) {
  const p = Store.get(id);
  const list = checklistFor(kind);
  if (!p || !list) return notFound();
  const answers = {};
  const device = kind === 'device' ? [p.deviceType, p.deviceDesc].filter(Boolean).join(' — ') : '';

  render('people', `
    <a class="back" href="#/person/${p.id}">‹ ${esc(fullName(p))}</a>
    <div class="page-head">
      <h1>${inspTitle(kind)}</h1>
      <p class="muted">${esc(fullName(p))}${p.bib ? ` · #${esc(p.bib)}` : ''}${device ? ` · ${esc(device)}` : ''}</p>
    </div>
    <div class="card flush checklist">
      ${list
        .map((item) => `<div class="ck-item" data-id="${item.id}">
          <div class="ck-text"><strong>${esc(item.label)}</strong>${item.hint ? `<small>${esc(item.hint)}</small>` : ''}</div>
          <div class="ck-btns">
            <button type="button" class="ck" data-v="pass">Pass</button>
            <button type="button" class="ck" data-v="fail">Fail</button>
            ${item.allowNA ? '<button type="button" class="ck" data-v="na">N/A</button>' : ''}
          </div>
        </div>`)
        .join('')}
    </div>
    <div class="card form">
      <label>Notes<textarea id="inNotes" rows="3" placeholder="What failed and what needs fixing…"></textarea></label>
      <div class="insp-summary" id="summary"></div>
      <p class="error" id="iErr"></p>
      <div class="form-actions">
        <a class="btn" href="#/person/${p.id}">Cancel</a>
        <button class="btn primary" id="submitInsp" disabled>Submit inspection</button>
      </div>
    </div>`);

  const update = () => {
    const done = Object.keys(answers).length;
    const fails = Object.values(answers).filter((v) => v === 'fail').length;
    const complete = done === list.length;
    $('#submitInsp').disabled = !complete;
    $('#summary').innerHTML = !complete
      ? `<span class="muted">${done} of ${list.length} items checked</span>`
      : fails
        ? `<span class="bad-text"><strong>Result: FAIL</strong> — ${fails} item${fails > 1 ? 's' : ''} failed</span>`
        : `<span class="ok-text"><strong>Result: PASS</strong></span>`;
  };
  $$('.ck-item').forEach((row) => {
    row.onclick = (e) => {
      const b = e.target.closest('.ck');
      if (!b) return;
      answers[row.dataset.id] = b.dataset.v;
      $$('.ck', row).forEach((x) => x.classList.toggle('on', x === b));
      row.dataset.state = b.dataset.v;
      update();
    };
  });
  update();

  $('#submitInsp').onclick = () => {
    const result = Object.values(answers).includes('fail') ? 'fail' : 'pass';
    const notes = $('#inNotes').value.trim();
    if (result === 'fail' && !notes) {
      $('#iErr').textContent = 'Add a note on what failed so the racer knows what to fix.';
      $('#inNotes').focus();
      return;
    }
    Store.update(
      id,
      { [`${kind}Check`]: { result, items: { ...answers }, notes, by: Session.crewName(), at: nowISO() } },
      `${inspTitle(kind)}: ${result.toUpperCase()}`
    );
    toast(`${inspTitle(kind)} ${result === 'pass' ? 'passed' : 'failed'}`);
    location.hash = `#/person/${id}`;
  };
}

/* ---------- Settings ---------- */
function toCSV(people) {
  const cols = [
    ['Role', (p) => roleLabel(p.role)],
    ['First name', (p) => p.firstName],
    ['Last name', (p) => p.lastName],
    ['Bib', (p) => p.bib],
    ['Phone', (p) => p.phone],
    ['Email', (p) => p.email],
    ['Minor', (p) => (p.isMinor ? 'Yes' : 'No')],
    ['Guardian', (p) => p.guardianName],
    ['Guardian phone', (p) => p.guardianPhone],
    ['Emergency contact', (p) => p.emergencyName],
    ['Emergency phone', (p) => p.emergencyPhone],
    ['Device type', (p) => p.deviceType],
    ['Device', (p) => p.deviceDesc],
    ['Waiver', (p) => p.waiver?.type || ''],
    ['Waiver signer', (p) => p.waiver?.signerName],
    ['Waiver signed at', (p) => p.waiver?.signedAt],
    ['Waiver version', (p) => p.waiver?.version],
    ['Checked in at', (p) => p.checkedInAt],
    ['Checked in by', (p) => p.checkedInBy],
    ['Device check', (p) => p.deviceCheck?.result],
    ['Device checked by', (p) => p.deviceCheck?.by],
    ['Device check notes', (p) => p.deviceCheck?.notes],
    ['Gear check', (p) => p.gearCheck?.result],
    ['Gear checked by', (p) => p.gearCheck?.by],
    ['Gear check notes', (p) => p.gearCheck?.notes],
    ['Cleared', (p) => (isCleared(p) ? 'Yes' : 'No')],
    ['Notes', (p) => p.notes],
  ];
  const cell = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@]/.test(s)) s = `'${s}`; // stop spreadsheet formula injection
    return `"${s.replace(/"/g, '""')}"`;
  };
  return [cols.map((c) => cell(c[0])).join(','), ...people.map((p) => cols.map((c) => cell(c[1](p))).join(','))].join('\r\n');
}

function sampleData() {
  const t = (minsAgo) => new Date(Date.now() - minsAgo * 60000).toISOString();
  const pass = (list) => Object.fromEntries(list.map((i) => [i.id, i.allowNA ? 'na' : 'pass']));
  const paper = (name) => ({ type: 'paper', signedAt: t(90), recordedBy: 'Sample', signerName: name, version: CONFIG.waiverVersion });
  const base = { phone: '416-555-0100', emergencyName: 'Jordan Lee', emergencyPhone: '416-555-0199', log: [{ at: t(120), by: 'Sample', action: 'Registered (sample data)' }] };
  return [
    { ...base, role: 'racer', firstName: 'Alex', lastName: 'Rivera', bib: '7', deviceType: 'Electric skateboard', deviceDesc: 'Evolve Hadean',
      waiver: paper('Alex Rivera'), checkedInAt: t(60), checkedInBy: 'Sample',
      deviceCheck: { result: 'pass', items: pass(CONFIG.deviceChecklist), by: 'Sample', at: t(50), notes: '' },
      gearCheck: { result: 'pass', items: pass(CONFIG.gearChecklist), by: 'Sample', at: t(48), notes: '' } },
    { ...base, role: 'racer', firstName: 'Priya', lastName: 'Shah', bib: '12', deviceType: 'Onewheel / one-wheeled board', deviceDesc: 'Onewheel GT',
      waiver: paper('Priya Shah'), checkedInAt: t(40), checkedInBy: 'Sample',
      deviceCheck: { result: 'fail', items: { ...pass(CONFIG.deviceChecklist), wheels: 'fail' }, by: 'Sample', at: t(30), notes: 'Tire pressure too low — re-inflate and come back.' } },
    { ...base, role: 'racer', firstName: 'Marcus', lastName: 'Chen', bib: '21', deviceType: 'Electric unicycle (EUC)', deviceDesc: 'Begode Master',
      waiver: paper('Marcus Chen'), checkedInAt: t(20), checkedInBy: 'Sample' },
    { ...base, role: 'racer', firstName: 'Sofia', lastName: 'Novak', bib: '33', isMinor: true, guardianName: 'Elena Novak', guardianPhone: '416-555-0142',
      deviceType: 'Electric scooter', deviceDesc: 'Segway GT2' },
    { ...base, role: 'volunteer', firstName: 'Dana', lastName: 'Brooks', waiver: paper('Dana Brooks'), checkedInAt: t(80), checkedInBy: 'Sample' },
    { ...base, role: 'volunteer', firstName: 'Omar', lastName: 'Haddad' },
    { ...base, role: 'staff', firstName: 'Kim', lastName: 'Taylor', waiver: paper('Kim Taylor'), checkedInAt: t(100), checkedInBy: 'Sample' },
    { ...base, role: 'spectator', firstName: 'Liam', lastName: "O'Connor", waiver: paper("Liam O'Connor"), checkedInAt: t(10), checkedInBy: 'Sample' },
    { ...base, role: 'spectator', firstName: 'Grace', lastName: 'Kim' },
  ];
}

function viewSettings() {
  const n = Store.all().length;
  const stamp = new Date().toISOString().slice(0, 10);
  render('settings', `
    <div class="page-head"><h1>Settings</h1></div>

    <section class="card form">
      <h3>Event</h3>
      <label>Event name<input id="evName" value="${esc(Store.eventName())}"></label>
      <div class="actions"><button class="btn" id="saveName">Save name</button></div>
    </section>

    <section class="card">
      <h3>Crew</h3>
      <p>Signed in on this device as <strong>${esc(Session.crewName())}</strong>.</p>
      <div class="actions"><button class="btn" id="lock">Lock / switch crew member</button></div>
    </section>

    <section class="card">
      <h3>Data</h3>
      <p class="muted small">Prototype: records are saved on <strong>this device only</strong> (${n} ${n === 1 ? 'person' : 'people'}). Shared sync across crew phones is the next step.</p>
      <div class="actions wrap">
        <button class="btn" id="csv">Export spreadsheet (CSV)</button>
        <button class="btn" id="backup">Download backup</button>
        <label class="btn file">Restore backup<input type="file" id="restore" accept="application/json,.json" hidden></label>
        <button class="btn" id="sample">Load sample data</button>
      </div>
      <div class="actions"><button class="btn danger" id="erase">Erase all data</button></div>
    </section>
  `);

  $('#saveName').onclick = () => {
    const v = $('#evName').value.trim();
    if (!v) return;
    Store.setEventName(v);
    toast('Event name saved');
    route();
  };
  $('#lock').onclick = () => {
    Session.lock();
    route();
  };
  $('#csv').onclick = () => download(`pev-check-${stamp}.csv`, toCSV(Store.all()), 'text/csv');
  $('#backup').onclick = () => download(`pev-check-backup-${stamp}.json`, Store.exportJSON(), 'application/json');
  $('#restore').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!confirm('Replace all data on this device with this backup?')) return;
    try {
      Store.importJSON(await file.text());
      toast('Backup restored');
      route();
    } catch (err) {
      alert(`Could not restore: ${err.message}`);
    }
  };
  $('#sample').onclick = () => {
    Store.addMany(sampleData());
    toast('Sample people added');
    location.hash = '#/';
  };
  $('#erase').onclick = () => {
    if (prompt('This deletes every record on this device. Type ERASE to confirm.') !== 'ERASE') return;
    Store.clear();
    toast('All data erased');
    location.hash = '#/';
  };
}

route();
