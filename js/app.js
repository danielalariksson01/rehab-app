/* Rehab app – interactive prototype built from the Figma design.
   Plain JavaScript, no build step: open index.html in a browser. */

/* ================= storage ================= */
const Store = {
  data: null,
  load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      this.data = raw ? JSON.parse(raw) : JSON.parse(JSON.stringify(SEED));
    } catch (e) {
      this.data = JSON.parse(JSON.stringify(SEED));
    }
  },
  save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(this.data)); } catch (e) { /* storage unavailable */ }
  },
  reset() {
    this.data = JSON.parse(JSON.stringify(SEED));
    this.save();
  },
  patient(id) { return this.data.patients.find(p => p.id === id); }
};
Store.load();

// Pick up changes made in another tab (e.g. patient in one tab, physio in another).
window.addEventListener('storage', e => {
  if (e.key === STORE_KEY) { Store.load(); render(); }
});

/* ================= helpers ================= */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const todayIdx = () => (new Date().getDay() + 6) % 7;
const todayKey = () => new Date().toISOString().slice(0, 10);
const fmtNum = n => (Math.round(n * 10) / 10).toString();

function isoWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - y0) / 86400000 + 1) / 7);
}
function weekLabel(offset) {
  const d = new Date();
  d.setDate(d.getDate() + offset * 7);
  return isoWeek(d);
}
function longDate() {
  return new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
}

const UNIT = { 'Target weight': 'kg', 'Range of motion': '°', 'Elapsed time': ' min', 'Exercises finished': '' };
const msCurrent = m => (m.target * m.progress) / 100;
const msLabel = m => `${m.type} ${fmtNum(m.target)}${UNIT[m.type] || ''}`;
const msValue = m => `${fmtNum(msCurrent(m))}${UNIT[m.type]} out of ${fmtNum(m.target)}${UNIT[m.type]}`;

const exLine = e => `${e.name}, ${e.reps}x${e.sets}${Number(e.weight) > 0 ? `, ${fmtNum(e.weight)}kg` : ''}`;
const workoutLine = w => w ? `${w.exercises.length} exercise${w.exercises.length === 1 ? '' : 's'} & ${w.duration} min` : 'Rest day';
const freq = schedule => schedule.filter(Boolean).length;

/* ================= app state ================= */
const S = {
  role: null,           // 'patient' | 'physio'
  patientId: 'ivar',    // logged in patient
  screen: 'login',
  params: {},
  stack: [],
  modal: null,
  // transient UI state
  rating: { Pain: 0, Effort: 0, Difficulty: 0, Exertion: 0 },
  comment: '',
  calWeek: 0,
  progWeek: 0,
  progDraft: null,
  wk: null,
  ms: null,
  faqOpen: -1,
  search: '',
  connectSearching: false,
  video: { playing: false, pct: 0, timer: null }
};

const me = () => S.role === 'physio' ? Store.data.physio : Store.patient(S.patientId);
const currentPatient = () => Store.patient(S.role === 'physio' ? S.params.pid : S.patientId);

function go(screen, params = {}) {
  stopVideo();
  S.stack.push({ screen: S.screen, params: S.params });
  S.screen = screen;
  S.params = params;
  S.modal = null;
  render(true);
}
function back() {
  stopVideo();
  const prev = S.stack.pop();
  if (prev) { S.screen = prev.screen; S.params = prev.params; }
  S.modal = null;
  render(true);
}
function tab(screen) {
  stopVideo();
  S.stack = [];
  S.screen = screen;
  S.params = {};
  S.modal = null;
  render(true);
}
function openModal(name, extra = {}) { S.modal = { name, ...extra }; render(); }
function closeModal() { S.modal = null; render(); }

let toastTimer;
function toast(msg, err = false) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast show' + (err ? ' err' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.className = 'toast' + (err ? ' err' : '')), 2200);
}

/* ================= shared fragments ================= */
const avatarBtn = (action = 'profile') => `<button class="avatar" data-action="${action}" aria-label="Profile">${ICON.person()}</button>`;
const backBtn = () => `<button class="pill-back" data-action="back">Back</button>`;

function bottomNav(active) {
  if (S.role === 'physio') {
    const unread = Store.data.patients.filter(p => p.unreadPhysio > 0).length;
    const items = [['hcHome', 'Home'], ['hcChats', 'Chat'], ['faq', 'FAQ']];
    return `<nav class="bottom-nav">${items.map(([s, l]) =>
      `<button class="${active === s ? 'active' : ''}" data-tab="${s}">${l}${s === 'hcChats' && unread ? `<span class="badge">${unread}</span>` : ''}</button>`).join('')}</nav>`;
  }
  const items = [['home', 'Home'], ['calendar', 'Calender'], ['chat', 'Chat'], ['faq', 'FAQ']];
  return `<nav class="bottom-nav">${items.map(([s, l]) =>
    `<button class="${active === s ? 'active' : ''}" data-tab="${s}">${l}</button>`).join('')}</nav>`;
}

function stepper(milestones) {
  const n = milestones.length;
  if (!n) return '';
  let done = 0;
  for (const m of milestones) { if (m.progress >= 100) done++; else break; }
  const fillPct = n > 1 ? Math.max(0, done - 1) / (n - 1) : 0;
  return `<div class="stepper"><div class="track"></div>
    <div class="fill" style="width:calc((100% - 24px) * ${fillPct})"></div>
    <div class="dots">${milestones.map(m => `<span class="dot ${m.progress >= 100 ? 'done' : ''}"></span>`).join('')}</div></div>`;
}

function milestoneList(milestones, action) {
  if (!milestones.length) return `<p class="empty-note">No milestones yet.</p>`;
  return `<div class="milestones">${milestones.map((m, i) => {
    const full = m.progress >= 100;
    return `<button class="milestone ${full ? 'full' : ''}" data-action="${action}" data-i="${i}">
      ${m.progress > 0 ? `<span class="bar" style="width:${full ? 100 : Math.max(m.progress, 12)}%"></span>` : ''}
      <span class="num">${i + 1}</span>
      <span class="name">${esc(msLabel(m))}</span>
      <span class="check ${full ? 'done' : ''}">${full ? ICON.check() : ''}</span>
    </button>`;
  }).join('')}</div>`;
}

