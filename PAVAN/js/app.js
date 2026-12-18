import { auth } from "../firebase/firebase-config.js";
import { signIn, signOut, sendResetEmail, createAuthUser, createManagedAuthUser, mapAuthError, loadUserProfile } from "../firebase/firebase-auth.js";
import { subscribeAll, createDocument, setDocument, updateDocument, deleteDocument } from "../firebase/firestore-service.js";
import { uploadNoteFile } from "../firebase/storage-service.js";

/* ---------- Helpers ---------- */
    const $ = s => document.querySelector(s);
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const daysAgo = d => new Date(Date.now() - d * 864e5).toISOString();
    const inDays = d => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
    const today = () => new Date().toISOString().slice(0, 10);
    const fmtDate = s => new Date(s.length <= 10 ? s + 'T00:00' : s).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    const fmtTime = s => new Date(s).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    let seq = 100;
    const nid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const ROLE = { student: 'Student', teacher: 'Teacher', college_admin: 'College Admin', platform_admin: 'Platform Admin' };
    const LABEL = { home: 'Home', notices: 'Notices', events: 'Events', feedback: 'Feedback', notes: 'Notes', profile: 'Profile', colleges: 'Colleges', timetable: 'Timetable', departments: 'Depts' };
    const P = {
      home: '<path d="M3 10a2 2 0 0 1 .71-1.53l7-6a2 2 0 0 1 2.58 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 21v-7h6v7"/>',
      notices: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
      events: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
      feedback: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
      notes: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>',
      profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
      colleges: '<path d="M3 21h18M5 21V7l7-4 7 4v14"/><path d="M9 9h1M14 9h1M9 13h1M14 13h1M10 21v-4h4v4"/>',
      timetable: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
      departments: '<path d="M3 21h18M5 10h14M6 10v11M10 10v11M14 10v11M18 10v11M12 3l9 5H3z"/>',
      bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
      clip: '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
      cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
      clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
      pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
      check: '<path d="M20 6 9 17l-5-5"/>',
      up: '<path d="m5 12 7-7 7 7M12 19V5"/>',
      chev: '<path d="m9 18 6-6-6-6"/>'
    };
    const ic = (k, s = 16, cls = 'ii') => `<svg class="${cls}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k]}</svg>`;
    const ICON = { home: 'home', notices: 'notices', events: 'events', feedback: 'feedback', notes: 'notes', profile: 'profile', colleges: 'colleges', timetable: 'timetable', departments: 'departments' };
    const TABS = {
      student: ['home', 'events', 'feedback', 'notes', 'profile'],
      teacher: ['home', 'events', 'timetable', 'notes', 'profile'],
      college_admin: ['home', 'departments', 'events', 'feedback', 'profile'],
      platform_admin: ['home', 'colleges', 'profile']
    };
    const PAGE_FILES = {
      home: 'index.html',
      events: 'events.html',
      feedback: 'feedback.html',
      notes: 'notes.html',
      profile: 'profile.html',
      timetable: 'timetable.html',
      departments: 'departments.html',
      colleges: 'colleges.html',
      notifications: 'notifications.html'
    };
    const PAGE_TABS = Object.fromEntries(Object.entries(PAGE_FILES).map(([name, file]) => [file, name]));
    const currentPage = location.pathname.split('/').pop() || 'index.html';
    const pageForTab = name => PAGE_FILES[name] || PAGE_FILES.home;
    const goToPage = (name, replace = false) => {
      const target = pageForTab(name);
      if (currentPage === target) return;
      if (replace) location.replace(target);
      else location.assign(target);
    };
    const STAT = { open: 'Open', in_progress: 'In progress', resolved: 'Resolved' };

    /* ---------- Firebase data ---------- */
    const DB = {
      colleges: [], users: [], classes: [], subjects: [], departments: [], notices: [], events: [],
      complaints: [], suggestions: [], notes: [], timetable: [], notifs: []
    };

    /* ---------- State ---------- */
    let me = null, tab = PAGE_TABS[currentPage] || 'home', busy = false, loginErr = '';
    const inC = x => x && me && x.collegeId === me.collegeId;
    const collegeName = id => (DB.colleges.find(c => c.id === id) || {}).name || '—';
    const userName = id => (DB.users.find(u => u.id === id) || {}).name || 'Unknown user';
    const mine = arr => arr.filter(x => x.collegeId === me.collegeId);
    const isStaffPost = () => me.role === 'teacher' || me.role === 'college_admin';
    const visibleNoticeOld = n => me.role === 'college_admin' || n.author === me.id || n.audience === 'all'
      || (n.audience === 'students' && me.role === 'student') || (n.audience === 'teachers' && me.role === 'teacher');
    const myNotifs = () => DB.notifs.filter(n => n.userId === me.id).sort((a, b) => b.at.localeCompare(a.at));

    function toast(msg) {
      const t = $('#toast');
      t.textContent = msg;
      t.classList.add('show');
      clearTimeout(toast.h);
      toast.h = setTimeout(() => t.classList.remove('show'), 2200);
    }

    function notifyAudience(cId, title, body, aud, exceptId) {
      DB.users.forEach(u => {
        if (u.collegeId !== cId || u.id === exceptId) return;
        const ok = aud === 'all' || (aud === 'students' && u.role === 'student')
          || (aud === 'teachers' && u.role === 'teacher') || u.role === 'college_admin';
        if (ok) notifyUser(u.id, title, body);
      });
    }
    function notifyUser(uId, title, body) {
      const id = nid('m');
      createDocument('notifs', id, { userId: uId, title, body, read: false, at: new Date().toISOString() })
        .catch(error => toast(error.message));
    }

    async function login(email, pass) {
      loginInfo = '';
      try {
        await signIn(email.trim().toLowerCase(), pass);
        loginErr = '';
        return true;
      } catch (error) {
        loginErr = mapAuthError(error);
        render();
        return false;
      }
    }

    /* ---------- Departments and timetable ---------- */
    const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const hhmm = m => { const x = new Date(Date.now() + m * 6e4); return String(x.getHours()).padStart(2, '0') + ':' + String(x.getMinutes()).padStart(2, '0'); };
    const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
    const nowMin = () => { const x = new Date(); return x.getHours() * 60 + x.getMinutes(); };
    const myLectures = () => DB.timetable.filter(l => l.teacherId === me.id);
    function todaysNext() {
      const day = new Date().getDay();
      return myLectures().filter(l => l.day === day && toMin(l.end) > nowMin()).sort((a, b) => toMin(a.start) - toMin(b.start));
    }
    const notifiedLec = new Set();
    function checkLectures() {
      if (!me || me.role !== 'teacher') return;
      const d = new Date(), cur = nowMin();
      myLectures().filter(l => l.day === d.getDay()).forEach(l => {
        const diff = toMin(l.start) - cur;
        const key = l.id + d.toDateString();
        if (diff >= 0 && diff <= 15 && !notifiedLec.has(key)) {
          notifiedLec.add(key);
          notifyUser(me.id, diff === 0 ? 'Lecture starting now' : 'Next lecture in ' + diff + ' min', l.subject + ' for ' + l.section + ' in ' + l.room + ' at ' + l.start);
          toast('Next: ' + l.subject + ' (' + l.section + ') in ' + diff + ' min');
          if (!document.activeElement || document.activeElement === document.body) render();
        }
      });
    }
    function nextCard() {
      const n = todaysNext()[0];
      if (!n) return '<div class="card"><div class="meta">Next lecture</div><b>No more lectures today</b></div>';
      const mins = toMin(n.start) - nowMin();
      return '<div class="card unread"><div class="meta">Next lecture</div><h3>' + esc(n.subject) + ' · ' + esc(n.section) + '</h3><div class="meta">' + esc(n.start) + ' in ' + esc(n.room) + (mins > 0 ? ' · starts in ' + mins + ' min' : ' · running now') + '</div></div>';
    }
    function timetableView() {
      const form = `<div class="card"><h3>Add a lecture</h3><form data-f="lecture">
    <label for="ls">Subject</label><input id="ls" name="subject" maxlength="60" required>
    <label for="lc">Class / section</label><input id="lc" name="section" maxlength="30" required placeholder="e.g. CS-2A">
    <label for="ld">Day</label><select id="ld" name="day">${DAYS.map((x, i) => `<option value="${i}">${x}</option>`).join('')}</select>
    <label for="lst">Start time</label><input id="lst" name="start" type="time" required>
    <label for="len">End time</label><input id="len" name="end" type="time" required>
    <label for="lr">Room</label><input id="lr" name="room" maxlength="30" required>
    <button class="btn" style="width:100%">Add to timetable</button></form></div>`;
      const list = [...myLectures()].sort((a, b) => a.day - b.day || a.start.localeCompare(b.start)).map(l => `<div class="card"><div class="row"><h3>${esc(l.subject)}</h3><span class="meta">${DAYS[l.day]}</span></div><div class="meta">${esc(l.section)} · ${esc(l.start)}–${esc(l.end)} · ${esc(l.room)}</div><button class="btn danger" style="margin-top:8px" data-a="del-lecture" data-id="${l.id}">Remove</button></div>`).join('');
      return `<h2>My timetable</h2>${form}${list || '<div class="empty">No lectures yet. Add your first lecture above.</div>'}`;
    }
    function studentRow(s, depts) {
      return `<div class="row" style="margin:8px 0"><div><b>${esc(s.name)}</b><div class="meta">${esc(s.email)}</div></div><select style="width:auto;margin:0" aria-label="Department for ${esc(s.name)}" data-a="stu-dept" data-id="${s.id}"><option value="">Unassigned</option>${depts.map(d => `<option value="${d.id}" ${d.id === s.departmentId ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select></div>`;
    }
    function departmentsViewLegacy() {
      const teachers = mine(DB.users).filter(u => u.role === 'teacher');
      const students = mine(DB.users).filter(u => u.role === 'student');
      const depts = mine(DB.departments);
      const cards = depts.map(d => {
        const hodOpts = '<option value="">No HOD yet</option>' + teachers.map(t => `<option value="${t.id}" ${t.id === d.hodId ? 'selected' : ''}>${esc(t.name)}</option>`).join('');
        const members = students.filter(s => s.departmentId === d.id);
        return `<div class="card"><div class="row"><h3>${esc(d.name)}</h3><span class="meta">${members.length} students</span></div>
      <label for="h-${d.id}">Head of department (HOD)</label><select id="h-${d.id}" data-a="hod" data-id="${d.id}">${hodOpts}</select>
      <h3 style="font-size:14px">Students</h3>${members.map(s => studentRow(s, depts)).join('') || '<div class="meta">No students assigned.</div>'}</div>`;
      }).join('');
      const unassigned = students.filter(s => !s.departmentId);
      return `<h2>Departments</h2>
    <div class="card"><h3>Add a department</h3><form data-f="dept"><label for="dn">Department name</label><input id="dn" name="name" maxlength="60" required><button class="btn" style="width:100%">Add department</button></form></div>
    ${cards || '<div class="empty">No departments yet.</div>'}
    ${unassigned.length ? `<div class="card"><h3>Unassigned students (${unassigned.length})</h3>${unassigned.map(s => studentRow(s, depts)).join('')}</div>` : ''}`;
    }

    let viewTeacher = null;
    let resetStep = null, resetMsg = '', resetUser = null, resetOtp = '', resetExp = 0, resetTries = 0;
    DB.users.forEach(u => { if (u.role === 'teacher') u.phone = { u3: '+1 555 014 2208', u7: '+1 555 019 9310' }[u.id] || ''; });

    function noticeForm() {
      return `<div class='card'><h3>Post a notice</h3>
    <form data-f='notice'>
      <label for='nt'>Title</label><input id='nt' name='title' maxlength='90' required>
      <label for='nb'>Message</label><textarea id='nb' name='body' rows='3' maxlength='500' required></textarea>
      <label for='na'>Send to</label><select id='na' name='audience'><option value='all'>Everyone</option><option value='students'>Students only</option><option value='teachers'>Teachers only</option></select>
      <button class='btn' style='width:100%'>Publish notice</button>
    </form></div>`;
    }

    function resetHTML() {
      const u = DB.users.find(x => x.id === resetUser);
      let body = '';
      if (resetStep === 'email') body = `<form data-f='reset-email'><label for='re'>Registered email</label><input id='re' name='email' type='email' required><button class='btn' style='width:100%'>Send code</button></form>`;
      if (resetStep === 'otp') body = `<p class='meta'>A 6-digit code was sent to ${esc(u ? u.email : '')}. It expires in 5 minutes.</p>
    <div class='note'><b>Demo mode:</b> no email service is connected, so your code is shown here: <b>${esc(resetOtp)}</b></div>
    <form data-f='reset-otp'><label for='ro'>Enter the code</label><input id='ro' name='otp' inputmode='numeric' maxlength='6' required><button class='btn' style='width:100%'>Verify code</button></form>`;
      if (resetStep === 'newpw') body = `<form data-f='reset-pw'><label for='rp'>New password (min 6 characters)</label><input id='rp' name='password' type='password' required minlength='6'><label for='rc'>Confirm new password</label><input id='rc' name='confirm' type='password' required minlength='6'><button class='btn' style='width:100%'>Save new password</button></form>`;
      if (resetStep === 'done') body = `<p>Your password has been updated.</p><button class='btn' style='width:100%' data-a='reset-done'>Return to login</button>`;
      return `<div class='login'><div style='width:100%;max-width:420px'><div class='card' style='padding:22px'><h2 style='color:var(--primary)'>Reset password</h2>${body}<p class='meta' style='color:var(--bad);min-height:18px'>${esc(resetMsg)}</p>${resetStep !== 'done' ? "<button class='btn ghost' style='width:100%;margin-top:8px' data-a='reset-cancel'>Back to login</button>" : ''}</div></div></div>`;
    }

    function teacherDetail(t) {
      const sections = [...new Set(DB.timetable.filter(l => l.teacherId === t.id).map(l => l.section))];
      const hodOf = DB.departments.filter(d => d.hodId === t.id).map(d => d.name);
      return `<button class='btn ghost' data-a='teacher-back'>${ic('chev', 16).replace('class="ii"', 'class="ii" style="transform:rotate(180deg)"')} Back to teachers</button>
    <div class='card' style='margin-top:12px'><h2 style='margin:0 0 6px'>${esc(t.name)}</h2>
    ${hodOf.length ? ` <span class='meta'>HOD · ${esc(hodOf.join(', '))}</span>` : ''}
    <div class='meta' style='margin-top:14px'>Contact number</div><b>${esc(t.phone || 'Not provided')}</b>
    <div class='meta' style='margin-top:10px'>Email address</div><b>${esc(t.email)}</b>
    <div class='meta' style='margin-top:10px'>Assigned class / classes</div><b>${sections.length ? sections.map(s => esc(s)).join(', ') : 'No classes assigned yet'}</b></div>`;
    }

    function departmentsView() {
      const teachers = mine(DB.users).filter(u => u.role === 'teacher').sort((a, b) => a.name.localeCompare(b.name));
      if (viewTeacher) {
        const t = teachers.find(x => x.id === viewTeacher);
        if (t) return teacherDetail(t);
        viewTeacher = null;
      }
      const cards = mine(DB.departments).map(d => {
        const hodOpts = "<option value=''>No HOD yet</option>" + teachers.map(t => `<option value='${t.id}' ${t.id === d.hodId ? 'selected' : ''}>${esc(t.name)}</option>`).join('');
        const count = mine(DB.users).filter(s => s.role === 'student' && s.departmentId === d.id).length;
        return `<div class='card'><div class='row'><h3>${esc(d.name)}</h3><span class='meta'>${count} students</span></div>
      <label for='h-${d.id}'>Head of department (HOD)</label><select id='h-${d.id}' data-a='hod' data-id='${d.id}'>${hodOpts}</select></div>`;
      }).join('');
      const list = teachers.map(t => `<div class='row' style='padding:10px 0;border-bottom:1px solid var(--line)'><button class='btn ghost' data-a='open-teacher' data-id='${t.id}'>${esc(t.name)}</button><span class='meta'>${esc(t.email)}</span></div>`).join('');
      return `<h2>Departments</h2>
    <div class='card'><h3>Add a department</h3><form data-f='dept'><label for='dn'>Department name</label><input id='dn' name='name' maxlength='60' required><button class='btn' style='width:100%'>Add department</button></form></div>
    ${cards || '<div class="empty">No departments yet.</div>'}
    <h3>Teachers list (${teachers.length})</h3>
    <div class='card'>${list || '<div class="empty">No teachers in this college.</div>'}</div>`;
    }

    let viewCollege = null, viewAdmin = null;
    DB.users.forEach(u => { if (u.role === 'college_admin') u.phone = { u2: '+1 555 010 4471', u6: '+1 555 010 8832' }[u.id] || ''; });

    function collegeCounts(cId) {
      const u = DB.users.filter(x => x.collegeId === cId);
      return {
        students: u.filter(x => x.role === 'student').length,
        teachers: u.filter(x => x.role === 'teacher').length,
        admins: u.filter(x => x.role === 'college_admin')
      };
    }

    function adminProfile(a) {
      const c = DB.colleges.find(x => x.id === a.collegeId);
      return `<button class='btn ghost' data-a='admin-back'>${ic('chev', 16).replace('class="ii"', 'class="ii" style="transform:rotate(180deg)"')} Back to college</button>
    <div class='card' style='margin-top:12px'><h2 style='margin:0 0 6px'>College Admin details</h2>
    <div class='meta' style='margin-top:12px'>Name</div><b>${esc(a.name)}</b>
    <div class='meta' style='margin-top:10px'>Contact number</div><b>${esc(a.phone || 'Not provided')}</b>
    <div class='meta' style='margin-top:10px'>Registered email</div><b>${esc(a.email)}</b>
    <div class='meta' style='margin-top:10px'>College managed</div><b>${esc(c ? c.name : '—')}</b></div>`;
    }

    function collegeDetail(c) {
      const k = collegeCounts(c.id);
      const depts = DB.departments.filter(d => d.collegeId === c.id).length;
      const admins = k.admins.map(a => `<div class='row' style='padding:10px 0;border-bottom:1px solid var(--line)'><button class='btn ghost' data-a='open-admin' data-id='${a.id}'>${esc(a.name)}</button><span class='meta'>${esc(a.email)}</span></div>`).join('') || `<div class='meta'>No College Admin assigned.</div>`;
      return `<button class='btn ghost' data-a='college-back'>${ic('chev', 16).replace('class="ii"', 'class="ii" style="transform:rotate(180deg)"')} All colleges</button>
    <div class='card' style='margin-top:12px'><h2 style='margin:0 0 12px'>${esc(c.name)}</h2>
    <div class='stats'><div class='stat'><b>${k.students}</b>Students</div><div class='stat'><b>${k.teachers}</b>Teachers</div><div class='stat'><b>${depts}</b>Departments</div><div class='stat'><b>${k.admins.length}</b>College Admins</div></div>
    <h3>College Admin</h3>${admins}</div>`;
    }

    function collegesView() {
      if (viewAdmin) {
        const a = DB.users.find(x => x.id === viewAdmin && x.role === 'college_admin');
        if (a) return adminProfile(a);
        viewAdmin = null;
      }
      if (viewCollege) {
        const c = DB.colleges.find(x => x.id === viewCollege);
        if (c) return collegeDetail(c);
        viewCollege = null;
      }
      const rows = DB.colleges.map(c => {
        const k = collegeCounts(c.id);
        return `<button class='card' style='display:block;width:100%;text-align:left;border:0;cursor:pointer;font:inherit;color:inherit' data-a='open-college' data-id='${c.id}'><h3 style='color:var(--primary)'>${esc(c.name)} ${ic('chev', 16)}</h3><div class='meta'>${k.students} students · ${k.teachers} teachers · ${k.admins.length} College Admin</div></button>`;
      }).join('');
      const opts = DB.colleges.map(c => `<option value='${c.id}'>${esc(c.name)}</option>`).join('');
      return `<h2>Colleges</h2>${pendingAdminsHTML()}
    <h3>All registered colleges (${DB.colleges.length})</h3>${rows}
    <div class='card'><h3>Add a college</h3>
      <form data-f='college'><label for='cn'>College name</label><input id='cn' name='name' maxlength='80' required><button class='btn' style='width:100%'>Add college</button></form></div>
    <div class='card'><h3>Create a college admin</h3>
      <form data-f='collegeAdmin'>
        <label for='an'>Full name</label><input id='an' name='name' maxlength='60' required>
        <label for='ae'>Email</label><input id='ae' name='email' type='email' required>
        <label for='ap'>Password</label><input id='ap' name='password' minlength='4' required>
        <label for='ac'>College</label><select id='ac' name='collegeId'>${opts}</select>
        <button class='btn' style='width:100%'>Create admin account</button>
      </form></div>`;
    }

    function canSeeNotice(u, n) {
      if (!u || !u.collegeId || u.collegeId !== n.collegeId) return false;
      if (n.author === u.id || u.role === 'college_admin') return true;
      if (n.classId) {
        if (u.role === 'student') return u.section === n.classId && (n.audience === 'students' || n.audience === 'both');
        if (u.role === 'teacher') return n.audience === 'both';
        return false;
      }
      if (n.audience === 'all') return u.role === 'student' || u.role === 'teacher';
      return (n.audience === 'students' && u.role === 'student') || (n.audience === 'teachers' && u.role === 'teacher');
    }
    const visibleNotice = n => canSeeNotice(me, n);

    function teacherNoticeForm() {
      const classes = mine(DB.classes);
      return `<div class='card'><h3>Post a notice to a class</h3>
    <form data-f='tnotice'>
      <label for='tt'>Title</label><input id='tt' name='title' maxlength='90' required>
      <label for='tb'>Message</label><textarea id='tb' name='body' rows='3' maxlength='500' required></textarea>
      <label for='tc'>Select class</label><select id='tc' name='class' required><option value=''>Choose a class</option>${classes.map(c => `<option value='${c.id}'>${esc(c.name)}</option>`).join('')}</select>
      <label for='ta'>Who can see this</label><select id='ta' name='audience'><option value='students'>Students in this class only</option><option value='both'>Students in this class and teachers</option></select>
      <button class='btn' style='width:100%'>Publish to class</button>
    </form></div>`;
    }

    let ttDay = null, ttAdding = false, ttEditId = null, ttErr = '';
    const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
    function ttDayLectures(d) {
      return myLectures().filter(l => l.day === d).sort((a, b) => a.start.localeCompare(b.start));
    }

    function ttWeekView() {
      const rows = WEEK_ORDER.map(d => {
        const ls = ttDayLectures(d);
        const summary = ls.length ? esc(ls[0].start) + ' to ' + esc(ls[ls.length - 1].end) + ' \u00b7 ' + ls.map(l => esc(l.subject)).join(', ') : 'No lectures scheduled';
        return `<button class='card' style='display:block;width:100%;text-align:left;border:0;cursor:pointer;font:inherit;color:inherit' data-a='tt-day' data-d='${d}'>
      <div class='row'><h3>${DAYS[d]}</h3><span class='meta'>${ls.length} lecture${ls.length === 1 ? '' : 's'}</span></div>
      <div class='meta'>${summary}</div></button>`;
      }).join('');
      return `<h2>My timetable</h2><p class='meta'>Tap a day to see and manage its lectures.</p>${rows}`;
    }

    function ttFormHTML() {
      if (!ttAdding && !ttEditId) return `<button class='btn' style='width:100%;margin-top:4px' data-a='tt-add'>+ Add Lecture</button>`;
      const l = ttEditId ? DB.timetable.find(x => x.id === ttEditId && x.teacherId === me.id) : null;
      const subOpts = "<option value=''>Choose a subject</option>" + mine(DB.subjects).map(s => `<option value='${esc(s.name)}' ${l && l.subject === s.name ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
      const clsOpts = "<option value=''>Choose a class</option>" + mine(DB.classes).map(c => `<option value='${c.id}' ${l && l.section === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
      return `<div class='card' style='margin-top:12px'><h3>${l ? 'Edit lecture' : 'Add lecture'} on ${DAYS[ttDay]}</h3>
    ${ttErr ? `<p class='meta' style='color:var(--bad)'>${esc(ttErr)}</p>` : ''}
    <form data-f='ttsave'>
      <input type='hidden' name='id' value='${l ? l.id : ''}'>
      <label for='tts'>Subject</label><select id='tts' name='subject' required>${subOpts}</select>
      <label for='ttc'>Class</label><select id='ttc' name='section' required>${clsOpts}</select>
      <label for='ttst'>Start time</label><input id='ttst' name='start' type='time' required value='${l ? l.start : ''}'>
      <label for='tten'>End time</label><input id='tten' name='end' type='time' required value='${l ? l.end : ''}'>
      <div class='row' style='margin-top:6px'><button class='btn' style='flex:1'>${l ? 'Save changes' : 'Add lecture'}</button><button type='button' class='btn ghost' data-a='tt-cancel'>Cancel</button></div>
    </form></div>`;
    }

    function ttDayView() {
      const ls = ttDayLectures(ttDay);
      const cards = ls.map((l, i) => `<div class='card'>
    <div class='row'><h3>Lecture ${i + 1}</h3><div><button class='btn ghost' data-a='tt-edit' data-id='${l.id}'>Edit</button> <button class='btn danger' data-a='tt-del' data-id='${l.id}'>Delete</button></div></div>
    <p style='margin:6px 0'><b>${esc(l.subject)}</b></p>
    <div class='meta'>Class: ${esc(mine(DB.classes).find(c => c.id === l.section)?.name || l.section)} \u00b7 ${esc(l.start)} to ${esc(l.end)}</div></div>`).join('');
      return `<button class='btn ghost' data-a='tt-back'>\u2190 Week</button>
    <h2 style='margin-top:12px'>${DAYS[ttDay]}</h2>
    ${cards || `<div class='empty'>No lectures on ${DAYS[ttDay]} yet.</div>`}
    ${ttFormHTML()}`;
    }

    function timetableTab() {
      return `<div>${ttDay === null ? ttWeekView() + hodSection() : ttDayView()}</div>`;
    }

    let ntSharing = false, ntEditId = null, ntErr = '', hodMode = null;
    const NOTE_TYPES = /\.(pdf|png|jpe?g|gif|webp|docx?|pptx?|xlsx?|txt|csv)$/i;
    const MAX_NOTE_BYTES = 3 * 1024 * 1024;
    const fmtSize = b => b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(0) + ' KB' : (b / 1048576).toFixed(1) + ' MB';

    function hodDepts() { return mine(DB.departments).filter(d => d.hodId === me.id); }

    function canSeeNote(u, n) {
      if (!u || u.collegeId !== n.collegeId) return false;
      if (u.role === 'student') return u.section === n.classId;
      if (u.role === 'college_admin') return true;
      if (u.role === 'teacher') return n.by === u.id || DB.departments.some(d => d.hodId === u.id && d.collegeId === u.collegeId);
      return false;
    }

    async function saveNote(f, d) {
      if (me.role === 'student') d.set('class', me.section || '');
      if (me.role !== 'teacher' && me.role !== 'student') return;
      if (me.role === 'student' && !me.section) { ntErr = 'You are not assigned to a class yet.'; render(); return; }
      const id = String(d.get('id') ?? '');
      const existing = id ? DB.notes.find(x => x.id === id && x.by === me.id && inC(x)) : null;
      const title = String(d.get('title') ?? '').trim();
      const subject = String(d.get('subject') ?? '');
      const classId = String(d.get('class') ?? '');
      const body = String(d.get('body') ?? '').trim();
      const file = d.get('file');
      const hasFile = !!file && typeof file === 'object' && file.size > 0;
      const subOK = mine(DB.subjects).some(s => s.name === subject);
      const clsOK = mine(DB.classes).some(c => c.id === classId);
      if (!title || !subOK || !clsOK) { ntErr = 'Choose a class and subject, and enter a title.'; render(); return; }
      if (!hasFile && !body && !(existing && (existing.file || existing.body))) { ntErr = 'Upload a file or type the notes content.'; render(); return; }
      if (hasFile && (!NOTE_TYPES.test(file.name) || file.size > MAX_NOTE_BYTES)) { ntErr = 'Use a PDF, image, Word, PowerPoint, Excel, text or CSV file under 3 MB.'; render(); return; }
      let stored = null;
      if (hasFile) {
        try { stored = await uploadNoteFile(file); }
        catch (e) { ntErr = e.message || 'Could not upload the file. Try again.'; render(); return; }
      }
      const at = new Date().toISOString();
      if (existing) {
        updateDocument('notes', existing.id, { title, subject, classId, body, file: stored || existing.file, updatedAt: at })
          .then(() => toast('Notes updated'))
          .catch(error => toast(error.message));
      } else {
        const id = nid('t');
        createDocument('notes', id, { collegeId: me.collegeId, classId, subject, title, body, file: stored, by: me.id, at, updatedAt: at })
          .catch(error => toast(error.message));
        DB.users.forEach(u => { if (u.id !== me.id && u.role === 'student' && u.collegeId === me.collegeId && u.section === classId) notifyUser(u.id, 'New notes: ' + title, subject + ' shared by ' + me.name); });
        toast('Notes shared with ' + ((mine(DB.classes).find(c => c.id === classId) || {}).name || 'the class'));
      }
      ntSharing = false; ntEditId = null; ntErr = '';
      render();
    }

    function ntFormHTML() {
      const n = ntEditId ? DB.notes.find(x => x.id === ntEditId && x.by === me.id) : null;
      const clsOpts = `<option value=''>Choose a class</option>` + mine(DB.classes).map(c => `<option value='${c.id}' ${n && n.classId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
      const subOpts = `<option value=''>Choose a subject</option>` + mine(DB.subjects).map(s => `<option value='${esc(s.name)}' ${n && n.subject === s.name ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
      return `<div class='card' style='margin-bottom:14px'><h3>${n ? 'Edit notes' : 'Share notes with a class'}</h3>
    ${ntErr ? `<p class='meta' style='color:var(--bad)'>${esc(ntErr)}</p>` : ''}
    <form data-f='ntsave'>
      <input type='hidden' name='id' value='${n ? n.id : ''}'>
      ${me.role === 'student' ? `<input type='hidden' name='class' value='${esc(me.section)}'><div class='meta' style='margin-bottom:8px'>Class: <b>${esc((DB.classes.find(c => c.id === me.section) || {}).name || '')}</b>. Only students in this class can see these notes.</div>` : `<label for='ntc'>Class</label><select id='ntc' name='class' required>${clsOpts}</select>`}
      <label for='nts'>Subject</label><select id='nts' name='subject' required>${subOpts}</select>
      <label for='ntt'>Title</label><input id='ntt' name='title' maxlength='90' required value='${esc(n ? n.title : '')}'>
      <label for='ntb'>Text content (optional if you upload a file)</label><textarea id='ntb' name='body' rows='4' maxlength='3000'>${esc(n ? n.body : '')}</textarea>
      <label for='ntf'>Upload file</label><input id='ntf' name='file' type='file' accept='.pdf,.png,.jpg,.jpeg,.gif,.webp,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv'>
      <div class='meta'>PDF, images, Word, PowerPoint, Excel, text or CSV. Max 3 MB.${n && n.file ? ' Current file: ' + esc(n.file.name) + '. Choose a file only to replace it.' : ''}</div>
      <div class='row' style='margin-top:10px'><button class='btn' style='flex:1'>${n ? 'Save changes' : 'Share notes'}</button><button type='button' class='btn ghost' data-a='nt-cancel'>Cancel</button></div>
    </form></div>`;
    }

    function noteCard(n) {
      const cls = (mine(DB.classes).find(c => c.id === n.classId) || {}).name || n.classId;
      const isMine = n.by === me.id;
      const count = DB.users.filter(u => u.role === 'student' && u.collegeId === n.collegeId && u.section === n.classId).length;
      const f = n.file;
      const preview = !f ? '' : f.type.startsWith('image/')
        ? `<img src='${f.url}' alt='${esc(n.title)}' style='max-width:100%;border-radius:10px;margin-top:8px'>`
        : f.type === 'application/pdf'
          ? `<iframe title='${esc(n.title)}' src='${f.url}' style='width:100%;height:260px;border:1px solid var(--line);border-radius:10px;margin-top:8px'></iframe>`
          : '';
      return `<div class='card'>
    <div class='row'><h3>${esc(n.title)}</h3><span class='meta'>${esc(cls)}</span></div>
    <div class='meta' style='margin:4px 0'>Subject: <b>${esc(n.subject)}</b> · Class: <b>${esc(cls)}</b>${isMine ? ` · Visible to ${count} student${count === 1 ? '' : 's'}` : ''}</div>
    ${n.body ? `<p style='white-space:pre-wrap;margin:8px 0'>${esc(n.body)}</p>` : ''}
    ${f ? `<div class='meta'>${ic('clip')}${esc(f.name)} · ${fmtSize(f.size)}</div>` : ''}
    ${preview}${f ? `<a href='${f.url}' download='${esc(f.name)}' target='_blank' rel='noopener' style='display:inline-block;margin-top:8px;color:var(--primary);font-weight:600'>Open / download file</a>` : ''}
    <div class='meta' style='margin-top:6px'>${esc(userName(n.by))} · ${fmtDate(n.at)}${n.updatedAt && n.updatedAt !== n.at ? ' · edited ' + fmtDate(n.updatedAt) : ''}</div>
    ${isMine ? `<div class='row' style='margin-top:10px'><button class='btn ghost' data-a='nt-edit' data-id='${n.id}'>Edit</button><button class='btn danger' data-a='nt-del' data-id='${n.id}'>Delete</button></div>` : ''}
  </div>`;
    }

    function notesTab() {
      const isTeacher = me.role === 'teacher' || me.role === 'student';
      const list = DB.notes.filter(n => canSeeNote(me, n)).sort((a, b) => b.at.localeCompare(a.at));
      const shareBtn = isTeacher && !ntSharing && !ntEditId ? `<button class='btn' data-a='nt-share'>+ Share Notes</button>` : '';
      const form = isTeacher && (ntSharing || ntEditId) ? ntFormHTML() : '';
      const sub = isTeacher ? 'Notes you shared, with the class and subject they went to.' : 'Notes shared with your class.';
      return `<div><div class='row' style='margin-bottom:6px'><h2 style='margin:0'>Notes</h2>${shareBtn}</div>
    <p class='meta'>${sub}</p>${form}${(me.role === 'student' ? groupedNotes(list) : list.map(noteCard).join('')) || `<div class='empty'>No notes yet.</div>`}</div>`;
    }

    function hodForm() {
      if (!hodMode) return '';
      const list = hodMode.k === 'class' ? DB.classes : DB.subjects;
      const item = hodMode.id ? list.find(x => x.id === hodMode.id) : null;
      return `<div class='sub'><h3>${item ? 'Edit' : 'Add'} ${hodMode.k === 'class' ? 'class' : 'subject'}</h3>
    <form data-f='hodsave'>
      <input type='hidden' name='k' value='${hodMode.k}'>
      <input type='hidden' name='id' value='${item ? item.id : ''}'>
      <label for='hn'>Name</label><input id='hn' name='name' maxlength='60' required value='${esc(item ? item.name : '')}'>
      <div class='row'><button class='btn' style='flex:1'>Save</button><button type='button' class='btn ghost' data-a='hod-cancel'>Cancel</button></div>
    </form></div>`;
    }

    function hodSave(d) {
      const k = String(d.get('k') ?? ''), id = String(d.get('id') ?? ''), name = String(d.get('name') ?? '').trim();
      const dep = hodDepts()[0];
      if (!dep || !name) { toast('Enter a name'); return; }
      const list = k === 'class' ? DB.classes : DB.subjects;
      if (id) {
        const x = list.find(y => y.id === id && inC(y) && hodDepts().some(dd => dd.id === y.departmentId));
        if (!x) { toast('Not allowed'); return; }
        const old = x.name;
        const collection = k === 'class' ? 'classes' : 'subjects';
        updateDocument(collection, x.id, { name }).catch(error => toast(error.message));
        if (k === 'subject') {
          DB.timetable.forEach(l => { if (l.subject === old) updateDocument('timetable', l.id, { subject: name }).catch(error => toast(error.message)); });
          DB.notes.forEach(n => { if (n.subject === old) updateDocument('notes', n.id, { subject: name }).catch(error => toast(error.message)); });
        }
        toast('Updated');
      } else {
        const collection = k === 'class' ? 'classes' : 'subjects';
        const newId = k === 'class' ? nid('cls') : nid('sub');
        createDocument(collection, newId, { collegeId: me.collegeId, name, departmentId: dep.id })
          .then(() => toast('Added')).catch(error => toast(error.message));
      }
      hodMode = null;
      render();
    }

    function hodSection() {
      const depts = hodDepts();
      if (!depts.length) return '';
      const ids = depts.map(d => d.id);
      const classes = DB.classes.filter(c => c.collegeId === me.collegeId && ids.includes(c.departmentId));
      const subjects = DB.subjects.filter(s => s.collegeId === me.collegeId && ids.includes(s.departmentId));
      const row = (k, x) => `<div class='row' style='padding:8px 0;border-bottom:1px solid var(--line)'><span>${esc(x.name)}</span><span><button class='btn ghost' data-a='hod-edit' data-k='${k}' data-id='${x.id}'>Edit</button> <button class='btn danger' data-a='hod-del' data-k='${k}' data-id='${x.id}'>Delete</button></span></div>`;
      return `<div class='card' style='margin-top:16px'>
    <h3 style='margin:0'>HOD: ${esc(depts.map(d => d.name).join(', '))}</h3>
    <p class='meta'>Manage the classes and subjects in your department.</p>
    ${hodForm()}
    <div class='row' style='margin:10px 0 4px'><b>Classes</b><button class='btn ghost' data-a='hod-add' data-k='class'>+ Class</button></div>
    ${classes.map(c => row('class', c)).join('') || `<div class='meta'>No classes yet.</div>`}
    <div class='row' style='margin:14px 0 4px'><b>Subjects</b><button class='btn ghost' data-a='hod-add' data-k='subject'>+ Subject</button></div>
    ${subjects.map(s => row('subject', s)).join('') || `<div class='meta'>No subjects yet.</div>`}
  </div>`;
    }

    let viewEventId = null, evForm = false;

    function groupedNotes(list) {
      const subjects = [...new Set(list.map(n => n.subject))].sort();
      return subjects.map(s => `<h3 style='margin:16px 0 8px'>${esc(s)}</h3>` + list.filter(n => n.subject === s).map(noteCard).join('')).join('');
    }

    function regStatus(e) {
      const registered = e.rsvps.includes(me.id);
      if (e.date < today()) return registered ? 'Attended' : 'Closed';
      return registered ? 'Registered' : 'Not registered';
    }

    function eventCard(e) {
      const registered = e.rsvps.includes(me.id);
      return `<div class='card'>
    <button style='display:block;border:0;background:none;padding:0;text-align:left;width:100%;font:inherit;color:inherit;cursor:pointer' data-a='ev-open' data-id='${e.id}'><h3 style='color:var(--primary);margin:0 0 6px'>${esc(e.title)} ${ic('chev', 16)}</h3></button>
    <div class='meta'>${ic('cal')}${fmtDate(e.date)}${e.time ? ' · ' + ic('clock') + esc(e.time) : ''} · ${ic('pin')}${esc(e.place)}</div>
    <div class='row' style='margin-top:8px'><span class='meta'>${e.rsvps.length} registered</span>${me.role === 'student' ? `<span class='pill ${registered ? 'resolved' : ''}'>${regStatus(e)}</span>` : ''}</div>
  </div>`;
    }

    function eventDetail(e) {
      const registered = e.rsvps.includes(me.id);
      const past = e.date < today();
      const canDelete = e.by === me.id || me.role === 'college_admin';
      let action = '';
      if (me.role === 'student') {
        if (past) action = `<div class='meta'>Registration is closed for past events.</div>`;
        else if (registered) action = `<div class='row'><span class='pill resolved'>${ic('check', 14)}You are registered</span><button class='btn danger' data-a='ev-unreg' data-id='${e.id}'>Cancel registration</button></div>`;
        else action = `<button class='btn' style='width:100%' data-a='ev-reg' data-id='${e.id}'>Register for this event</button>`;
      }
      const who = me.role === 'student' ? '' : `<div class='card'><h3>Registered students (${e.rsvps.length})</h3>${e.rsvps.map(uid => `<div class='meta'>${esc(userName(uid))}</div>`).join('') || `<div class='meta'>No registrations yet.</div>`}</div>`;
      return `<div><button class='btn ghost' data-a='ev-back'>${ic('chev', 16).replace('class="ii"', 'class="ii" style="transform:rotate(180deg)"')} Events</button>
    <div class='card' style='margin-top:12px'><h2 style='margin:0 0 10px'>${esc(e.title)}</h2>
    <div class='meta'>Date</div><b>${fmtDate(e.date)}</b>
    <div class='meta' style='margin-top:8px'>Time</div><b>${esc(e.time || 'To be announced')}</b>
    <div class='meta' style='margin-top:8px'>Place</div><b>${esc(e.place)}</b>
    <div class='meta' style='margin-top:8px'>Description</div><p style='margin:4px 0 0'>${esc(e.description || 'No description provided.')}</p></div>
    ${action ? `<div class='sub'>${action}</div>` : ''}
    ${canDelete ? `<button class='btn danger' style='width:100%;margin-bottom:12px' data-a='del-event' data-id='${e.id}'>Delete event</button>` : ''}
    ${who}</div>`;
    }

    function eventFormHTML() {
      return `<div class='card'><h3>Create an event</h3><form data-f='event'>
    <label for='et'>Event name</label><input id='et' name='title' maxlength='80' required>
    <label for='ed'>Date</label><input id='ed' name='date' type='date' required min='${today()}'>
    <label for='etm'>Time</label><input id='etm' name='time' type='time'>
    <label for='ep'>Place</label><input id='ep' name='place' maxlength='80' required>
    <label for='edc'>Description</label><textarea id='edc' name='description' rows='3' maxlength='500'></textarea>
    <div class='row'><button class='btn' style='flex:1'>Create event</button><button type='button' class='btn ghost' data-a='ev-cancel'>Cancel</button></div>
  </form></div>`;
    }

    function eventsTab() {
      if (viewEventId) {
        const ev = DB.events.find(x => x.id === viewEventId && inC(x));
        if (ev) return eventDetail(ev);
        viewEventId = null;
      }
      const canMake = isStaffPost();
      const top = canMake ? (evForm ? eventFormHTML() : `<button class='btn' style='width:100%;margin-bottom:12px' data-a='ev-new'>+ Create event</button>`) : '';
      const list = mine(DB.events).sort((a, b) => a.date.localeCompare(b.date)).map(eventCard).join('');
      const sub = me.role === 'student' ? 'Browse college events and register.' : 'Events you and your college have scheduled.';
      return `<div><h2>Events</h2><p class='meta'>${sub}</p>${top}${list || `<div class='empty'>No events scheduled yet.</div>`}</div>`;
    }

    let authView = 'login', loginInfo = '';
    const STORE_KEY = 'campusconnect-v2';

    function persist() {}

    function restore() {}

    function classOptsFor(cid) {
      return `<option value=''>Choose your class</option>` + DB.classes.filter(c => c.collegeId === cid).map(c => `<option value='${c.id}'>${esc(c.name)}</option>`).join('');
    }

    function loginHTML() {
      if (resetStep) return resetHTML();
      if (authView === 'signup') return signupHTML();
      return `<div class='login'><div style='width:100%;max-width:420px'>
    <div class='card' style='padding:22px'>
      <h2 style='color:var(--primary)'>CampusConnect</h2>
      <p class='meta'>Notices, events, feedback and notes for your college, in one place.</p>
      <form data-f='login'>
        <label for='em'>Email</label><input id='em' name='email' type='email' required autocomplete='username'>
        <label for='pw'>Password</label><input id='pw' name='password' type='password' required autocomplete='current-password'>
        <button class='btn' style='width:100%'>Sign in</button>
        <button type='button' class='btn ghost' style='width:100%;margin-top:8px' data-a='reset-start'>Forgot Password?</button>
        <p class='meta' style='color:var(--bad);min-height:18px'>${esc(loginErr)}</p>
        ${loginInfo ? `<p class='meta' style='color:var(--primary)'>${esc(loginInfo)}</p>` : ''}
      </form>
    </div>
    <div class='card' style='text-align:center'><p class='meta' style='margin:0 0 8px'>New to CampusConnect?</p><button class='btn' style='width:100%' data-a='go-signup'>Create account</button></div>
  </div></div>`;
    }

    function signupHTML() {
      const platformExists = DB.users.some(u => u.role === 'platform_admin');
      const roles = [['student', 'Student'], ['teacher', 'Teacher'], ['college_admin', 'College Admin (needs approval)']];
      if (!platformExists) roles.push(['platform_admin', 'Platform Admin (first-time setup)']);
      return `<div class='login'><div style='width:100%;max-width:420px'><div class='card' style='padding:22px'>
    <h2 style='color:var(--primary)'>Create account</h2>
    <form data-f='signup'>
      <label for='sn'>Full name</label><input id='sn' name='name' maxlength='60' required>
      <label for='se'>Email</label><input id='se' name='email' type='email' required autocomplete='email'>
      <label for='sp'>Phone number</label><input id='sp' name='phone' type='tel' maxlength='20' required>
      <label for='sr'>I am a</label><select id='sr' name='role' data-a='su-role'>${roles.map(([v, l]) => `<option value='${v}'>${l}</option>`).join('')}</select>
      <div id='scwrap'><label for='sc'>College</label><select id='sc' name='collegeId' data-a='su-college'><option value=''>${DB.colleges.length ? 'Choose your college' : 'No colleges registered yet'}</option>${DB.colleges.map(c => `<option value='${c.id}'>${esc(c.name)}</option>`).join('')}</select></div>
      <div id='clwrap'><label for='scl'>Class</label><select id='scl' name='section'><option value=''>Choose a college first</option></select></div>
      <label for='spw'>Password (min 6 characters)</label><input id='spw' name='password' type='password' minlength='6' required autocomplete='new-password'>
      <label for='spc'>Confirm password</label><input id='spc' name='confirm' type='password' minlength='6' required autocomplete='new-password'>
      <button class='btn' style='width:100%'>Create account</button>
      <p class='meta' id='suerr' style='min-height:18px;color:var(--bad)'></p>
    </form>
    <button class='btn ghost' style='width:100%;margin-top:8px' data-a='go-login'>Back to sign in</button>
  </div></div></div>`;
    }

    async function signUp(d) {
      const fail = m => { const el = document.querySelector('#suerr'); if (el) el.textContent = m; };
      const name = String(d.get('name') ?? '').trim();
      const email = String(d.get('email') ?? '').trim().toLowerCase();
      const phone = String(d.get('phone') ?? '').trim();
      const role = String(d.get('role') ?? 'student');
      const collegeId = String(d.get('collegeId') ?? '');
      const section = String(d.get('section') ?? '');
      const pw = String(d.get('password') ?? ''), pw2 = String(d.get('confirm') ?? '');
      if (!name || !email || !phone) return fail('Please fill in your name, email and phone number.');
      if (!/^\S+@\S+\.\S+$/.test(email)) return fail('Enter a valid email address.');
      if (pw.length < 6) return fail('Password must be at least 6 characters.');
      if (pw !== pw2) return fail('The passwords do not match.');
      if (!['student', 'teacher', 'college_admin', 'platform_admin'].includes(role)) return fail('Choose a valid role.');
      if (role !== 'platform_admin' && !DB.colleges.some(c => c.id === collegeId)) return fail('Choose your college.');
      if (role === 'platform_admin' && DB.users.some(u => u.role === 'platform_admin')) return fail('A platform admin already exists.');
      if (role !== 'platform_admin' && role === 'student' && !DB.classes.some(c => c.id === section && c.collegeId === collegeId)) return fail('Choose your class.');
      try {
        const credential = await createAuthUser(email, pw);
        const uid = credential.user.uid;
        await setDocument('users', uid, {
          name, email, phone, role, collegeId,
          section: role === 'student' ? section : '',
          status: role === 'college_admin' ? 'pending' : 'active'
        });
        if (role === 'platform_admin') {
          await setDocument('system', 'bootstrap', { platformUid: uid, initializedAt: new Date().toISOString() });
        }
        if (role === 'college_admin') {
          await signOut();
          authView = 'login';
          loginInfo = 'Account created. A platform admin must approve it before you can sign in.';
        } else {
          me = { id: uid, name, email, phone, role, collegeId, section: role === 'student' ? section : '', status: 'active' };
          tab = 'home';
          toast('Welcome to CampusConnect');
        }
        render();
      } catch (error) {
        fail(mapAuthError(error));
      }
    }

    function pendingAdminsHTML() {
      const p = DB.users.filter(u => u.role === 'college_admin' && u.status === 'pending');
      if (!p.length) return '';
      return `<div class='card' style='border-left:3px solid var(--primary)'><h3>Pending College Admin approvals (${p.length})</h3>${p.map(u => `<div class='row' style='padding:8px 0;border-bottom:1px solid var(--line)'><div><b>${esc(u.name)}</b><div class='meta'>${esc(u.email)} · ${esc(collegeName(u.collegeId))}</div></div><div><button class='btn' data-a='approve' data-id='${u.id}'>Approve</button> <button class='btn danger' data-a='reject' data-id='${u.id}'>Reject</button></div></div>`).join('')}</div>`;
    }

    /* ---------- Views ---------- */
    function noticeCard(n) {
      const canDel = n.author === me.id || me.role === 'college_admin';
      const aud = (n.classId ? n.classId + ' · ' : '') + ({ all: 'Everyone', students: 'Students', teachers: 'Teachers', both: 'Students + teachers' })[n.audience];
      return `<div class="card"><div class="row"><h3>${esc(n.title)}</h3><span class="meta">${aud}</span></div>
    <p style="margin:6px 0">${esc(n.body)}</p>
    <div class="meta">${esc(userName(n.author))} · ${fmtTime(n.at)}</div>
    ${canDel ? `<button class="btn danger" style="margin-top:8px" data-a="del-notice" data-id="${n.id}">Delete</button>` : ''}</div>`;
    }

    function home() {
      const greet = `<div class="card"><div class="meta">Welcome back</div><h3 style="font-size:20px;margin:4px 0 6px">${esc(me.name)}</h3></div>`;
      if (me.role === 'platform_admin') {
        const rows = DB.colleges.map(c => {
          const u = DB.users.filter(x => x.collegeId === c.id);
          const open = DB.complaints.filter(k => k.collegeId === c.id && k.status !== 'resolved').length;
          return `<div class="card"><h3>${esc(c.name)}</h3><div class="meta">${u.filter(x => x.role === 'student').length} students · ${u.filter(x => x.role === 'teacher').length} teachers · ${u.filter(x => x.role === 'college_admin').length} admins · ${open} open complaints</div></div>`;
        }).join('');
        return greet + `<div class="stats"><div class="stat"><b>${DB.colleges.length}</b>Colleges</div><div class="stat"><b>${DB.users.length}</b>Accounts</div></div><h3>All colleges</h3>${rows}`;
      }
      const latest = mine(DB.notices).filter(visibleNotice).sort((a, b) => b.at.localeCompare(a.at));
      const upcoming = mine(DB.events).filter(e => e.date >= today()).length;
      let stats = '';
      if (me.role === 'student') stats = `<div class="stat"><b>${upcoming}</b>Upcoming events</div><div class="stat"><b>${myNotifs().filter(n => !n.read).length}</b>Unread alerts</div>`;
      if (me.role === 'teacher') stats = `<div class="stat"><b>${DB.notices.filter(n => n.author === me.id).length}</b>Notices posted</div><div class="stat"><b>${DB.notes.filter(n => n.by === me.id).length}</b>Notes shared</div>`;
      if (me.role === 'college_admin') stats = `<div class="stat"><b>${mine(DB.users).filter(u => u.role === 'student').length}</b>Students</div><div class="stat"><b>${mine(DB.complaints).filter(k => k.status !== 'resolved').length}</b>Open complaints</div><div class="stat"><b>${mine(DB.suggestions).length}</b>Suggestions</div><div class="stat"><b>${upcoming}</b>Upcoming events</div>`;
      return greet + (me.role === 'teacher' ? nextCard() : '') + (me.role === 'college_admin' ? noticeForm() : me.role === 'teacher' ? teacherNoticeForm() : '') + `<div class="stats">${stats}</div><h3>Latest Notices</h3>${latest.slice(0, 3).map(noticeCard).join('') || '<div class="empty">No notices yet.</div>'}`;
    }

    function notices() {
      const form = isStaffPost() ? `<div class="card"><h3>Post a notice</h3>
    <form data-f="notice">
      <label for="nt">Title</label><input id="nt" name="title" maxlength="90" required>
      <label for="nb">Message</label><textarea id="nb" name="body" rows="3" maxlength="500" required></textarea>
      <label for="na">Send to</label><select id="na" name="audience"><option value="all">Everyone</option><option value="students">Students only</option><option value="teachers">Teachers only</option></select>
      <button class="btn" style="width:100%">Publish notice</button>
    </form></div>` : '';
      const list = mine(DB.notices).filter(visibleNotice).sort((a, b) => b.at.localeCompare(a.at));
      return `<h2>Notices</h2>${form}${list.map(noticeCard).join('') || '<div class="empty">No notices to show.</div>'}`;
    }

    function events() {
      const canMake = isStaffPost();
      const form = canMake ? `<div class="card"><h3>Create an event</h3>
    <form data-f="event">
      <label for="et">Event name</label><input id="et" name="title" maxlength="80" required>
      <label for="ed">Date</label><input id="ed" name="date" type="date" required min="${today()}">
      <label for="ep">Place</label><input id="ep" name="place" maxlength="80" required>
      <button class="btn" style="width:100%">Create event</button>
    </form></div>` : '';
      const list = mine(DB.events).sort((a, b) => a.date.localeCompare(b.date)).map(e => {
        const going = e.rsvps.includes(me.id);
        const past = e.date < today();
        const canDel = e.by === me.id || me.role === 'college_admin';
        return `<div class="card"><div class="row"><h3>${esc(e.title)}</h3>${past ? '<span class="pill">Past</span>' : ''}</div>
      <div class="meta">${ic('cal')}${fmtDate(e.date)} · ${ic('pin')}${esc(e.place)} · ${e.rsvps.length} going</div>
      <div class="row" style="margin-top:10px">
        <button class="btn ${going ? 'ghost' : ''}" data-a="rsvp" data-id="${e.id}" ${past ? 'disabled' : ''}>${going ? ic('check', 16) + ' Going · tap to cancel' : 'RSVP'}</button>
        ${canDel ? `<button class="btn danger" data-a="del-event" data-id="${e.id}">Delete</button>` : ''}
      </div></div>`;
      }).join('');
      return `<h2>Events</h2>${form}${list || '<div class="empty">No events scheduled yet.</div>'}`;
    }

    function complaintCard(k, admin) {
      const who = k.anon ? 'Anonymous student' : userName(k.by);
      const select = admin ? `<label for="s-${k.id}">Status</label><select id="s-${k.id}" data-a="status" data-id="${k.id}">${Object.keys(STAT).map(s => `<option value="${s}" ${s === k.status ? 'selected' : ''}>${STAT[s]}</option>`).join('')}</select>` : '';
      return `<div class="card"><div class="row"><h3>${esc(k.title)}</h3><span class="pill ${k.status}">${STAT[k.status]}</span></div>
    <p style="margin:6px 0">${esc(k.body)}</p><div class="meta">${esc(who)} · ${fmtTime(k.at)}</div>${select}</div>`;
    }

    function suggestionCard(s) {
      const voted = s.votes.includes(me.id);
      return `<div class="card"><div class="row"><h3>${esc(s.title)}</h3><button class="btn ${voted ? '' : 'ghost'}" data-a="vote" data-id="${s.id}" aria-pressed="${voted}">${ic('up', 16)} ${s.votes.length}</button></div>
    <p style="margin:6px 0">${esc(s.body)}</p><div class="meta">${esc(userName(s.by))} · ${fmtTime(s.at)}</div></div>`;
    }

    function feedback() {
      if (me.role === 'student') {
        const mineC = DB.complaints.filter(k => k.by === me.id).sort((a, b) => b.at.localeCompare(a.at));
        const sugg = mine(DB.suggestions).sort((a, b) => b.votes.length - a.votes.length);
        return `<h2>Feedback</h2>
    <div class="card"><h3>File a complaint</h3>
      <form data-f="complaint">
        <label for="ct">Subject</label><input id="ct" name="title" maxlength="90" required>
        <label for="cb">Details</label><textarea id="cb" name="body" rows="3" maxlength="600" required></textarea>
        <label style="font-weight:400"><input type="checkbox" name="anon" style="width:auto;margin-right:6px">Submit anonymously (admins will not see your name)</label>
        <button class="btn" style="width:100%;margin-top:8px">Submit complaint</button>
      </form></div>
    <div class="card"><h3>Suggest an idea</h3>
      <form data-f="suggestion">
        <label for="sg">Idea</label><input id="sg" name="title" maxlength="90" required>
        <label for="sb">Why it helps</label><textarea id="sb" name="body" rows="3" maxlength="600" required></textarea>
        <button class="btn" style="width:100%">Submit suggestion</button>
      </form></div>
    <h3>My complaints</h3>${mineC.map(k => complaintCard(k, false)).join('') || '<div class="empty">You have not filed any complaints.</div>'}
    <h3>Suggestions by votes</h3>${sugg.map(suggestionCard).join('') || '<div class="empty">No suggestions yet.</div>'}`;
      }
      const ks = mine(DB.complaints).sort((a, b) => b.at.localeCompare(a.at));
      const ss = mine(DB.suggestions).sort((a, b) => b.votes.length - a.votes.length);
      return `<h2>Feedback</h2><h3>Complaints (${ks.length})</h3>${ks.map(k => complaintCard(k, true)).join('') || '<div class="empty">No complaints.</div>'}
    <h3>Suggestions</h3>${ss.map(suggestionCard).join('') || '<div class="empty">No suggestions yet.</div>'}`;
    }

    function notes() {
      const form = `<div class="card"><h3>Share a note</h3>
    <form data-f="note">
      <label for="ns">Subject</label><input id="ns" name="subject" maxlength="40" required placeholder="e.g. Chemistry 101">
      <label for="nti">Title</label><input id="nti" name="title" maxlength="90" required>
      <label for="nbd">Content</label><textarea id="nbd" name="body" rows="4" maxlength="2000" required></textarea>
      <button class="btn" style="width:100%">Share note</button>
    </form></div>`;
      const list = mine(DB.notes).sort((a, b) => b.at.localeCompare(a.at)).map(t => {
        const canDel = t.by === me.id || me.role === 'college_admin';
        return `<details class="card"><summary><b>${esc(t.title)}</b> <span class="meta">${esc(t.subject)}</span></summary>
      <p style="white-space:pre-wrap;margin:10px 0">${esc(t.body)}</p>
      <div class="row"><span class="meta">${esc(userName(t.by))} · ${fmtDate(t.at)}</span>${canDel ? `<button class="btn danger" data-a="del-note" data-id="${t.id}">Delete</button>` : ''}</div></details>`;
      }).join('');
      return `<h2>Notes</h2>${form}${list || '<div class="empty">No notes shared yet.</div>'}`;
    }

    function profile() {
      return `<h2>Profile</h2>
    <div class="card"><div class="meta">Name</div><b>${esc(me.name)}</b>
      <div class="meta" style="margin-top:8px">Email</div>${esc(me.email)}
      <div class="meta" style="margin-top:8px">Role</div>${ROLE[me.role]}
      <div class="meta" style="margin-top:8px">College</div>${esc(collegeName(me.collegeId))}</div>
    <div class="card"><h3>Edit display name</h3>
      <form data-f="profile"><label for="pn">Name</label><input id="pn" name="name" maxlength="60" required value="${esc(me.name)}"><button class="btn" style="width:100%">Save name</button></form></div>
    <button class="btn danger" style="width:100%" data-a="logout">Log out</button>`;
    }

    function collegesLegacy() {
      const rows = DB.colleges.map(c => {
        const u = DB.users.filter(x => x.collegeId === c.id);
        return `<div class="card"><h3>${esc(c.name)}</h3><div class="meta">${u.filter(x => x.role === 'student').length} students · ${u.filter(x => x.role === 'teacher').length} teachers · ${u.filter(x => x.role === 'college_admin').length} admins</div></div>`;
      }).join('');
      const opts = DB.colleges.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
      return `<h2>Colleges</h2>
    <div class="card"><h3>Add a college</h3>
      <form data-f="college"><label for="cn">College name</label><input id="cn" name="name" maxlength="80" required><button class="btn" style="width:100%">Add college</button></form></div>
    <div class="card"><h3>Create a college admin</h3>
      <form data-f="collegeAdmin">
        <label for="an">Full name</label><input id="an" name="name" maxlength="60" required>
        <label for="ae">Email</label><input id="ae" name="email" type="email" required>
        <label for="ap">Password</label><input id="ap" name="password" minlength="4" required>
        <label for="ac">College</label><select id="ac" name="collegeId">${opts}</select>
        <button class="btn" style="width:100%">Create admin account</button>
      </form></div>
    ${rows}`;
    }

    function notificationsView() {
      const list = myNotifs();
      return `<div class="row" style="margin-bottom:12px"><h2 style="margin:0">Notifications</h2>
    <div><button class="btn ghost" data-a="read-all">Mark all read</button> <button class="btn ghost" data-a="back">Back</button></div></div>
    ${list.map(n => `<div class="card ${n.read ? '' : 'unread'}" data-a="open-notif" data-id="${n.id}" style="cursor:pointer">
      <h3>${esc(n.title)}</h3><p style="margin:4px 0">${esc(n.body)}</p><div class="meta">${fmtTime(n.at)}</div></div>`).join('') || '<div class="empty">You are all caught up.</div>'}`;
    }

    /* ---------- Render ---------- */
    function render() {
      persist();
      const root = $('#root');
      if (!me) { root.innerHTML = loginHTML(); return; }
      if (tab !== 'notifications' && !TABS[me.role].includes(tab)) tab = 'home';
      const views = { home, notices, events: eventsTab, timetable: timetableTab, departments: departmentsView, feedback, notes: notesTab, profile, colleges: collegesView, notifications: notificationsView };
      const unread = myNotifs().filter(n => !n.read).length;
      const subtitle = me.role === 'platform_admin' ? 'Platform' : collegeName(me.collegeId);
      root.innerHTML = `
    <header>
      <div><h1>CampusConnect</h1><div style="font-size:12px;opacity:.85">${esc(subtitle)}</div></div>
      <button class="bell" data-a="bell" aria-label="Notifications, ${unread} unread">${ic('bell', 18, 'ico')}${unread ? `<b>${unread}</b>` : ''}</button>
    </header>
    <main>${views[tab]()}</main>
    <nav aria-label="Main">${TABS[me.role].map(t => `<button class="${tab === t ? 'on' : ''}" data-a="tab" data-t="${t}" ${tab === t ? 'aria-current="page"' : ''}>${ic(ICON[t], 20, 'ico')}${LABEL[t]}</button>`).join('')}</nav>`;
    }

    /* ---------- Clicks ---------- */
    document.addEventListener('click', e => {
      const el = e.target.closest('[data-a]');
      if (!el) return;
      const a = el.dataset.a, id = el.dataset.id;
      if (a === 'tab') { viewTeacher = null; viewCollege = null; viewAdmin = null; ttDay = null; ttAdding = false; ttEditId = null; ntSharing = false; ntEditId = null; hodMode = null; ntErr = ''; viewEventId = null; evForm = false; tab = el.dataset.t; goToPage(tab); render(); window.scrollTo(0, 0); return; }
      if (a === 'bell') { tab = 'notifications'; goToPage(tab); render(); return; }
      if (a === 'back') { tab = 'home'; goToPage(tab); render(); return; }
      if (a === 'reset-start') { resetStep = 'email'; resetMsg = ''; render(); return; }
      if (a === 'reset-cancel') { resetStep = null; resetMsg = ''; resetOtp = ''; render(); return; }
      if (a === 'reset-done') { resetStep = null; resetMsg = ''; toast('Password updated. Please sign in.'); render(); return; }
      if (a === 'open-teacher') { viewTeacher = id; render(); window.scrollTo(0, 0); return; }
      if (a === 'teacher-back') { viewTeacher = null; render(); return; }
      if (a === 'open-college') { viewCollege = id; viewAdmin = null; render(); window.scrollTo(0, 0); return; }
      if (a === 'college-back') { viewCollege = null; viewAdmin = null; render(); return; }
      if (a === 'open-admin') { viewAdmin = id; render(); window.scrollTo(0, 0); return; }
      if (a === 'admin-back') { viewAdmin = null; render(); return; }
      if (a === 'tt-day') { ttDay = Number(el.dataset.d); ttAdding = false; ttEditId = null; ttErr = ''; render(); window.scrollTo(0, 0); return; }
      if (a === 'tt-back') { ttDay = null; ttAdding = false; ttEditId = null; ttErr = ''; render(); return; }
      if (a === 'tt-add') { ttAdding = true; ttEditId = null; ttErr = ''; render(); return; }
      if (a === 'tt-edit') { ttEditId = id; ttAdding = false; ttErr = ''; render(); return; }
      if (a === 'tt-cancel') { ttAdding = false; ttEditId = null; ttErr = ''; render(); return; }
      if (a === 'tt-del') {
        const l = DB.timetable.find(x => x.id === id && x.teacherId === me.id);
        if (!l) return;
        deleteDocument('timetable', l.id).catch(error => toast(error.message));
        if (ttEditId === id) ttEditId = null;
        toast('Lecture deleted'); render(); return;
      }
      if (a === 'nt-share') { ntSharing = true; ntEditId = null; ntErr = ''; render(); window.scrollTo(0, 0); return; }
      if (a === 'nt-edit') { ntEditId = id; ntSharing = false; ntErr = ''; render(); window.scrollTo(0, 0); return; }
      if (a === 'nt-cancel') { ntSharing = false; ntEditId = null; ntErr = ''; render(); return; }
      if (a === 'nt-del') {
        const n = DB.notes.find(x => x.id === id && x.by === me.id && inC(x));
        if (!n) return;
        deleteDocument('notes', n.id).catch(error => toast(error.message));
        if (ntEditId === id) ntEditId = null;
        toast('Notes deleted'); render(); return;
      }
      if (a === 'hod-add') { hodMode = { k: el.dataset.k, id: null }; render(); return; }
      if (a === 'hod-edit') { hodMode = { k: el.dataset.k, id: id }; render(); return; }
      if (a === 'hod-cancel') { hodMode = null; render(); return; }
      if (a === 'hod-del') {
        const k = el.dataset.k;
        const list = k === 'class' ? DB.classes : DB.subjects;
        const x = list.find(y => y.id === id && inC(y) && hodDepts().some(dd => dd.id === y.departmentId));
        if (!x) return toast('Not allowed');
        const inUse = k === 'class'
          ? (DB.timetable.some(l => l.section === id) || DB.users.some(u => u.section === id) || DB.notes.some(n => n.classId === id))
          : DB.timetable.some(l => l.subject === x.name) || DB.notes.some(n => n.subject === x.name);
        if (inUse) return toast('Cannot delete: it is used in timetable, notes or students');
        deleteDocument(k === 'class' ? 'classes' : 'subjects', x.id)
          .then(() => toast('Deleted')).catch(error => toast(error.message));
        render(); return;
      }
      if (a === 'ev-open') { viewEventId = id; render(); window.scrollTo(0, 0); return; }
      if (a === 'ev-back') { viewEventId = null; render(); return; }
      if (a === 'ev-new') { evForm = true; render(); return; }
      if (a === 'ev-cancel') { evForm = false; render(); return; }
      if (a === 'ev-reg' || a === 'ev-unreg') {
        const ev = DB.events.find(x => x.id === id && inC(x));
        if (!ev || me.role !== 'student') return;
        if (ev.date < today()) return toast('Registration is closed for past events');
        const i = ev.rsvps.indexOf(me.id);
        if (a === 'ev-reg') {
          if (i >= 0) return toast('You are already registered');
          updateDocument('events', ev.id, { rsvps: firebase.firestore.FieldValue.arrayUnion(me.id) }).catch(error => toast(error.message));
          notifyUser(me.id, 'Registered: ' + ev.title, fmtDate(ev.date) + (ev.time ? ' at ' + ev.time : '') + ' · ' + ev.place);
          toast('You are registered');
        } else {
          if (i < 0) return;
          updateDocument('events', ev.id, { rsvps: firebase.firestore.FieldValue.arrayRemove(me.id) }).catch(error => toast(error.message));
          toast('Registration cancelled');
        }
        render(); return;
      }
      if (a === 'go-signup') { authView = 'signup'; loginErr = ''; loginInfo = ''; render(); return; }
      if (a === 'go-login') { authView = 'login'; render(); return; }
      if (a === 'approve' && me.role === 'platform_admin') {
        const u = DB.users.find(x => x.id === id && x.role === 'college_admin');
        if (u) updateDocument('users', u.id, { status: 'active' }).then(() => toast(u.name + ' approved')).catch(error => toast(error.message));
        render(); return;
      }
      if (a === 'reject' && me.role === 'platform_admin') {
        deleteDocument('users', id).then(() => toast('Request rejected')).catch(error => toast(error.message));
        render(); return;
      }
      if (a === 'logout') {
        signOut().then(() => location.assign('login.html')).catch(error => toast(mapAuthError(error)));
        return;
      }
      if (a === 'open-notif') {
        const n = DB.notifs.find(x => x.id === id && x.userId === me.id);
        if (n) updateDocument('notifs', n.id, { read: true }).catch(error => toast(error.message));
        render(); return;
      }
      // Double-click guard for actions that change data
      if (busy) return;
      busy = true; setTimeout(() => busy = false, 300);

      if (a === 'del-lecture') {
        const l = DB.timetable.find(x => x.id === id && x.teacherId === me.id);
        if (!l) return toast('You cannot remove this lecture');
        deleteDocument('timetable', l.id).then(() => toast('Lecture removed')).catch(error => toast(error.message));
        render(); return;
      }
      if (a === 'read-all') {
        Promise.all(myNotifs().map(n => updateDocument('notifs', n.id, { read: true })))
          .then(() => toast('All notifications marked read')).catch(error => toast(error.message));
        render(); return;
      }
      if (a === 'del-notice') {
        const n = DB.notices.find(x => x.id === id && inC(x));
        if (!n || !(n.author === me.id || me.role === 'college_admin')) return toast('You cannot delete this notice');
        deleteDocument('notices', n.id).then(() => toast('Notice deleted')).catch(error => toast(error.message));
        render(); return;
      }
      if (a === 'rsvp') {
        const ev = DB.events.find(x => x.id === id && inC(x));
        if (!ev) return;
        if (ev.date < today()) return toast('This event has already happened');
        const i = ev.rsvps.indexOf(me.id);
        if (i >= 0) { ev.rsvps.splice(i, 1); toast('RSVP cancelled'); }
        else { ev.rsvps.push(me.id); toast("You're going"); }
        render(); return;
      }
      if (a === 'del-event') {
        const ev = DB.events.find(x => x.id === id && inC(x));
        if (!ev || !(ev.by === me.id || me.role === 'college_admin')) return toast('You cannot delete this event');
        deleteDocument('events', ev.id).then(() => toast('Event deleted')).catch(error => toast(error.message));
        render(); return;
      }
      if (a === 'vote') {
        const s = DB.suggestions.find(x => x.id === id && inC(x));
        if (!s) return;
        const i = s.votes.indexOf(me.id);
        const operation = i >= 0
          ? firebase.firestore.FieldValue.arrayRemove(me.id)
          : firebase.firestore.FieldValue.arrayUnion(me.id);
        updateDocument('suggestions', s.id, { votes: operation }).catch(error => toast(error.message));
        render(); return;
      }
      if (a === 'del-note') {
        const t = DB.notes.find(x => x.id === id && inC(x));
        if (!t || !(t.by === me.id || me.role === 'college_admin')) return toast('You cannot delete this note');
        deleteDocument('notes', t.id).then(() => toast('Note deleted')).catch(error => toast(error.message));
        render(); return;
      }
    });

    /* ---------- Forms ---------- */
    document.addEventListener('submit', e => {
      e.preventDefault();
      const f = e.target, kind = f.dataset.f;
      const d = new FormData(f);
      const v = k => String(d.get(k) ?? '').trim();
      const ok = (...ks) => ks.every(k => v(k).length > 0);
      if (kind === 'signup') { signUp(d); return; }
      if (kind === 'ntsave') { saveNote(f, d); return; }
      if (kind === 'hodsave') { hodSave(d); return; }
      if (kind === 'ttsave') {
        if (me.role !== 'teacher') return;
        const editId = v('id');
        const subject = v('subject'), section = v('section'), start = v('start'), end = v('end');
        const subOK = mine(DB.subjects).some(s => s.name === subject);
        const clsOK = mine(DB.classes).some(c => c.id === section);
        if (!subOK || !clsOK || !start || !end) { ttErr = 'Choose a subject and class, and set both times.'; render(); return; }
        if (toMin(end) <= toMin(start)) { ttErr = 'End time must be after start time.'; render(); return; }
        const clash = myLectures().find(l => l.day === ttDay && l.id !== editId && toMin(l.start) < toMin(end) && toMin(start) < toMin(l.end));
        if (clash) { ttErr = 'This overlaps ' + clash.subject + ' (' + clash.start + ' to ' + clash.end + ').'; render(); return; }
        if (editId) {
          const l = DB.timetable.find(x => x.id === editId && x.teacherId === me.id);
          if (!l) return;
          updateDocument('timetable', l.id, { subject, section, start, end })
            .then(() => toast('Lecture updated')).catch(error => toast(error.message));
        } else {
          const id = nid('l');
          createDocument('timetable', id, { collegeId: me.collegeId, teacherId: me.id, subject, section, day: ttDay, start, end, room: '' })
            .then(() => toast('Lecture added')).catch(error => toast(error.message));
        }
        ttAdding = false; ttEditId = null; ttErr = '';
        render(); return;
      }
      if (kind === 'reset-email') {
        sendResetEmail(v('email').toLowerCase()).then(() => {
          resetStep = 'done'; resetMsg = 'Password reset email sent. Check your inbox.'; render();
        }).catch(error => { resetMsg = mapAuthError(error); render(); });
        return;
      }
      if (kind === 'reset-otp') {
        if (Date.now() > resetExp) { resetStep = 'email'; resetMsg = 'Code expired. Request a new one.'; }
        else if (v('otp') === resetOtp) { resetStep = 'newpw'; resetMsg = ''; }
        else { resetTries++; resetMsg = resetTries >= 3 ? 'Too many attempts. Start again.' : 'Incorrect code. Try again.'; if (resetTries >= 3) resetStep = 'email'; }
        render(); return;
      }
      if (kind === 'reset-pw') {
        const p1 = String(d.get('password') ?? ''), p2 = String(d.get('confirm') ?? '');
        if (p1.length < 6) resetMsg = 'Password must be at least 6 characters.';
        else if (p1 !== p2) resetMsg = 'Passwords do not match.';
        else { resetStep = 'done'; resetMsg = 'Use the reset link sent to your email.'; }
        render(); return;
      }
      if (kind === 'login') {
        if (busy) return;
        login(v('email'), String(d.get('password') ?? '')).then(() => render()); return;
      }
      if (busy) return;
      busy = true; setTimeout(() => busy = false, 400);

      if (kind === 'notice') {
        if (!ok('title', 'body')) return toast('Please fill in every field');
        const n = { id: nid('n'), collegeId: me.collegeId, title: v('title'), body: v('body'), audience: v('audience') || 'all', author: me.id, at: new Date().toISOString() };
        createDocument('notices', n.id, n).then(() => {
          notifyAudience(me.collegeId, 'New notice: ' + n.title, n.body.slice(0, 120), n.audience, me.id);
          toast('Notice published');
        }).catch(error => toast(error.message));
      } else if (kind === 'event') {
        const date = v('date');
        if (!ok('title', 'date', 'place')) return toast('Please fill in every field');
        if (date < today()) return toast('Pick today or a future date');
        const id = nid('e');
        createDocument('events', id, { collegeId: me.collegeId, title: v('title'), date, time: v('time'), place: v('place'), description: v('description'), by: me.id, rsvps: [] }).then(() => {
          evForm = false;
          notifyAudience(me.collegeId, 'New event: ' + v('title'), fmtDate(date) + ' at ' + v('place'), 'all', me.id);
          toast('Event created');
        }).catch(error => toast(error.message));
      } else if (kind === 'complaint') {
        if (!ok('title', 'body')) return toast('Please fill in every field');
        const id = nid('k');
        createDocument('complaints', id, { collegeId: me.collegeId, title: v('title'), body: v('body'), status: 'open', anon: d.get('anon') === 'on', by: me.id, at: new Date().toISOString() }).then(() => {
          notifyAudience(me.collegeId, 'New complaint', v('title'), 'admins', me.id);
          toast('Complaint submitted');
        }).catch(error => toast(error.message));
      } else if (kind === 'suggestion') {
        if (!ok('title', 'body')) return toast('Please fill in every field');
        const id = nid('s');
        createDocument('suggestions', id, { collegeId: me.collegeId, title: v('title'), body: v('body'), by: me.id, votes: [me.id], at: new Date().toISOString() })
          .then(() => toast('Suggestion posted')).catch(error => toast(error.message));
      } else if (kind === 'note') {
        if (!ok('subject', 'title', 'body')) return toast('Please fill in every field');
        const id = nid('t');
        createDocument('notes', id, { collegeId: me.collegeId, subject: v('subject'), title: v('title'), body: v('body'), by: me.id, at: new Date().toISOString() })
          .then(() => toast('Note shared')).catch(error => toast(error.message));
      } else if (kind === 'lecture') {
        if (!ok('subject', 'section', 'start', 'end', 'room')) return toast('Please fill in every field');
        if (toMin(v('end')) <= toMin(v('start'))) return toast('End time must be after start time');
        const id = nid('l');
        createDocument('timetable', id, { collegeId: me.collegeId, teacherId: me.id, subject: v('subject'), section: v('section'), day: Number(v('day')), start: v('start'), end: v('end'), room: v('room') })
          .then(() => toast('Lecture added')).catch(error => toast(error.message));
      } else if (kind === 'dept') {
        if (me.role !== 'college_admin') return;
        if (!ok('name')) return toast('Enter a department name');
        const id = nid('d');
        createDocument('departments', id, { collegeId: me.collegeId, name: v('name'), hodId: null })
          .then(() => toast('Department added')).catch(error => toast(error.message));
      } else if (kind === 'tnotice') {
        if (me.role !== 'teacher') return;
        if (!ok('title', 'body', 'class')) return toast('Choose a class and fill in every field');
        const cls = DB.classes.find(c => c.id === v('class') && c.collegeId === me.collegeId);
        if (!cls) return toast('Pick a valid class');
        const n = { id: nid('n'), collegeId: me.collegeId, title: v('title'), body: v('body'), audience: v('audience') === 'both' ? 'both' : 'students', classId: cls.id, author: me.id, at: new Date().toISOString() };
        createDocument('notices', n.id, n).then(() => {
          DB.users.forEach(u => { if (u.id !== me.id && canSeeNotice(u, n)) notifyUser(u.id, 'New notice: ' + n.title, cls.name + ' · ' + n.body.slice(0, 120)); });
          toast('Notice published to ' + cls.name);
        }).catch(error => toast(error.message));
      } else if (kind === 'profile') {
        if (!ok('name')) return toast('Name cannot be empty');
        me.name = v('name');
        updateDocument('users', me.id, { name: me.name }).then(() => toast('Name updated')).catch(error => toast(error.message));
      } else if (kind === 'college') {
        if (me.role !== 'platform_admin') return;
        if (!ok('name')) return toast('Enter a college name');
        const id = nid('c');
        createDocument('colleges', id, { name: v('name') })
          .then(() => toast('College added')).catch(error => toast(error.message));
      } else if (kind === 'collegeAdmin') {
        if (me.role !== 'platform_admin') return;
        const email = v('email').toLowerCase();
        if (!ok('name', 'email', 'password')) return toast('Please fill in every field');
        if (DB.users.some(u => u.email === email)) return toast('That email is already in use');
        createManagedAuthUser(email, String(d.get('password'))).then(uid =>
          setDocument('users', uid, { name: v('name'), role: 'college_admin', collegeId: v('collegeId'), email, status: 'active' })
        ).then(() => toast('Admin account created')).catch(error => toast(mapAuthError(error)));
      }
      render();
    });

    /* ---------- Status changes (college admins only) ---------- */
    document.addEventListener('change', e => {
      const el = e.target;
      if (el.dataset.a === 'su-role') { const r = el.value; document.querySelector('#scwrap').hidden = r === 'platform_admin'; document.querySelector('#clwrap').hidden = r !== 'student'; return; }
      if (el.dataset.a === 'su-college') { document.querySelector('#scl').innerHTML = classOptsFor(el.value); return; }
      if (el.dataset.a === 'hod' || el.dataset.a === 'stu-dept') {
        if (me.role !== 'college_admin') return;
        if (el.dataset.a === 'hod') {
          const d = DB.departments.find(x => x.id === el.dataset.id && inC(x));
          if (!d) return;
          updateDocument('departments', d.id, { hodId: el.value || null }).catch(error => toast(error.message));
          if (d.hodId) notifyUser(d.hodId, 'You are now HOD', 'You now head ' + d.name + '.');
          toast('HOD updated');
        } else {
          const s = DB.users.find(x => x.id === el.dataset.id && inC(x) && x.role === 'student');
          if (!s) return;
          const dep = DB.departments.find(x => x.id === el.value && inC(x));
          updateDocument('users', s.id, { departmentId: dep ? dep.id : null }).catch(error => toast(error.message));
          toast('Student moved');
        }
        render(); return;
      }
      if (el.dataset.a !== 'status' || me.role !== 'college_admin') return;
      const k = DB.complaints.find(x => x.id === el.dataset.id && inC(x));
      if (!k) return;
      updateDocument('complaints', k.id, { status: el.value }).catch(error => toast(error.message));
      notifyUser(k.by, 'Complaint update', `"${k.title}" is now ${STAT[k.status]}.`);
      toast('Status updated');
      render();
    });

    /* ---------- Start ---------- */
    let unsubscribeData = null;

    auth.onAuthStateChanged(async user => {
      if (!user) {
        if (unsubscribeData) { unsubscribeData(); unsubscribeData = null; }
        me = null;
        tab = 'home';
        render();
        return;
      }
      me = await loadUserProfile(user.uid);
      if (!me) {
        loginErr = 'Your account profile is missing. Contact a platform admin.';
        await signOut();
      } else if (me.status === 'pending') {
        loginErr = 'Your account is waiting for platform admin approval.';
        await signOut();
      } else {
        const requestedTab = PAGE_TABS[currentPage];
        if (!requestedTab || !TABS[me.role].includes(requestedTab)) {
          goToPage('home', true);
          tab = 'home';
        } else {
          tab = requestedTab;
        }
        loginErr = '';
        if (unsubscribeData) unsubscribeData();
        unsubscribeData = subscribeAll(data => {
          Object.keys(DB).forEach(key => { DB[key] = data[key] || []; });
          render();
        }, error => toast(error.message || 'Could not load Firebase data.'));
        if (currentPage === 'login.html') goToPage('home', true);
      }
      render();
    });

    setInterval(checkLectures, 30000);
    checkLectures();
    render();
