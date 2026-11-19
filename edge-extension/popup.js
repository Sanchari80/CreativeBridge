document.getElementById('open').addEventListener('click', () => {
  chrome.tabs.create({ url: 'https://creative-bridge.vercel.app/' });
});
