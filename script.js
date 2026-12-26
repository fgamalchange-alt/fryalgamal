(function () {
  "use strict";

  var root = document.documentElement;

  /* ---- Words the script writes itself (everything else is data-ar) ---- */
  var UI = {
    en: { menu: "Menu", close: "Close", soundOn: "Sound on", soundOff: "Sound off",
          langBtn: "ع", langLabel: "اقرأ بالعربية", toDark: "Dark mode", toLight: "Light mode" },
    ar: { menu: "القائمة", close: "إغلاق", soundOn: "تشغيل الصوت", soundOff: "إيقاف الصوت",
          langBtn: "EN", langLabel: "Read in English", toDark: "الوضع الداكن", toLight: "الوضع الفاتح" }
  };
  function currentLang() { return root.lang === "ar" ? "ar" : "en"; }
  function t(key) { return UI[currentLang()][key]; }
  function store(key, value) { try { localStorage.setItem(key, value); } catch (e) {} }

  /* ---- Size the hero name to a share of the page width ---------------- */
  var heroName = document.querySelector(".hero-name");
  var heroInner = heroName && heroName.querySelector(".hero-name-inner");
  var heroStatement = document.querySelector(".hero-statement");
  // On phones the name stacks on two lines and spans this share of the width.
  // Arabic letters are narrower, so the Arabic name takes less width.
  var HERO_WIDTH = { en: 0.8, ar: 0.5 };
  // The name is shown at this share of the fitted size (30% smaller)
  var HERO_SCALE = 0.7;

  // How far the statement's longest line reaches from the name's start edge,
  // so the name is measured against where that line ends ("…I build the").
  function statementReach() {
    if (!heroStatement || window.innerWidth <= 820) return 0;
    var range = document.createRange();
    range.selectNodeContents(heroStatement);
    var rects = range.getClientRects();
    var box = heroName.getBoundingClientRect();
    var rtl = getComputedStyle(heroName).direction === "rtl";
    var reach = 0;
    for (var i = 0; i < rects.length; i++) {
      if (!rects[i].width) continue;
      reach = Math.max(reach, rtl ? box.right - rects[i].left : rects[i].right - box.left);
    }
    return reach;
  }

  function fitHeroName() {
    if (!heroName || !heroInner) return;
    var probe = 100;
    heroName.style.fontSize = probe + "px";
    var textWidth = heroInner.scrollWidth;
    var available = heroName.clientWidth;
    if (textWidth > 0 && available > 0) {
      var target = statementReach() || available * HERO_WIDTH[currentLang()];
      var size = probe * Math.min(target, available) / textWidth;
      // The Arabic line above runs longer than the English one; keep the Arabic
      // name in proportion with the statement instead of letting it grow with it.
      if (currentLang() === "ar" && heroStatement && window.innerWidth > 820) {
        size = Math.min(size, parseFloat(getComputedStyle(heroStatement).fontSize) * 2.1);
      }
      heroName.style.fontSize = size * HERO_SCALE + "px";
      // Other display type (e.g. "Selected Work") is sized from the full fitted size
      root.style.setProperty("--hero-size", size + "px");
    }
  }

  var resizeFrame = null;
  window.addEventListener("resize", function () {
    if (resizeFrame) cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(fitHeroName);
  });

  /* ---- Intro: wait for the fonts so the name is measured correctly ---- */
  var started = false;
  function start() {
    if (started) return;
    started = true;
    fitHeroName();
    requestAnimationFrame(function () {
      root.classList.add("is-loaded");
    });
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(start);
  }
  setTimeout(start, 1500); // never wait longer than this for fonts
  fitHeroName();

  /* ---- Reveal blocks as they scroll into view ------------------------- */
  var revealItems = document.querySelectorAll("[data-reveal]");

  if ("IntersectionObserver" in window) {
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );
    revealItems.forEach(function (el) { observer.observe(el); });
  } else {
    revealItems.forEach(function (el) { el.classList.add("is-in"); });
  }

  /* ---- Mobile menu ---------------------------------------------------- */
  var menuBtn = document.querySelector(".menu-btn");
  var menu = document.getElementById("mobile-menu");

  function setMenu(open) {
    if (!menuBtn || !menu) return;
    menu.hidden = !open;
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.textContent = open ? t("close") : t("menu");
    document.body.style.overflow = open ? "hidden" : "";
  }

  if (menuBtn && menu) {
    menuBtn.addEventListener("click", function () {
      setMenu(menu.hidden);
    });
    menu.addEventListener("click", function (e) {
      if (e.target.closest("a")) setMenu(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !menu.hidden) {
        setMenu(false);
        menuBtn.focus();
      }
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 820 && !menu.hidden) setMenu(false);
    });
  }

  /* ---- Header hides on scroll down, returns on scroll up -------------- */
  var header = document.querySelector(".site-header");
  var lastY = window.scrollY;

  window.addEventListener("scroll", function () {
    if (!header) return;
    var y = window.scrollY;
    var menuOpen = menu && !menu.hidden;
    if (!menuOpen && y > lastY && y > 160) {
      header.classList.add("is-hidden");
    } else if (y < lastY - 4 || y <= 160) {
      header.classList.remove("is-hidden");
    }
    lastY = y;
  }, { passive: true });

  /* ---- Project films: autoplay muted, sound on request ---------------- */
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.querySelectorAll("[data-film]").forEach(function (wrap) {
    var video = wrap.querySelector("video");
    var soundBtn = wrap.querySelector(".sound-btn");
    if (!video) return;

    if (reduceMotion) {
      video.removeAttribute("autoplay");
      video.pause();
      video.controls = true;
      if (soundBtn) soundBtn.hidden = true;
      return;
    }

    function tryPlay() {
      var playing = video.play();
      if (playing && playing.catch) playing.catch(function () {});
    }

    // Browsers already pause muted autoplay video while it is off screen
    // and resume it when it comes back, so only nudge it to start.
    tryPlay();

    if (soundBtn) {
      soundBtn.addEventListener("click", function () {
        video.muted = !video.muted;
        if (!video.muted) {
          video.currentTime = 0;
          tryPlay();
        }
        soundBtn.textContent = video.muted ? t("soundOn") : t("soundOff");
        soundBtn.setAttribute("aria-pressed", String(!video.muted));
      });
    }
  });

  /* ---- Showreel: one video, a few shots per project -------------------
     data-times holds where each project starts and data-order which
     project that is (its folder under work/). The caption, counter,
     progress bar and link read the matching card in #work, so they switch
     language with the page. Phones get the lighter file. */
  var refreshReel = function () {};
  var reel = document.querySelector("[data-reel]");
  if (reel) {
    var reelVideo = reel.querySelector("video");
    var starts = reel.getAttribute("data-times").split(/\s+/).map(Number);
    var cards = Array.prototype.slice.call(document.querySelectorAll("#work .project"));
    var order = (reel.getAttribute("data-order") || "").split(/\s+/).filter(Boolean);
    if (order.length) {
      cards = order.map(function (slug) {
        var link = document.querySelector('#work .project-link[href="work/' + slug + '/"]');
        return link ? link.closest(".project") : null;
      });
    }
    var reelName = reel.querySelector(".reel-name strong");
    var reelDesc = reel.querySelector(".reel-desc");
    var reelNum = reel.querySelector(".reel-num");
    var reelBar = reel.querySelector(".reel-bar");
    var pad2 = function (n) { return (n < 10 ? "0" : "") + n; };
    reelBar.innerHTML = starts.map(function () { return "<i><b></b></i>"; }).join("");
    var ticks = reelBar.querySelectorAll("i");
    var shown = -1;
    var raf = 0;

    function reelIndex(time) {
      var i = 0;
      while (i + 1 < starts.length && time >= starts[i + 1]) i++;
      return i;
    }
    function reelCaption(i) {
      var card = cards[i];
      if (!card) return;
      var name = card.querySelector(".project-name");
      var desc = card.querySelector(".project-desc");
      var link = card.querySelector(".project-link");
      reelName.textContent = name ? name.lastChild.textContent.trim() : ""; // without its "01"
      reelDesc.textContent = desc ? "— " + desc.textContent.trim().replace(/\.$/, "") : "";
      reelNum.textContent = pad2(i + 1) + " / " + pad2(starts.length);
      if (link) reel.setAttribute("href", link.getAttribute("href"));
    }
    function reelUpdate() {
      var time = reelVideo.currentTime || 0;
      var i = reelIndex(time);
      if (i !== shown) { shown = i; reelCaption(i); }
      var end = i + 1 < starts.length ? starts[i + 1] : (reelVideo.duration || starts[i] + 3);
      var part = Math.max(0, Math.min(1, (time - starts[i]) / (end - starts[i])));
      for (var k = 0; k < ticks.length; k++) {
        ticks[k].classList.toggle("is-done", k < i);
        ticks[k].firstChild.style.width = k === i ? (part * 100).toFixed(1) + "%" : "";
      }
    }
    function reelLoop() { reelUpdate(); raf = requestAnimationFrame(reelLoop); }
    refreshReel = function () { shown = -1; reelUpdate(); };

    reelVideo.addEventListener("play", function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(reelLoop); });
    reelVideo.addEventListener("pause", function () { cancelAnimationFrame(raf); reelUpdate(); });
    reelVideo.addEventListener("seeked", reelUpdate);
    refreshReel();

    if (reduceMotion) {
      // keep the still poster; the caption and link stay on the first project
      reelVideo.removeAttribute("autoplay");
    } else {
      var small = (window.matchMedia && window.matchMedia("(max-width: 820px)").matches) ||
                  (navigator.connection && navigator.connection.saveData);
      reelVideo.src = reelVideo.getAttribute(small ? "data-src-small" : "data-src");
      var reelPlay = reelVideo.play();
      if (reelPlay && reelPlay.catch) reelPlay.catch(function () {});
    }
  }

  /* ---- Project cards: hover plays through the project's best images ---
     Only with a mouse (no hover on phones) and not for reduced motion.
     The small 3:2 previews load the first time a card is hovered. */
  var canHover = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  if (canHover && !reduceMotion) {
    document.querySelectorAll(".project-media[data-previews]").forEach(function (figure) {
      var card = figure.closest(".project-link") || figure;
      var sources = figure.getAttribute("data-previews").split(/\s+/).filter(Boolean);
      var slides = null;
      var current = -1;
      var timer = null;

      var cta = figure.querySelector(".project-cta");

      function build() {
        slides = sources.map(function (src) {
          var img = new Image();
          img.className = "preview-slide";
          img.alt = "";
          img.decoding = "async";
          img.src = src;
          figure.insertBefore(img, cta);
          return img;
        });
      }
      // The new image fades in on top of the one before it, which only goes
      // once it is covered, so the cover never flashes through between them.
      function show(index) {
        var img = slides[index];
        figure.insertBefore(img, cta);
        void img.offsetWidth;
        img.classList.add("is-on");
        setTimeout(function () {
          slides.forEach(function (s) { if (s !== slides[current]) s.classList.remove("is-on"); });
        }, 650);
      }
      function hideAll() {
        slides.forEach(function (s) { s.classList.remove("is-on"); });
      }
      function next() {
        var n = (current + 1) % slides.length;
        if (!slides[n].complete) { timer = setTimeout(next, 120); return; } // wait for it to load
        current = n;
        show(current);
        timer = setTimeout(next, 1100);
      }

      card.addEventListener("mouseenter", function () {
        if (!slides) build();
        clearTimeout(timer);
        current = -1;
        timer = setTimeout(next, 200);
      });
      card.addEventListener("mouseleave", function () {
        clearTimeout(timer);
        current = -1;
        if (slides) hideAll(); // fade back to the cover
      });
    });
  }

  /* ---- Current year --------------------------------------------------- */
  var year = String(new Date().getFullYear());
  function fillYear() {
    document.querySelectorAll("[data-year]").forEach(function (el) {
      el.textContent = year;
    });
  }
  fillYear();

  /* ---- Arabic / English ------------------------------------------------
     Every translated element carries its Arabic in data-ar; the English
     stays in the page and is kept in data-en the first time we switch. */
  var langBtn = document.querySelector("[data-lang-toggle]");

  function applyLang(lang) {
    root.lang = lang;
    root.dir = lang === "ar" ? "rtl" : "ltr";
    document.querySelectorAll("[data-ar]").forEach(function (el) {
      if (el.dataset.en === undefined) el.dataset.en = el.innerHTML;
      el.innerHTML = lang === "ar" ? el.dataset.ar : el.dataset.en;
    });
    fillYear();
    if (menuBtn && menu) menuBtn.textContent = menu.hidden ? t("menu") : t("close");
    document.querySelectorAll("[data-film]").forEach(function (wrap) {
      var v = wrap.querySelector("video"), b = wrap.querySelector(".sound-btn");
      if (v && b) b.textContent = v.muted ? t("soundOn") : t("soundOff");
    });
    if (langBtn) {
      langBtn.textContent = t("langBtn");
      langBtn.setAttribute("lang", lang === "ar" ? "en" : "ar");
      langBtn.setAttribute("aria-label", t("langLabel"));
    }
    updateThemeLabel();
    refreshReel(); // the reel caption reads the cards' text in the new language
    // The name changes script and width: measure again once its font is in
    fitHeroName();
    if (document.fonts && document.fonts.load) {
      document.fonts.load('700 100px "IBM Plex Sans Arabic"', "فريال جمال").then(fitHeroName, function () {});
    }
    root.classList.remove("i18n-pending");
  }

  if (langBtn) {
    langBtn.addEventListener("click", function () {
      var next = currentLang() === "ar" ? "en" : "ar";
      store("fg-lang", next);
      applyLang(next);
    });
  }

  /* ---- Light / dark ---------------------------------------------------- */
  var themeBtn = document.querySelector("[data-theme-toggle]");
  var themeMeta = document.querySelector('meta[name="theme-color"]');

  function isDark() { return root.dataset.theme === "dark"; }
  function updateThemeLabel() {
    if (!themeBtn) return;
    themeBtn.setAttribute("aria-pressed", String(isDark()));
    themeBtn.setAttribute("aria-label", isDark() ? t("toLight") : t("toDark"));
  }
  function applyTheme(theme) {
    if (theme === "dark") root.dataset.theme = "dark";
    else delete root.dataset.theme;
    if (themeMeta) themeMeta.setAttribute("content", theme === "dark" ? "#0e0e0e" : "#ffffff");
    updateThemeLabel();
  }

  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var next = isDark() ? "light" : "dark";
      store("fg-theme", next);
      applyTheme(next);
    });
  }

  // The head script already set data-theme / lang before the first paint
  applyTheme(isDark() ? "dark" : "light");
  if (currentLang() === "ar") applyLang("ar");
  else {
    if (langBtn) {
      langBtn.textContent = t("langBtn");
      langBtn.setAttribute("aria-label", t("langLabel"));
    }
    root.classList.remove("i18n-pending");
  }
})();