function weekNav(key, which) {
  return `<div class="week-nav"><button data-action="week" data-k="${which}" data-d="-1" aria-label="Previous week">⟵</button>
    <span>Week ${weekLabel(S[key])}</span>
    <button data-action="week" data-k="${which}" data-d="1" aria-label="Next week">⟶</button></div>`;
}

/* ================= views: auth ================= */
const V = {};

V.login = () => `<section class="screen tinted">
  <div class="auth-card">
    <p class="auth-title">Welcome<br>Lets get you back on track!</p>
    <p class="serif" style="font-size:20px;text-align:center;margin:30px 0 4px">Login</p>
    <label class="field-label" for="lg-email">Email</label>
    <input class="input-green" id="lg-email" type="email" placeholder="Enter email..." value="${esc(S.params.email || '')}" autocomplete="username">
    <label class="field-label" for="lg-pass" style="margin-top:10px">Password</label>
    <input class="input-green" id="lg-pass" type="password" placeholder="Enter password..." autocomplete="current-password">
    <button class="forgot-link" data-action="forgot">Forgot password?</button>
    <button class="btn-block btn-dark" data-action="login">Log in</button>
    <button class="btn-block btn-auth-light" style="margin-top:10px" data-action="create">Create account</button>
  </div></section>`;

V.forgot = () => `<section class="screen tinted"><div class="auth-card">
  <div class="back-wrap">${backBtn()}</div>
  <p class="auth-sub">Enter email address</p>
  <input class="input-green" id="fp-email" type="email" placeholder="Enter email..." style="height:34px">
  <button class="btn-block btn-dark" style="margin-top:12px;height:34px" data-action="fp-send">Send verification code</button>
</div></section>`;

V.forgotCode = () => `<section class="screen tinted"><div class="auth-card">
  <div class="back-wrap">${backBtn()}</div>
  <p class="auth-sub">Enter verification code</p>
  <input class="input-green" id="fp-code" inputmode="numeric" placeholder="Verification code..." style="height:34px">
  <button class="btn-block btn-dark" style="margin-top:12px;height:34px" data-action="fp-code">Continue</button>
</div></section>`;

V.newPassword = () => `<section class="screen tinted"><div class="auth-card">
  <div class="back-wrap">${backBtn()}</div>
  <p class="serif-label" style="margin-top:24px">New password</p>
  <input class="input-green" id="np-1" type="password" placeholder="New password..." style="height:34px">
  <p class="serif-label" style="margin-top:18px">Confirm password</p>
  <input class="input-green" id="np-2" type="password" placeholder="Confirm password..." style="height:34px">
  <button class="btn-block btn-dark" style="margin-top:42px;height:34px" data-action="np-save">Set new password</button>
</div></section>`;

V.bankid = () => `<section class="screen tinted"><div class="auth-card">
  <div class="back-wrap">${backBtn()}</div>
  <p class="auth-title" style="margin-top:16px">Use BankID to login</p>
  <p class="bankid-sub">Scan with BankID app</p>
  ${qrSvg()}
  <button class="btn-bankid btn-dark" data-action="bankid-open">${S.params.waiting ? 'Waiting for BankID…' : 'Open BankID on this phone'}</button>
</div></section>`;

V.twostep = () => `<section class="screen tinted"><div class="auth-card">
  <div class="back-wrap">${backBtn()}</div>
  <p class="auth-sub" style="margin-top:72px">Enter verification code</p>
  <input class="input-green" id="ts-code" inputmode="numeric" placeholder="Verification code..." style="height:34px">
  <button class="btn-block btn-dark" style="margin-top:12px;height:34px" data-action="ts-continue">Continue</button>
</div></section>`;

/* ================= views: patient ================= */
V.home = () => {
  const p = Store.patient(S.patientId);
  const w = p.schedule[todayIdx()];
  const done = !!p.completed[todayKey()];
  return `<section class="screen"><div class="content">
    <div class="greeting"><div><p class="date">${longDate()}</p><h1>Good day ${esc(p.firstName)}</h1></div>${avatarBtn()}</div>
    <div class="workout-card">
      <p class="label">Today’s workout</p>
      <p class="mins"><span class="dot">${done ? ICON.check('#0b5d1e') : ''}</span>${w ? `${w.duration} minutes` : 'Rest day'}</p>
      <button class="btn-workout" data-action="go-workout" ${w ? '' : 'disabled'}>${done ? 'Workout done' : 'Go to workout'}</button>
    </div>
    <h2 class="section-h">Milestones</h2>
    ${stepper(p.milestones)}
    ${milestoneList(p.milestones, 'ms-view')}
  </div>${bottomNav('home')}</section>`;
};

V.exercise = () => {
  const p = Store.patient(S.patientId);
  const day = S.params.day ?? todayIdx();
  const w = p.schedule[day];
  const rows = Object.keys(S.rating).map(k => `<div class="rate-row"><span class="lbl">${k}</span><div class="opts">${
    [1, 2, 3, 4, 5].map(n => `<button class="rate ${S.rating[k] >= n ? 'on' : ''}" data-action="rate" data-k="${k}" data-n="${n}">${n}</button>`).join('')
  }</div></div>`).join('');
  return `<section class="screen"><div class="content" style="padding:0 22px">
    <div style="padding-top:57px">${backBtn()}</div>
    <h3 class="ex-h">Exercises</h3>
    <div class="ex-list">${w ? w.exercises.map((e, i) => `<div class="ex-row"><span>${esc(exLine(e))}</span>
      <button class="info-btn" data-action="ex-info" data-i="${i}" aria-label="How to do ${esc(e.name)}">i</button></div>`).join('') : '<p class="empty-note">No exercises scheduled.</p>'}</div>
    <h3 class="ex-h" style="margin:26px 0 4px">Rate workout</h3>
    <div style="margin-left:-10px">${rows}</div>
    <p class="comment-lbl">Additional comment</p>
    <textarea class="comment-box" data-bind="comment" placeholder="How did it feel?" style="margin:0 -15px;width:calc(100% + 30px)">${esc(S.comment)}</textarea>
    <div class="ex-actions">
      <button class="btn-physio btn-light" data-action="physio-comments">Comments<br>from physio</button>
      <button class="btn-save-big btn-dark" data-action="save-workout">Save</button>
    </div>
  </div></section>`;
};

