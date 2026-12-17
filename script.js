// STUDYGLOW — account-aware local study planner

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];

const ACCOUNTS_KEY = "studyglowAccountsV2";
const LEGACY_KEY = "studyglow-v1";

let accounts = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "{}");
let activeEmail = "";
let data = null;
let chart = null;

const todayKey = () => localDateKey(new Date());

function localDateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  }[c]));
}

function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2300);
}

function persist() {
  if (!activeEmail || !data) return;
  accounts[activeEmail] = data;
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

function emptyAccount(name, email) {
  return {
    name,
    email,
    tasks: [],
    plannerWeeks: {},
    calendar: {},
    theme: "garden",
    timerState: {
      selectedPreset: 30,
      phase: "study",
      remaining: 1500
    }
  };
}

function normaliseAccount(obj, name, email) {
  obj ||= emptyAccount(name, email);

  obj.name ||= name;
  obj.email ||= email;
  obj.tasks ||= [];
  obj.calendar ||= {};
  obj.theme ||= "garden";
  obj.plannerWeeks ||= {};

  obj.timerState ||= {
    selectedPreset: 30,
    phase: "study",
    remaining: 1500
  };

  if (obj.planner && Object.keys(obj.planner).length) {
    const wk = currentWeekKey();

    if (!obj.plannerWeeks[wk]) {
      obj.plannerWeeks[wk] = obj.planner;
    }

    delete obj.planner;
  }

  return obj;
}


// LOGIN AND PROFILE SYSTEM

function openAccount(email, name) {
  activeEmail = email.trim().toLowerCase();

  let existing = accounts[activeEmail];

  if (existing) {
    data = normaliseAccount(
      existing,
      existing.name || name,
      activeEmail
    );
  } else {
    data = emptyAccount(name.trim(), activeEmail);

    const legacy = localStorage.getItem(LEGACY_KEY);

    if (legacy && !localStorage.getItem("studyglowLegacyMigrated")) {
      try {
        const old = JSON.parse(legacy);

        data.tasks = old.tasks || [];
        data.calendar = old.calendar || {};
        data.theme = old.theme || "garden";

        if (old.planner) {
          data.plannerWeeks[currentWeekKey()] = old.planner;
        }
      } catch (e) {}

      localStorage.setItem("studyglowLegacyMigrated", "yes");
    }
  }

  persist();

  $("#auth-screen").hidden = true;
  $("#app-shell").hidden = false;

  $("#profile-name").value = data.name;
  $("#profile-email").value = activeEmail;
  $("#signed-in-email").textContent = activeEmail;

  applyTheme(data.theme);
  updateDate();
  renderDashboard();
  renderNotes();
  renderPlanner();
  renderCalendar();
  restoreTimer();
}

$("#auth-form").addEventListener("submit", e => {
  e.preventDefault();

  const name = $("#auth-name").value.trim();
  const email = $("#auth-email").value.trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    toast("Please enter a valid email address.");
    return;
  }

  if (!accounts[email] && !name) {
    toast("Please add your name to create a new profile.");
    return;
  }

  const returning = Boolean(accounts[email]);

  openAccount(email, name);

  toast(
    returning
      ? "Welcome back! Your progress is restored ♡"
      : "Welcome to StudyGlow ♡"
  );
});

$("#logout-button").addEventListener("click", () => {
  persist();
  stopTimer();

  activeEmail = "";
  data = null;

  $("#app-shell").hidden = true;
  $("#auth-screen").hidden = false;

  $("#auth-name").value = "";
  $("#auth-email").value = "";
});


// NAVIGATION

