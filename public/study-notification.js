'use strict';

globalThis.StudyCityControllers ??= {};
globalThis.StudyCityControllers.studyNotification = function ({s, stage, surface, onOpen, document = globalThis.document}) {
  let notice = null;
  const wanted = () => s.studyCompletionNotice && s.state === 'City' && !s.panelOpen;
  function remove() { notice?.remove(); notice = null; }
  function dismiss() { s.studyCompletionNotice = false; remove(); }
  function position() {
    if (!notice) return;
    const anchor = surface.querySelector('[data-name$="/Toolbar timer"]') || surface.querySelector('[data-name$="/Reopen Study City"]') || surface.querySelector('[data-name="Study City extension"]');
    if (!anchor) { notice.hidden = true; return; }
    notice.hidden = false;
    const bounds = stage.getBoundingClientRect(), button = anchor.getBoundingClientRect();
    const scale = bounds.width / (stage.offsetWidth || 1512) || 1;
    const width = notice.offsetWidth || 280, height = notice.offsetHeight || 88;
    const stageWidth = bounds.width / scale, stageHeight = bounds.height / scale;
    const right = (button.right - bounds.left) / scale;
    const left = Math.max(8, Math.min(stageWidth - width - 8, right - width));
    const top = Math.max(8, Math.min(stageHeight - height - 8, (button.bottom - bounds.top) / scale + 9));
    notice.style.left = left + 'px'; notice.style.top = top + 'px';
    const center = (button.left + button.width / 2 - bounds.left) / scale;
    notice.style.setProperty('--study-notice-pointer', Math.max(16, Math.min(width - 16, center - left)) + 'px');
  }
  function sync() {
    if (!wanted()) { remove(); return; }
    if (notice) { position(); return; }
    notice = document.createElement('section');
    notice.id = 'studyCompleteNotice'; notice.className = 'study-complete-notice';
    notice.setAttribute('role', 'status'); notice.setAttribute('aria-live', 'polite');
    const open = document.createElement('button');
    open.type = 'button'; open.className = 'study-complete-open';
    open.setAttribute('aria-label', 'Time for a break! Open Study City');
    const title = document.createElement('strong'); title.textContent = 'Time for a break!';
    const detail = document.createElement('span'); detail.textContent = 'Study session complete. Open Study City.';
    open.append(title, detail);
    open.addEventListener('click', event => {event.stopPropagation(); dismiss(); onOpen();});
    const close = document.createElement('button');
    close.type = 'button'; close.className = 'study-complete-dismiss'; close.innerHTML = "<svg data-icon-variant=\"duotone\" data-icon-id=\"close\" aria-hidden=\"true\"  xmlns=\"http://www.w3.org/2000/svg\" width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\"><path d=\"m7.2 5.1 4.8 4.8 4.8-4.8 2.1 2.1-4.8 4.8 4.8 4.8-2.1 2.1-4.8-4.8-4.8 4.8-2.1-2.1 4.8-4.8-4.8-4.8Z\" fill=\"#59616E\"/></svg>";
    close.setAttribute('aria-label', 'Dismiss study notification');
    close.addEventListener('click', event => {event.stopPropagation(); dismiss();});
    notice.append(open, close); stage.append(notice); position();
    // This is a polite, non-modal notice: never focus it or move the document.
  }
  return {sync, position, dismiss};
};
