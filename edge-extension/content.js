(() => {
  const APP_URL = 'https://creative-bridge.vercel.app/';
  const CARD_ID = 'creative-bridge-suggestion';
  let dismissedForPage = false;

  const host = window.location.hostname;
  const platform = host.includes('youtube')
    ? 'YouTube'
    : host.includes('imdb')
      ? 'IMDb'
      : 'Behance';

  function dismissCard() {
    const card = document.getElementById(CARD_ID);
    if (card) card.remove();
    dismissedForPage = true;
  }

  function openCreativeBridge() {
    window.open(APP_URL, '_blank', 'noopener,noreferrer');
  }

  function renderCard() {
    if (dismissedForPage || document.getElementById(CARD_ID)) return;

    const card = document.createElement('aside');
    card.id = CARD_ID;
    card.setAttribute('aria-label', 'Creative Bridge suggestion');
    card.innerHTML = `
      <button class="cb-close" type="button" aria-label="Dismiss suggestion">×</button>
      <div class="cb-brand">
        <img src="${chrome.runtime.getURL('icon-128.png')}" alt="" />
        <span>Creative Bridge</span>
      </div>
      <p>Found this on ${platform}? Discover or hire creative talent.</p>
      <button class="cb-open" type="button">Open Creative Bridge</button>
    `;

    card.querySelector('.cb-close').addEventListener('click', dismissCard);
    card.querySelector('.cb-open').addEventListener('click', openCreativeBridge);
    document.documentElement.appendChild(card);
  }

  let navigationTimer;
  function scheduleCard() {
    window.clearTimeout(navigationTimer);
    navigationTimer = window.setTimeout(() => {
      dismissedForPage = false;
      renderCard();
    }, 2500);
  }

  scheduleCard();
  window.addEventListener('popstate', scheduleCard);
  document.addEventListener('yt-navigate-finish', scheduleCard);
})();