V.exerciseInfo = () => {
  let title = 'Video', steps = DEMO_GUIDE;
  if (!S.params.demo) {
    const p = Store.patient(S.patientId);
    const e = p.schedule[S.params.day ?? todayIdx()].exercises[S.params.i];
    title = e.name;
    steps = EXERCISE_GUIDES[e.name] || ['Warm up for 5 minutes.', `Do ${e.sets} sets of ${e.reps} reps with good form.`, 'Rest 60 seconds between sets.'];
  } else {
    title = 'Demonstration';
  }
  const v = S.video;
  return `<section class="screen"><div class="content" style="padding:0 22px">
    <div style="padding-top:57px">${backBtn()}</div>
    <div class="video"><span class="title">${esc(title)}</span>(Video)
      <div class="controls">
        <button data-action="video-replay" aria-label="Replay">${ICON.replay()}</button>
        <button data-action="video-toggle" aria-label="Play or pause">${v.playing ? ICON.pause() : ICON.play()}</button>
        <div class="progress"><div id="vprog" style="width:${v.pct}%"></div></div>
      </div>
    </div>
    <h3 class="howto-h">How to</h3>
    <ol class="howto">${steps.map((s, i) => `<li>${i + 1}. ${esc(s)}</li>`).join('')}</ol>
  </div></section>`;
};

V.calendar = () => {
  const p = Store.patient(S.patientId);
  return `<section class="screen"><div class="content">
    <div class="top-row" style="justify-content:flex-end">${avatarBtn()}</div>
    ${weekNav('calWeek', 'cal')}
    <div class="cal-days">${DAYS.map((d, i) => {
      const w = p.schedule[i];
      const isToday = S.calWeek === 0 && i === todayIdx();
      return `<p class="day-label">${d}</p>
        <button class="day-bar ${w ? '' : 'rest'}" data-action="cal-day" data-i="${i}" ${w ? '' : 'tabindex="-1"'}>${esc(workoutLine(w))}${isToday && p.completed[todayKey()] ? ' ✓' : ''}</button>`;
    }).join('')}</div>
  </div>${bottomNav('calendar')}</section>`;
};

function dayChip(ts, prev) {
  const d = new Date(ts).toDateString();
  if (prev && new Date(prev).toDateString() === d) return '';
  const today = new Date();
  const y = new Date(); y.setDate(today.getDate() - 1);
  const label = d === today.toDateString() ? 'Today' : d === y.toDateString() ? 'Yesterday'
    : new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return `<span class="chip-date">${label}</span>`;
}

V.chat = () => {
  const p = Store.patient(S.patientId);
  const phys = Store.data.physio;
  return `<section class="screen">
    <div class="chat-head">${backBtn()}<div class="who"><div><b>${esc(phys.firstName)}</b><i>${esc(phys.title)}</i></div>${avatarBtn('noop')}</div></div>
    <div class="chat-scroll" id="chat-scroll">${p.chat.map((m, i) =>
      dayChip(m.ts, i ? p.chat[i - 1].ts : null) +
      `<div class="bubble ${m.from === 'patient' ? 'me' : 'them'}">${m.from === 'patient' ? '<span class="seen"></span>' : ''}${esc(m.text)}</div>`).join('')}</div>
    <form class="chat-input" data-form="send"><input id="msg" placeholder="Write a message..." autocomplete="off"><button class="btn-dark" type="submit">Send</button></form>
    ${bottomNav('chat')}</section>`;
};

V.faq = () => `<section class="screen"><div class="content">
  <div class="top-row" style="justify-content:flex-end">${avatarBtn()}</div>
  <p class="faq-h">Frequently asked questions</p>
  <div class="faq-box">${FAQ.map((f, i) => `<button class="faq-item ${S.faqOpen === i ? 'open' : ''}" data-action="faq" data-i="${i}">
    <b>${esc(f.q)}</b>${S.faqOpen === i ? esc(f.a) : 'ANSWER'}</button>`).join('')}</div>
  <p class="faq-need">Need help navigating?</p>
  <button class="btn-demo btn-dark" data-action="demo-video">Watch demonstration video</button>
</div>${bottomNav('faq')}</section>`;

V.profile = () => {
  const u = me();
  return `<section class="screen"><div class="content" style="padding:0 37px">
    <div class="top-row" style="margin:0 -15px">${backBtn()}${avatarBtn('noop')}</div>
    <div class="prof-card" style="margin-top:12px">
      <h3>Profile</h3>
      <div class="prof-user"><span class="mini">${ICON.person()}</span><div><b>${esc(u.firstName)}</b>
        <button data-action="m-editProfile" aria-label="Edit profile">${ICON.pencil()}</button><small>UserId: ${esc(u.userId)}</small></div></div>
      <h4>Your information</h4>
      <div class="prof-info"><p>FullName: ${esc(u.name)}</p><p>Email: ${esc(u.email)}</p><p>SSN: ${esc(u.ssn)}</p></div>
    </div>
    <div class="prof-card" style="margin-top:14px;padding-bottom:12px">
      <h3>Options</h3>
      <div class="prof-links">
        <button class="link-green" data-action="m-export">Export your data ${ICON.share()}</button>
        <button class="link-green" data-action="m-reset">Reset Password</button>
        <button class="link-red" data-action="m-delete">Delete account ${ICON.bin()}</button>
      </div>
    </div>
    <div class="prof-card" style="margin-top:14px">
      <h3>Your Devices</h3>
      ${u.devices.length ? u.devices.map((d, i) => `<button class="dev-row" data-action="dev-toggle" data-i="${i}"><u>${esc(d.name)}-</u> ${d.connected ? 'Connected' : 'Disconnected'}</button>`).join('') : '<p class="empty-note" style="text-align:center">No devices yet.</p>'}
      <button class="link-green dev-connect" style="font-size:16px" data-action="m-connect">Connect a device +</button>
    </div>
    <div style="height:30px"></div>
  </div></section>`;
};

