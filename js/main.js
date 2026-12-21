/**
 * VIKRAM ADHITHAN — Portfolio Orchestration
 * Theme transitions, navigation, mobile drawer, cursor ring, magnetic buttons,
 * scroll reveals, subtle hero parallax, project filtering & detail modal,
 * email copy, and validated static mailto contact composer.
 */

(function () {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  /* ─── Icon Helpers (Crisp inline SVGs — zero external CDN dependency) ──── */
  const ICONS = {
    arrowUpRight: `<svg class="arrow-move" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>`,
    flip: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><polyline points="21 3 21 8 16 8"/><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><polyline points="3 21 3 16 8 16"/></svg>`,
    github: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2C6.48 2 2 6.58 2 12.26c0 4.53 2.87 8.37 6.84 9.73.5.09.68-.22.68-.49 0-.24-.01-1.04-.01-1.88-2.78.62-3.37-1.2-3.37-1.2-.45-1.18-1.11-1.49-1.11-1.49-.91-.64.07-.62.07-.62 1 .07 1.53 1.06 1.53 1.06.9 1.57 2.35 1.12 2.92.85.09-.67.35-1.12.64-1.38-2.22-.26-4.56-1.14-4.56-5.06 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.31.1-2.73 0 0 .84-.28 2.75 1.05A9.3 9.3 0 0 1 12 6.84c.85 0 1.71.12 2.51.35 1.91-1.33 2.75-1.05 2.75-1.05.55 1.42.2 2.47.1 2.73.64.72 1.03 1.63 1.03 2.75 0 3.93-2.34 4.8-4.57 5.05.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.81 0 .27.18.59.69.49A10.26 10.26 0 0 0 22 12.26C22 6.58 17.52 2 12 2Z"/></svg>`,
    external: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`,
  };

  function escapeHtml(value) {
    const div = document.createElement('div');
    div.textContent = value == null ? '' : String(value);
    return div.innerHTML;
  }

  /* ─── 1. Theme System (Default: Nordic Mist Light, Smooth Cross-Fade) ──── */
  const htmlEl = document.documentElement;
  const themeToggle = document.getElementById('themeToggle');
  const metaTheme = document.querySelector('meta[name="theme-color"]');

  function applyTheme(theme, animate = false) {
    if (animate && !reducedMotion.matches) {
      htmlEl.classList.add('theme-transitioning');
      window.setTimeout(() => htmlEl.classList.remove('theme-transitioning'), 560);
    }
    htmlEl.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('va-portfolio-theme', theme);
    } catch (_) {
      /* ignore storage errors */
    }
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0B1817' : '#E8EFEC');
    }
    if (themeToggle) {
      themeToggle.setAttribute(
        'aria-label',
        theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
      );
      themeToggle.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    }
  }

  let initialTheme = 'light';
  try {
    const saved = localStorage.getItem('va-portfolio-theme');
    if (saved === 'dark' || saved === 'light') {
      initialTheme = saved;
    }
  } catch (_) {
    initialTheme = 'light';
  }
  applyTheme(initialTheme, false);

  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const next = htmlEl.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next, true);
    });
  }

  /* ─── 2. Immediate Hero Entrance ───────────────────────────────────────── */
  const hero = document.getElementById('hero');
  if (hero) {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => hero.classList.add('is-ready'));
    });
  }

  /* ─── 3. Navigation, Scroll Progress & Subtle Hero Parallax ────────────── */
  const navbar = document.getElementById('navbar');
  const progressBar = document.getElementById('scrollProgressBar');
  const navLinks = Array.from(document.querySelectorAll('.nav-link'));
  const sections = Array.from(document.querySelectorAll('main section[id]'));
  const heroInner = document.getElementById('heroInner');

  function updateOnScroll() {
    const y = window.scrollY || window.pageYOffset;

    if (navbar) {
      navbar.classList.toggle('scrolled', y > 36);
    }

    if (progressBar) {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = Math.max(0, Math.min(1, y / maxScroll));
      progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }

    // Active nav tracking
    let activeId = '';
    const marker = y + 180;
    for (let i = 0; i < sections.length; i++) {
      const sec = sections[i];
      if (marker >= sec.offsetTop) activeId = sec.id;
    }
    navLinks.forEach((link) => {
      const matches = link.getAttribute('data-section') === activeId;
      link.classList.toggle('active', matches);
      if (matches) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });

    // Subtle editorial parallax inside hero while visible
    if (heroInner && hero && !reducedMotion.matches) {
      const h = hero.offsetHeight || window.innerHeight;
      if (y <= h * 1.15) {
        const shift = y * 0.14;
        const fade = Math.max(0, 1 - y / (h * 0.92));
        heroInner.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0)`;
        heroInner.style.opacity = fade.toFixed(3);
      }
    }
  }

  let scrollTicking = false;
  window.addEventListener('scroll', () => {
    if (!scrollTicking) {
      scrollTicking = true;
      requestAnimationFrame(() => {
        updateOnScroll();
        scrollTicking = false;
      });
    }
  }, { passive: true });
  updateOnScroll();

  /* ─── 4. Responsive Mobile Drawer ──────────────────────────────────────── */
  const hamburger = document.getElementById('hamburger');
  const mobileDrawer = document.getElementById('mobileDrawer');

  function setDrawerOpen(open) {
    if (!hamburger || !mobileDrawer) return;
    hamburger.classList.toggle('active', open);
    hamburger.setAttribute('aria-expanded', open ? 'true' : 'false');
    mobileDrawer.classList.toggle('open', open);
    mobileDrawer.setAttribute('aria-hidden', open ? 'false' : 'true');
    document.body.classList.toggle('drawer-open', open);
  }

  if (hamburger && mobileDrawer) {
    hamburger.addEventListener('click', () => {
      const isOpen = mobileDrawer.classList.contains('open');
      setDrawerOpen(!isOpen);
    });

    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setDrawerOpen(false));
    });
  }

  /* ─── 5. Idle-Sleeping Fine-Pointer Cursor (Dot + Spring Ring) ─────────── */
  const cursorDot = document.getElementById('cursorDot');
  const cursorRing = document.getElementById('cursorRing');
  const INTERACTIVE_SEL = 'a, button, .project-slot, .skill-tag, .contact-link-row, input, textarea';

  if (cursorRing && finePointer.matches && !reducedMotion.matches) {
    let cx = -100;
    let cy = -100;
    let tx = -100;
    let ty = -100;
    let visible = false;
    let cursorRaf = null;
    let isHovering = false;

    function tickCursor() {
      const dx = tx - cx;
      const dy = ty - cy;
      cx += dx * 0.2;
      cy += dy * 0.2;
      cursorRing.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) translate(-50%, -50%)`;

      // Sleep automatically once converged — zero idle CPU/battery usage
      if (Math.abs(dx) > 0.15 || Math.abs(dy) > 0.15) {
        cursorRaf = requestAnimationFrame(tickCursor);
      } else {
        cursorRaf = null;
      }
    }

    function wakeCursor() {
      if (!cursorRaf) cursorRaf = requestAnimationFrame(tickCursor);
    }

    document.addEventListener('pointermove', (e) => {
      tx = e.clientX;
      ty = e.clientY;
      if (cursorDot) {
        cursorDot.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) translate(-50%, -50%)`;
      }
      if (!visible) {
        visible = true;
        cx = tx;
        cy = ty;
        cursorRing.classList.add('is-visible');
        if (cursorDot) cursorDot.classList.add('is-visible');
      }
      wakeCursor();
    }, { passive: true });

    document.addEventListener('pointerleave', () => {
      visible = false;
      cursorRing.classList.remove('is-visible');
      if (cursorDot) cursorDot.classList.remove('is-visible');
    });

    document.addEventListener('pointerdown', () => cursorRing.classList.add('is-down'), { passive: true });
    document.addEventListener('pointerup', () => cursorRing.classList.remove('is-down'), { passive: true });

    document.addEventListener('pointerover', (e) => {
      const hit = Boolean(e.target.closest(INTERACTIVE_SEL));
      if (hit !== isHovering) {
        isHovering = hit;
        cursorRing.classList.toggle('is-hover', hit);
      }
    }, { passive: true });
  }

  /* ─── 5b. Subtle Pointer Depth Parallax on Hero Typography (Desktop Only) ─ */
  const heroCenter = hero ? hero.querySelector('.hero__center') : null;
  if (hero && heroCenter && finePointer.matches && !reducedMotion.matches) {
    let depthRaf = null;
    let depthX = 0;
    let depthY = 0;

    hero.addEventListener('pointermove', (e) => {
      const rect = hero.getBoundingClientRect();
      depthX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * -10;
      depthY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * -8;
      if (!depthRaf) {
        depthRaf = requestAnimationFrame(() => {
          heroCenter.style.transform = `translate3d(${depthX.toFixed(2)}px, ${depthY.toFixed(2)}px, 0)`;
          depthRaf = null;
        });
      }
    }, { passive: true });

    hero.addEventListener('pointerleave', () => {
      heroCenter.style.transform = '';
    }, { passive: true });
  }

  /* ─── 6. Restrained Magnetic Buttons ───────────────────────────────────── */
  if (finePointer.matches && !reducedMotion.matches) {
    document.querySelectorAll('.magnetic').forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        const rect = btn.getBoundingClientRect();
        const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.18;
        const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.18;
        btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      });
      btn.addEventListener('pointerleave', () => {
        btn.style.transform = '';
      });
    });
  }

  /* ─── 7. Scroll Reveal & Offscreen Ticker Pause ────────────────────────── */
  const revealEls = Array.from(document.querySelectorAll('.reveal'));
  if ('IntersectionObserver' in window && !reducedMotion.matches) {
    const revealObs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -48px 0px' });

    revealEls.forEach((el) => revealObs.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  // Pause CSS ticker marquee whenever scrolled out of view
  const skillTicker = document.querySelector('.skill-ticker');
  if (skillTicker && 'IntersectionObserver' in window) {
    const tickerObs = new IntersectionObserver((entries) => {
      skillTicker.classList.toggle('is-offscreen', !entries[0].isIntersecting);
    }, { threshold: 0.01 });
    tickerObs.observe(skillTicker);
  }

  /* ─── 8. Projects Showcase, Filtering & Detail Modal ───────────────────── */
  const projectsGrid = document.getElementById('projectsGrid');
  const filterButtons = Array.from(document.querySelectorAll('.filter-btn'));
  const projects = (window.PORTFOLIO_DATA && window.PORTFOLIO_DATA.projects) || [];

  const modal = document.getElementById('projectModal');
  const modalClose = document.getElementById('modalClose');
  const modalBackdrop = document.getElementById('modalBackdrop');
  const modalContent = document.getElementById('modalContent');
  let lastFocusedTrigger = null;

  function renderProjectCard(project, indexInView) {
    const isFeatured = project.featured && indexInView === 0;
    const statusClass = project.statusType === 'progress' ? 'project-status--progress' : '';
    const stackHtml = project.technologies
      .map((tech) => `<span>${escapeHtml(tech)}</span>`)
      .join('');

    const linksHtml = `
      ${project.githubUrl ? `<a class="icon-link" href="${escapeHtml(project.githubUrl)}" target="_blank" rel="noopener noreferrer" aria-label="View ${escapeHtml(project.title)} on GitHub" title="GitHub">${ICONS.github}</a>` : ''}
      ${project.liveUrl ? `<a class="icon-link" href="${escapeHtml(project.liveUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Open ${escapeHtml(project.title)} live site" title="Live Demo">${ICONS.external}</a>` : ''}
    `;

    return `
      <article
        class="project-slot ${isFeatured ? 'project-slot--featured' : ''}"
        data-project-id="${escapeHtml(project.id)}"
        tabindex="0"
        role="group"
        aria-label="${escapeHtml(project.title)} project card — press Enter or Space to flip"
        aria-expanded="false"
      >
        <div class="project-tilt">
          <div class="project-flipper">
            <!-- FRONT FACE: Visual preview, title, category & interactive cue -->
            <div class="project-face project-face--front">
              <div class="project-visual">
                ${project.artwork}
                <span class="project-visual__index">${escapeHtml(project.index)}</span>
              </div>
              <div class="project-front-body">
                <div>
                  <div class="project-meta">
                    <span class="project-category">${escapeHtml(project.category)}</span>
                    <span class="project-status ${statusClass}">${escapeHtml(project.status)}</span>
                  </div>
                  <h3 class="project-title">${escapeHtml(project.title)}</h3>
                  <p class="project-subtitle-front">${escapeHtml(project.subtitle)}</p>
                </div>
                <span class="flip-hint" aria-hidden="true">
                  ${ICONS.flip}
                  <span class="flip-hint__hover">Hover to explore</span>
                  <span class="flip-hint__touch">Tap to flip</span>
                </span>
              </div>
            </div>

            <!-- BACK FACE: Description, role, stack & verified links -->
            <div class="project-face project-face--back">
              <div>
                <div class="project-meta">
                  <span class="project-category">${escapeHtml(project.category)} · ${escapeHtml(project.index)}</span>
                  <span class="project-status ${statusClass}">${escapeHtml(project.status)}</span>
                </div>
                <h3 class="project-back-title">${escapeHtml(project.title)}</h3>
                <p class="project-desc">${escapeHtml(project.summary)}</p>
              </div>
              <div>
                <div class="project-role-block">
                  <div class="project-back-label">Role &amp; Focus</div>
                  <p class="project-role-value">${escapeHtml(project.context)}</p>
                </div>
                <div class="project-role-block">
                  <div class="project-back-label">Technologies</div>
                  <div class="project-stack">${stackHtml}</div>
                </div>
              </div>
              <div class="project-back-foot">
                <div class="project-back-actions">
                  <button type="button" class="project-inspect-btn" data-open-project="${escapeHtml(project.id)}">
                    <span>Full Details</span>
                    ${ICONS.arrowUpRight}
                  </button>
                  <button type="button" class="flip-back-btn" data-flip-back aria-label="Flip ${escapeHtml(project.title)} card back">
                    ${ICONS.flip}
                    <span>Flip back</span>
                  </button>
                </div>
                <div class="project-ext-links">
                  ${linksHtml}
                </div>
              </div>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  function setCardFlipped(slot, flipped) {
    slot.classList.toggle('is-flipped', flipped);
    slot.classList.toggle('force-front', !flipped);
    slot.setAttribute('aria-expanded', flipped ? 'true' : 'false');
    if (flipped) {
      const tilt = slot.querySelector('.project-tilt');
      if (tilt) tilt.style.transform = '';
    }
  }

  function renderProjects(filter = 'all') {
    if (!projectsGrid) return;
    const list = filter === 'all'
      ? projects
      : projects.filter((p) => p.filterKey === filter);

    projectsGrid.innerHTML = list.map((p, idx) => renderProjectCard(p, idx)).join('');

    // Open full case-study modal without interfering with flip state
    projectsGrid.querySelectorAll('[data-open-project]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        lastFocusedTrigger = e.currentTarget;
        openProjectModal(btn.getAttribute('data-open-project'));
      });
    });

    // Explicit flip-back buttons on back face
    projectsGrid.querySelectorAll('[data-flip-back]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const slot = btn.closest('.project-slot');
        if (slot) setCardFlipped(slot, false);
      });
    });

    // Tap / click & keyboard 3D flip (never intercepts external links or buttons)
    projectsGrid.querySelectorAll('.project-slot').forEach((slot) => {
      slot.addEventListener('click', (e) => {
        if (e.target.closest('a, button')) return;
        const currentlyShowingBack = slot.classList.contains('is-flipped') ||
          (finePointer.matches && slot.matches(':hover') && !slot.classList.contains('force-front'));
        setCardFlipped(slot, !currentlyShowingBack);
      });

      slot.addEventListener('keydown', (e) => {
        if (e.target !== slot) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const next = !slot.classList.contains('is-flipped');
          setCardFlipped(slot, next);
        }
      });

      // Clear explicit unflip guard once cursor leaves card on desktop
      slot.addEventListener('pointerleave', () => {
        slot.classList.remove('force-front');
      }, { passive: true });

      // Selective subtle 3D tilt (fine-pointer desktop only, disabled when flipped/reduced-motion)
      if (finePointer.matches && !reducedMotion.matches) {
        const tiltEl = slot.querySelector('.project-tilt');
        if (tiltEl) {
          let tiltRaf = null;
          let rx = 0;
          let ry = 0;

          slot.addEventListener('pointermove', (e) => {
            if (slot.classList.contains('is-flipped')) return;
            const rect = slot.getBoundingClientRect();
            const px = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
            const py = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
            rx = py * -3.5;
            ry = px * 3.5;
            if (!tiltRaf) {
              tiltRaf = requestAnimationFrame(() => {
                if (!slot.classList.contains('is-flipped')) {
                  tiltEl.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
                }
                tiltRaf = null;
              });
            }
          }, { passive: true });

          slot.addEventListener('pointerleave', () => {
            tiltEl.style.transform = '';
          }, { passive: true });
        }
      }
    });
  }

  function openProjectModal(projectId) {
    if (!modal || !modalContent) return;
    const project = projects.find((p) => p.id === projectId);
    if (!project) return;

    const statusClass = project.statusType === 'progress' ? 'project-status--progress' : '';
    const stackHtml = project.technologies
      .map((t) => `<span>${escapeHtml(t)}</span>`)
      .join('');

    const currentIdx = projects.findIndex((p) => p.id === projectId);
    const nextProject = projects[(currentIdx + 1) % projects.length];

    const hasLinks = Boolean(project.githubUrl || project.liveUrl);

    modalContent.innerHTML = `
      <div class="modal-visual">${project.artwork}</div>
      <div class="modal-body">
        <div class="project-meta">
          <span class="project-category">${escapeHtml(project.category)} · ${escapeHtml(project.index)}</span>
          <span class="project-status ${statusClass}">${escapeHtml(project.status)}</span>
        </div>
        <h3 class="modal-title" id="modalTitle">${escapeHtml(project.title)}</h3>
        <p class="modal-desc">${escapeHtml(project.summary)} ${escapeHtml(project.details)}</p>
        <div class="modal-facts">
          <div>
            <div class="modal-fact__label">Focus</div>
            <div class="modal-fact__value">${escapeHtml(project.context)}</div>
          </div>
          <div>
            <div class="modal-fact__label">Role / Scope</div>
            <div class="modal-fact__value">${escapeHtml(project.subtitle)}</div>
          </div>
        </div>
        <div class="modal-fact__label">Technologies</div>
        <div class="project-stack">${stackHtml}</div>
        <div class="modal-links">
          ${project.liveUrl ? `<a class="btn btn--primary" href="${escapeHtml(project.liveUrl)}" target="_blank" rel="noopener noreferrer"><span>Open Live Demo</span>${ICONS.external}</a>` : ''}
          ${project.githubUrl ? `<a class="btn btn--ghost" href="${escapeHtml(project.githubUrl)}" target="_blank" rel="noopener noreferrer"><span>View Source on GitHub</span>${ICONS.github}</a>` : ''}
          ${!hasLinks && project.availabilityNote ? `<p class="modal-note">${escapeHtml(project.availabilityNote)}</p>` : ''}
        </div>
        ${nextProject && nextProject.id !== project.id ? `
          <div class="modal-next">
            <span class="modal-next__label">Next Case</span>
            <button type="button" class="modal-next__btn" data-next-project="${escapeHtml(nextProject.id)}">
              <span>${escapeHtml(nextProject.title)}</span>
              ${ICONS.arrowUpRight}
            </button>
          </div>
        ` : ''}
      </div>
    `;

    const nextBtn = modalContent.querySelector('[data-next-project]');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        const sheet = modal.querySelector('.modal-sheet');
        if (sheet) sheet.scrollTop = 0;
        openProjectModal(nextBtn.getAttribute('data-next-project'));
      });
    }

    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    if (modalClose) modalClose.focus();
  }

  function closeProjectModal() {
    if (!modal) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    if (lastFocusedTrigger && typeof lastFocusedTrigger.focus === 'function') {
      lastFocusedTrigger.focus();
    }
  }

  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      filterButtons.forEach((b) => {
        b.classList.remove('active');
        b.setAttribute('aria-pressed', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-pressed', 'true');
      renderProjects(btn.getAttribute('data-filter') || 'all');
    });
  });

  if (modalClose) modalClose.addEventListener('click', closeProjectModal);
  if (modalBackdrop) modalBackdrop.addEventListener('click', closeProjectModal);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (modal && modal.classList.contains('open')) {
        closeProjectModal();
      } else if (mobileDrawer && mobileDrawer.classList.contains('open')) {
        setDrawerOpen(false);
      } else {
        document.querySelectorAll('.project-slot.is-flipped').forEach((slot) => {
          setCardFlipped(slot, false);
        });
      }
    }
  });

  renderProjects('all');

  /* ─── 9. One-Click Email Copy ──────────────────────────────────────────── */
  const copyEmailBtn = document.getElementById('copyEmailBtn');
  if (copyEmailBtn) {
    copyEmailBtn.addEventListener('click', async () => {
      const email = copyEmailBtn.getAttribute('data-email') || 'vikramadhithan12@gmail.com';
      try {
        await navigator.clipboard.writeText(email);
      } catch (_) {
        const temp = document.createElement('textarea');
        temp.value = email;
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        try { document.execCommand('copy'); } catch (__) {}
        document.body.removeChild(temp);
      }
      const label = copyEmailBtn.querySelector('span');
      copyEmailBtn.classList.add('copied');
      if (label) label.textContent = 'Copied';
      window.setTimeout(() => {
        copyEmailBtn.classList.remove('copied');
        if (label) label.textContent = 'Copy';
      }, 2000);
    });
  }

  /* ─── 10. Static Contact Form (Validated Mailto Draft — No Broken API) ─── */
  const contactForm = document.getElementById('contactForm');
  const formFeedback = document.getElementById('formFeedback');

  if (contactForm) {
    const nameInput = document.getElementById('contactName');
    const emailInput = document.getElementById('contactEmail');
    const subjectInput = document.getElementById('contactSubject');
    const messageInput = document.getElementById('contactMessage');

    function setError(input, errorId, msg) {
      const el = document.getElementById(errorId);
      if (input) input.classList.toggle('error', Boolean(msg));
      if (el) el.textContent = msg || '';
      return !msg;
    }

    [nameInput, emailInput, messageInput].forEach((input) => {
      if (!input) return;
      input.addEventListener('input', () => {
        input.classList.remove('error');
        const err = document.getElementById(input.id.replace('contact', '').toLowerCase() + 'Error');
        if (err) err.textContent = '';
      });
    });

    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (formFeedback) formFeedback.classList.remove('is-visible');

      const nameVal = (nameInput?.value || '').trim();
      const emailVal = (emailInput?.value || '').trim();
      const subjectVal = (subjectInput?.value || '').trim() || 'Portfolio Inquiry';
      const messageVal = (messageInput?.value || '').trim();

      const okName = setError(
        nameInput,
        'nameError',
        nameVal.length >= 2 ? '' : 'Please enter your name.'
      );
      const okEmail = setError(
        emailInput,
        'emailError',
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal) ? '' : 'Please enter a valid email address.'
      );
      const okMsg = setError(
        messageInput,
        'messageError',
        messageVal.length >= 10 ? '' : 'Please share a short message (at least 10 characters).'
      );

      if (!okName || !okEmail || !okMsg) return;

      const bodyText = `Hi Vikram,\n\n${messageVal}\n\n— ${nameVal} (${emailVal})`;
      const mailtoUrl =
        `mailto:vikramadhithan12@gmail.com?subject=${encodeURIComponent(subjectVal)}&body=${encodeURIComponent(bodyText)}`;

      window.location.href = mailtoUrl;

      if (formFeedback) {
        formFeedback.textContent =
          'Your email app is opening with a pre-filled draft. You can also write directly to vikramadhithan12@gmail.com.';
        formFeedback.classList.add('is-visible');
      }
      contactForm.reset();
    });
  }

  /* ─── 11. Footer Year ──────────────────────────────────────────────────── */
  const yearEl = document.getElementById('footerYear');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
})();
