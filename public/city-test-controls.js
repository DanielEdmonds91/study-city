(() => {
  'use strict';
  const frame = document.getElementById('cityFrame');
  const dock = document.getElementById('cityTestControls');
  const outerDock = document.getElementById('prototypeTestControls');
  if (!frame || !dock || !outerDock) return;
  const reset = document.getElementById('testResetCity');
  const infinite = document.getElementById('testInfiniteBricks');
  const finish = document.getElementById('testFinishBuilds');
  let cityDocument = null;
  let cityObserver = null;
  const relayout = () => window.dispatchEvent(new Event('resize'));
  function sync() {
    const visible = !frame.hidden && !!cityDocument && !cityDocument.documentElement.classList.contains('city-guide');
    const changed = dock.hidden === visible;
    dock.hidden = !visible;
    reset.disabled = !visible || !cityDocument.getElementById('resetCity');
    infinite.disabled = !visible || !cityDocument.getElementById('infiniteBricks');
    infinite.checked = !!cityDocument?.getElementById('infiniteBricks')?.checked;
    finish.disabled = !visible || cityDocument.getElementById('finishBuilds')?.disabled !== false;
    if (changed) relayout();
  }
  function bindCity() {
    cityObserver?.disconnect();
    try { cityDocument = frame.contentDocument; } catch { cityDocument = null; }
    if (cityDocument) {
      cityObserver = new MutationObserver(sync);
      cityObserver.observe(cityDocument.documentElement, {attributes: true, attributeFilter: ['class'], subtree: false});
      const finishButton = cityDocument.getElementById('finishBuilds');
      if (finishButton) cityObserver.observe(finishButton, {attributes: true, attributeFilter: ['disabled']});
    }
    sync();
  }
  // Forward to the existing handlers rather than duplicate test/game logic.
  reset.addEventListener('click', () => {
    if (!dock.hidden && !reset.disabled) cityDocument.getElementById('resetCity')?.click();
    sync();
  });
  infinite.addEventListener('change', () => {
    const target = cityDocument?.getElementById('infiniteBricks');
    if (!dock.hidden && !infinite.disabled && target && target.checked !== infinite.checked) target.click();
    sync();
  });
  finish.addEventListener('click', () => {
    if (!dock.hidden && !finish.disabled) cityDocument.getElementById('finishBuilds')?.click();
    sync();
  });
  frame.addEventListener('load', bindCity);
  new MutationObserver(sync).observe(frame, {attributes: true, attributeFilter: ['hidden']});
  new ResizeObserver(relayout).observe(outerDock);
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
    if (event.data?.type === 'study-city-ready') bindCity();
    else if (event.data?.type === 'study-city-change') sync();
  });
  bindCity();
})();