/* ================= views: healthcare worker ================= */
V.hcHome = () => {
  const ph = Store.data.physio;
  const q = S.search.trim().toLowerCase();
  const list = Store.data.patients.filter(p => !q || p.name.toLowerCase().includes(q));
  return `<section class="screen"><div class="content">
    <div class="greeting"><div><p class="date">${longDate()}</p><h1>Good day ${esc(ph.firstName)}</h1></div>${avatarBtn()}</div>
    <h2 class="hc-h">Your Patients <button class="plus-btn" data-action="add-patient" aria-label="Add patient">+</button></h2>
    <div class="patients-box">
      <div class="search-row"><input id="pt-search" data-bind="search" placeholder="Search for patient..." value="${esc(S.search)}">${ICON.search()}</div>
      ${list.map(p => `<button class="patient-pill" data-action="open-patient" data-id="${p.id}">${esc(p.name)} (${p.age} years)</button>`).join('')}
      ${list.length ? '' : '<p class="empty-note">No patients match your search.</p>'}
    </div>
  </div>${bottomNav('hcHome')}</section>`;
};

V.patientPage = () => {
  const p = currentPatient();
  return `<section class="screen"><div class="content">
    <div class="top-row" style="margin:0 -13px">${backBtn()}${avatarBtn('noop')}</div>
    <p class="pname" style="margin-left:-13px">${esc(p.name)} (${p.age} years)</p>
    <div class="info-card">
      <h3>Personal info</h3>
      <p><b>Name</b>: ${esc(p.name)}</p>
      <p><b>Age</b>: ${p.age}</p>
      <p><b>Program</b>: ${esc(p.program)}</p>
      <p><b>Injury</b>: ${esc(p.injury)}</p>
      <div class="grow"></div>
      <button class="btn-dark" data-action="open-milestones">Milestones</button>
      <button class="btn-dark" data-action="open-program">Change Program</button>
    </div>
  </div></section>`;
};

V.hcChats = () => `<section class="screen"><div class="content">
  <h2 class="hc-title">Patient chats</h2>
  <div class="chat-list">${Store.data.patients.map(p => `<button class="chat-row" data-action="open-chat" data-id="${p.id}">
    <span>${esc(p.name)}</span>${p.unreadPhysio ? `<span class="badge">${p.unreadPhysio > 9 ? '9+' : p.unreadPhysio}</span>` : ''}</button>`).join('')}</div>
</div>${bottomNav('hcChats')}</section>`;

V.hcChat = () => {
  const p = currentPatient();
  return `<section class="screen">
    <div class="chat-head">${backBtn()}<div class="who"><div><b>${esc(p.name)}</b><i>Patient</i></div>${avatarBtn('noop')}</div></div>
    <div class="chat-scroll" id="chat-scroll" style="gap:8px">${p.chat.map((m, i) =>
      dayChip(m.ts, i ? p.chat[i - 1].ts : null) +
      `<div class="bubble plain ${m.from === 'physio' ? 'me' : ''}">${esc(m.text)}</div>`).join('')}</div>
    <form class="chat-input" data-form="send"><input id="msg" placeholder="Write a message..." autocomplete="off"><button class="btn-dark" type="submit">Send</button></form>
    ${bottomNav('hcChats')}</section>`;
};

V.milestones = () => {
  const p = currentPatient();
  return `<section class="screen"><div class="content">
    <div class="top-row" style="margin:0 -13px">${backBtn()}${avatarBtn('noop')}</div>
    <h2 class="ms-title" style="margin-left:-13px;font-weight:400">Milestones for ${esc(p.name)}</h2>
    <div style="margin:0 -13px">${stepper(p.milestones)}${milestoneList(p.milestones, 'ms-view')}</div>
  </div></section>`;
};

V.program = () => {
  const p = currentPatient();
  const editing = !!S.progDraft;
  const sched = editing ? S.progDraft : p.schedule;
  return `<section class="screen"><div class="content">
    <div class="top-row" style="margin:0 -13px">${backBtn()}${avatarBtn('noop')}</div>
    <p class="pname" style="margin-left:-13px">${esc(p.name)} (${p.age} years)</p>
    <div class="prog-card">
      <p class="meta"><i>Current Program</i>: ${esc(p.program)}<br><i>Frequency</i>: ${freq(sched)} times/week</p>
      ${weekNav('progWeek', 'prog')}
      ${DAYS.map((d, i) => {
        const w = sched[i];
        let bar = '';
        if (w) bar = editing
          ? `<button class="pbar edit" data-action="wk-open" data-i="${i}"><span>${esc(workoutLine(w))}</span>${ICON.pencil()}</button>`
          : `<div class="pbar"><span>${esc(workoutLine(w))}</span></div>`;
        else if (editing) bar = `<button class="pbar empty" data-action="wk-open" data-i="${i}" aria-label="Add workout on ${d}"></button>`;
        return `<p class="pday">${d}</p>${bar}`;
      }).join('')}
    </div>
    <div class="prog-actions" style="margin:0 -13px">${editing
      ? `<button class="btn-red left" data-action="prog-cancel">Cancel</button>
         <button class="btn-light" data-action="prog-add">Add</button>
         <button class="btn-dark" data-action="prog-save">Save</button>`
      : `<button class="btn-light" data-action="prog-edit">Edit</button>`}</div>
  </div></section>`;
};