function showPage(name) {
  $$(".page").forEach(p => {
    p.classList.toggle("active", p.id === `page-${name}`);
  });

  $$(".nav-item").forEach(b => {
    b.classList.toggle("active", b.dataset.page === name);
  });

  if (name === "calendar") renderCalendar();
  if (name === "planner") renderPlanner();
  if (name === "dashboard") renderDashboard();
  if (name === "notes") renderNotes();

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

$$("[data-page]").forEach(b => {
  b.addEventListener("click", e => {
    e.preventDefault();

    if (data) {
      showPage(b.dataset.page);
    }
  });
});


// THEMES AND COMPANIONS

const pets = {
  garden: {
    name: "Flutter the butterfly",
    emoji: ["🦋","🦋","🦋","🦋"],
    description: "Your little butterfly grows brighter with every completed task."
  },

  water: {
    name: "Bubbles the fish",
    emoji: ["🐠","🐟","🐠","🐬"],
    description: "Keep swimming forward. Bubbles becomes more magical as you grow."
  },

  fire: {
    name: "Ember the dragon",
    emoji: ["🐣","🐲","🐉","🐉"],
    description: "Your tiny dragon gathers strength from your consistency."
  },

  moon: {
    name: "Luna the cat",
    emoji: ["🐈","🐈‍⬛","🐈‍⬛","🐈‍⬛"],
    description: "Luna loves peaceful focus sessions and your little victories."
  },

  lotus: {
    name: "Lotus spirit",
    emoji: ["🌱","🪷","🪷","🪷"],
    description: "Your lotus blooms as your study habits become stronger."
  },

  sakura: {
    name: "Sakura bunny",
    emoji: ["🐰","🐇","🐇","🐇"],
    description: "A gentle friend growing with your daily effort."
  },

  desert: {
    name: "Dune the fox",
    emoji: ["🦊","🦊","🦊","🦊"],
    description: "Dune gets wiser and more radiant with each milestone."
  },

  day: {
    name: "Sunny the chick",
    emoji: ["🐤","🐥","🐥","🐓"],
    description: "A bright little friend cheering for your fresh starts."
  },

  night: {
    name: "Nova the owl",
    emoji: ["🐣","🦉","🦉","🦉"],
    description: "Nova is here to celebrate every focused evening."
  }
};

function applyTheme(theme) {
  data.theme = pets[theme] ? theme : "garden";

  document.body.dataset.theme = data.theme;

  $$(".theme-card").forEach(c => {
    c.style.outline =
      c.dataset.themeChoice === data.theme
        ? "3px solid var(--accent)"
        : "none";
  });

  persist();
  renderPet();
}

$$("[data-theme-choice]").forEach(b => {
  b.addEventListener("click", () => {
    applyTheme(b.dataset.themeChoice);
    toast("Your theme and little companion changed ✨");
  });
});


// DATE AND GREETING

function updateDate() {
  const d = new Date();
  const h = d.getHours();

  $("#top-date").textContent = d.toLocaleDateString("en-US", {
    weekday:"long",
    month:"long",
    day:"numeric"
  }).toUpperCase();

  $("#today-date").textContent = d.toLocaleDateString("en-US", {
    month:"short",
    day:"numeric",
    year:"numeric"
  });

  $("#today-day").textContent = d.toLocaleDateString("en-US", {
    weekday:"long"
  });

  $("#greeting-time").textContent =
    h < 12
      ? "A FRESH MORNING"
      : h < 17
        ? "A LOVELY AFTERNOON"
        : "A PEACEFUL EVENING";

  $("#welcome-heading").innerHTML =
    `Good ${
      h < 12 ? "morning" : h < 17 ? "afternoon" : "evening"
    }<span>, ${escapeHTML(data.name || "friend")}!</span>`;

  $("#avatar-initial").textContent =
    (data.name || "G").trim().charAt(0).toUpperCase();
}


// TASKS AND XP

function taskStats() {
  const list = data.tasks.filter(t => t.date === todayKey());

  const done = list.filter(t => t.done).length;

  return {
    total: list.length,
    done,
    pct: list.length
      ? Math.round(done / list.length * 100)
      : 0
  };
}

function renderTasks() {
  $$(".task-card").forEach(card => {
    const cat = card.dataset.category;

    const items = data.tasks.filter(t =>
      t.category === cat && t.date === todayKey()
    );

    $(".task-count", card).textContent =
      `${items.length} task${items.length === 1 ? "" : "s"}`;

    $(".task-list", card).innerHTML = items.map(t => `
      <li class="${t.done ? "done" : ""}">
        <input
          type="checkbox"
          data-task-check="${t.id}"
          ${t.done ? "checked" : ""}
        >

        <span class="task-text">${escapeHTML(t.text)}</span>

        <button
          class="delete-task"
          data-task-delete="${t.id}"
          aria-label="Delete task"
        >×</button>
      </li>
    `).join("");
  });
}

$$(".task-form").forEach(form => {
  form.addEventListener("submit", e => {
    e.preventDefault();

    const input = $('input[name="task"]', form);
    const text = input.value.trim();

    if (!text) return;

    data.tasks.push({
      id: crypto.randomUUID(),
      text,
      category: form.closest(".task-card").dataset.category,
      date: todayKey(),
      done: false
    });

    input.value = "";

    persist();
    renderDashboard();
  });
});

$("#task-grid").addEventListener("click", e => {
  const del = e.target.closest("[data-task-delete]");

  if (!del) return;

  data.tasks = data.tasks.filter(t =>
    t.id !== del.dataset.taskDelete
  );

  persist();
  renderDashboard();
});

$("#task-grid").addEventListener("change", e => {
  if (!e.target.matches("[data-task-check]")) return;

  const t = data.tasks.find(t =>
    t.id === e.target.dataset.taskCheck
  );

  if (t) {
    t.done = e.target.checked;
  }

  persist();
  renderDashboard();
});

$("#open-task-form").addEventListener("click", () => {
  $(".task-form input").focus();

  $(".task-grid").scrollIntoView({
    behavior:"smooth",
    block:"center"
  });
});


// XP SYSTEM

function scoreForTasks(tasks) {
  const byDay = {};

  tasks.forEach(t => {
    (byDay[t.date] ||= []).push(t);
  });

  let score = 0;

  Object.values(byDay).forEach(dayTasks => {
    const completed = dayTasks.filter(t => t.done).length;

    score += completed * 10;

    if (dayTasks.length && completed === dayTasks.length) {
      score += 20;
    }
  });

  return score;
}

function monthScore(offset = 0) {
  const now = new Date();

  const d = new Date(
    now.getFullYear(),
    now.getMonth() + offset,
    1
  );

  const prefix =
    `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-`;

  return scoreForTasks(
    data.tasks.filter(t => t.date.startsWith(prefix))
  );
}


// PET GROWTH

function renderPet() {
  const pet = pets[data.theme] || pets.garden;

  const lifetimeXP = scoreForTasks(data.tasks);
  const monthXP = monthScore(0);
  const previousXP = monthScore(-1);

  const thresholds = [0, 200, 600, 1200, 2000];

  let stage = 1;

  for (let i = 1; i < thresholds.length; i++) {
    if (lifetimeXP >= thresholds[i]) {
      stage = i + 1;
    }
  }

  const floor = thresholds[stage - 1];
  const ceiling = thresholds[stage] || (floor + 1000);

  const progress = Math.min(
    100,
    Math.round((lifetimeXP - floor) / (ceiling - floor) * 100)
  );

  const emoji = pet.emoji[Math.min(stage - 1, pet.emoji.length - 1)];

  $("#pet-title").textContent = pet.name;
  $("#pet-description").textContent = pet.description;

  $("#pet-character").textContent = emoji;

  $("#pet-character").className =
    `pet-character stage-${Math.min(stage,4)}`;

  $("#pet-stage").textContent =
    `${["Baby","Growing","Blooming","Evolved"][Math.min(stage-1,3)]} stage · Level ${stage}`;

  $("#pet-xp").textContent = `${lifetimeXP} lifetime XP`;

  $("#pet-progress-fill").style.width = `${progress}%`;

  $("#pet-month-message").textContent =
    monthXP > previousXP
      ? `Amazing! This month: ${monthXP} XP — ahead of last month (${previousXP} XP). Your companion is thriving!`
      : monthXP === previousXP && monthXP > 0
        ? `You matched last month's ${previousXP} XP. Keep growing together!`
        : `This month: ${monthXP} XP · Last month: ${previousXP} XP. Every task helps your companion grow.`;
}


// MONTHLY PROGRESS GRAPH

function renderChart() {
  if (!window.Chart || !$("#progressChart")) return;

  const now = new Date();

  const thisMonthStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    1
  );

  const lastMonthStart = new Date(
    now.getFullYear(),
    now.getMonth()-1,
    1
  );

  const currentPrefix =
    `${thisMonthStart.getFullYear()}-${String(thisMonthStart.getMonth()+1).padStart(2,"0")}-`;

  const previousPrefix =
    `${lastMonthStart.getFullYear()}-${String(lastMonthStart.getMonth()+1).padStart(2,"0")}-`;

  const currentTasks = data.tasks.filter(t =>
    t.date.startsWith(currentPrefix)
  );

  const previousTasks = data.tasks.filter(t =>
    t.date.startsWith(previousPrefix)
  );

  const currentDays = new Date(
    now.getFullYear(),
    now.getMonth()+1,
    0
  ).getDate();

  const previousDays = new Date(
    lastMonthStart.getFullYear(),
    lastMonthStart.getMonth()+1,
    0
  ).getDate();

  const labels = Array.from(
    {length:31},
    (_,i) => String(i+1)
  );

  const dailyPercent = (list, prefix, maxDays, day) => {
    if (day > maxDays) return null;

    if (prefix === currentPrefix && day > now.getDate()) {
      return null;
    }

    const key = `${prefix}${String(day).padStart(2,"0")}`;

    const tasks = list.filter(t => t.date === key);

    return tasks.length
      ? Math.round(tasks.filter(t => t.done).length / tasks.length * 100)
      : 0;
  };

  const previousValues = labels.map((_,i) =>
    dailyPercent(previousTasks, previousPrefix, previousDays, i+1)
  );

  const currentValues = labels.map((_,i) =>
    dailyPercent(currentTasks, currentPrefix, currentDays, i+1)
  );

  const accent = getComputedStyle(document.body)
    .getPropertyValue("--accent")
    .trim();

  if (chart) chart.destroy();

  chart = new Chart($("#progressChart"), {
    type:"line",

    data:{
      labels,

      datasets:[
        {
          label:lastMonthStart.toLocaleDateString("en-US", {month:"short"}),
          data:previousValues,
          borderColor:"#b9a9c9",
          backgroundColor:"rgba(185,169,201,.08)",
          borderDash:[5,5],
          tension:.35,
          spanGaps:false,
          pointRadius:2
        },

        {
          label:thisMonthStart.toLocaleDateString("en-US", {month:"short"}),
          data:currentValues,
          borderColor:accent,
          backgroundColor:"rgba(151,126,194,.13)",
          fill:true,
          tension:.35,
          spanGaps:false,
          pointRadius:3
        }
      ]
    },

    options:{
      responsive:true,
      maintainAspectRatio:false,

      interaction:{
        mode:"index",
        intersect:false
      },

      plugins:{
        legend:{
          display:true,
          labels:{
            usePointStyle:true,
            boxWidth:7,
            font:{size:10},
            color:getComputedStyle(document.body)
              .getPropertyValue("--muted")
              .trim()
          }
        },

        tooltip:{
          callbacks:{
            label:c =>
              `${c.dataset.label}: ${c.raw ?? "No data"}${c.raw===null ? "" : "% completed"}`
          }
        }
      },

      scales:{
        y:{
          min:0,
          max:100,

          ticks:{
            stepSize:25,
            callback:v => v+"%",
            font:{size:9},
            color:"#999"
          },

          grid:{
            color:"rgba(140,125,170,.12)"
          }
        },

        x:{
          title:{
            display:true,
            text:"Day of month",
            color:"#999",
            font:{size:9}
          },

          ticks:{
            font:{size:9},
            color:"#999",
            maxTicksLimit:16
          },

          grid:{display:false}
        }
      }
    }
  });

  const prevName = lastMonthStart
    .toLocaleDateString("en-US",{month:"short"})
    .toUpperCase();

  const currName = thisMonthStart
    .toLocaleDateString("en-US",{month:"short"})
    .toUpperCase();

  $(".chart-badge").textContent = `${currName} VS ${prevName} ↗`;
}


