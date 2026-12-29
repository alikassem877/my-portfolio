(() => {
  'use strict';

  const root = document.documentElement;
  const header = document.querySelector('.navbar');
  const progress = document.querySelector('.scroll-progress');
  const menuToggle = document.querySelector('.menu-toggle');
  const navMenu = document.getElementById('site-nav');
  const navLinks = [...document.querySelectorAll('.nav-menu a')];
  const themeToggle = document.querySelector('.theme-toggle');
  const copyEmailBtn = document.getElementById('copy-email-btn');
  const copyFeedback = document.getElementById('copy-feedback');

  if (!header || !progress || !menuToggle || !navMenu || !themeToggle) return;

  const MOBILE_BREAKPOINT = 860;
  const THEME_COLORS = {
    dark: '#0b1020',
    light: '#f6f7fb',
  };

  /* ---------- Theme toggle (storage -> system -> current attr) ---------- */
  const syncThemeMeta = (theme) => {
    const next = theme === 'light' ? 'light' : 'dark';
    const switchTo = next === 'dark' ? 'light' : 'dark';

    root.dataset.theme = next;
    themeToggle.setAttribute('aria-label', `Switch to ${switchTo} theme`);
    themeToggle.setAttribute('aria-pressed', String(next === 'light'));

    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) {
      themeColor.setAttribute('content', THEME_COLORS[next]);
    }
  };

  const readSavedTheme = () => {
    try {
      const value = localStorage.getItem('theme');
      return value === 'light' || value === 'dark' ? value : null;
    } catch (_) {
      return null;
    }
  };

  const writeSavedTheme = (theme) => {
    try {
      localStorage.setItem('theme', theme);
    } catch (_) {
      /* storage unavailable */
    }
  };

  const mediaQuery = window.matchMedia('(prefers-color-scheme: light)');
  const initialTheme =
    readSavedTheme() ||
    (mediaQuery.matches ? 'light' : root.dataset.theme === 'light' ? 'light' : 'dark');
  syncThemeMeta(initialTheme);

  themeToggle.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    syncThemeMeta(next);
    writeSavedTheme(next);
  });

  mediaQuery.addEventListener('change', (event) => {
    if (!readSavedTheme()) {
      syncThemeMeta(event.matches ? 'light' : 'dark');
    }
  });

  /* ---------- Mobile navigation drawer ---------- */
  const setMenu = (open, { restoreFocus = false } = {}) => {
    menuToggle.classList.toggle('active', open);
    navMenu.classList.toggle('active', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute(
      'aria-label',
      open ? 'Close navigation menu' : 'Open navigation menu'
    );
    if (!open && restoreFocus) {
      menuToggle.focus();
    }
  };

  menuToggle.addEventListener('click', () => {
    const isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
    setMenu(!isOpen);
  });

  navLinks.forEach((link) => {
    link.addEventListener('click', () => setMenu(false));
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && navMenu.classList.contains('active')) {
      setMenu(false, { restoreFocus: true });
    }
  });

  document.addEventListener('click', (event) => {
    if (navMenu.classList.contains('active') && !header.contains(event.target)) {
      setMenu(false);
    }
  });

  /* ---------- Active section highlight ---------- */
  const sections = [...document.querySelectorAll('main section[id]')];
  const linkById = new Map(
    sections.map((section) => [
      section.id,
      document.querySelector(`.nav-menu a[href="#${section.id}"]`),
    ])
  );

  const setActiveLink = (activeId) => {
    navLinks.forEach((link) => {
      const isMatch = Boolean(activeId) && link.getAttribute('href') === `#${activeId}`;
      link.classList.toggle('active', isMatch);
      if (isMatch) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  };

  const visibleIds = new Set();

  if ('IntersectionObserver' in window && sections.length) {
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            visibleIds.add(entry.target.id);
          } else {
            visibleIds.delete(entry.target.id);
          }
        });

        if (window.scrollY < 200) {
          setActiveLink(null);
          return;
        }

        const current = sections.find((section) => visibleIds.has(section.id));
        if (current && linkById.get(current.id)) {
          setActiveLink(current.id);
        }
      },
      { rootMargin: '-30% 0px -55% 0px', threshold: 0 }
    );

    sections.forEach((section) => spy.observe(section));
  }

  /* ---------- Scroll progress, header state & bottom-of-page spy ---------- */
  let ticking = false;

  const syncScrollState = () => {
    const scrollY = window.scrollY;
    const maxScroll = root.scrollHeight - window.innerHeight;
    const ratio = maxScroll > 0 ? Math.min(Math.max(scrollY / maxScroll, 0), 1) : 0;

    progress.style.transform = `scaleX(${ratio})`;
    header.classList.toggle('scrolled', scrollY > 10);

    if (scrollY < 200) {
      setActiveLink(null);
    } else if (maxScroll > 0 && scrollY >= maxScroll - 24) {
      const lastSection = sections[sections.length - 1];
      if (lastSection && linkById.get(lastSection.id)) {
        setActiveLink(lastSection.id);
      }
    }

    ticking = false;
  };

  const requestScrollSync = () => {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(syncScrollState);
    }
  };

  window.addEventListener('scroll', requestScrollSync, { passive: true });
  window.addEventListener(
    'resize',
    () => {
      if (window.innerWidth > MOBILE_BREAKPOINT && navMenu.classList.contains('active')) {
        setMenu(false);
      }
      requestScrollSync();
    },
    { passive: true }
  );

  syncScrollState();

  /* ---------- Copy email utility ---------- */
  let feedbackTimer = null;

  const showCopyFeedback = (message) => {
    if (!copyFeedback) return;
    copyFeedback.textContent = message;
    window.clearTimeout(feedbackTimer);
    feedbackTimer = window.setTimeout(() => {
      copyFeedback.textContent = '';
    }, 3000);
  };

  copyEmailBtn?.addEventListener('click', async () => {
    const email = copyEmailBtn.dataset.email;
    if (!email) return;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(email);
        showCopyFeedback('Copied to clipboard!');
        return;
      }
    } catch (_) {
      /* fallback below */
    }

    showCopyFeedback(email);
  });
})();