/* ================= modals ================= */
const M = {};
const xBtn = () => `<button class="x-btn" data-action="close" aria-label="Close">${ICON.closeRed()}</button>`;

M.milestone = () => {
  const p = currentPatient();
  const m = p.milestones[S.modal.i];
  if (!m) return '';
  const canEdit = S.role === 'physio';
  return `<div class="modal" style="padding-bottom:16px">
    <div class="modal-head"><h3>Milestone ${S.modal.i + 1}</h3>${xBtn()}</div>
    <p class="m-lbl">Type</p><div class="chip">${esc(m.type)}</div>
    <p class="m-lbl">Value</p><div class="chip">${esc(msValue(m))}</div>
    <p class="m-lbl">Progress</p><div class="prog"><div class="f" style="width:${m.progress}%"></div><span>${m.progress}%</span></div>
    ${canEdit ? `<div class="icon-row"><button data-action="ms-edit" aria-label="Edit milestone">${ICON.pencil()}</button><button data-action="ms-delete" aria-label="Delete milestone">${ICON.trash()}</button></div>` : '<div style="height:30px"></div>'}
  </div>`;
};

M.msEdit = () => {
  const m = S.ms;
  return `<div class="modal">
    <div class="modal-head"><h3>Edit<br>Milestone ${S.modal.i + 1}</h3>${xBtn()}</div>
    <p class="m-lbl" style="margin-top:0">Type</p><div class="chip">${esc(m.type)}<button data-action="ms-type" aria-label="Change type">${ICON.pencil()}</button></div>
    <p class="m-lbl">Value</p><div class="chip">${esc(msValue(m))}<button data-action="ms-target" aria-label="Change target">${ICON.pencil()}</button></div>
    <p class="m-lbl">Progress</p>
    <div class="prog"><div class="f" id="ms-f" style="width:${m.progress}%"></div><span id="ms-p">${m.progress}%</span>
      <input type="range" min="0" max="100" step="5" value="${m.progress}" data-bind="ms-progress" aria-label="Progress"></div>
    <div class="modal-foot" style="margin-right:6px"><button class="save-pill btn-dark" data-action="ms-save">Save</button></div>
  </div>`;
};

M.msType = () => `<div class="modal small" style="margin-top:250px;width:254px">
  <h3>Select type</h3>
  ${Object.keys(MILESTONE_TYPES).map(t => `<button class="type-opt ${S.modal.pick === t ? 'sel' : ''}" data-action="type-pick" data-t="${t}">${t}</button>`).join('')}
  <div class="modal-foot split" style="margin-top:6px;padding-right:6px">
    <button class="round-pill btn-red" data-action="ms-back">Cancel</button>
    <button class="round-pill btn-dark" data-action="type-save">Save</button></div>
</div>`;

M.msTarget = () => `<div class="modal small" style="margin-top:300px">
  <h3>Set target value</h3>
  <input class="input-grey" id="ms-target" type="number" min="0" step="any" placeholder="Enter target value..." value="${S.ms.target ?? ''}">
  <div class="modal-foot split" style="margin-top:12px;padding-right:6px">
    <button class="round-pill btn-red" data-action="ms-back">Cancel</button>
    <button class="round-pill btn-dark" data-action="target-ok">OK</button></div>
</div>`;

M.editProfile = () => `<div class="modal" style="margin-top:265px">
  <div class="modal-head"><h3>Edit Profile</h3>${xBtn()}</div>
  <p class="m-lbl">New fullname</p><input class="input-line" id="ep-name" placeholder="Fullname...">
  <p class="m-lbl" style="margin-top:22px">New Email</p><input class="input-line" id="ep-email" type="email" placeholder="Email...">
  <p class="m-lbl" style="margin-top:22px">Confirm New Email</p><input class="input-line" id="ep-email2" type="email" placeholder="Email...">
  <div class="modal-foot"><button class="save-pill btn-dark" style="width:82px" data-action="ep-save">Save</button></div>
</div>`;

M.export = () => `<div class="modal" style="margin-top:265px;padding-bottom:60px">
  <div class="modal-head"><h3>Export Data</h3>${xBtn()}</div>
  <p class="m-lbl">Location</p>
  <button class="bright-btn" data-action="export-email" style="margin-top:10px">Email</button>
  <button class="bright-btn" data-action="export-download" style="margin-top:34px">Download</button>
</div>`;

M.connect = () => {
  const u = me();
  const avail = ['Garmin 2', 'Apple watch 1', 'Rolex Health'].filter(n => !u.devices.some(d => d.name === n));
  return `<div class="modal" style="margin-top:265px;padding-bottom:8px">
    <div class="modal-head"><h3>Connect device</h3>${xBtn()}</div>
    <button class="bright-btn" style="text-decoration:none" data-action="connect-scan">${S.connectSearching ? 'Searching…' : 'Connect +'}</button>
    <p class="m-lbl" style="margin-top:28px;display:flex;gap:6px;align-items:center">Available Devices ${ICON.bluetooth()}</p>
    <ul class="dev-list">${S.connectSearching ? '' : avail.length ? avail.map(n => `<li><button data-action="connect-pick" data-n="${n}"><span>•</span>${n}</button></li>`).join('') : '<li class="empty-note">No new devices found.</li>'}</ul>
  </div>`;
};

M.delete = () => `<div class="modal" style="margin-top:265px;padding-bottom:70px">
  <div class="modal-head" style="margin-bottom:6px"><h3 style="font-size:20px">Delete Account</h3>${xBtn()}</div>
  <p style="font-size:22px;margin:0 0 26px 12px">Are you sure?</p>
  <button class="bright-btn" data-action="close" style="width:178px;margin-left:16px">No go back</button>
  <button class="grey-btn" data-action="delete-yes" style="width:178px;margin:22px 0 0 16px;color:#d32626;text-decoration:underline">Yes Delete</button>
</div>`;