// DASHBOARD UPDATE

function renderDashboard() {
  renderTasks();

  const s = taskStats();

  $("#progress-number").textContent = s.pct + "%";
  $("#ring-number").textContent = s.pct + "%";

  $("#progress-ring").style.background =
    `conic-gradient(var(--accent) ${s.pct*3.6}deg,rgba(150,130,180,.15) 0deg)`;

  $("#completed-count").textContent = s.done;

  const week = plannerForCurrentWeek();

  const mins = Object.values(week)
    .flat()
    .reduce((a,x) => a + (+x.hours*60||0) + (+x.minutes||0), 0);

  $("#study-hours").textContent =
    `${Math.floor(mins/60)}h ${mins%60}m`;

  const score =
    s.done*10 + (s.total>0 && s.done===s.total ? 20 : 0);

  $("#daily-score").textContent = `${score} XP`;

  $("#score-message").textContent =
    s.total===0
      ? "Add tasks to start earning"
      : s.done===s.total
        ? "Perfect day! +20 bonus XP"
        : "10 XP per completed task";

  updateDate();
  renderChart();
  renderPet();
}


// PROFILE

$("#save-profile").addEventListener("click", () => {
  const name = $("#profile-name").value.trim();

  if (!name) {
    toast("Please enter your name.");
    return;
  }

  data.name = name;

  persist();
  updateDate();

  toast("Profile saved ♡");
});


