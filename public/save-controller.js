'use strict';

globalThis.StudyCityControllers ??= {};
globalThis.StudyCityControllers.saveController = function ({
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
  render,
  renderBricksGuide,
  resetClock
}) {
  const localSaveKey = 'study-city-save-v1';
  const sessionKey = 'study-city-session-v1';
  let saveLoaded = false,
    saveTimer,
    saveInFlight = false,
    saveAgain = false,
    resetting = false,
    useLocal = false;
  function storage() {
    try {
      return globalThis.localStorage || null;
    } catch {
      return null;
    }
  }
  function getSessionId() {
    const store = storage();
    if (!store) return null;
    try {
      let id = store.getItem(sessionKey);
      if (typeof id === 'string' && /^[a-zA-Z0-9_-]{16,64}$/.test(id)) return id;
      if (globalThis.crypto?.randomUUID) id = globalThis.crypto.randomUUID();
      else if (globalThis.crypto?.getRandomValues) {
        const bytes = new Uint8Array(16);
        globalThis.crypto.getRandomValues(bytes);
        id = [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
      } else {
        id = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2) + Date.now().toString(36);
      }
      store.setItem(sessionKey, id);
      return id;
    } catch {
      return null;
    }
  }
  function isStaticUnavailable(response) {
    if (!storage() || !response) return false;
    if (response.status === 404 || response.status === 405 || response.status === 501) return true;
    const type = typeof response.headers?.get === 'function' ? response.headers.get('content-type') : null;
    return !!(response.ok && type && !type.toLowerCase().includes('json'));
  }
  const cleanNotes = html => StudyCityControllers.sanitizeNotes ? StudyCityControllers.sanitizeNotes(html) : html;
  async function resetPrototype() {
    if (resetting || !saveLoaded || !game()) return;
    resetting = true;
    resetButton.disabled = true;
    surface.inert = true;
    cityFrame.inert = true;
    clearTimeout(saveTimer);
    saveAgain = false;
    try {
      while (saveInFlight) await new Promise(resolve => setTimeout(resolve, 25));
      clearTimeout(saveTimer);
      saveAgain = false;
      saveLoaded = false;
      game().reset();
      Object.assign(s, initialState());
      resetClock();
      render(false);
      saveLoaded = true;
      await save();
    } finally {
      resetting = false;
      surface.inert = !saveLoaded;
      cityFrame.inert = !saveLoaded;
      resetButton.disabled = !saveLoaded;
    }
  }
  function scheduleSave() {
    if (!saveLoaded || !game()) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 350);
  }
  function savePayload() {
    return {
      game: game().exportState(),
      settings: {
        websites: s.websites,
        studyDuration: s.studyDuration,
        breakDuration: s.breakDuration,
        studyCustom: s.studyCustom,
        breakCustom: s.breakCustom,
        cityIntroStarted: s.cityIntroStarted,
        cityIntroComplete: s.cityIntroComplete,
        tutorialRewardClaimed: s.tutorialRewardClaimed,
        pendingReward: s.pendingReward,
        cityIntroAwaitingContinue: s.state === 'City' && s.cityFrom === 'Intro' && (s.cityIntroComplete || cityGuideStep() === 8),
        bricksExplained: s.bricksExplained,
        plotExplained: s.plotExplained,
        constructionExplained: s.constructionExplained,
        roadExplained: s.roadExplained,
        cityTutorialStep: s.cityTutorialStep,
        configured: !s.cityIntroPending
      },
      notes: cleanNotes(s.notes)
    };
  }
  function saveError(show) {
    let message = document.getElementById('saveError');
    if (!show) {
      message?.remove();
      return;
    }
    if (message) return;
    message = document.createElement('div');
    message.id = 'saveError';
    Object.assign(message.style, {
      position: 'absolute',
      left: '24px',
      bottom: '24px',
      background: 'white',
      border: '1px solid #d0d5dd',
      borderRadius: '8px',
      padding: '12px',
      fontSize: '14px',
      zIndex: 50
    });
    message.textContent = 'Your city could not be saved. ';
    const retry = document.createElement('button');
    retry.textContent = 'Try again';
    retry.style.textDecoration = 'underline';
    retry.onclick = () => saveLoaded ? save() : loadSave();
    message.append(retry);
    stage.append(message);
  }
  async function restoreSavedPayload(saved) {
    const deadline = performance.now() + 10000;
    while (!game()) {
      if (performance.now() > deadline) throw Error('City unavailable');
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    if (!validDuration(saved.settings?.studyDuration) || !validDuration(saved.settings?.breakDuration) || !Array.isArray(saved.settings?.websites) || !saved.settings.websites.every(x => typeof x === 'string') || !(saved.notes === null || typeof saved.notes === 'string') || !game().restoreState(saved.game)) throw Error('Invalid saved city');
    Object.assign(s, {
      websites: saved.settings.websites,
      studyDuration: saved.settings.studyDuration,
      breakDuration: saved.settings.breakDuration,
      studyCustom: saved.settings.studyCustom ?? !durationPresets.study.includes(saved.settings.studyDuration),
      breakCustom: saved.settings.breakCustom ?? !durationPresets.break.includes(saved.settings.breakDuration),
      notes: cleanNotes(saved.notes),
      bricksExplained: saved.settings.bricksExplained ?? saved.settings.configured,
      plotExplained: saved.settings.plotExplained ?? (saved.settings.cityIntroComplete || saved.settings.configured),
      constructionExplained: saved.settings.constructionExplained ?? !!(saved.settings.cityIntroComplete || saved.settings.configured),
      roadExplained: saved.settings.roadExplained ?? !!(saved.settings.cityIntroComplete || saved.settings.configured),
      cityTutorialStep: saved.settings.cityTutorialStep ?? null,
      cityIntroPending: !saved.settings.configured,
      cityIntroStarted: saved.settings.cityIntroStarted ?? saved.settings.configured,
      cityIntroComplete: saved.settings.cityIntroComplete ?? saved.settings.configured,
      tutorialRewardClaimed: saved.settings.tutorialRewardClaimed ?? !!(saved.settings.cityIntroComplete || saved.settings.configured),
      pendingReward: saved.settings.pendingReward ?? null,
      studyCompletionNotice: false,
      cityFrom: !saved.settings.configured && saved.settings.cityIntroAwaitingContinue ? 'Intro' : null,
      state: saved.settings.configured ? 'Ended' : saved.settings.cityIntroAwaitingContinue ? 'City' : saved.settings.cityIntroComplete ? 'Setup' : 'Onboarding',
      tutorial: !saved.settings.configured
    });
    s.studyLeft = s.studyDuration * 60;
    s.breakLeft = s.breakDuration * 60;
    if (s.pendingReward) {
      s.state = 'City';
      s.cityFrom = s.pendingReward.kind === 'tutorial' ? 'Intro' : null;
      // Keep an unviewed study receipt available behind the extension.
      // Reloading neither opens the city nor replays the transient notice.
      s.panelOpen = s.pendingReward.kind !== 'study';
      if (s.pendingReward.kind === 'study') s.studyLeft = 0;
    }
    render(false);
  }
  async function loadLocal() {
    const store = storage();
    const raw = store?.getItem(localSaveKey);
    if (!raw) return;
    let saved;
    try {
      saved = JSON.parse(raw);
    } catch {
      try {
        store.removeItem(localSaveKey);
      } catch {}
      return;
    }
    if (!saved || typeof saved !== 'object') {
      try {
        store.removeItem(localSaveKey);
      } catch {}
      return;
    }
    try {
      await restoreSavedPayload(saved);
    } catch (error) {
      if (error?.message === 'Invalid saved city') {
        try {
          store.removeItem(localSaveKey);
        } catch {}
        return;
      }
      throw error;
    }
  }
  async function save() {
    if (!saveLoaded || !game()) return;
    captureNotes();
    if (saveInFlight) {
      saveAgain = true;
      return;
    }
    saveInFlight = true;
    try {
      if (useLocal) {
        const store = storage();
        if (!store) throw Error('Save unavailable');
        store.setItem(localSaveKey, JSON.stringify(savePayload()));
        saveError(false);
        return;
      }
      const sid = getSessionId();
      const headers = sid
        ? {'Content-Type': 'application/json', 'X-Study-City-Session': sid}
        : {'Content-Type': 'application/json'};
      const response = await fetch('/api/save', {
        method: 'PUT',
        headers,
        body: JSON.stringify(savePayload())
      });
      if (isStaticUnavailable(response)) {
        useLocal = true;
        const store = storage();
        if (!store) throw Error('Save unavailable');
        store.setItem(localSaveKey, JSON.stringify(savePayload()));
        saveError(false);
        return;
      }
      if (!response.ok) throw Error('Save unavailable');
      saveError(false);
    } catch {
      saveError(true);
    } finally {
      saveInFlight = false;
      if (saveAgain) {
        saveAgain = false;
        scheduleSave();
      }
    }
  }
  async function loadSave() {
    surface.inert = true;
    cityFrame.inert = true;
    stage.setAttribute('aria-busy', 'true');
    try {
      if (globalThis.location?.protocol === 'file:' && storage()) {
        useLocal = true;
        await loadLocal();
      } else {
        const sid = getSessionId();
        const response = await (sid ? fetch('/api/save', {headers: {'X-Study-City-Session': sid}}) : fetch('/api/save'));
        if (isStaticUnavailable(response)) {
          useLocal = true;
          await loadLocal();
        } else {
          if (!response.ok) throw Error('Save unavailable');
          const {save: saved} = await response.json();
          if (saved) await restoreSavedPayload(saved);
        }
      }
      saveLoaded = true;
      saveError(false);
    } catch {
      saveError(true);
    } finally {
      surface.inert = !saveLoaded;
      cityFrame.inert = !saveLoaded;
      resetButton.disabled = !saveLoaded;
      if (saveLoaded) stage.removeAttribute('aria-busy');
      renderBricksGuide();
    }
  }
  function flush() {
    if (saveLoaded && game()) {
      captureNotes();
      if (useLocal) {
        try {
          storage()?.setItem(localSaveKey, JSON.stringify(savePayload()));
        } catch {}
        return;
      }
      const sid = getSessionId();
      const headers = sid
        ? {'Content-Type': 'application/json', 'X-Study-City-Session': sid}
        : {'Content-Type': 'application/json'};
      fetch('/api/save', {
        method: 'PUT',
        headers,
        body: JSON.stringify(savePayload()),
        keepalive: true
      }).catch(() => {});
    }
  }
  return {
    scheduleSave,
    savePayload,
    loadSave,
    save,
    resetPrototype,
    flush,
    get loaded() {
      return saveLoaded;
    },
    get resetting() {
      return resetting;
    }
  };
};