M.reset = () => `<div class="modal" style="margin-top:265px">
  <div class="modal-head"><h3>Reset<br>Password</h3>${xBtn()}</div>
  <p class="m-lbl">Old password</p><input class="input-line" id="rp-old" type="password" placeholder="Old password..." style="width:208px">
  <p class="m-lbl" style="margin-top:20px">New password</p><input class="input-line" id="rp-new" type="password" placeholder="New password..." style="width:208px">
  <p class="m-lbl" style="margin-top:20px">Confirm new password</p><input class="input-line" id="rp-new2" type="password" placeholder="Confirm new password..." style="width:208px">
  <div class="modal-foot" style="margin-top:8px"><button class="save-pill btn-dark" style="width:82px" data-action="rp-save">Save</button></div>
</div>`;

M.workout = () => {
  const d = S.wk.draft;
  return `<div class="modal wk-modal">
    <div class="wk-head"><h3>Edit workout</h3><button class="btn-red" data-action="wk-delete">Delete</button></div>
    <div class="dur-row">Duration: <input type="number" min="1" placeholder="Duration..." data-bind="wk-duration" value="${esc(d.duration)}"><span>Minutes</span></div>
    <div class="wk-list">${d.exercises.map((e, i) => `<div class="ex-card">
      <h5>Exercise ${i + 1}</h5>
      <button class="x-small" data-action="wk-remove" data-i="${i}" aria-label="Remove exercise">${ICON.closeSmall()}</button>
      <div class="grid">
        <span>Exercise name:</span><input placeholder="Exercise name..." data-bind="wk-ex" data-i="${i}" data-f="name" value="${esc(e.name)}"><span></span>
        <span>Weight:</span><input type="number" min="0" placeholder="Weight..." data-bind="wk-ex" data-i="${i}" data-f="weight" value="${esc(e.weight)}"><span class="unit">Kg</span>
        <span>Reps:</span><input type="number" min="1" placeholder="Reps..." data-bind="wk-ex" data-i="${i}" data-f="reps" value="${esc(e.reps)}"><span></span>
        <span>Sets:</span><input type="number" min="1" placeholder="Sets..." data-bind="wk-ex" data-i="${i}" data-f="sets" value="${esc(e.sets)}"><span></span>
      </div></div>`).join('')}
      <button class="add-ex" data-action="wk-add" aria-label="Add exercise">+</button>
    </div>
    <div class="wk-foot"><button class="btn-red" data-action="close">Cancel</button><button class="btn-dark" data-action="wk-save">Save</button></div>
  </div>`;
};

/* ================= render ================= */
const AUTH_SCREENS = ['login', 'forgot', 'forgotCode', 'newPassword', 'bankid', 'twostep'];

function render(resetScroll = false) {
  const view = document.getElementById('view');
  const prevScroll = view.querySelector('.content')?.scrollTop || 0;
  const focusedId = document.activeElement?.id;
  const sel = focusedId && document.activeElement.selectionStart;

  view.innerHTML = (V[S.screen] || V.login)() +
    (S.modal && M[S.modal.name] ? `<div class="overlay" data-action="overlay">${M[S.modal.name]()}</div>` : '');

  const content = view.querySelector('.content');
  if (content && !resetScroll) content.scrollTop = prevScroll;
  const chat = document.getElementById('chat-scroll');
  if (chat) chat.scrollTop = chat.scrollHeight;
  if (focusedId) {
    const el = document.getElementById(focusedId);
    if (el) { el.focus(); try { if (sel != null) el.setSelectionRange(sel, sel); } catch (e) {} }
  }
}

/* ================= video ================= */
function stopVideo() {
  clearInterval(S.video.timer);
  S.video = { playing: false, pct: 0, timer: null };
}
function toggleVideo() {
  const v = S.video;
  if (v.playing) {
    clearInterval(v.timer); v.playing = false; render(); return;
  }
  if (v.pct >= 100) v.pct = 0;
  v.playing = true;
  v.timer = setInterval(() => {
    v.pct = Math.min(100, v.pct + 1);
    const bar = document.getElementById('vprog');
    if (bar) bar.style.width = v.pct + '%';
    if (v.pct >= 100) { clearInterval(v.timer); v.playing = false; render(); }
  }, 250);
  render();
}

/* ================= actions ================= */
const val = id => (document.getElementById(id)?.value || '').trim();
function invalid(id) {
  const el = document.getElementById(id);
  if (el) { el.classList.add('invalid'); el.focus(); }
}

function enterApp() {
  S.stack = [];
  S.screen = S.role === 'physio' ? 'hcHome' : 'home';
  S.params = {};
  render(true);
  toast(`Welcome, ${me().firstName}`);
}

function sendMessage(text) {
  const physio = S.role === 'physio';
  const p = physio ? currentPatient() : Store.patient(S.patientId);
  p.chat.push({ from: physio ? 'physio' : 'patient', text, ts: Date.now() });
  if (!physio) p.unreadPhysio = (p.unreadPhysio || 0) + 1;
  Store.save();
  render();

  // Simulated reply so the chat feels alive.
  const pid = p.id;
  setTimeout(() => {
    const target = Store.patient(pid);
    if (!target) return;
    if (physio) {
      target.chat.push({ from: 'patient', text: 'Thanks, I will try that!', ts: Date.now() });
      const viewing = S.screen === 'hcChat' && S.params.pid === pid;
      if (!viewing) target.unreadPhysio = (target.unreadPhysio || 0) + 1;
    } else {
      target.chat.push({ from: 'physio', text: 'Thanks for your message! I will get back to you as soon as I can.', ts: Date.now() });
    }
    Store.save();
    if (S.screen === 'chat' || S.screen === 'hcChat' || S.screen === 'hcChats') render();
  }, 1600);
}

