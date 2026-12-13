(() => {
  'use strict';

  const T = window.FIGMA_TEMPLATES,
    surface = document.getElementById('screenSurface'),
    stage = document.getElementById('stage'),
    cityFrame = document.getElementById('cityFrame'),
    popups = document.getElementById('popupLayer');
  const {
    screenKeys,
    initialState,
    durationPresets,
    validDuration,
    parseCustomDuration
  } = StudyCityControllers.appState();
  const s = initialState(),
    resetButton = document.getElementById('resetPrototype');
  let lastTick = performance.now();
  const all = (name, root = surface) => [...root.querySelectorAll('[data-name]')].filter(e => e.dataset.name === name);
  const one = (name, root = surface) => all(name, root)[0];
  const named = (part, root = surface) => [...root.querySelectorAll('[data-name]')].filter(e => e.dataset.name.includes(part));
  const dom = key => {
    const wrapper = document.createElement('div');
    wrapper.innerHTML = T[key];
    return wrapper.firstElementChild;
  };
  const label = (e, text) => {
    if (!e) return;
    const p = e.tagName === 'P' ? e : e.querySelector('p');
    if (p) p.textContent = text;
  };
  const game = () => cityFrame.contentWindow?.studyCity;
  const fmt = seconds => `${String(Math.floor(Math.max(0, seconds) / 60)).padStart(2, '0')}:${String(Math.max(0, seconds) % 60).padStart(2, '0')}`;
  const nextRate = () => Math.min(8, s.rate * 2);
  function scale() {
    const controls = document.getElementById('prototypeTestControls');
    const topBar = document.getElementById('responsiveBar');
    const vw = Math.max(1, (typeof visualViewport !== 'undefined' && visualViewport?.width) || innerWidth);
    const vh = Math.max(1, (typeof visualViewport !== 'undefined' && visualViewport?.height) || innerHeight);
    const hasAppState = typeof s !== 'undefined' && !!document.body?.classList;
    if (!hasAppState) {
      const testSpace = controls && !controls.hidden ? (controls.offsetHeight || 48) + 24 : 0;
      const factor = Math.min(vw / 1512, Math.max(1, vh - testSpace) / 982);
      stage.style.width = '1512px';
      stage.style.height = '982px';
      stage.style.transform = `scale(${factor})`;
      stage.style.left = `${(vw - 1512 * factor) / 2}px`;
      stage.style.top = `${Math.max(0, (vh - testSpace - 982 * factor) / 2)}px`;
      stage.style.clipPath = '';
      return;
    }
    const isNarrow = vw <= 900;
    if (topBar) topBar.hidden = !isNarrow;
    const topSpace = isNarrow && topBar && !topBar.hidden ? (topBar.offsetHeight || 44) + 8 : 0;
    const testSpace = controls && !controls.hidden ? (controls.offsetHeight || 42) : 0;
    const availW = vw;
    const availH = Math.max(1, vh - topSpace - testSpace);
    const focused = isNarrow && !s.forceFullView;
    const isFluid = !isNarrow;
    if (isFluid) {
      const factor = Math.min(1.15, availW / 1512, availH / 982);
      const stageW = Math.max(1512, availW / factor);
      const stageH = Math.max(982, availH / factor);
      stage.style.width = `${stageW}px`;
      stage.style.height = `${stageH}px`;
      stage.style.transform = `scale(${factor})`;
      stage.style.left = '0px';
      stage.style.top = '0px';
      stage.style.clipPath = '';
      if (stage.dataset) {
        stage.dataset.stageWidth = String(stageW);
        stage.dataset.stageHeight = String(stageH);
      }
      document.body.classList.toggle('viewport-fluid', true);
      document.body.classList.toggle('viewport-focused', false);
      document.body.classList.toggle('viewport-focused-web', false);
      return;
    }
    stage.style.width = '1512px';
    stage.style.height = '982px';
    if (stage.dataset) {
      stage.dataset.stageWidth = '1512';
      stage.dataset.stageHeight = '982';
    }
    let cropX = 0, cropY = 0, cropW = 1512, cropH = 982, focusedWeb = false;
    if (focused) {
      if (s.panelOpen) {
        if (s.state === 'City') {
          cropX = 744; cropY = 84; cropW = 768; cropH = 812;
        } else {
          cropX = 1064; cropY = 84; cropW = 448;
          cropH = ['Study', 'Away', 'Warning', 'Return', 'Break'].includes(s.state) ? 890 : 812;
        }
      } else {
        focusedWeb = true; cropY = 84; cropH = 898;
        if (s.page === 'Study') { cropX = 0; cropW = 768; }
        else if (s.page === 'Video') { cropX = 0; cropW = 944; }
        else if (s.page === 'YouTube') { cropX = 0; cropW = 980; }
        else { cropX = 256; cropW = 1000; }
      }
    }
    let factor = Math.min(availW / cropW, availH / cropH);
    if (focused) factor = Math.min(factor, 1.15);
    const boxLeft = Math.max(0, (availW - cropW * factor) / 2);
    const boxTop = topSpace + Math.max(0, (availH - cropH * factor) / 2);
    stage.style.transform = `scale(${factor})`;
    stage.style.left = `${boxLeft - cropX * factor}px`;
    stage.style.top = `${boxTop - cropY * factor}px`;
    stage.style.clipPath = focused ? `inset(${cropY}px ${Math.max(0, 1512 - cropX - cropW)}px ${Math.max(0, 982 - cropY - cropH)}px ${cropX}px round 10px)` : '';
    document.body.classList.toggle('viewport-fluid', false);
    document.body.classList.toggle('viewport-focused', focused);
    document.body.classList.toggle('viewport-focused-web', focusedWeb);
  }
  addEventListener('resize', scale);
  scale();
  function captureNotes() {
    const doc = one('Document page');
    if (doc) s.notes = StudyCityControllers.sanitizeNotes ? StudyCityControllers.sanitizeNotes(doc.innerHTML) : doc.innerHTML;
  }
  function route(state, open = true) {
    captureNotes();
    s.state = state;
    s.panelOpen = open;
    s.popup = null;
    render();
    if (['Setup', 'SetupTimes'].includes(state)) view.panel?.querySelector('[role="heading"]')?.focus({
      preventScroll: true
    });
  }
  function click(e) {
    const t = e.target.closest('[data-name],button,[role="button"],[data-format]');
    if (!t) return;
    const chain = [];
    for (let p = e.target; p && p !== stage; p = p.parentElement) chain.push(p);
    const has = name => chain.some(p => p.dataset?.name === name),
      contains = part => chain.some(p => p.dataset?.name?.includes(part));
    if (s.pendingReward && s.state === 'City' && s.panelOpen) {
      if (has('Reward continue')) rewards.dismiss();
      return;
    }
    if (tutorial.handleClick(has)) return;
    if (has('Close explainer')) {
      s.tutorial = false;
      render();
      return;
    }
    if (has('Backdrop · click keeps explainer open') || has('First-time explanation')) return;
    if (has('First-time explainer · magnified Minimise with glow') || has('Minimise') || has('V5 minimise')) {
      minimise();
      return;
    }
    if (contains('Reopen Study City') || contains('Toolbar timer') || has('Study City extension')) {
      s.popup = null;
      reopen();
      return;
    }
    if (browser.handleClick({
      has,
      contains,
      chain,
      event: e
    })) return;
    if (s.state === 'Onboarding' && has('Setup')) {
      if (!game()) return;
      if (!s.cityIntroStarted) {
        game().prepareStarterPurchase();
        game().creditBricks(60);
        s.cityIntroStarted = true;
      } else if (!s.plotExplained && game().prepareStarterPurchase()) {
        game().creditBricks(20);
      }
      s.cityFrom = 'Intro';
      if (s.bricksExplained && s.plotExplained && !game().exportState().cells[guideStartPlot()].pending && !game().exportState().cells[guideStartPlot()].building) game().select(guideStartPlot());
      route('City');
      return;
    }
    if (setup.handleClick({
      has,
      contains,
      chain
    })) return;
    session.handleClick({
      has,
      contains
    });
  }
  stage.addEventListener('click', () => { if (s.state === 'City') game()?.dismissConstructionHint?.(); }, true);
  stage.addEventListener('click', click);
  stage.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role=button]') && !e.target.isContentEditable) {
      e.preventDefault();
      e.target.click();
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      s.popup = null;
      renderPopup();
    }
  });
  document.addEventListener('pointerdown', e => {
    if (s.popup && !popups.contains(e.target) && !e.target.closest('[data-name="Chrome menu"],[data-name="Extensions"],[data-name="Address bar"]')) {
      s.popup = null;
      renderPopup();
    }
  });
  document.addEventListener('click', e => {
    if (s.state !== 'City' || e.target?.closest?.('button,a,input,select,textarea,summary,iframe,[role="button"],[tabindex],[contenteditable="true"],[data-format]')) return;
    game()?.clearSelection?.();
  });
  addEventListener('message', e => {
    if (e.origin !== location.origin || e.source !== cityFrame.contentWindow) return;
    if (e.data.type === 'study-city-camera') { positionBricksGuide(); return; }
    if (e.data.type === 'study-city-change' || e.data.type === 'study-city-ready') {
      update();
      scheduleSave();
      if (bricksGuideActive() && document.getElementById('bricksGuide')?.dataset.step !== String(cityGuideStep())) renderBricksGuide();else positionBricksGuide();
    }
  });
  const studyMotion = StudyCityControllers.studyMotion({s, isStudyPage, isResetting: () => persistence.resetting || !persistence.loaded});
  const studyNotification = StudyCityControllers.studyNotification({
    s, stage, surface, onOpen: () => session.reopen()
  });
  const view = StudyCityControllers.appView({
    s,
    T,
    surface,
    cityFrame,
    one,
    all,
    named,
    dom,
    label,
    game,
    screenKeys,
    fmt,
    nextRate,
    captureNotes,
    browserContent,
    setupBrowser,
    setupInputs,
    renderPopup,
    scheduleSave,
    renderBricksGuide,
    studyMotion,
    studyNotification,
    getDisplayBalance: () => rewards.displayBalance()
  });
  function render(...args) {
    const res = view.render(...args);
    scale();
    syncResponsiveBar();
    positionBricksGuide();
    rewards.position();
    studyNotification.position();
    return res;
  }
  function update(...args) {
    const res = view.update(...args);
    syncResponsiveBar();
    return res;
  }
  const setup = StudyCityControllers.setupControls({
    s,
    surface,
    one,
    all,
    named,
    label,
    document,
    getPanel: () => view.panel,
    dom,
    parseCustomDuration,
    durationPresets,
    validDuration,
    scheduleSave,
    render: (...args) => render(...args),
    navigate,
    route,
    startStudy: () => session.startConfiguredStudy()
  });
  function setupInputs(...args) {
    return setup.setupInputs(...args);
  }
  function renderDurationChoices(...args) {
    return setup.renderDurationChoices(...args);
  }
  function durationsReady(...args) {
    return setup.durationsReady(...args);
  }
  function updateSetupContinue(...args) {
    return setup.updateSetupContinue(...args);
  }
  function durationAppearance(...args) {
    return setup.durationAppearance(...args);
  }
  function setDuration(...args) {
    return setup.setDuration(...args);
  }
  function updateCustomDuration(...args) {
    return setup.updateCustomDuration(...args);
  }
  function addWebsite(...args) {
    return setup.addWebsite(...args);
  }
  const rewards = StudyCityControllers.rewards({
    s, game, stage, surface, cityFrame, getPanel: () => view.panel,
    render: (...args) => render(...args)
  });
  const tutorial = StudyCityControllers.cityTutorial({
    s,
    game,
    stage,
    surface,
    cityFrame,
    named,
    getPanel: () => view.panel,
    isLoaded: () => persistence.loaded,
    render: (...args) => render(...args),
    requestGuideRender: () => renderBricksGuide(),
    onComplete: () => rewards.tutorialComplete()
  });
  function cityIntroLayoutActive(...args) {
    return tutorial.cityIntroLayoutActive(...args);
  }
  function guideStartPlot(...args) {
    return tutorial.guideStartPlot(...args);
  }
  function guideRoadPlot(...args) {
    return tutorial.guideRoadPlot(...args);
  }
  function bricksGuideActive(...args) {
    return tutorial.bricksGuideActive(...args);
  }
  function cityGuideStep(...args) {
    return tutorial.cityGuideStep(...args);
  }
  function finishCityGuideIfReady(...args) {
    return tutorial.finishCityGuideIfReady(...args);
  }
  function cityGuideCopy(...args) {
    return tutorial.cityGuideCopy(...args);
  }
  function guideBrickText(...args) {
    return tutorial.guideBrickText(...args);
  }
  function guideContextMenu(...args) {
    return tutorial.guideContextMenu(...args);
  }
  function positionBricksGuide(...args) {
    return tutorial.positionBricksGuide(...args);
  }
  function renderBricksGuide(...args) {
    tutorial.renderBricksGuide(...args);
    rewards.sync();
  }
  const browser = StudyCityControllers.browserNavigation({
    s,
    one,
    all,
    dom,
    label,
    screenKeys,
    popups,
    document,
    captureNotes,
    render: (...args) => render(...args),
    // Each distraction gets a full first minute, independent of the previous
    // whole-second tick or a delayed callback from before leaving study.
    onDistractionStart: () => { lastTick = performance.now(); }
  });
  function browserContent(...args) {
    return browser.browserContent(...args);
  }
  function setupBrowser(...args) {
    return browser.setupBrowser(...args);
  }
  function isStudyPage(...args) {
    return browser.isStudyPage(...args);
  }
  function navigate(...args) {
    return browser.navigate(...args);
  }
  function renderPopup(...args) {
    return browser.renderPopup(...args);
  }
  function popup(...args) {
    return browser.popup(...args);
  }
  const session = StudyCityControllers.studySession({
    s,
    game,
    nextRate,
    route,
    captureNotes,
    render: (...args) => render(...args),
    update: () => update(),
    isStudyPage,
    isResetting: () => persistence.resetting,
    onStudyComplete: amount => {
      rewards.studyComplete(amount);
      view.studyCompleted();
      scheduleSave();
    }
  });
  function resumeStudy(...args) {
    return session.resumeStudy(...args);
  }
  function finishStudy(...args) {
    return session.finishStudy(...args);
  }
  function finishBreak(...args) {
    return session.finishBreak(...args);
  }
  function expireReminder(...args) {
    return session.expireReminder(...args);
  }
  function showCity(...args) {
    return session.showCity(...args);
  }
  function minimise(...args) {
    return session.minimise(...args);
  }
  function reopen(...args) {
    return session.reopen(...args);
  }
  function tickSeconds(...args) {
    return session.tickSeconds(...args);
  }
  const persistence = StudyCityControllers.saveController({
    s,
    game,
    initialState,
    validDuration,
    durationPresets,
    cityGuideStep,
    surface,
    cityFrame,
    stage,
    resetButton,
    captureNotes,
    render: (...args) => render(...args),
    renderBricksGuide: () => renderBricksGuide(),
    resetClock: () => {
      session.resetClock();
      lastTick = performance.now();
    }
  });
  function scheduleSave(...args) {
    return persistence.scheduleSave(...args);
  }
  function savePayload(...args) {
    return persistence.savePayload(...args);
  }
  function loadSave(...args) {
    return persistence.loadSave(...args);
  }
  function syncResponsiveBar() {
    const topBar = document.getElementById('responsiveBar');
    if (!topBar) return;
    const tabStudy = document.getElementById('respTabStudy');
    const tabYoutube = document.getElementById('respTabYoutube');
    const togglePanel = document.getElementById('respTogglePanel');
    const toggleView = document.getElementById('respToggleView');
    if (tabStudy) tabStudy.setAttribute('aria-pressed', String(!s.panelOpen && s.page === 'Study'));
    if (tabYoutube) tabYoutube.setAttribute('aria-pressed', String(!s.panelOpen && ['YouTube', 'Video'].includes(s.page)));
    if (togglePanel) {
      let text = 'Study City';
      if (s.studyCompletionNotice) text = 'Break ready!';
      else if (s.panelOpen) text = 'Hide panel';
      else if (s.state === 'Study') text = 'Study · ' + Math.ceil(s.studyLeft / 60) + 'm';
      else if (['City', 'Break', 'Return', 'Extended'].includes(s.state)) {
        text = 'Break · ' + fmt(s.state === 'Return' ? s.reminderLeft : s.breakLeft);
      }
      togglePanel.textContent = text;
      togglePanel.classList.toggle('is-attention', !!s.studyCompletionNotice);
      togglePanel.setAttribute('aria-pressed', String(!!s.panelOpen));
    }
    if (toggleView) {
      toggleView.textContent = s.forceFullView ? 'Focus view' : 'Full view';
      toggleView.setAttribute('aria-pressed', String(!!s.forceFullView));
    }
  }
  document.getElementById('responsiveBar')?.addEventListener('click', e => {
    const btn = e.target.closest('[data-resp-action]');
    if (!btn) return;
    const action = btn.dataset.respAction;
    if (action === 'study') {
      s.panelOpen = false;
      navigate('Study');
    } else if (action === 'youtube') {
      if (!['Study', 'Recovered'].includes(s.state)) s.panelOpen = false;
      navigate(s.tabPages.YouTube || 'YouTube');
    } else if (action === 'panel') {
      if (s.studyCompletionNotice) studyNotification.dismiss();
      reopen();
    } else if (action === 'view') {
      s.forceFullView = !s.forceFullView;
      scale();
      syncResponsiveBar();
      positionBricksGuide();
      rewards.position();
      studyNotification.position();
    }
  });
  resetButton.addEventListener('click', () => persistence.resetPrototype());
  addEventListener('pagehide', () => persistence.flush());
  addEventListener('resize', positionBricksGuide);
  addEventListener('resize', () => rewards.position());
  addEventListener('resize', () => studyNotification.position());
  const repositionAll = () => {
    scale();
    positionBricksGuide();
    rewards.position();
    studyNotification.position();
  };
  globalThis.visualViewport?.addEventListener?.('resize', repositionAll);
  addEventListener('orientationchange', repositionAll);
  addEventListener('study-city-keywords', positionBricksGuide);
  setInterval(() => {
    const now = performance.now();
    const seconds = Math.floor((now - lastTick) / 1000);
    if (seconds) {
      lastTick += seconds * 1000;
      tickSeconds(seconds);
    }
  }, 250);
  window.studyCityApp = {
    snapshot: () => {
      update();
      return {
        ...s,
        counted: [...s.counted],
        game: game()?.snapshot()
      };
    },
    advance: tickSeconds,
    navigate,
    route,
    finishStudy,
    finishBreak,
    expireReminder
  };
  render();
  loadSave();
})();
