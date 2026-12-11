document.querySelectorAll('button').forEach(btn => {
  btn.addEventListener('click', () => {
    window.location.href = btn.dataset.url;
  });
});