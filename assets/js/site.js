(function () {
  'use strict';

  document.documentElement.classList.add('js-ready');

  var prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lenisInstance = null;

  function initLenis() {
    if (prefersReducedMotion || typeof window.Lenis !== 'function') {
      return null;
    }
    try {
      var lenis = new window.Lenis({
        duration: 1.05,
        easing: function (t) {
          return Math.min(1, 1.001 - Math.pow(2, -10 * t));
        },
        smoothWheel: true,
        touchMultiplier: 1.4
      });
      function raf(time) {
        lenis.raf(time);
        window.requestAnimationFrame(raf);
      }
      window.requestAnimationFrame(raf);
      return lenis;
    } catch (err) {
      if (typeof console !== 'undefined' && typeof console.warn === 'function') {
        console.warn('Lenis initialization skipped:', err);
      }
      return null;
    }
  }

  function smoothJumpTo(targetEl) {
    if (!targetEl) return;
    if (lenisInstance && typeof lenisInstance.scrollTo === 'function') {
      lenisInstance.scrollTo(targetEl, { offset: -82 });
      return;
    }
    var top = targetEl.getBoundingClientRect().top + window.scrollY - 82;
    window.scrollTo({ top: Math.max(0, top), behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  }

  function initAnchorLinks() {
    var anchors = document.querySelectorAll('a[href^="#"]');
    anchors.forEach(function (link) {
      link.addEventListener('click', function (ev) {
        var href = link.getAttribute('href');
        if (!href || href.length < 2) return;
        var target = document.getElementById(href.slice(1));
        if (!target) return;
        ev.preventDefault();
        closeDrawer();
        smoothJumpTo(target);
      });
    });
  }

  /* Staggered Blur-to-Sharp reveal */
  function initReveals() {
    var blocks = Array.prototype.slice.call(document.querySelectorAll('.reveal-block'));
    if (!blocks.length) return;
    if (prefersReducedMotion || typeof window.IntersectionObserver !== 'function') {
      blocks.forEach(function (el) {
        el.classList.add('reveal-block--shown');
      });
      return;
    }
    var observer = new window.IntersectionObserver(
      function (entries) {
        var batch = 0;
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.style.setProperty('--reveal-delay', String(batch * 45) + 'ms');
          entry.target.classList.add('reveal-block--shown');
          observer.unobserve(entry.target);
          batch += 1;
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -36px 0px' }
    );
    blocks.forEach(function (el) {
      observer.observe(el);
    });
  }

  /* Mobile Drawer */
  var drawerEl = document.getElementById('mobile-drawer');
  var menuToggleBtn = document.getElementById('menu-toggle');
  var drawerCloseBtn = document.getElementById('drawer-close');
  var drawerBackdrop = document.getElementById('drawer-backdrop');

  function openDrawer() {
    if (!drawerEl || !menuToggleBtn) return;
    drawerEl.classList.add('drawer--open');
    drawerEl.setAttribute('aria-hidden', 'false');
    menuToggleBtn.setAttribute('aria-expanded', 'true');
  }

  function closeDrawer() {
    if (!drawerEl || !menuToggleBtn) return;
    drawerEl.classList.remove('drawer--open');
    drawerEl.setAttribute('aria-hidden', 'true');
    menuToggleBtn.setAttribute('aria-expanded', 'false');
  }

  if (menuToggleBtn) {
    menuToggleBtn.addEventListener('click', function () {
      var isOpen = drawerEl && drawerEl.classList.contains('drawer--open');
      if (isOpen) closeDrawer();
      else openDrawer();
    });
  }
  if (drawerCloseBtn) drawerCloseBtn.addEventListener('click', closeDrawer);
  if (drawerBackdrop) drawerBackdrop.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') closeDrawer();
  });

  /* Price Ledger + Strict Search + Visit Plan Estimator */
  var searchInput = document.getElementById('price-search');
  var searchClearBtn = document.getElementById('price-search-clear');
  var searchStatus = document.getElementById('price-search-status');
  var emptyState = document.getElementById('price-empty');
  var resetSearchBtn = document.getElementById('price-reset-btn');
  var tabButtons = Array.prototype.slice.call(document.querySelectorAll('.cat-tab'));
  var priceRows = Array.prototype.slice.call(document.querySelectorAll('.price-row'));
  var activeCategory = 'popular';

  var planItemsList = document.getElementById('plan-items');
  var planTotalEl = document.getElementById('plan-total');
  var planHintEl = document.getElementById('plan-hint');
  var planTransferBtn = document.getElementById('plan-transfer');
  var planClearBtn = document.getElementById('plan-clear');
  var selectedServices = [];

  function normalizeText(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function formatRubles(num) {
    return String(num).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₽';
  }

  function applyPriceFilter() {
    var rawQuery = searchInput ? searchInput.value : '';
    var query = normalizeText(rawQuery);
    if (searchClearBtn) {
      searchClearBtn.hidden = rawQuery.length === 0;
    }

    var isTooShort = query.length === 1;
    var hasValidQuery = query.length >= 2;
    var visibleCount = 0;

    priceRows.forEach(function (row) {
      var cat = row.getAttribute('data-cat') || '';
      var isPopular = row.getAttribute('data-popular') === 'true';
      var haystack = normalizeText(
        (row.getAttribute('data-name') || '') +
          ' ' +
          (row.getAttribute('data-tags') || '') +
          ' ' +
          (row.getAttribute('data-cat-label') || '')
      );
      var catOk = hasValidQuery
        ? true
        : activeCategory === 'all' || (activeCategory === 'popular' ? isPopular : cat === activeCategory);
      var queryOk = true;
      if (isTooShort) {
        queryOk = false;
      } else if (hasValidQuery) {
        var tokens = query.split(' ').filter(Boolean);
        queryOk = tokens.every(function (tok) {
          return haystack.indexOf(tok) !== -1;
        });
      }
      var show = catOk && queryOk;
      row.hidden = !show;
      if (show) visibleCount += 1;
    });

    if (searchStatus) {
      searchStatus.className = 'ledger__status';
      if (isTooShort) {
        searchStatus.hidden = false;
        searchStatus.classList.add('ledger__status--warn');
        searchStatus.setAttribute('data-search-match', 'short');
        searchStatus.textContent =
          'Введите минимум 2 символа, например: имплант, коронка, винир, Air Flow или КТ.';
      } else if (hasValidQuery && visibleCount === 0) {
        searchStatus.hidden = false;
        searchStatus.classList.add('ledger__status--empty');
        searchStatus.setAttribute('data-search-match', 'empty');
        searchStatus.textContent =
          'По запросу «' + rawQuery.trim() + '» в прайсе ничего не найдено. Проверьте слово или выберите раздел.';
      } else if (hasValidQuery && visibleCount > 0) {
        searchStatus.hidden = false;
        searchStatus.classList.add('ledger__status--found');
        searchStatus.setAttribute('data-search-match', 'found');
        searchStatus.textContent = 'Найдено позиций в прайсе: ' + visibleCount + '.';
      } else {
        searchStatus.hidden = true;
        searchStatus.removeAttribute('data-search-match');
        searchStatus.textContent = '';
      }
    }

    if (emptyState) {
      emptyState.hidden = !(visibleCount === 0 && (isTooShort || hasValidQuery));
    }
  }

  tabButtons.forEach(function (tab) {
    tab.addEventListener('click', function () {
      activeCategory = tab.getAttribute('data-cat') || 'all';
      tabButtons.forEach(function (t) {
        t.setAttribute('aria-selected', t === tab ? 'true' : 'false');
      });
      if (searchInput && searchInput.value.trim().length > 0) {
        searchInput.value = '';
      }
      applyPriceFilter();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', applyPriceFilter);
  }
  if (searchClearBtn) {
    searchClearBtn.addEventListener('click', function () {
      if (searchInput) {
        searchInput.value = '';
        searchInput.focus();
      }
      applyPriceFilter();
    });
  }
  if (resetSearchBtn) {
    resetSearchBtn.addEventListener('click', function () {
      activeCategory = 'all';
      tabButtons.forEach(function (t) {
        t.setAttribute('aria-selected', t.getAttribute('data-cat') === 'all' ? 'true' : 'false');
      });
      if (searchInput) searchInput.value = '';
      applyPriceFilter();
    });
  }

  function renderPlan() {
    if (!planItemsList || !planTotalEl || !planHintEl) return;
    planItemsList.innerHTML = '';
    var sum = 0;
    var hasPrefixFrom = false;

    selectedServices.forEach(function (item, idx) {
      sum += item.price;
      if (item.isFrom) hasPrefixFrom = true;
      var li = document.createElement('li');
      li.className = 'plan-box__item';

      var nameSpan = document.createElement('span');
      nameSpan.className = 'plan-box__item-name';
      nameSpan.textContent = item.name;

      var right = document.createElement('span');
      right.className = 'plan-box__item-right';

      var priceSpan = document.createElement('span');
      priceSpan.className = 'plan-box__item-price';
      priceSpan.textContent = (item.isFrom ? 'от ' : '') + formatRubles(item.price);

      var rmBtn = document.createElement('button');
      rmBtn.type = 'button';
      rmBtn.className = 'plan-box__remove';
      rmBtn.setAttribute('aria-label', 'Убрать ' + item.name);
      rmBtn.innerHTML =
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>';
      rmBtn.addEventListener('click', function () {
        var removedId = selectedServices[idx].id;
        selectedServices.splice(idx, 1);
        syncRowButtons(removedId, false);
        renderPlan();
      });

      right.appendChild(priceSpan);
      right.appendChild(rmBtn);
      li.appendChild(nameSpan);
      li.appendChild(right);
      planItemsList.appendChild(li);
    });

    planHintEl.hidden = selectedServices.length > 0;
    planTotalEl.textContent =
      selectedServices.length === 0 ? '0 ₽' : (hasPrefixFrom ? 'от ' : '') + formatRubles(sum);
    if (planClearBtn) {
      planClearBtn.hidden = selectedServices.length === 0;
    }
  }

  function syncRowButtons(serviceId, isSelected) {
    priceRows.forEach(function (row) {
      if (row.getAttribute('data-id') !== serviceId) return;
      var btn = row.querySelector('.price-row__pick');
      if (!btn) return;
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      btn.textContent = isSelected ? 'В плане' : '+ В расчёт';
    });
  }

  priceRows.forEach(function (row) {
    var btn = row.querySelector('.price-row__pick');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var id = row.getAttribute('data-id') || '';
      var name = row.getAttribute('data-name') || '';
      var price = parseInt(row.getAttribute('data-price') || '0', 10);
      var isFrom = row.getAttribute('data-from') === 'true';
      var existingIdx = -1;
      for (var i = 0; i < selectedServices.length; i += 1) {
        if (selectedServices[i].id === id) {
          existingIdx = i;
          break;
        }
      }
      if (existingIdx >= 0) {
        selectedServices.splice(existingIdx, 1);
        syncRowButtons(id, false);
      } else {
        selectedServices.push({ id: id, name: name, price: price, isFrom: isFrom });
        syncRowButtons(id, true);
      }
      renderPlan();
    });
  });

  if (planClearBtn) {
    planClearBtn.addEventListener('click', function () {
      selectedServices.forEach(function (it) {
        syncRowButtons(it.id, false);
      });
      selectedServices = [];
      renderPlan();
    });
  }

  if (planTransferBtn) {
    planTransferBtn.addEventListener('click', function () {
      var commentEl = document.getElementById('visit-comment');
      var visitEl = document.getElementById('visit');
      if (commentEl && selectedServices.length > 0) {
        var summary = selectedServices
          .map(function (it) {
            return it.name + ' (' + (it.isFrom ? 'от ' : '') + formatRubles(it.price) + ')';
          })
          .join('; ');
        commentEl.value = 'Выбранные позиции из прайса: ' + summary;
      }
      smoothJumpTo(visitEl);
      var nameEl = document.getElementById('visit-name');
      if (nameEl) nameEl.focus({ preventScroll: true });
    });
  }

  /* Direction quick filter links */
  document.querySelectorAll('[data-jump-cat]').forEach(function (el) {
    el.addEventListener('click', function (ev) {
      ev.preventDefault();
      var cat = el.getAttribute('data-jump-cat') || 'all';
      activeCategory = cat;
      tabButtons.forEach(function (t) {
        t.setAttribute('aria-selected', t.getAttribute('data-cat') === cat ? 'true' : 'false');
      });
      if (searchInput) searchInput.value = '';
      applyPriceFilter();
      smoothJumpTo(document.getElementById('ledger'));
    });
  });

  /* Doctor booking buttons */
  document.querySelectorAll('[data-book-doctor]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var docName = btn.getAttribute('data-book-doctor') || '';
      var docSelect = document.getElementById('visit-doctor');
      if (docSelect && docName) {
        for (var i = 0; i < docSelect.options.length; i += 1) {
          if (docSelect.options[i].value === docName) {
            docSelect.selectedIndex = i;
            break;
          }
        }
      }
      smoothJumpTo(document.getElementById('visit'));
    });
  });

  /* Before / After Case Toggles */
  document.querySelectorAll('.case-card').forEach(function (card) {
    var badge = card.querySelector('.case-card__badge');
    var toggles = Array.prototype.slice.call(card.querySelectorAll('.case-toggle'));
    toggles.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mode = btn.getAttribute('data-mode') || 'after';
        card.setAttribute('data-view', mode);
        toggles.forEach(function (other) {
          other.setAttribute('aria-pressed', other === btn ? 'true' : 'false');
        });
        if (badge) {
          badge.textContent = mode === 'before' ? 'До лечения' : 'После лечения';
        }
      });
    });
  });

  /* Smooth Grid-Template-Rows Accordions */
  document.querySelectorAll('.acc-trigger').forEach(function (trigger) {
    trigger.addEventListener('click', function () {
      var panelId = trigger.getAttribute('aria-controls');
      var panel = panelId ? document.getElementById(panelId) : null;
      if (!panel) return;
      var expanded = trigger.getAttribute('aria-expanded') === 'true';
      trigger.setAttribute('aria-expanded', expanded ? 'false' : 'true');
      panel.setAttribute('data-open', expanded ? 'false' : 'true');
    });
  });

  /* Preferred time pills */
  var timeInput = document.getElementById('visit-time');
  var timePills = Array.prototype.slice.call(document.querySelectorAll('.time-pill'));
  timePills.forEach(function (pill) {
    pill.addEventListener('click', function () {
      var val = pill.getAttribute('data-time') || '';
      timePills.forEach(function (p) {
        p.setAttribute('aria-pressed', p === pill ? 'true' : 'false');
      });
      if (timeInput) timeInput.value = val;
    });
  });

  /* Appointment Form -> Direct Clinic Channels (Telegram / WhatsApp / Email) */
  var bookingForm = document.getElementById('visit-form');
  var formFeedback = document.getElementById('visit-feedback');

  if (bookingForm && formFeedback) {
    bookingForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var nameVal = (document.getElementById('visit-name').value || '').trim();
      var phoneVal = (document.getElementById('visit-phone').value || '').trim();
      var dirVal = (document.getElementById('visit-direction').value || '').trim();
      var docVal = (document.getElementById('visit-doctor').value || '').trim();
      var timeVal = (timeInput ? timeInput.value : '') || 'Любое время (9:00–21:00)';
      var commentVal = (document.getElementById('visit-comment').value || '').trim();

      var digits = phoneVal.replace(/\D/g, '');
      if (nameVal.length < 2 || digits.length < 10) {
        formFeedback.hidden = false;
        formFeedback.className = 'form-feedback form-feedback--error';
        formFeedback.textContent = 'Укажите имя и корректный номер телефона (минимум 10 цифр), чтобы администратор смог перезвонить.';
        return;
      }

      var msgLines = [
        'Заявка на приём в «Синергия+Стом»',
        'Пациент: ' + nameVal,
        'Телефон: ' + phoneVal,
        'Направление: ' + dirVal,
        'Врач: ' + docVal,
        'Удобное время: ' + timeVal
      ];
      if (commentVal) {
        msgLines.push('Комментарий: ' + commentVal);
      }
      var fullMsg = msgLines.join('\n');
      var encoded = encodeURIComponent(fullMsg);
      var waUrl = 'https://wa.me/79854542352?text=' + encoded;
      var mailUrl =
        'mailto:synergy-dental15@yandex.ru?subject=' +
        encodeURIComponent('Запись на приём — ' + nameVal) +
        '&body=' +
        encoded;

      formFeedback.hidden = false;
      formFeedback.className = 'form-feedback form-feedback--ok';
      formFeedback.innerHTML =
        '<strong>Черновик записи готов.</strong> Выберите удобный канал, чтобы сразу передать заявку администратору клиники «Синергия+Стом»:' +
        '<div class="form-feedback__channels">' +
        '<a class="direct-chip" href="' + waUrl + '" target="_blank" rel="noopener noreferrer">Отправить в WhatsApp</a>' +
        '<a class="direct-chip" href="https://t.me/SynergyStom" target="_blank" rel="noopener noreferrer">Написать в Telegram</a>' +
        '<a class="direct-chip" href="' + mailUrl + '">Отправить на почту</a>' +
        '<a class="direct-chip" href="tel:+74951656069">Позвонить +7 (495) 165-60-69</a>' +
        '</div>';
    });
  }

  lenisInstance = initLenis();
  initAnchorLinks();
  initReveals();
  applyPriceFilter();
  renderPlan();
})();
