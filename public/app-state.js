'use strict';

globalThis.StudyCityControllers ??= {};
// rate is the combo multiplier; brick earnings use this shared base rate.
globalThis.StudyCityControllers.studyBricksPerMinute = rate => 10 * rate;
// The browser in this prototype simulates these pages, not arbitrary real tabs.
// Session exceptions are exact hosts so a different page in the same tab cannot inherit one.
globalThis.StudyCityControllers.studyWebsiteHost = s => s.page === 'Study' ? 'docs.google.com' : ['YouTube', 'Video'].includes(s.page) ? 'youtube.com' : null;
globalThis.StudyCityControllers.isSessionStudyWebsite = s => {
  const host = StudyCityControllers.studyWebsiteHost(s);
  return !!host && s.counted.has(host);
};
globalThis.StudyCityControllers.appState = function () {
  const screenKeys = {
    Onboarding: 'screen-4104-11351',
    Setup: 'screen-4104-11627',
    SetupTimes: 'screen-4104-11627',
    Study: 'screen-4104-11358',
    City: 'city',
    Break: 'screen-4104-11422',
    Return: 'screen-4104-11475',
    Extended: 'screen-4104-11488',
    Away: 'screen-4104-11495',
    Warning: 'screen-4104-11501',
    Recovered: 'screen-4104-11516',
    Paused: 'screen-4104-11523',
    Ended: 'screen-4104-11760'
  };
  const initialState = () => ({
    state: 'Onboarding',
    panelOpen: true,
    tutorial: true,
    studyDuration: 25,
    breakDuration: 5,
    studyCustom: false,
    breakCustom: false,
    studyDraft: null,
    breakDraft: null,
    studyLeft: 25 * 60,
    breakLeft: 5 * 60,
    reminderLeft: 60,
    awayLeft: 60,
    rate: 1,
    earned: 0,
    lastEarned: 250,
    cityFrom: null,
    cityIntroPending: true,
    cityIntroStarted: false,
    cityIntroComplete: false,
    tutorialRewardClaimed: false,
    pendingReward: null,
    studyCompletionNotice: false,
    bricksExplained: false,
    plotExplained: false,
    constructionExplained: false,
    roadExplained: false,
    cityTutorialStep: null,
    studyVariant: null,
    videoForward: false,
    websites: [],
    counted: new Set(), // Exact website hosts allowed for the current study session only.
    page: 'Study',
    activeTab: 'Study',
    tabs: ['Study', 'YouTube'],
    tabPages: {
      Study: 'Study',
      YouTube: 'YouTube'
    },
    history: ['Study'],
    historyIndex: 0,
    bookmark: false,
    popup: null,
    notes: null,
    videoPlaying: false,
    videoSeconds: 0,
    subscribed: false,
    balance: 20,
    infinite: false
  });
  const durationPresets = {
    study: [20, 25, 30],
    break: [5, 10, 15]
  };
  const validDuration = value => Number.isInteger(value) && value >= 1 && value <= 999;
  const parseCustomDuration = text => /^\d{1,3}$/.test(text.trim()) && validDuration(Number(text)) ? Number(text) : null;
  return {
    screenKeys,
    initialState,
    durationPresets,
    validDuration,
    parseCustomDuration
  };
};