// STUDY TIMER

let selectedPreset = 30;
let remaining = 1500;
let phase = "study";
let timerInterval = null;
let paused = true;

function phaseLength(p) {
  return p === "study"
    ? (selectedPreset === 30 ? 25 : 55)*60
    : 5*60;
}

function saveTimerState() {
  if (data) {
    data.timerState = {
      selectedPreset,
      phase,
      remaining
    };

    persist();
  }
}

function setTimerPhase(p) {
  phase = p;
  remaining = phaseLength(p);

  $("#timer-mode").textContent =
    p === "study" ? "FOCUS SESSION" : "BREAK TIME";

  $("#timer-caption").textContent =
    p === "study" ? "TIME TO FOCUS" : "TAKE A BREATHER";

  updateTimerDisplay();
  saveTimerState();
}

function updateTimerDisplay() {
  const m = Math.floor(remaining/60);
  const s = remaining%60;

  $("#timer-display").textContent =
    `${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`;

  const pct = 1 - remaining/phaseLength(phase);

  $(".timer-circle").style.background =
    `conic-gradient(var(--accent) ${pct*360}deg,rgba(150,130,180,.14) 0deg)`;
}

function stopTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
  paused = true;

  if ($("#timer-start")) {
    $("#timer-start").textContent = "Resume";
  }

  saveTimerState();
}

