(() => {
  const query = new URLSearchParams(location.search);
  const withQuery = path => query.toString() ? `${path}${path.includes('?') ? '&' : '?'}${query}` : path;
  const product = window.QL_PRODUCT || '';
  const popupBlocker = document.createElement('style');
  popupBlocker.textContent = '#overlay,[id^="hl_main_popup"]{display:none!important;visibility:hidden!important;pointer-events:none!important}';
  document.head.appendChild(popupBlocker);
  const removeLegacyPopups = () => document.querySelectorAll('#overlay').forEach(element => element.remove());
  const isDirectPurchase = value => /\/buy\//i.test(value || '');
  const isDiscount = value => /coupon=|_downsell/i.test(value || '');
  const purchase = async (id, link) => {
    if (link?.dataset.qlProcessing === 'true') return;
    link?.parentElement?.querySelector('[data-ql-error="true"]')?.remove();
    const previous = link ? {
      html: link.innerHTML,
      pointerEvents: link.style.pointerEvents,
      opacity: link.style.opacity,
      cursor: link.style.cursor
    } : null;
    if (link) {
      link.dataset.qlProcessing = 'true';
      link.setAttribute('aria-busy', 'true');
      link.setAttribute('aria-disabled', 'true');
      link.style.pointerEvents = 'none';
      link.style.opacity = '.72';
      link.style.cursor = 'wait';
      link.innerHTML = '<span style="display:inline-flex;align-items:center;justify-content:center;gap:.5em;width:100%">PROCESSING…</span>';
    }
    try {
      const response = await fetch('/api/purchase', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ product: id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'The upgrade could not be completed.');
      location.assign(withQuery(data.next));
    } catch (error) {
      console.error('Upgrade could not be completed', error);
      if (!link || !previous) return;
      link.innerHTML = previous.html;
      link.style.pointerEvents = previous.pointerEvents;
      link.style.opacity = previous.opacity;
      link.style.cursor = previous.cursor;
      delete link.dataset.qlProcessing;
      link.removeAttribute('aria-busy');
      link.removeAttribute('aria-disabled');
      const message = document.createElement('span');
      message.dataset.qlError = 'true';
      message.style.cssText = 'display:block;margin-top:8px;color:#b91c1c;font:600 14px/1.4 Arial,sans-serif;text-align:center';
      message.textContent = error.message || 'The upgrade could not be completed. Please try again.';
      link.after(message);
      setTimeout(() => message.remove(), 8000);
    }
  };
  const handleDestination = (href, link) => {
    if (!isDirectPurchase(href)) return false;
    if (product === 'front') location.assign(withQuery('/checkout?product=front'));
    else purchase(product + (isDiscount(href) ? '_downsell' : ''), link);
    return true;
  };
  const nativeOpen = window.open.bind(window);
  window.open = (url, ...args) => handleDestination(String(url || '')) ? null : nativeOpen(url, ...args);
  document.addEventListener('click', event => {
    const anchor = event.composedPath().find(node => node?.tagName === 'A' && node.href) || event.target.closest?.('a[href]');
    if (!anchor) return;
    const href = anchor.getAttribute('href') || '';
    if (!isDirectPurchase(href)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    handleDestination(href, anchor);
  }, true);
  const normalize = () => document.querySelectorAll('a[href]').forEach(anchor => {
    const href = anchor.getAttribute('href') || '';
    if (href.includes('getqlabs.com/')) anchor.href = href.replace(/^https?:\/\/getqlabs\.com/i, '');
    if (href.includes('getrobinhod.com/')) anchor.href = href.replace(/^https?:\/\/getrobinhod\.com/i, '');
  });
  const showTestPrice = () => {
    if (product !== 'oto1') return;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) walker.currentNode.nodeValue = walker.currentNode.nodeValue.replace(/\$(?:197|97)(?:\.00)?/g, '$1.00');
  };
  normalize();
  showTestPrice();
  removeLegacyPopups();
  new MutationObserver(() => { normalize(); showTestPrice(); removeLegacyPopups(); }).observe(document.documentElement, { subtree: true, childList: true });
})();
