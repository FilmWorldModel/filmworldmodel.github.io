(() => {
  const button = document.querySelector('.back-to-top');
  if (!button) return;
  button.hidden = false;
  button.addEventListener('click', () => {
    document.querySelector('.site-header .wordmark')?.focus({ preventScroll: true });
    window.scrollTo({
      top: 0,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    });
  });
})();