function restoreTimer() {
  const saved = data.timerState || {};

  selectedPreset = saved.selectedPreset === 60 ? 60 : 30;
  phase = saved.phase === "break" ? "break" : "study";

  remaining = Number.isFinite(saved.remaining)
    ? Math.max(0,saved.remaining)
    : phaseLength(phase);

  $$(".preset").forEach(b => {
    b.classList.toggle(
      "active",
      +b.dataset.minutes === selectedPreset
    );
  });

  $("#timer-mode").textContent =
    phase === "study" ? "FOCUS SESSION" : "BREAK TIME";

  $("#timer-caption").textContent =
    phase === "study" ? "TIME TO FOCUS" : "TAKE A BREATHER";

  $("#timer-start").textContent = "Resume";

  updateTimerDisplay();
}

$$(".preset").forEach(b => {
  b.addEventListener("click", () => {
    stopTimer();

    selectedPreset = +b.dataset.minutes;

    $$(".preset").forEach(x => {
      x.classList.toggle("active", x === b);
    });

    setTimerPhase("study");

    $("#timer-start").textContent = "Start focus";
    $("#timer-status").textContent = "Ready when you are. You’ve got this!";
  });
});

$("#timer-start").addEventListener("click", () => {
  if (!paused) {
    stopTimer();
    return;
  }

  if (remaining <= 0) {
    setTimerPhase(phase);
  }

  paused = false;
  $("#timer-start").textContent = "Pause";

  timerInterval = setInterval(() => {
    remaining--;

    updateTimerDisplay();
    saveTimerState();

    if (remaining <= 0) {
      clearInterval(timerInterval);
      timerInterval = null;
      paused = true;

      if (phase === "study") {
        setTimerPhase("break");

        $("#timer-status").textContent =
          "Focus session complete! Enjoy your 5-minute break.";

        toast("Study session complete! ☕");
      } else {
        setTimerPhase("study");

        $("#timer-status").textContent =
          "Break is over. Ready for another round?";

        toast("Break finished. Let's focus! ✨");
      }

      $("#timer-start").textContent = "Start next session";
    }
  },1000);
});

