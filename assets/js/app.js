/**
 * Björgunarsveitin Brák - Reactive Application Logic (app.js)
 * Styður ÍSL/ENS tungumálaval og rennandi myndashow á forsíðu
 */

(function () {
  'use strict';

  const state = {
    lang: 'is', // Sjálfgefið á íslensku
    currentRoute: 'forsida',
    newsFilter: 'all',
    newsSearch: '',
    gallerySearch: '',
    activeGalleryFolderId: null,
    activeGlanniFolderId: null,
    slideIndex: 0,
    slideTimer: null,
    lightboxList: [],
    lightboxIndex: 0,
    instagramPosts: []
  };

  const elements = {
    navLinks: document.querySelectorAll('.nav-link'),
    pageViews: document.querySelectorAll('.page-view'),
    mobileToggle: document.getElementById('mobileToggle'),
    mainNav: document.getElementById('mainNav'),
    langButtons: document.querySelectorAll('.lang-btn'),
    slideshowShell: document.getElementById('homeSlideshow'),
    slideshowTrack: document.getElementById('slideshowTrack'),
    slideshowDots: document.getElementById('slideshowDots'),
    slidePrevBtn: document.getElementById('slidePrevBtn'),
    slideNextBtn: document.getElementById('slideNextBtn'),
    homeNewsGrid: document.getElementById('homeNewsGrid'),
    newsContainer: document.getElementById('newsGrid'),
    newsSearchInput: document.getElementById('newsSearchInput'),
    newsFilterButtons: document.querySelectorAll('#page-frettir .filter-btn'),
    sagaStoryContainer: document.getElementById('sagaStoryContainer'),
    sagaTimelineContainer: document.getElementById('sagaTimelineContainer'),
    sagaSubtitleMotto: document.getElementById('sagaSubtitleMotto'),
    footerMotto: document.getElementById('footerMotto'),
    glanniActivitiesGrid: document.getElementById('glanniActivitiesGrid'),
    glanniGalleryContainer: document.getElementById('glanniGalleryContainer'),
    aidStepsGrid: document.getElementById('aidStepsGrid'),
    lifsmorkGrid: document.getElementById('lifsmorkGrid'),
    vaseGrid: document.getElementById('vaseGrid'),
    fundirContainer: document.getElementById('fundirList'),
    galleryContent: document.getElementById('galleryContent'),
    tenglarContainer: document.getElementById('tenglarGrid'),
    generalModalBackdrop: document.getElementById('generalModalBackdrop'),
    generalModalTitle: document.getElementById('generalModalTitle'),
    generalModalBody: document.getElementById('generalModalBody'),
    generalModalCloseBtn: document.getElementById('generalModalCloseBtn'),
    lightboxBackdrop: document.getElementById('lightboxBackdrop'),
    lightboxImg: document.getElementById('lightboxImg'),
    lightboxCounter: document.getElementById('lightboxCounter'),
    lightboxCloseBtn: document.getElementById('lightboxCloseBtn'),
    lightboxPrevBtn: document.getElementById('lightboxPrevBtn'),
    lightboxNextBtn: document.getElementById('lightboxNextBtn')
  };

  function encodeSrc(path) {
    return path ? encodeURI(path) : '';
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatIsoDate(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}.${mm}.${yyyy}`;
  }

  function formatIsoTime(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mi}`;
  }

  function getBeholdPostImage(post, preferLarge) {
    if (!post) return '';
    if (post.sizes) {
      if (preferLarge && post.sizes.large && post.sizes.large.mediaUrl) return post.sizes.large.mediaUrl;
      if (post.sizes.medium && post.sizes.medium.mediaUrl) return post.sizes.medium.mediaUrl;
      if (post.sizes.large && post.sizes.large.mediaUrl) return post.sizes.large.mediaUrl;
      if (post.sizes.small && post.sizes.small.mediaUrl) return post.sizes.small.mediaUrl;
    }
    return post.thumbnailUrl || post.mediaUrl || '';
  }

  function mapBeholdPostToNews(post) {
    const rawCaption = (post.prunedCaption || post.caption || '').trim();
    const lines = rawCaption ? rawCaption.split(/\r?\n/).map(l => l.trim()).filter(Boolean) : [];
    const firstLine = lines[0] || '';
    const shortTitle = firstLine.length > 78 ? firstLine.slice(0, 75).trim() + '…' : firstLine;
    const summaryText = rawCaption.length > 155 ? rawCaption.slice(0, 152).trim() + '…' : rawCaption;
    const contentHtml = rawCaption
      ? rawCaption.split(/\r?\n\s*\r?\n/).map(p => `<p>${escapeHtml(p).replace(/\r?\n/g, '<br>')}</p>`).join('')
      : '';

    const childImages = Array.isArray(post.children)
      ? post.children.map(c => getBeholdPostImage(c, true)).filter(Boolean)
      : [];

    return {
      id: `ig-${post.id}`,
      isInstagram: true,
      permalink: post.permalink || 'https://www.instagram.com/brak.bjorgunarsveit/',
      mediaType: post.mediaType || 'IMAGE',
      date: formatIsoDate(post.timestamp),
      time: formatIsoTime(post.timestamp),
      category: 'Instagram',
      categoryEn: 'Instagram',
      title: shortTitle,
      titleEn: shortTitle,
      image: getBeholdPostImage(post, false),
      largeImage: getBeholdPostImage(post, true),
      childImages,
      isPoster: true,
      summary: summaryText,
      summaryEn: summaryText,
      content: contentHtml,
      contentEn: contentHtml,
      author: '@brak.bjorgunarsveit',
      authorEn: '@brak.bjorgunarsveit'
    };
  }

  function getCombinedNews() {
    const staticNews = (window.BRAK_DATA && window.BRAK_DATA.frettir) || [];
    if (state.instagramPosts.length === 0) {
      return staticNews;
    }
    // Fela handvirku flugeldasölufærsluna þegar hún kemur þegar sjálfkrafa af Instagram
    const hasFlugeldasalaInIg = state.instagramPosts.some(p => p.permalink && p.permalink.includes('DhfJiBjRLHO'));
    const filteredStatic = hasFlugeldasalaInIg
      ? staticNews.filter(item => item.id !== '20261228')
      : staticNews;
    return [...state.instagramPosts, ...filteredStatic];
  }

  async function loadInstagramFeed() {
    const url = window.BRAK_DATA && window.BRAK_DATA.info && window.BRAK_DATA.info.instagramFeedUrl;
    if (!url) return;
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) return;
      const data = await res.json();
      const posts = Array.isArray(data) ? data : (Array.isArray(data.posts) ? data.posts : []);
      if (posts.length > 0) {
        state.instagramPosts = posts.map(mapBeholdPostToNews);
        renderHomeNews();
        renderNews();
      }
    } catch (_) {
      // Ef ekki næst samband við Behold birtast sjálfgefnar fréttir áfram án villu
    }
  }

  function t(key) {
    const dict = window.BRAK_DATA && window.BRAK_DATA.i18n;
    if (!dict) return key;
    return (dict[state.lang] && dict[state.lang][key]) || (dict.is && dict.is[key]) || key;
  }

  function init() {
    // Athuga hvort notandi hafi valið tungumál áður (sjálfgefið ÍSL)
    try {
      const savedLang = localStorage.getItem('brak_lang');
      if (savedLang === 'en' || savedLang === 'is') {
        state.lang = savedLang;
      }
    } catch (_) { /* ignore storage errors */ }

    setupLanguageSwitcher();
    setupRouting();
    setupMobileMenu();
    setupSlideshowControls();
    setupModals();

    applyLanguage(state.lang);
    loadInstagramFeed();

    const initialHash = window.location.hash.replace('#', '') || 'forsida';
    navigateTo(initialHash, false);
  }

  /**
   * Tungumálaval (ÍSL / ENS)
   */
  function setupLanguageSwitcher() {
    elements.langButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const nextLang = btn.getAttribute('data-lang');
        if (nextLang && nextLang !== state.lang) {
          applyLanguage(nextLang);
        }
      });
    });
  }

  function applyLanguage(lang) {
    state.lang = lang === 'en' ? 'en' : 'is';
    try {
      localStorage.setItem('brak_lang', state.lang);
    } catch (_) { /* ignore */ }

    document.documentElement.lang = state.lang;
    document.title = t('pageTitle');

    elements.langButtons.forEach(btn => {
      const isActive = btn.getAttribute('data-lang') === state.lang;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });

    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      el.textContent = t(key);
    });

    document.querySelectorAll('[data-i18n-html]').forEach(el => {
      const key = el.getAttribute('data-i18n-html');
      el.innerHTML = t(key);
    });

    if (elements.newsSearchInput) {
      elements.newsSearchInput.placeholder = t('newsSearchPlaceholder');
    }

    const motto = state.lang === 'en' ? window.BRAK_DATA.info.mottoEn : window.BRAK_DATA.info.motto;
    if (elements.sagaSubtitleMotto) elements.sagaSubtitleMotto.textContent = motto;
    if (elements.footerMotto) elements.footerMotto.textContent = motto;

    if (elements.slidePrevBtn) elements.slidePrevBtn.setAttribute('aria-label', t('slidePrev'));
    if (elements.slideNextBtn) elements.slideNextBtn.setAttribute('aria-label', t('slideNext'));
    if (elements.lightboxPrevBtn) elements.lightboxPrevBtn.setAttribute('aria-label', t('slidePrev'));
    if (elements.lightboxNextBtn) elements.lightboxNextBtn.setAttribute('aria-label', t('slideNext'));
    if (elements.lightboxCloseBtn) elements.lightboxCloseBtn.setAttribute('aria-label', t('lightboxClose'));

    renderSlideshow();
    renderHomeNews();
    renderNews();
    renderSaga();
    renderGlanniActivities();
    renderGlanniGallery();
    renderSkyndihjalp();
    renderFundir();
    renderGallery();
    renderTenglar();
  }

  /**
   * Leiðakerfi (Client-Side Router)
   */
  function setupRouting() {
    window.addEventListener('hashchange', () => {
      const route = window.location.hash.replace('#', '') || 'forsida';
      navigateTo(route, false);
    });

    const felagidDropdown = document.getElementById('felagidDropdown');
    const felagidDropdownBtn = document.getElementById('felagidDropdownBtn');
    if (felagidDropdown && felagidDropdownBtn) {
      felagidDropdownBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const isOpen = felagidDropdown.classList.toggle('open');
        felagidDropdownBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      });

      document.addEventListener('click', (e) => {
        if (!felagidDropdown.contains(e.target)) {
          felagidDropdown.classList.remove('open');
          felagidDropdownBtn.setAttribute('aria-expanded', 'false');
        }
      });
    }

    document.addEventListener('click', (e) => {
      const openNewsTrigger = e.target.closest('[data-open-news]');
      if (openNewsTrigger) {
        e.preventDefault();
        openNewsModal(openNewsTrigger.getAttribute('data-open-news'));
        return;
      }

      const link = e.target.closest('[data-route]');
      if (link) {
        e.preventDefault();
        const route = link.getAttribute('data-route');
        window.location.hash = route;
        navigateTo(route, true);
        if (elements.mainNav && elements.mainNav.classList.contains('open')) {
          elements.mainNav.classList.remove('open');
          if (elements.mobileToggle) elements.mobileToggle.setAttribute('aria-expanded', 'false');
        }
        if (felagidDropdown) {
          felagidDropdown.classList.remove('open');
          if (felagidDropdownBtn) felagidDropdownBtn.setAttribute('aria-expanded', 'false');
        }
      }
    });
  }

  function navigateTo(route, updateHistory = true) {
    const validRoutes = ['forsida', 'felagid', 'glanni', 'frettir', 'fraedsla', 'myndir', 'fundir', 'tenglar'];
    const targetRoute = validRoutes.includes(route) ? route : 'forsida';
    state.currentRoute = targetRoute;

    if (updateHistory && window.location.hash !== `#${targetRoute}`) {
      window.location.hash = targetRoute;
    }

    elements.pageViews.forEach(view => {
      view.classList.toggle('active', view.id === `page-${targetRoute}`);
    });

    elements.navLinks.forEach(link => {
      link.classList.toggle('active', link.getAttribute('data-route') === targetRoute);
    });

    // Félagið inniheldur nú Saga, Skyndihjálp, Fréttir og Fundir
    const felagidRoutes = ['felagid', 'fraedsla', 'frettir', 'fundir'];
    const felagidDropdownBtn = document.getElementById('felagidDropdownBtn');
    if (felagidDropdownBtn) {
      felagidDropdownBtn.classList.toggle('active', felagidRoutes.includes(targetRoute));
    }

    document.querySelectorAll('.dropdown-item').forEach(item => {
      item.classList.toggle('active', item.getAttribute('data-route') === targetRoute);
    });

    if (targetRoute === 'myndir') {
      state.activeGalleryFolderId = null;
      renderGallery();
    }
    if (targetRoute === 'glanni') {
      state.activeGlanniFolderId = null;
      renderGlanniGallery();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function setupMobileMenu() {
    if (!elements.mobileToggle || !elements.mainNav) return;
    elements.mobileToggle.addEventListener('click', () => {
      const isOpen = elements.mainNav.classList.toggle('open');
      elements.mobileToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });
  }

  /**
   * Myndashow á Forsíðu (Single-Image Slideshow – án nafna og útskýringa á myndum)
   */
  function getHomepageSlides() {
    if (!window.BRAK_DATA) return [];
    return window.BRAK_DATA.homepageSlides || [];
  }

  function renderSlideshow() {
    if (!elements.slideshowTrack || !window.BRAK_DATA) return;
    const slides = getHomepageSlides();

    elements.slideshowTrack.innerHTML = slides.map((src, idx) => `
      <div class="slideshow-slide" data-slide-idx="${idx}">
        <img src="${encodeSrc(src)}" alt="${t('brandFullName')}" loading="${idx === 0 ? 'eager' : 'lazy'}" />
      </div>
    `).join('');

    elements.slideshowTrack.querySelectorAll('.slideshow-slide').forEach(slide => {
      slide.addEventListener('click', () => {
        const idx = parseInt(slide.getAttribute('data-slide-idx'), 10);
        openLightbox(slides, idx);
      });
    });

    buildSlideshowDots();
    updateSlideshowPosition();
  }

  function buildSlideshowDots() {
    if (!elements.slideshowDots) return;
    const total = getHomepageSlides().length;
    if (state.slideIndex >= total) state.slideIndex = 0;

    let dotsHtml = '';
    for (let i = 0; i < total; i++) {
      dotsHtml += `<button type="button" class="slideshow-dot ${i === state.slideIndex ? 'active' : ''}" data-dot-idx="${i}" aria-label="Slide ${i + 1}"></button>`;
    }
    elements.slideshowDots.innerHTML = dotsHtml;

    elements.slideshowDots.querySelectorAll('.slideshow-dot').forEach(dot => {
      dot.addEventListener('click', () => {
        state.slideIndex = parseInt(dot.getAttribute('data-dot-idx'), 10);
        updateSlideshowPosition();
        restartSlideTimer();
      });
    });
  }

  function updateSlideshowPosition() {
    if (!elements.slideshowTrack) return;
    const total = getHomepageSlides().length;
    if (total === 0) return;
    if (state.slideIndex >= total) state.slideIndex = 0;
    if (state.slideIndex < 0) state.slideIndex = total - 1;

    elements.slideshowTrack.style.transform = `translateX(-${state.slideIndex * 100}%)`;

    if (elements.slideshowDots) {
      elements.slideshowDots.querySelectorAll('.slideshow-dot').forEach((dot, idx) => {
        dot.classList.toggle('active', idx === state.slideIndex);
      });
    }
  }

  function startSlideTimer() {
    stopSlideTimer();
    const total = getHomepageSlides().length;
    if (total <= 1) return;
    state.slideTimer = setInterval(() => {
      state.slideIndex = (state.slideIndex + 1) % total;
      updateSlideshowPosition();
    }, 5000);
  }

  function stopSlideTimer() {
    if (state.slideTimer) {
      clearInterval(state.slideTimer);
      state.slideTimer = null;
    }
  }

  function restartSlideTimer() {
    startSlideTimer();
  }

  function setupSlideshowControls() {
    if (elements.slidePrevBtn) {
      elements.slidePrevBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const total = getHomepageSlides().length;
        if (!total) return;
        state.slideIndex = (state.slideIndex - 1 + total) % total;
        updateSlideshowPosition();
        restartSlideTimer();
      });
    }

    if (elements.slideNextBtn) {
      elements.slideNextBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const total = getHomepageSlides().length;
        if (!total) return;
        state.slideIndex = (state.slideIndex + 1) % total;
        updateSlideshowPosition();
        restartSlideTimer();
      });
    }

    if (elements.slideshowShell) {
      elements.slideshowShell.addEventListener('mouseenter', stopSlideTimer);
      elements.slideshowShell.addEventListener('mouseleave', startSlideTimer);

      // Snertistuðningur í farsíma (swipe)
      let touchStartX = 0;
      elements.slideshowShell.addEventListener('touchstart', (e) => {
        touchStartX = e.changedTouches[0].clientX;
        stopSlideTimer();
      }, { passive: true });

      elements.slideshowShell.addEventListener('touchend', (e) => {
        const diff = touchStartX - e.changedTouches[0].clientX;
        const total = getHomepageSlides().length;
        if (total && Math.abs(diff) > 40) {
          if (diff > 0) {
            state.slideIndex = (state.slideIndex + 1) % total;
          } else {
            state.slideIndex = (state.slideIndex - 1 + total) % total;
          }
          updateSlideshowPosition();
        }
        startSlideTimer();
      }, { passive: true });
    }

    startSlideTimer();
  }

  /**
   * Nýjustu fréttir á forsíðu (sjálfkrafa frá Instagram + fréttir Brákar)
   */
  function renderNewsCardHtml(item, isEn, triggerAttr) {
    const rawTitle = isEn ? item.titleEn : item.title;
    const title = rawTitle || (item.isInstagram ? t('igDefaultTitle') : '');
    const summary = isEn ? item.summaryEn : item.summary;
    const category = isEn ? item.categoryEn : item.category;
    const author = isEn ? item.authorEn : item.author;
    const badge = item.mediaType === 'CAROUSEL_ALBUM' && item.childImages && item.childImages.length > 1
      ? `<span class="news-media-badge">📷 ${item.childImages.length}</span>`
      : (item.mediaType === 'VIDEO' ? `<span class="news-media-badge">▶</span>` : '');

    return `
      <div class="news-card">
        ${item.image ? `
          <div class="news-img-box ${item.isPoster ? 'is-poster' : ''}">
            <img class="news-img" src="${item.image}" alt="${escapeHtml(title)}" loading="lazy" />
            ${badge}
          </div>
        ` : `
          <div class="news-img-box" style="background: linear-gradient(135deg, var(--color-navy) 0%, var(--color-navy-muted) 100%); display:flex; align-items:center; justify-content:center; color:#ffffff; font-weight:800; font-size:1.1rem; padding:0 1rem; text-align:center;">
            <span>${t('brandFullName')}</span>
          </div>
        `}
        <div class="news-body">
          <div class="news-meta">
            <span class="news-cat-tag">${escapeHtml(category)}</span>
            <span>📅 ${escapeHtml(item.date)}</span>
          </div>
          <h3 class="news-title">${escapeHtml(title)}</h3>
          ${summary ? `<p class="news-summary">${escapeHtml(summary)}</p>` : '<div style="flex:1;"></div>'}
          <div class="news-footer">
            <span class="news-author">${author ? (item.isInstagram ? escapeHtml(author) : `${t('authorPrefix')} ${escapeHtml(author)}`) : ''}</span>
            <button class="news-read-btn" ${triggerAttr}="${escapeHtml(item.id)}">
              ${item.isInstagram && !summary ? t('igOpenPost') : t('readMore')}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function renderHomeNews() {
    if (!elements.homeNewsGrid || !window.BRAK_DATA) return;
    const isEn = state.lang === 'en';
    const allNews = getCombinedNews();
    const featured = allNews.slice(0, 3);

    elements.homeNewsGrid.innerHTML = featured
      .map(item => renderNewsCardHtml(item, isEn, 'data-open-news'))
      .join('');
  }

  /**
   * Fréttir & Leit
   */
  function renderNews() {
    if (!elements.newsContainer || !window.BRAK_DATA) return;
    const frettir = getCombinedNews();
    const isEn = state.lang === 'en';

    const filtered = frettir.filter(item => {
      const matchesCategory = state.newsFilter === 'all' || item.category.toLowerCase() === state.newsFilter.toLowerCase();
      const searchLower = state.newsSearch.toLowerCase();
      const title = (isEn ? item.titleEn : item.title || '').toLowerCase();
      const summary = (isEn ? item.summaryEn : item.summary || '').toLowerCase();
      const author = ((isEn ? item.authorEn : item.author) || '').toLowerCase();
      const matchesSearch = !state.newsSearch || title.includes(searchLower) || summary.includes(searchLower) || author.includes(searchLower);
      return matchesCategory && matchesSearch;
    });

    if (filtered.length === 0) {
      elements.newsContainer.innerHTML = `
        <div style="grid-column: 1 / -1; text-align:center; padding:3rem 1rem; color:var(--text-muted);">
          <p style="font-size:1.1rem; font-weight:600;">${t('newsEmpty')}</p>
          <button class="btn btn-primary" style="margin-top:1rem;" id="resetNewsFilterBtn">${t('newsReset')}</button>
        </div>
      `;
      const resetBtn = document.getElementById('resetNewsFilterBtn');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          state.newsFilter = 'all';
          state.newsSearch = '';
          if (elements.newsSearchInput) elements.newsSearchInput.value = '';
          elements.newsFilterButtons.forEach(b => b.classList.toggle('active', b.getAttribute('data-filter') === 'all'));
          renderNews();
        });
      }
      return;
    }

    elements.newsContainer.innerHTML = filtered
      .map(item => renderNewsCardHtml(item, isEn, 'data-news-id'))
      .join('');

    elements.newsContainer.querySelectorAll('.news-read-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        openNewsModal(btn.getAttribute('data-news-id'));
      });
    });

    if (elements.newsSearchInput) {
      elements.newsSearchInput.oninput = (e) => {
        state.newsSearch = e.target.value.trim();
        renderNews();
      };
    }

    elements.newsFilterButtons.forEach(btn => {
      btn.onclick = () => {
        elements.newsFilterButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.newsFilter = btn.getAttribute('data-filter');
        renderNews();
      };
    });
  }

  function openNewsModal(id) {
    const news = getCombinedNews().find(f => f.id === id);
    if (!news) return;
    const isEn = state.lang === 'en';
    const rawTitle = isEn ? news.titleEn : news.title;
    const title = rawTitle || (news.isInstagram ? t('igDefaultTitle') : '');
    const modalImg = news.largeImage || news.image;

    let mediaHtml = '';
    if (news.isInstagram && news.childImages && news.childImages.length > 1) {
      mediaHtml = `
        <div class="news-modal-gallery">
          ${news.childImages.map(src => `<img src="${src}" alt="${escapeHtml(title)}" loading="lazy" />`).join('')}
        </div>
      `;
    } else if (modalImg) {
      mediaHtml = `<img src="${modalImg}" alt="${escapeHtml(title)}" style="max-height:${news.isPoster ? '520px' : '320px'}; width:100%; object-fit:contain; border-radius:var(--radius-md); margin-bottom:1.25rem; background-color:#0f172a;" />`;
    }

    elements.generalModalTitle.textContent = title;
    elements.generalModalBody.innerHTML = `
      <div style="font-size:0.8125rem; color:var(--text-muted); margin-bottom:1rem; display:flex; gap:1rem; flex-wrap:wrap;">
        <span>📅 ${escapeHtml(news.date)} ${news.time ? (isEn ? `at ${escapeHtml(news.time)}` : `kl. ${escapeHtml(news.time)}`) : ''}</span>
        <span>🏷️ ${escapeHtml(isEn ? news.categoryEn : news.category)}</span>
        ${news.author ? `<span>✍️ ${escapeHtml(isEn ? news.authorEn : news.author)}</span>` : ''}
      </div>
      ${mediaHtml}
      <div style="font-size:1rem; line-height:1.7; color:var(--text-main);" class="news-modal-text">
        ${isEn ? news.contentEn : news.content}
      </div>
      ${news.permalink ? `
        <div style="margin-top:1.25rem;">
          <a href="${escapeHtml(news.permalink)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
            ${t('igViewPost')}
          </a>
        </div>
      ` : ''}
    `;
    elements.generalModalBackdrop.classList.add('open');
  }

  /**
   * Saga og Tímalína
   */
  function renderSaga() {
    if (!window.BRAK_DATA) return;
    const lang = state.lang;
    const paragraphs = window.BRAK_DATA.saga.paragraphs[lang];
    const milestones = window.BRAK_DATA.saga.milestones[lang];
    const motto = lang === 'en' ? window.BRAK_DATA.info.mottoEn : window.BRAK_DATA.info.motto;

    if (elements.sagaStoryContainer) {
      elements.sagaStoryContainer.innerHTML =
        paragraphs.map(p => `<p class="saga-text-p">${p}</p>`).join('') +
        `<div class="saga-quote-box" style="text-align:center;">${motto}</div>`;
    }

    if (elements.sagaTimelineContainer) {
      elements.sagaTimelineContainer.innerHTML = milestones.map(m => `
        <div class="timeline-item">
          <div class="timeline-dot"></div>
          <div class="timeline-year">${m.year}</div>
          <div class="timeline-title">${m.title}</div>
          <p class="timeline-text">${m.text}</p>
        </div>
      `).join('');
    }
  }

  /**
   * Unglingadeildin Glanni – Starfsemiskort & Myndir
   */
  function renderGlanniActivities() {
    if (!elements.glanniActivitiesGrid || !window.BRAK_DATA) return;
    const items = window.BRAK_DATA.glanni.activities[state.lang];
    elements.glanniActivitiesGrid.innerHTML = items.map(act => `
      <div class="glanni-activity-card">
        <div class="glanni-activity-icon">${act.icon}</div>
        <h5 class="glanni-activity-title">${act.title}</h5>
        <p class="glanni-activity-desc">${act.desc}</p>
      </div>
    `).join('');
  }

  function formatPhotoCount(count) {
    const unit = count === 1 ? t('galleryPhotoCountSingular') : t('galleryPhotoCountPlural');
    return `${count} ${unit}`;
  }

  function buildFolderCardHtml(folder, isEn) {
    const title = isEn ? folder.nameEn : folder.name;
    return `
      <button type="button" class="folder-card" data-folder-id="${folder.id}">
        <div class="folder-cover">
          <img src="${encodeSrc(folder.cover)}" alt="${title}" loading="lazy" />
          <span class="folder-count-badge">📁 ${formatPhotoCount(folder.photos.length)}</span>
        </div>
        <div class="folder-card-body">
          <span class="folder-card-title">${title}</span>
          <span class="folder-card-arrow">→</span>
        </div>
      </button>
    `;
  }

  function renderOpenedFolder(container, folder, onBack) {
    const isEn = state.lang === 'en';
    const folderTitle = isEn ? folder.nameEn : folder.name;

    container.innerHTML = `
      <div class="folder-open-bar">
        <button type="button" class="btn btn-secondary" style="color:var(--color-navy); border-color:var(--border-color);" data-folder-back>
          ${t('galleryBackToFolders')}
        </button>
        <div class="folder-open-info">
          <span class="folder-open-title">📁 ${folderTitle}</span>
          <span class="folder-open-count">${formatPhotoCount(folder.photos.length)}</span>
        </div>
      </div>
      <div class="gallery-grid">
        ${folder.photos.map((src, idx) => `
          <div class="gallery-item" data-photo-idx="${idx}">
            <img src="${encodeSrc(src)}" alt="${folderTitle}" loading="lazy" />
          </div>
        `).join('')}
      </div>
    `;

    const backBtn = container.querySelector('[data-folder-back]');
    if (backBtn) {
      backBtn.addEventListener('click', onBack);
    }

    container.querySelectorAll('.gallery-item').forEach(item => {
      item.addEventListener('click', () => {
        const idx = parseInt(item.getAttribute('data-photo-idx'), 10);
        openLightbox(folder.photos, idx);
      });
    });
  }

  function renderGlanniGallery() {
    if (!elements.glanniGalleryContainer || !window.BRAK_DATA || !window.BRAK_DATA.photoFolders) return;
    const isEn = state.lang === 'en';
    const folders = window.BRAK_DATA.photoFolders.glanni;

    if (state.activeGlanniFolderId) {
      const folder = folders.find(f => f.id === state.activeGlanniFolderId);
      if (folder) {
        renderOpenedFolder(elements.glanniGalleryContainer, folder, () => {
          state.activeGlanniFolderId = null;
          renderGlanniGallery();
        });
        return;
      }
      state.activeGlanniFolderId = null;
    }

    elements.glanniGalleryContainer.innerHTML = `
      <div class="folder-grid">
        ${folders.map(folder => buildFolderCardHtml(folder, isEn)).join('')}
      </div>
    `;

    elements.glanniGalleryContainer.querySelectorAll('.folder-card').forEach(card => {
      card.addEventListener('click', () => {
        state.activeGlanniFolderId = card.getAttribute('data-folder-id');
        renderGlanniGallery();
      });
    });
  }

  /**
   * Skyndihjálp
   */
  function renderSkyndihjalp() {
    if (!window.BRAK_DATA) return;
    const lang = state.lang;
    const data = window.BRAK_DATA.skyndihjalp;

    if (elements.aidStepsGrid) {
      elements.aidStepsGrid.innerHTML = data.adkoma[lang].map(s => `
        <div class="aid-step-card">
          <div class="aid-step-num">${s.step}</div>
          <h4 class="aid-step-title">${s.title}</h4>
          <p class="aid-step-text">${s.text}</p>
        </div>
      `).join('');
    }

    if (elements.lifsmorkGrid) {
      elements.lifsmorkGrid.innerHTML = data.lifsmork[lang].map(v => `
        <div class="lifsmork-card">
          <div class="lifsmork-code" ${v.dark ? 'style="background-color:var(--color-navy);"' : ''}>${v.code}</div>
          <div class="lifsmork-info">
            <h4>${v.name}</h4>
            <div class="lifsmork-norm">${v.norm}</div>
            <p class="lifsmork-detail">${v.detail}</p>
          </div>
        </div>
      `).join('');
    }

    if (elements.vaseGrid) {
      elements.vaseGrid.innerHTML = data.vaseScale[lang].map(v => `
        <div class="vase-item">
          <div class="vase-letter" ${v.danger ? 'style="color:#ef4444;"' : ''}>${v.letter}</div>
          <div class="vase-name">${v.label}</div>
          <p class="vase-desc">${v.desc}</p>
        </div>
      `).join('');
    }
  }

  /**
   * Fundir
   */
  function renderFundir() {
    if (!elements.fundirContainer || !window.BRAK_DATA) return;
    const isEn = state.lang === 'en';
    const { fundir } = window.BRAK_DATA;

    elements.fundirContainer.innerHTML = fundir.map(item => `
      <div class="news-card" style="margin-bottom:1.5rem;">
        <div class="news-body">
          <div class="news-meta">
            <span class="news-cat-tag">${t('fundirTag')}</span>
            <span>📅 ${isEn ? item.dateEn : item.date}</span>
          </div>
          <h3 class="news-title">${isEn ? item.titleEn : item.title}</h3>
          <p class="news-summary" style="margin-bottom:1rem;">${isEn ? item.summaryEn : item.summary}</p>
          <div style="background-color:var(--bg-alt); padding:1rem; border-radius:var(--radius-md); font-size:0.875rem;">
            <strong style="color:var(--color-navy); display:block; margin-bottom:0.35rem;">${t('fundirPointsHeading')}</strong>
            <ul style="list-style:disc; margin-left:1.25rem; display:flex; flex-direction:column; gap:0.25rem; color:var(--text-muted);">
              ${(isEn ? item.pointsEn : item.points).map(p => `<li>${p}</li>`).join('')}
            </ul>
          </div>
        </div>
      </div>
    `).join('');
  }

  /**
   * Myndasafn (Möppur) & Myndaskoðari (Lightbox án nafna/útskýringa)
   */
  function openLightbox(list, idx) {
    if (!list || !list.length || !elements.lightboxBackdrop) return;
    state.lightboxList = list;
    state.lightboxIndex = ((idx % list.length) + list.length) % list.length;
    updateLightboxView();
    elements.lightboxBackdrop.classList.add('open');
  }

  function updateLightboxView() {
    const list = state.lightboxList;
    if (!list || !list.length) return;
    const item = list[state.lightboxIndex];
    const src = typeof item === 'string' ? item : item.src;

    elements.lightboxImg.src = encodeSrc(src);
    elements.lightboxImg.alt = t('brandFullName');
    if (elements.lightboxCounter) {
      elements.lightboxCounter.textContent = `${state.lightboxIndex + 1} / ${list.length}`;
    }
  }

  function stepLightbox(delta) {
    const list = state.lightboxList;
    if (!list || list.length <= 1) return;
    state.lightboxIndex = (state.lightboxIndex + delta + list.length) % list.length;
    updateLightboxView();
  }

  function getGalleryFoldersSplit() {
    const brakFolders = (window.BRAK_DATA && window.BRAK_DATA.photoFolders && window.BRAK_DATA.photoFolders.brak) || [];
    const glanniSubFolders = (window.BRAK_DATA && window.BRAK_DATA.photoFolders && window.BRAK_DATA.photoFolders.glanni) || [];
    const allGlanniPhotos = glanniSubFolders.reduce((acc, f) => acc.concat(f.photos), []);

    // Allar myndir Unglingadeildarinnar Glanna í EINNI möppu undir Myndasafn
    const combinedGlanniFolder = allGlanniPhotos.length > 0 ? [{
      id: 'myndasafn-glanni-all',
      name: 'Unglingadeildin Glanni',
      nameEn: 'Youth Unit Glanni',
      cover: allGlanniPhotos[0],
      photos: allGlanniPhotos
    }] : [];

    const recentFolders = [...brakFolders, ...combinedGlanniFolder];
    const archiveFolders = Array.isArray(window.BRAK_ARCHIVE_FOLDERS) ? window.BRAK_ARCHIVE_FOLDERS : [];
    return { recentFolders, archiveFolders };
  }

  function renderGallery() {
    if (!elements.galleryContent || !window.BRAK_DATA || !window.BRAK_DATA.photoFolders) return;
    const isEn = state.lang === 'en';
    const { recentFolders, archiveFolders } = getGalleryFoldersSplit();
    const allFolders = [...recentFolders, ...archiveFolders];

    if (state.activeGalleryFolderId) {
      const folder = allFolders.find(f => f.id === state.activeGalleryFolderId);
      if (folder) {
        renderOpenedFolder(elements.galleryContent, folder, () => {
          state.activeGalleryFolderId = null;
          renderGallery();
        });
        return;
      }
      state.activeGalleryFolderId = null;
    }

    let html = '';
    if (recentFolders.length > 0) {
      html += `
        <div class="folder-group">
          <h3 class="folder-group-heading">
            <span>${t('galleryBrakHeading')}</span>
            <span class="folder-open-count">${recentFolders.length}</span>
          </h3>
          <div class="folder-grid">
            ${recentFolders.map(folder => buildFolderCardHtml(folder, isEn)).join('')}
          </div>
        </div>
      `;
    }
    if (archiveFolders.length > 0) {
      html += `
        <div class="folder-group">
          <h3 class="folder-group-heading">
            <span>${t('galleryArchiveHeading')}</span>
            <span class="folder-open-count">${archiveFolders.length}</span>
          </h3>
          <div class="folder-grid">
            ${archiveFolders.map(folder => buildFolderCardHtml(folder, isEn)).join('')}
          </div>
        </div>
      `;
    }

    elements.galleryContent.innerHTML = html;
    bindGalleryFolderClicks(elements.galleryContent);
  }

  function bindGalleryFolderClicks(container) {
    if (!container) return;
    container.querySelectorAll('.folder-card').forEach(card => {
      card.addEventListener('click', () => {
        state.activeGalleryFolderId = card.getAttribute('data-folder-id');
        renderGallery();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  /**
   * Gagnlegir Tenglar (allir saman án undirflokka)
   */
  function renderTenglar() {
    if (!elements.tenglarContainer || !window.BRAK_DATA) return;
    const isEn = state.lang === 'en';
    const { tenglar } = window.BRAK_DATA;

    elements.tenglarContainer.innerHTML = tenglar.map(item => `
      <a href="${item.url}" target="_blank" rel="noopener noreferrer" class="link-card">
        <span class="link-card-cat">${isEn ? item.categoryEn : item.category}</span>
        <div class="link-card-title">
          <span>${isEn ? item.nameEn : item.name}</span>
          <span style="font-size:0.875rem; color:var(--color-primary);">↗</span>
        </div>
        <p class="link-card-desc">${isEn ? item.descEn : item.desc}</p>
      </a>
    `).join('');
  }

  /**
   * Modalar og sprettigluggar
   */
  function setupModals() {
    if (elements.generalModalCloseBtn && elements.generalModalBackdrop) {
      elements.generalModalCloseBtn.addEventListener('click', () => {
        elements.generalModalBackdrop.classList.remove('open');
      });
      elements.generalModalBackdrop.addEventListener('click', (e) => {
        if (e.target === elements.generalModalBackdrop) {
          elements.generalModalBackdrop.classList.remove('open');
        }
      });
    }

    if (elements.lightboxCloseBtn && elements.lightboxBackdrop) {
      elements.lightboxCloseBtn.addEventListener('click', () => {
        elements.lightboxBackdrop.classList.remove('open');
      });
      elements.lightboxBackdrop.addEventListener('click', (e) => {
        if (e.target === elements.lightboxBackdrop) {
          elements.lightboxBackdrop.classList.remove('open');
        }
      });
    }

    if (elements.lightboxPrevBtn) {
      elements.lightboxPrevBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        stepLightbox(-1);
      });
    }

    if (elements.lightboxNextBtn) {
      elements.lightboxNextBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        stepLightbox(1);
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (elements.generalModalBackdrop) elements.generalModalBackdrop.classList.remove('open');
        if (elements.lightboxBackdrop) elements.lightboxBackdrop.classList.remove('open');
      } else if (elements.lightboxBackdrop && elements.lightboxBackdrop.classList.contains('open')) {
        if (e.key === 'ArrowLeft') stepLightbox(-1);
        if (e.key === 'ArrowRight') stepLightbox(1);
      }
    });

    const glanniFeaturePhotos = [
      'Myndir Glanni/Messenger_creation_8BE44D96-6456-4151-BA1A-07E4A01F4840.jpg',
      'Myndir Glanni/received_1531625254843262.jpg',
      'Myndir Glanni/20241219_200123.jpg',
      'Myndir Glanni/Messenger_creation_B4388AAC-FBDE-4BB8-8C35-60563996D677.jpg',
      'Myndir Glanni/received_2502420180257099.jpg',
      'Myndir Glanni/20260324_162442.jpg'
    ];
    document.querySelectorAll('[data-glanni-feature]').forEach(el => {
      el.addEventListener('click', () => {
        const idx = parseInt(el.getAttribute('data-glanni-feature'), 10) || 0;
        openLightbox(glanniFeaturePhotos, idx);
      });
    });

    document.querySelectorAll('[data-action="styrkja"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        openDonationModal();
      });
    });

    document.querySelectorAll('[data-action="hafasamband"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        openContactModal();
      });
    });
  }

  function openDonationModal() {
    const { info } = window.BRAK_DATA;
    elements.generalModalTitle.textContent = t('donateModalTitle');
    elements.generalModalBody.innerHTML = `
      <div style="text-align:center; margin-bottom:1.5rem;">
        <div style="width:80px; height:88px; background:#ffffff; border-radius:var(--radius-md); padding:6px; margin:0 auto 1.25rem; display:flex; align-items:center; justify-content:center; box-shadow:var(--shadow-sm); border:1px solid var(--border-color);">
          <img src="assets/img/logorett.jpg" alt="Merki Brákar" style="max-width:100%; max-height:100%; object-fit:contain; border-radius:4px;" />
        </div>
        <h4 style="font-size:1.15rem; font-weight:800; color:var(--color-navy); margin-bottom:0.5rem;">${t('donateModalHeading')}</h4>
        <p style="font-size:0.90625rem; color:var(--text-muted); line-height:1.5;">${t('donateModalLead')}</p>
      </div>

      <div style="background-color:var(--bg-alt); padding:1.5rem; border-radius:var(--radius-lg); border:1px solid var(--border-color); margin-bottom:1.5rem;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem; padding-bottom:0.75rem; border-bottom:1px solid var(--border-color);">
          <div>
            <span style="font-size:0.75rem; font-weight:700; color:var(--text-muted); text-transform:uppercase;">${t('donateBankLabel')}</span>
            <div style="font-size:1.25rem; font-weight:800; color:var(--color-navy); font-family:monospace;" id="modalReikningur">${info.bankInfo.reikningur}</div>
          </div>
          <button class="btn btn-secondary" id="copyReikningurBtn" style="font-size:0.8125rem; padding:0.4rem 0.85rem; color:var(--color-navy); border-color:var(--border-color);">
            ${t('donateCopy')}
          </button>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div>
            <span style="font-size:0.75rem; font-weight:700; color:var(--text-muted); text-transform:uppercase;">${t('donateKtLabel')}</span>
            <div style="font-size:1.15rem; font-weight:800; color:var(--color-navy); font-family:monospace;" id="modalKt">${info.bankInfo.kt}</div>
          </div>
          <button class="btn btn-secondary" id="copyKtBtn" style="font-size:0.8125rem; padding:0.4rem 0.85rem; color:var(--color-navy); border-color:var(--border-color);">
            ${t('donateCopy')}
          </button>
        </div>
      </div>

      <div style="font-size:0.84375rem; color:var(--text-muted); text-align:center;">
        ${t('donateThanks')}
      </div>
    `;
    elements.generalModalBackdrop.classList.add('open');
    setupCopyDonation();
  }

  function openContactModal() {
    const { info } = window.BRAK_DATA;
    elements.generalModalTitle.textContent = t('contactModalTitle');
    elements.generalModalBody.innerHTML = `
      <div style="display:flex; flex-direction:column; gap:1.25rem;">
        <div style="background-color:#fee2e2; border-left:4px solid #b91c1c; padding:1rem 1.25rem; border-radius:var(--radius-md);">
          <strong style="color:#b91c1c; display:block; font-size:1rem; margin-bottom:0.25rem;">${t('contactEmergencyTitle')}</strong>
          <span style="font-size:0.875rem; color:#7f1d1d;">${t('contactEmergencyText')}</span>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem;">
          <div style="background-color:var(--bg-alt); padding:1rem; border-radius:var(--radius-md);">
            <strong style="font-size:0.8125rem; color:var(--text-muted); text-transform:uppercase; display:block; margin-bottom:0.25rem;">${t('contactAddressLabel')}</strong>
            <p style="font-size:0.9375rem; font-weight:700; color:var(--color-navy);">${info.headquarters}</p>
          </div>
          <div style="background-color:var(--bg-alt); padding:1rem; border-radius:var(--radius-md);">
            <strong style="font-size:0.8125rem; color:var(--text-muted); text-transform:uppercase; display:block; margin-bottom:0.25rem;">${t('contactPhoneLabel')}</strong>
            <p style="font-size:0.9375rem; font-weight:700; color:var(--color-navy);">${info.phone}</p>
          </div>
        </div>

        <div style="background-color:var(--bg-alt); padding:1rem; border-radius:var(--radius-md); display:flex; flex-direction:column; gap:0.5rem;">
          <div>
            <strong style="font-size:0.8125rem; color:var(--text-muted); text-transform:uppercase; display:block; margin-bottom:0.15rem;">${t('contactEmailLabel')}</strong>
            <a href="mailto:${info.email}" style="font-size:0.9375rem; font-weight:700;">${info.email}</a>
          </div>
          <div style="border-top:1px solid var(--border-color); margin-top:0.35rem; padding-top:0.35rem;">
            <strong style="font-size:0.8125rem; color:var(--text-muted); text-transform:uppercase; display:block; margin-bottom:0.15rem;">${t('contactYouthLabel')}</strong>
            <a href="mailto:${info.youthEmail}" style="font-size:0.9375rem; font-weight:700; color:var(--color-primary);">${info.youthEmail}</a>
          </div>
        </div>

        <div style="text-align:center; margin-top:0.5rem;">
          <a href="https://maps.google.com/?q=Fitjar+2+Borgarnes" target="_blank" rel="noopener noreferrer" class="btn btn-primary" style="width:100%; justify-content:center;">
            ${t('contactMapsBtn')}
          </a>
        </div>
      </div>
    `;
    elements.generalModalBackdrop.classList.add('open');
  }

  function setupCopyDonation() {
    const copyReikningurBtn = document.getElementById('copyReikningurBtn');
    const copyKtBtn = document.getElementById('copyKtBtn');

    if (copyReikningurBtn) {
      copyReikningurBtn.onclick = () => {
        navigator.clipboard.writeText(window.BRAK_DATA.info.bankInfo.reikningur).then(() => {
          copyReikningurBtn.textContent = t('donateCopied');
          copyReikningurBtn.style.color = '#15803d';
          setTimeout(() => {
            copyReikningurBtn.textContent = t('donateCopy');
            copyReikningurBtn.style.color = 'var(--color-navy)';
          }, 2000);
        });
      };
    }

    if (copyKtBtn) {
      copyKtBtn.onclick = () => {
        navigator.clipboard.writeText(window.BRAK_DATA.info.bankInfo.kt).then(() => {
          copyKtBtn.textContent = t('donateCopied');
          copyKtBtn.style.color = '#15803d';
          setTimeout(() => {
            copyKtBtn.textContent = t('donateCopy');
            copyKtBtn.style.color = 'var(--color-navy)';
          }, 2000);
        });
      };
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