function download(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

const blankExercise = () => ({ name: '', weight: '', reps: '', sets: '' });

const ACTIONS = {
  back,
  noop() {},
  close: closeModal,
  overlay(e) { if (e.target.classList.contains('overlay')) closeModal(); },
  profile: () => go('profile'),

  /* auth */
  login() {
    const email = val('lg-email'), pass = val('lg-pass');
    if (!email || !/.+@.+\..+/.test(email)) { invalid('lg-email'); return toast('Enter a valid email', true); }
    if (!pass) { invalid('lg-pass'); return toast('Enter your password', true); }
    S.role = /physio|peter|staff|vard/i.test(email) ? 'physio' : 'patient';
    S.patientId = 'ivar';
    go('bankid');
  },
  create: () => toast('Accounts are created by your clinic'),
  forgot: () => go('forgot'),
  'fp-send'() {
    const email = val('fp-email');
    if (!/.+@.+\..+/.test(email)) { invalid('fp-email'); return toast('Enter a valid email', true); }
    go('forgotCode');
    toast(`Code sent to ${email}`);
  },
  'fp-code'() {
    if (!val('fp-code')) { invalid('fp-code'); return toast('Enter the code from your email', true); }
    go('newPassword');
  },
  'np-save'() {
    const a = val('np-1'), b = val('np-2');
    if (a.length < 6) { invalid('np-1'); return toast('Use at least 6 characters', true); }
    if (a !== b) { invalid('np-2'); return toast('Passwords do not match', true); }
    S.stack = []; S.screen = 'login'; S.params = {}; render(true);
    toast('Password updated – log in again');
  },
  'bankid-open'() {
    if (S.params.waiting) return;
    S.params = { ...S.params, waiting: true };
    render();
    setTimeout(() => { if (S.screen === 'bankid') { S.params.waiting = false; go('twostep'); } }, 1200);
  },
  'ts-continue'() {
    if (!/^\d{4,8}$/.test(val('ts-code'))) { invalid('ts-code'); return toast('Enter the 4–8 digit code', true); }
    enterApp();
  },

  /* patient */
  'go-workout'() {
    S.rating = { Pain: 0, Effort: 0, Difficulty: 0, Exertion: 0 };
    S.comment = '';
    go('exercise', { day: todayIdx() });
  },
  rate(e, el) {
    const k = el.dataset.k, n = +el.dataset.n;
    S.rating[k] = S.rating[k] === n ? n - 1 : n;
    render();
  },
  'ex-info'(e, el) { go('exerciseInfo', { i: +el.dataset.i, day: S.params.day }); },
  'physio-comments': () => tab('chat'),
  'save-workout'() {
    const p = Store.patient(S.patientId);
    p.ratings.push({ date: todayKey(), day: S.params.day, ...S.rating, comment: S.comment });
    if (S.params.day === todayIdx()) p.completed[todayKey()] = true;
    Store.save();
    S.comment = '';
    tab('home');
    toast('Workout saved – great job!');
  },
  'video-toggle': toggleVideo,
  'video-replay'() { stopVideo(); toggleVideo(); },
  'cal-day'(e, el) {
    const i = +el.dataset.i;
    const p = Store.patient(S.patientId);
    if (!p.schedule[i]) return;
    S.rating = { Pain: 0, Effort: 0, Difficulty: 0, Exertion: 0 };
    S.comment = '';
    go('exercise', { day: i });
  },
  week(e, el) {
    const key = el.dataset.k === 'cal' ? 'calWeek' : 'progWeek';
    S[key] += +el.dataset.d;
    render();
  },
  faq(e, el) { const i = +el.dataset.i; S.faqOpen = S.faqOpen === i ? -1 : i; render(); },
  'demo-video': () => go('exerciseInfo', { demo: true }),

  /* milestones */
  'ms-view'(e, el) { openModal('milestone', { i: +el.dataset.i }); },
  'ms-edit'() {
    const m = currentPatient().milestones[S.modal.i];
    S.ms = { ...m };
    openModal('msEdit', { i: S.modal.i });
  },
  'ms-delete'() {
    const p = currentPatient();
    p.milestones.splice(S.modal.i, 1);
    Store.save();
    closeModal();
    toast('Milestone deleted');
  },
  'ms-type'() { S.modal = { ...S.modal, name: 'msType', pick: S.ms.type }; render(); },
  'type-pick'(e, el) { S.modal.pick = el.dataset.t; render(); },
  'type-save'() {
    S.ms.type = S.modal.pick;
    S.modal = { ...S.modal, name: 'msTarget', afterType: true };
    render();
    document.getElementById('ms-target')?.focus();
  },
  'ms-target'() { S.modal = { ...S.modal, name: 'msTarget' }; render(); document.getElementById('ms-target')?.focus(); },
  'target-ok'() {
    const v = parseFloat(val('ms-target'));
    if (!(v > 0)) { invalid('ms-target'); return toast('Enter a value above 0', true); }
    S.ms.target = v;
    S.modal = { ...S.modal, name: 'msEdit' };
    render();
  },
  'ms-back'() { S.modal = { ...S.modal, name: 'msEdit' }; render(); },
  'ms-save'() {
    const p = currentPatient();
    p.milestones[S.modal.i] = { type: S.ms.type, target: S.ms.target, progress: S.ms.progress };
    Store.save();
    S.modal = { name: 'milestone', i: S.modal.i };
    render();
    toast('Milestone updated');
  },

  /* profile */
  'm-editProfile': () => openModal('editProfile'),
  'm-export': () => openModal('export'),
  'm-reset': () => openModal('reset'),
  'm-delete': () => openModal('delete'),
  'm-connect'() { S.connectSearching = false; openModal('connect'); },
  'ep-save'() {
    const u = me();
    const name = val('ep-name'), email = val('ep-email'), email2 = val('ep-email2');
    if (!name && !email) return toast('Nothing to update', true);
    if (email) {
      if (!/.+@.+\..+/.test(email)) { invalid('ep-email'); return toast('Enter a valid email', true); }
      if (email !== email2) { invalid('ep-email2'); return toast('Emails do not match', true); }
      u.email = email;
    }
    if (name) { u.name = name; u.firstName = name.split(' ')[0]; }
    Store.save();
    closeModal();
    toast('Profile updated');
  },
  'export-email'() { closeModal(); toast(`Your data was sent to ${me().email}`); },
  'export-download'() {
    const u = me();
    download(`rehab-data-${u.firstName.toLowerCase()}.json`, u);
    closeModal();
    toast('Download started');
  },
  'rp-save'() {
    const o = val('rp-old'), a = val('rp-new'), b = val('rp-new2');
    if (!o) { invalid('rp-old'); return toast('Enter your old password', true); }
    if (a.length < 6) { invalid('rp-new'); return toast('Use at least 6 characters', true); }
    if (a !== b) { invalid('rp-new2'); return toast('Passwords do not match', true); }
    closeModal();
    toast('Password changed');
  },
  'delete-yes'() {
    S.role = null; S.modal = null; S.stack = []; S.screen = 'login'; S.params = {};
    Store.reset();
    render(true);
    toast('Your account has been deleted');
  },
  'connect-scan'() {
    S.connectSearching = true; render();
    setTimeout(() => { S.connectSearching = false; if (S.modal?.name === 'connect') render(); }, 900);
  },
  'connect-pick'(e, el) {
    me().devices.push({ name: el.dataset.n, connected: true });
    Store.save();
    closeModal();
    toast(`${el.dataset.n} connected`);
  },
  'dev-toggle'(e, el) {
    const d = me().devices[+el.dataset.i];
    d.connected = !d.connected;
    Store.save();
    render();
    toast(`${d.name} ${d.connected ? 'connected' : 'disconnected'}`);
  },

  /* healthcare worker */
  'add-patient': () => toast('New patients are added by the clinic admin'),
  'open-patient'(e, el) { go('patientPage', { pid: el.dataset.id }); },
  'open-milestones'() { go('milestones', { pid: S.params.pid }); },
  'open-program'() { S.progDraft = null; S.progWeek = 0; go('program', { pid: S.params.pid }); },
  'open-chat'(e, el) {
    const p = Store.patient(el.dataset.id);
    p.unreadPhysio = 0;
    Store.save();
    go('hcChat', { pid: p.id });
  },
  'prog-edit'() { S.progDraft = JSON.parse(JSON.stringify(currentPatient().schedule)); render(); },
  'prog-cancel'() { S.progDraft = null; render(); },
  'prog-save'() {
    currentPatient().schedule = S.progDraft;
    S.progDraft = null;
    Store.save();
    render();
    toast('Program saved');
  },
  'prog-add'() {
    const i = S.progDraft.findIndex(w => !w);
    if (i < 0) return toast('Every day already has a workout', true);
    ACTIONS['wk-open'](null, { dataset: { i } });
  },
  'wk-open'(e, el) {
    const i = +el.dataset.i;
    const w = S.progDraft[i];
    S.wk = { day: i, isNew: !w, draft: w ? JSON.parse(JSON.stringify(w)) : { duration: '', exercises: [blankExercise()] } };
    openModal('workout');
  },
  'wk-add'() { S.wk.draft.exercises.push(blankExercise()); render(); },
  'wk-remove'(e, el) { S.wk.draft.exercises.splice(+el.dataset.i, 1); render(); },
  'wk-delete'() {
    S.progDraft[S.wk.day] = null;
    closeModal();
    toast(`${DAYS[S.wk.day]} cleared`);
  },
  'wk-save'() {
    const d = S.wk.draft;
    const dur = parseInt(d.duration, 10);
    if (!(dur > 0)) return toast('Enter a duration in minutes', true);
    const exercises = d.exercises
      .filter(x => String(x.name).trim())
      .map(x => ({ name: String(x.name).trim(), weight: +x.weight || 0, reps: +x.reps || 10, sets: +x.sets || 3 }));
    if (!exercises.length) return toast('Add at least one exercise', true);
    S.progDraft[S.wk.day] = { duration: dur, exercises };
    closeModal();
  }
};

/* ================= events ================= */
document.addEventListener('click', e => {
  const tabEl = e.target.closest('[data-tab]');
  if (tabEl) return tab(tabEl.dataset.tab);
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const fn = ACTIONS[el.dataset.action];
  if (!fn) return;
  if (el.dataset.action === 'overlay' && el !== e.target) return;
  e.preventDefault();
  fn(e, el);
});

document.addEventListener('submit', e => {
  const f = e.target.closest('[data-form="send"]');
  if (!f) return;
  e.preventDefault();
  const text = val('msg');
  if (text) sendMessage(text);
});

document.addEventListener('input', e => {
  const el = e.target;
  el.classList.remove('invalid');
  const b = el.dataset.bind;
  if (!b) return;
  if (b === 'comment') S.comment = el.value;
  else if (b === 'search') { S.search = el.value; render(); }
  else if (b === 'ms-progress') {
    S.ms.progress = +el.value;
    document.getElementById('ms-f').style.width = el.value + '%';
    document.getElementById('ms-p').textContent = el.value + '%';
    const chips = el.closest('.modal').querySelectorAll('.chip');
    chips[1].firstChild.textContent = msValue(S.ms);
  }
  else if (b === 'wk-duration') S.wk.draft.duration = el.value;
  else if (b === 'wk-ex') S.wk.draft.exercises[+el.dataset.i][el.dataset.f] = el.value;
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && S.modal) closeModal();
  if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
    const map = { 'lg-email': 'login', 'lg-pass': 'login', 'fp-email': 'fp-send', 'fp-code': 'fp-code', 'np-2': 'np-save', 'ts-code': 'ts-continue', 'ms-target': 'target-ok' };
    const a = map[e.target.id];
    if (a) { e.preventDefault(); ACTIONS[a](); }
  }
});

render(true);