$("#timer-reset").addEventListener("click", () => {
  stopTimer();

  setTimerPhase("study");

  $("#timer-start").textContent = "Start focus";
  $("#timer-status").textContent = "Timer reset. Ready when you are!";
});


// PDF STORAGE — SEPARATE FOR EACH EMAIL

function pdfDBName() {
  return "StudyGlowPDFs_" +
    Array.from(activeEmail)
      .map(c => c.charCodeAt(0).toString(16))
      .join("");
}

function openDB() {
  return new Promise((resolve,reject) => {
    const r = indexedDB.open(pdfDBName(),1);

    r.onupgradeneeded = () => {
      r.result.createObjectStore("pdfs",{keyPath:"id"});
    };

    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function pdfAction(mode,value) {
  const db = await openDB();

  return new Promise((resolve,reject) => {
    const tx = db.transaction("pdfs",mode);
    const store = tx.objectStore("pdfs");

    const req =
      mode === "readonly"
        ? store.getAll()
        : value.action === "delete"
          ? store.delete(value.id)
          : store.put(value);

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function formatBytes(n) {
  return n < 1024*1024
    ? `${(n/1024).toFixed(0)} KB`
    : `${(n/1024/1024).toFixed(1)} MB`;
}

async function renderNotes() {
  try {
    const files = await pdfAction("readonly");

    $("#notes-count").textContent =
      `${files.length} FILE${files.length===1 ? "" : "S"}`;

    $("#notes-grid").innerHTML = files.length
      ? files.map(f => `
        <article class="note-file">
          <div class="pdf-icon">PDF</div>

          <div class="file-info">
            <b title="${escapeHTML(f.name)}">${escapeHTML(f.name)}</b>
            <small>${formatBytes(f.size)}</small>
          </div>

          <div class="file-actions">
            <button data-pdf-open="${f.id}">Open</button>
            <button data-pdf-delete="${f.id}">×</button>
          </div>
        </article>
      `).join("")
      : '<div class="empty-state">No PDFs yet. Upload your first study note above ✿</div>';

  } catch(e) {
    $("#notes-grid").innerHTML =
      '<div class="empty-state">PDF storage is not available in this browser.</div>';
  }
}

$("#pdf-upload").addEventListener("change",async e => {
  for (const f of e.target.files) {
    if (
      f.type !== "application/pdf" &&
      !f.name.toLowerCase().endsWith(".pdf")
    ) {
      continue;
    }

    try {
      await pdfAction("readwrite", {
        id:crypto.randomUUID(),
        name:f.name,
        size:f.size,
        blob:f,
        added:Date.now()
      });
    } catch(err) {
      toast("Could not save this PDF. Storage may be full.");
    }
  }

  e.target.value = "";

  renderNotes();
  toast("Your PDF library is updated.");
});

$("#notes-grid").addEventListener("click",async e => {
  const open = e.target.closest("[data-pdf-open]");
  const del = e.target.closest("[data-pdf-delete]");

  if (open) {
    const files = await pdfAction("readonly");

    const f = files.find(x => x.id === open.dataset.pdfOpen);

    if (f) {
      const url = URL.createObjectURL(f.blob);

      window.open(url,"_blank");

      setTimeout(() => URL.revokeObjectURL(url),60000);
    }
  }

  if (del) {
    await pdfAction("readwrite", {
      action:"delete",
      id:del.dataset.pdfDelete
    });

    renderNotes();
    toast("PDF deleted.");
  }
});


// WEEKLY PLANNER — NEW WEEK EVERY MONDAY

const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday"
];

function currentWeekKey() {
  const d = new Date();

  d.setHours(0,0,0,0);

  const day = (d.getDay()+6)%7;

  d.setDate(d.getDate()-day);

  return localDateKey(d);
}

function plannerForCurrentWeek() {
  const key = currentWeekKey();

  data.plannerWeeks ||= {};
  data.plannerWeeks[key] ||= {};

  return data.plannerWeeks[key];
}

function renderPlanner() {
  const week = plannerForCurrentWeek();

  let total = 0;

  const start = new Date(`${currentWeekKey()}T00:00:00`);
  const end = new Date(start);

  end.setDate(end.getDate()+6);

  $(".planner-top .muted").textContent =
    `Week of ${start.toLocaleDateString("en-US",{month:"short",day:"numeric"})} – ${end.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})}. A new week starts every Monday.`;

  $("#planner-grid").innerHTML = days.map(day => {
    const arr = week[day] || [];

    const mins = arr.reduce(
      (s,x) => s + (+x.hours*60||0) + (+x.minutes||0),
      0
    );

    total += mins;

    return `
      <section class="day-column">
        <h3>${day}</h3>

        <div class="day-total">
          ${Math.floor(mins/60)}h ${mins%60}m planned
        </div>

        ${arr.map(x => `
          <div class="study-entry">
            <button
              data-session-delete="${x.id}"
              data-day="${day}"
            >×</button>

            <b>${escapeHTML(x.subject)}</b>

            <span>${x.hours||0}h ${x.minutes||0}m</span>
          </div>
        `).join("")}

        <button class="add-session" data-session-add="${day}">
          ＋ Add subject
        </button>
      </section>
    `;
  }).join("");

  $("#week-total").textContent =
    `${Math.floor(total/60)}H ${total%60}M THIS WEEK`;
}

$("#planner-grid").addEventListener("click",e => {
  const add = e.target.closest("[data-session-add]");
  const del = e.target.closest("[data-session-delete]");

  const week = plannerForCurrentWeek();

  if (add) {
    const subject = prompt(`Subject for ${add.dataset.sessionAdd}:`);

    if (!subject || !subject.trim()) return;

    const hours = prompt("How many hours? (0 if none)","1");

    if (hours === null) return;

    const minutes = prompt("Additional minutes?","0");

    if (minutes === null) return;

    const h = Math.max(0,Math.min(24,parseInt(hours)||0));
    const m = Math.max(0,Math.min(59,parseInt(minutes)||0));

    week[add.dataset.sessionAdd] ||= [];

    week[add.dataset.sessionAdd].push({
      id:crypto.randomUUID(),
      subject:subject.trim(),
      hours:h,
      minutes:m
    });

    persist();
    renderPlanner();
    renderDashboard();
  }

  if (del) {
    week[del.dataset.day] =
      (week[del.dataset.day]||[]).filter(
        x => x.id !== del.dataset.sessionDelete
      );

    persist();
    renderPlanner();
    renderDashboard();
  }
});


// CALENDAR

let calendarCursor = new Date();
let selectedDate = null;

function dateKey(y,m,d) {
  return `${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
}

function renderCalendar() {
  const y = calendarCursor.getFullYear();
  const m = calendarCursor.getMonth();

  $("#calendar-month").textContent =
    calendarCursor.toLocaleDateString("en-US", {
      month:"long",
      year:"numeric"
    });

  const first = new Date(y,m,1).getDay();
  const count = new Date(y,m+1,0).getDate();

  let html = "";

  for (let i=0; i<first; i++) {
    html += '<button class="calendar-day" disabled></button>';
  }

  for (let d=1; d<=count; d++) {
    const key = dateKey(y,m,d);
    const today = key === todayKey();

    html += `
      <button class="calendar-day
        ${today ? "today" : ""}
        ${selectedDate===key ? "selected" : ""}
        ${data.calendar[key] ? "has-note" : ""}"
        data-date="${key}">
        ${d}
      </button>
    `;
  }

  $("#calendar-days").innerHTML = html;

  if (selectedDate) {
    selectCalendarDate(selectedDate,false);
  }
}

function selectCalendarDate(key,rerender=true) {
  selectedDate = key;

  const [y,m,d] = key.split("-").map(Number);

  $("#selected-date-title").textContent =
    new Date(y,m-1,d).toLocaleDateString("en-US", {
      weekday:"long",
      month:"long",
      day:"numeric"
    });

  $("#calendar-note-input").disabled = false;
  $("#save-calendar-note").disabled = false;

  $("#calendar-note-input").value =
    data.calendar[key] || "";

  $("#calendar-note-status").textContent =
    data.calendar[key]
      ? "Your note is saved for this date."
      : "Add a note and save it for this date.";

  if (rerender) {
    renderCalendar();
  }
}

$("#calendar-days").addEventListener("click",e => {
  const b = e.target.closest("[data-date]");

  if (b) {
    selectCalendarDate(b.dataset.date);
  }
});

$("#prev-month").addEventListener("click",() => {
  calendarCursor.setMonth(calendarCursor.getMonth()-1);
  renderCalendar();
});

$("#next-month").addEventListener("click",() => {
  calendarCursor.setMonth(calendarCursor.getMonth()+1);
  renderCalendar();
});

$("#save-calendar-note").addEventListener("click",() => {
  if (!selectedDate) return;

  const note = $("#calendar-note-input").value.trim();

  if (note) {
    data.calendar[selectedDate] = note;
  } else {
    delete data.calendar[selectedDate];
  }

  persist();
  renderCalendar();

  $("#calendar-note-status").textContent = "Saved on this device ✓";

  toast("Calendar note saved.");
});


// AUTO UPDATE WHEN DATE, WEEK OR MONTH CHANGES

let lastDate = todayKey();
let lastWeek = currentWeekKey();
let lastMonth = new Date().getMonth();

setInterval(() => {
  if (!data) return;

  const d = todayKey();
  const w = currentWeekKey();
  const m = new Date().getMonth();

  if (d !== lastDate) {
    lastDate = d;
    renderDashboard();
  }

  if (w !== lastWeek) {
    lastWeek = w;
    renderPlanner();
    renderDashboard();
  }

  if (m !== lastMonth) {
    lastMonth = m;
    renderDashboard();
  }

},60000);