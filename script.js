
(() => {
  "use strict";

  const $ = selector => document.querySelector(selector);

  const scenes = {
    entry: $("#entryScene"),
    desktop: $("#desktopScene"),
    overload: $("#overloadScene"),
    quiet: $("#quietScene"),
    ending: $("#endingScene")
  };

  const stageNumbers = {
    entry: "01",
    desktop: "02",
    overload: "03",
    quiet: "04",
    ending: "05"
  };

  let currentScene = "entry";
  let audioContext = null;
  let masterGain = null;
  let soundOn = false;
  let interactionCount = 0;
  let zIndex = 10;
  let windowId = 0;
  let windows = [];
  let quietMode = false;
  let overloadShown = false;

  const templates = {
    notes: {
      title: "unfinished.txt",
      kicker: "NOTE / 11:42 PM",
      heading: "I should probably start.",
      body: "Just need to check one thing first. Then I'll get to it. Promise.",
      footer: "OPEN LOOP // 001"
    },

    inbox: {
      title: "inbox_37",
      kicker: "INCOMING / 37 UNREAD",
      heading: "You have 37 new reasons.",
      body: "A reply. A reminder. A thing you forgot to reply to yesterday.",
      footer: "NO URGENCY (PROBABLY)"
    },

    memory: {
      title: "memory.jpg",
      kicker: "FILE / CORRUPTED PREVIEW",
      heading: "What was I doing?",
      body: "You opened this for a reason. The reason is somewhere underneath everything else.",
      footer: "LAST OPENED: JUST NOW"
    },

    later: {
      title: "open_later",
      kicker: "SAVED FOR LATER",
      heading: "Later is getting crowded.",
      body: "Read this. Watch that. Learn this. Become a completely different person by Monday.",
      footer: "SAVED / NEVER RETURNED"
    },

    random: {
      title: "notification.exe",
      kicker: "SYSTEM INTERRUPTION",
      heading: "While you're here…",
      body: "Have you thought about that awkward thing you said three years ago?",
      footer: "THIS COULD HAVE WAITED"
    },

    timer: {
      title: "timer_00:00",
      kicker: "TIME / ELAPSED",
      heading: "Time keeps moving.",
      body: "Even when you're switching between things instead of doing them.",
      footer: "TIME IS NOT PAUSED"
    }
  };

  // NAVIGATION BETWEEN SCENES

  function goTo(name) {
    if (!scenes[name]) return;

    Object.entries(scenes).forEach(([key, element]) => {
      element.classList.toggle("active", key === name);
    });

    currentScene = name;

    $("#stageIndicator .stage-active").textContent =
      stageNumbers[name];

    $("#systemStatus").textContent = {
      entry: "SYSTEM IDLE",
      desktop: "MULTIPLE PROCESSES",
      overload: "SIGNAL OVERLOAD",
      quiet: "DISCONNECTING",
      ending: "SESSION COMPLETE"
    }[name];

    if (name === "overload") updateOverloadStats();
    if (name === "quiet") updateQuietProgress();
  }

  // SOUND USING WEB AUDIO API

  function ensureAudio() {
    if (!audioContext) {
      const AudioCtx =
        window.AudioContext || window.webkitAudioContext;

      if (!AudioCtx) {
        showToast("AUDIO NOT SUPPORTED");
        return false;
      }

      audioContext = new AudioCtx();
      masterGain = audioContext.createGain();
      masterGain.gain.value = soundOn ? 0.16 : 0;
      masterGain.connect(audioContext.destination);
    }

    if (audioContext.state === "suspended") {
      audioContext.resume();
    }

    return true;
  }

  function tone(frequency, duration = 0.09, type = "sine", volume = 0.08, delay = 0) {
    if (!soundOn || !ensureAudio()) return;

    const start = audioContext.currentTime + delay;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    oscillator.connect(gain);
    gain.connect(masterGain);

    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  function clickSound() {
    tone(740, 0.055, "square", 0.025);
    tone(980, 0.07, "sine", 0.018, 0.035);
  }

  function notificationSound() {
    tone(660, 0.09, "sine", 0.035);
    tone(880, 0.12, "sine", 0.025, 0.08);
  }

  function toggleSound() {
    soundOn = !soundOn;

    $("#soundLabel").textContent =
      soundOn ? "SOUND ON" : "SOUND OFF";

    if (ensureAudio()) {
      masterGain.gain.setTargetAtTime(
        soundOn ? 0.16 : 0,
        audioContext.currentTime,
        0.08
      );
    }

    if (soundOn) clickSound();
  }

  // NOTIFICATIONS

  let toastTimer;

  function showToast(message) {
    const toast = $("#desktopToast");

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
      toast.classList.remove("show");
    }, 1800);
  }

  // CREATE INTERACTIVE WINDOWS

  function makeWindow(type = "random") {
    const data = templates[type] || templates.random;
    const layer = $("#windowLayer");

    const win = document.createElement("article");
    const id = ++windowId;

    win.className = "window";
    win.dataset.id = id;

    const shell = $("#desktopShell").getBoundingClientRect();

    const maxX = Math.max(20, shell.width - 310);
    const maxY = Math.max(15, shell.height - 220);

    win.style.left = `${Math.min(maxX, 105 + id * 47 % maxX)}px`;
    win.style.top = `${Math.min(maxY, 48 + id * 31 % maxY)}px`;
    win.style.zIndex = ++zIndex;

    const bar = document.createElement("div");
    bar.className = "window-bar";

    const title = document.createElement("span");
    title.textContent = data.title;

    const controls = document.createElement("div");
    controls.className = "window-controls";

    const minimize = document.createElement("button");
    minimize.textContent = "−";
    minimize.type = "button";
    minimize.setAttribute("aria-label", "Minimize");

    const close = document.createElement("button");
    close.textContent = "×";
    close.type = "button";
    close.setAttribute("aria-label", "Close");

    controls.append(minimize, close);
    bar.append(title, controls);

    const content = document.createElement("div");
    content.className = "window-content";

    const kicker = document.createElement("p");
    kicker.className = "window-kicker";
    kicker.textContent = data.kicker;

    const heading = document.createElement("h3");
    heading.textContent = data.heading;

    const body = document.createElement("p");
    body.textContent = data.body;

    const footer = document.createElement("span");
    footer.className = "tiny-link";
    footer.textContent = data.footer;

    content.append(kicker, heading, body, footer);
    win.append(bar, content);
    layer.append(win);

    windows.push(win);

    close.addEventListener("click", () => {
      closeWindow(win);
    });

    minimize.addEventListener("click", () => {
      content.hidden = !content.hidden;
      minimize.textContent = content.hidden ? "+" : "−";
      countInteraction();
    });

    win.addEventListener("pointerdown", () => {
      win.style.zIndex = ++zIndex;
    });

    enableDragging(win, bar);

    countInteraction();
    updateDesktopStats();
    notificationSound();

    // Five open windows trigger the overload scene.
    if (
      windows.filter(w => w.isConnected).length >= 5 &&
      !overloadShown
    ) {
      overloadShown = true;
      setTimeout(() => {
        if (currentScene === "desktop") goTo("overload");
      }, 450);
    }

    return win;
  }

  // DRAG WINDOWS

  function enableDragging(win, handle) {
    let startX = 0;
    let startY = 0;
    let originX = 0;
    let originY = 0;
    let dragging = false;

    handle.addEventListener("pointerdown", event => {
      if (event.target.closest("button")) return;

      dragging = true;

      startX = event.clientX;
      startY = event.clientY;

      originX = parseFloat(win.style.left) || 0;
      originY = parseFloat(win.style.top) || 0;

      win.style.zIndex = ++zIndex;

      handle.setPointerCapture(event.pointerId);
    });

    handle.addEventListener("pointermove", event => {
      if (!dragging) return;

      const bounds = $("#desktopShell").getBoundingClientRect();

      const maxX = bounds.width - win.offsetWidth;
      const maxY = bounds.height - 45;

      win.style.left = `${Math.max(
        0,
        Math.min(maxX, originX + event.clientX - startX)
      )}px`;

      win.style.top = `${Math.max(
        0,
        Math.min(maxY, originY + event.clientY - startY)
      )}px`;
    });

    handle.addEventListener("pointerup", () => {
      dragging = false;
    });

    handle.addEventListener("pointercancel", () => {
      dragging = false;
    });
  }

  // CLOSE WINDOWS

  function closeWindow(win) {
    if (!win || !win.isConnected) return;

    win.style.transition = "opacity .18s, transform .18s";
    win.style.opacity = "0";
    win.style.transform = "scale(.92)";

    setTimeout(() => {
      win.remove();

      windows = windows.filter(item => item !== win);

      updateDesktopStats();
      updateQuietProgress();
    }, 190);
  }

  // INTERACTION TRACKING

  function countInteraction() {
    interactionCount++;

    const count = windows.filter(w => w.isConnected).length;

    const score = Math.min(
      100,
      Math.round((count / 8) * 100 + interactionCount * 1.8)
    );

    $("#attentionMeter").style.width = `${score}%`;
    $("#attentionValue").textContent = `${score}%`;

    updateOverloadStats();
  }

  function updateDesktopStats() {
    const count = windows.filter(w => w.isConnected).length;

    $("#windowCount").textContent =
      `${String(count).padStart(2, "0")} WINDOWS`;

    $("#clock").textContent =
      new Date().toLocaleTimeString([], { hour12: false });

    updateQuietProgress();
  }

  function updateOverloadStats() {
    $("#inputCount").textContent =
      String(interactionCount).padStart(2, "0");

    $("#thoughtCount").textContent =
      String(windows.filter(w => w.isConnected).length).padStart(2, "0");

    $("#focusReadout").textContent =
      `${Math.max(0, 100 - interactionCount * 7)}%`;
  }

  // QUIET MODE

  function updateQuietProgress() {
    const openWindows = windows.filter(w => w.isConnected);
    const count = openWindows.length;

    $("#quietCount").textContent =
      `${count} WINDOW${count === 1 ? "" : "S"} LEFT`;

    $("#quietProgress").style.width =
      `${count === 0 ? 100 : Math.max(5, 100 - count * 15)}%`;

    $("#finishButton").disabled = count !== 0;

    const list = $("#quietWindowList");
    list.replaceChildren();

    openWindows.forEach(win => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "quiet-window-chip";

      const label = win.querySelector(".window-bar span").textContent;
      chip.textContent = label + " ×";

      chip.addEventListener("click", () => closeWindow(win));

      list.append(chip);
    });

    if (count === 0) {
      const done = document.createElement("span");
      done.textContent = "ALL WINDOWS CLOSED";
      done.className = "mono";
      done.style.fontSize = "8px";
      list.append(done);
    }
  }

  function beginQuiet() {
    goTo("quiet");
    quietMode = true;

    if (soundOn && masterGain) {
      masterGain.gain.setTargetAtTime(
        0,
        audioContext.currentTime,
        0.4
      );
    }
  }

  // RESET

  function resetExperience() {
    windows.forEach(win => win.remove());

    windows = [];
    interactionCount = 0;
    windowId = 0;
    zIndex = 10;
    quietMode = false;
    overloadShown = false;

    $("#attentionMeter").style.width = "0%";
    $("#attentionValue").textContent = "0%";
    $("#sceneHeading").textContent = "Just one more thing.";
    $("#endingResponse").textContent = "";

    goTo("entry");

    if (soundOn && masterGain) {
      masterGain.gain.setTargetAtTime(
        0.16,
        audioContext.currentTime,
        0.2
      );
    }
  }

  // BUTTON EVENTS

  $("#startButton").addEventListener("click", () => {
    clickSound();
    goTo("desktop");
    makeWindow("notes");
  });

  $("#soundToggle").addEventListener("click", toggleSound);

  $("#resetButton").addEventListener("click", resetExperience);

  $("#homeLink").addEventListener("click", event => {
    event.preventDefault();
    resetExperience();
  });

  $("#addWindowButton").addEventListener("click", () => {
    if (quietMode) return;

    const types = [
      "random",
      "timer",
      "inbox",
      "later",
      "memory"
    ];

    const randomType =
      types[Math.floor(Math.random() * types.length)];

    makeWindow(randomType);
  });

  document.querySelectorAll(".desktop-icon").forEach(icon => {
    icon.addEventListener("click", () => {
      if (quietMode) return;

      makeWindow(icon.dataset.open);
    });
  });

  $("#quietButton").addEventListener("click", beginQuiet);

  $("#overloadContinue").addEventListener("click", beginQuiet);

  $("#finishButton").addEventListener("click", () => {
    if (windows.some(win => win.isConnected)) return;

    clickSound();
    goTo("ending");
  });

  $("#rememberButton").addEventListener("click", () => {
    $("#endingResponse").textContent =
      "THEN GO DO THAT. YOU DON'T NEED ANOTHER TAB.";

    tone(523, .18);
    tone(659, .2, "sine", .04, .13);
  });

  $("#forgetButton").addEventListener("click", () => {
    $("#endingResponse").textContent =
      "GOOD. NOT EVERYTHING NEEDS YOUR ATTENTION RIGHT NOW.";

    tone(392, .25);
  });

  $("#againButton").addEventListener("click", resetExperience);

  // KEYBOARD NAVIGATION

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && currentScene === "desktop") {
      beginQuiet();
    }

    if (
      event.key.toLowerCase() === "n" &&
      currentScene === "desktop" &&
      !quietMode
    ) {
      makeWindow("random");
    }
  });

  // LIVE CLOCK

  setInterval(() => {
    $("#clock").textContent =
      new Date().toLocaleTimeString([], { hour12: false });
  }, 1000);

  updateDesktopStats();

})();
