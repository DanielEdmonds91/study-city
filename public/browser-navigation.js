'use strict';

globalThis.StudyCityControllers ??= {};
globalThis.StudyCityControllers.browserNavigation = function ({
  s,
  one,
  all,
  dom,
  label,
  screenKeys,
  popups,
  document,
  captureNotes,
  render,
  onDistractionStart = () => {}
}) {
  function browserContent() {
    if (s.page === 'Study') return one('Google Chrome · web content', dom(screenKeys.Onboarding)).cloneNode(true);
    if (s.page === 'YouTube') return one('Google Chrome · web content', dom(screenKeys.Away)).cloneNode(true);
    const content = dom(s.page === 'Video' ? 'extra-4366-23472' : 'extra-4366-23546');
    content.dataset.name = 'Google Chrome · web content';
    Object.assign(content.style, {
      position: 'absolute',
      left: '0',
      top: '84px'
    });
    return content;
  }
  function setupBrowser() {
    const web = one('Google Chrome · web content');
    web?.classList?.toggle('study-workspace-expanded', s.page === 'Study' && !s.panelOpen);
    all('Newtab tab').forEach(e => e.remove());
    const study = one('Study tab'),
      youtube = one('YouTube tab'),
      openTabs = one('Open tabs');
    if (study && !s.tabs.includes('Study')) study.remove();
    if (youtube && !s.tabs.includes('YouTube')) youtube.remove();
    if (s.tabs.includes('Newtab') && openTabs) {
      const sample = (study || youtube || one('Study tab', dom(screenKeys.Onboarding))).cloneNode(true);
      sample.dataset.name = 'Newtab tab';
      sample.querySelector('[data-name*="Icon/"]')?.remove();
      label(sample, 'New tab');
      openTabs.insertBefore(sample, one('New tab'));
    }
    for (const name of ['Study', 'YouTube', 'Newtab']) {
      const tab = one(name === 'Newtab' ? 'Newtab tab' : name + ' tab');
      if (tab) tab.style.backgroundColor = s.activeTab === name ? '#f5f7fa' : 'transparent';
    }
    label(one('Address bar'), s.page === 'Study' ? 'docs.google.com/document/d/study-notes/edit' : s.page === 'Video' ? 'youtube.com/watch?v=city-explorer' : s.page === 'Newtab' ? 'Search Google or type a URL' : 'youtube.com');
    const back = one('Back'),
      forward = one('Forward');
    if (back) back.firstElementChild.style.opacity = s.page === 'Video' ? '1' : '.35';
    if (forward) forward.firstElementChild.style.opacity = s.videoForward ? '1' : '.35';
    all('Bookmark this tab').forEach(e => {
      e.setAttribute('aria-pressed', String(s.bookmark));
      const icon = e.querySelector('img');
      if (icon) icon.src = s.bookmark ? 'assets/figma/bookmark-saved.svg' : 'assets/figma/4362-21183.svg';
      e.style.backgroundColor = s.bookmark ? '#d3e3fd' : 'transparent';
    });
    const format = one('Document formatting toolbar');
    if (format) {
      [...format.querySelectorAll('p')].forEach(p => {
        if (['B', 'I', 'U'].includes(p.textContent)) {
          p.style.cursor = 'pointer';
          p.dataset.format = {
            B: 'bold',
            I: 'italic',
            U: 'underline'
          }[p.textContent];
          p.setAttribute('role', 'button');
          p.tabIndex = 0;
          p.addEventListener('mousedown', e => e.preventDefault());
        }
      });
    }
    const play = one('Play pause');
    if (play) {
      play.style.cursor = 'pointer';
      play.setAttribute('role', 'button');
      play.tabIndex = 0;
      play.setAttribute('aria-label', s.videoPlaying ? 'Pause video' : 'Play video');
      play.hidden = s.videoPlaying;
    }
    if (s.page === 'Video') {
      const toolbar = one('Video playback controls');
      if (toolbar) {
        toolbar.setAttribute('role', 'button');
        toolbar.tabIndex = 0;
        toolbar.setAttribute('aria-label', s.videoPlaying ? 'Pause video' : 'Play video');
        toolbar.style.cursor = 'pointer';
      }
    }
    const subscribe = one('Subscribe');
    if (subscribe) {
      subscribe.setAttribute('role', 'button');
      subscribe.tabIndex = 0;
      subscribe.style.cursor = 'pointer';
      label(subscribe, s.subscribed ? 'Subscribed' : 'Subscribe');
    }
  }
  function isStudyPage() {
    // The prototype's built-in Study notes tab is always a study website.
    // Keep saved choices and all other tabs subject to their existing rules.
    if (s.page === 'Study' && s.activeTab === 'Study') return true;
    const host = StudyCityControllers.studyWebsiteHost(s);
    return !!host && s.websites.some(site => host === site || host.endsWith('.' + site)) || !!host && s.counted.has(host);
  }
  function navigate(page, record = true, tab) {
    captureNotes();
    s.page = page;
    s.popup = null;
    if (tab) s.activeTab = tab;else s.activeTab = page === 'Study' ? 'Study' : page === 'Newtab' ? 'Newtab' : 'YouTube';
    if (!s.tabs.includes(s.activeTab)) s.tabs.push(s.activeTab);
    s.tabPages[s.activeTab] = page;
    if (record) {
      s.history = s.history.slice(0, s.historyIndex + 1);
      s.history.push(page);
      s.historyIndex = s.history.length - 1;
    }
    if (['Study', 'Away', 'Warning', 'Paused', 'Recovered'].includes(s.state)) {
      if (isStudyPage()) {
        if (s.state !== 'Study') {
          s.studyVariant = s.rate > 1 ? 'resumedBoosted' : 'resumed1';
          s.state = 'Study';
          s.panelOpen = true;
        }
      } else if (s.state === 'Study' || s.state === 'Recovered') {
        s.state = 'Away';
        s.awayLeft = 60;
        s.panelOpen = true;
        onDistractionStart();
      }
    }
    render();
  }
  function renderPopup() {
    popups.replaceChildren();
    if (!s.popup) return;
    const config = {
      Menu: ['extra-4367-22831', 1204, 80],
      Extensions: ['extra-4367-22876', 1192, 80],
      Address: ['extra-4367-22903', 128, 80],
      History: ['extra-4367-22903', 128, 80]
    };
    const [key, x, y] = config[s.popup];
    const box = dom(key);
    Object.assign(box.style, {
      position: 'absolute',
      left: x + 'px',
      top: y + 'px'
    });
    popups.append(box);
  }
  function popup(name) {
    s.popup = s.popup === name ? null : name;
    renderPopup();
  }
  function handleClick({
    has,
    contains,
    chain,
    event: e
  }) {
    if (has('Close popup')) {
      s.popup = null;
      renderPopup();
      return true;
    }
    if (has('Close tab')) {
      const tab = chain.find(p => ['Study tab', 'YouTube tab', 'Newtab tab'].includes(p.dataset?.name));
      const name = tab?.dataset.name.split(' ')[0];
      s.tabs = s.tabs.filter(x => x !== name);
      if (name === s.activeTab) navigate(s.tabs.length ? s.tabPages[s.tabs[0]] || s.tabs[0] : 'Newtab', false, s.tabs[0] || 'Newtab');else render();
      return true;
    }
    if (has('Study tab') || has('Study notes') || has('Open Study') || has('Return to study notes')) {
      navigate('Study');
      return true;
    }
    if (has('YouTube tab') || has('YouTube') || has('Open YouTube')) {
      navigate(s.tabPages.YouTube || 'YouTube');
      return true;
    }
    if (has('Newtab tab')) {
      navigate(s.tabPages.Newtab || 'Newtab', true, 'Newtab');
      return true;
    }
    if (has('New tab')) {
      navigate('Newtab');
      return true;
    }
    if (has('Bookmark this tab')) {
      s.bookmark = !s.bookmark;
      setupBrowser();
      renderPopup();
      return true;
    }
    if (has('Tab search') || has('Address bar') || has('New tab search')) {
      if (!e.target.matches('input')) popup('Address');
      return true;
    }
    if (has('Chrome menu')) {
      popup('Menu');
      return true;
    }
    if (has('Extensions')) {
      popup('Extensions');
      return true;
    }
    if (has('History')) {
      popup('History');
      return true;
    }
    if (has('Back') || has('Forward')) {
      const direction = has('Back') ? -1 : 1;
      if (direction < 0 && s.page === 'Video') {
        navigate('YouTube', false);
        s.videoForward = true;
        setupBrowser();
      } else if (direction > 0 && s.videoForward) {
        navigate('Video', false);
        s.videoForward = false;
        setupBrowser();
      }
      return true;
    }
    if (has('Reload')) {
      s.popup = null;
      render();
      return true;
    }
    if (contains('Video placeholder ')) {
      s.videoForward = false;
      navigate('Video');
      return true;
    }
    if (has('Home') || has('YouTube brand')) {
      navigate('YouTube');
      return true;
    }
    if (has('Play pause') || has('Video playback controls') || has('Video placeholder')) {
      s.videoPlaying = !s.videoPlaying;
      setupBrowser();
      return true;
    }
    if (has('Subscribe')) {
      s.subscribed = !s.subscribed;
      setupBrowser();
      return true;
    }
    if (chain.some(p => p.dataset?.format)) {
      document.execCommand(chain.find(p => p.dataset.format).dataset.format);
      captureNotes();
      return true;
    }
    if (contains('Icon/Undo') || contains('Icon/Redo')) {
      document.execCommand(contains('Icon/Undo') ? 'undo' : 'redo');
      captureNotes();
      return true;
    }
    return false;
  }
  return {
    browserContent,
    setupBrowser,
    isStudyPage,
    navigate,
    renderPopup,
    popup,
    handleClick
  };
};
