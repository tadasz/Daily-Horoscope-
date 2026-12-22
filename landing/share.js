// Share buttons: <button data-share="/path" data-text="message">. Phone share sheet when there is one, else copy the link.
(function () {
  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    var t = document.createElement('textarea');
    t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.appendChild(t); t.select();
    var ok = document.execCommand('copy');
    t.remove();
    return ok ? Promise.resolve() : Promise.reject(new Error('copy'));
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-share]');
    if (!b) return;
    var url = new URL(b.getAttribute('data-share'), location.origin).href;
    var text = b.getAttribute('data-text') || '';
    var touch = window.matchMedia('(pointer: coarse)').matches;
    if (navigator.share && touch) { navigator.share({ text: text, url: url }).catch(function () {}); return; }
    var label = b.getAttribute('data-label') || b.textContent;
    b.setAttribute('data-label', label);
    copy(text + ' ' + url).then(function () { b.textContent = 'Nuoroda nukopijuota'; }, function () { window.prompt('Nukopijuokite nuorodą:', url); })
      .then(function () { setTimeout(function () { b.textContent = label; }, 2200); });
  });
})();
