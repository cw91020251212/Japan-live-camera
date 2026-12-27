export function bindQuickScroll(doc: Document, win: Window = window): () => void {
  const controls = doc.createElement('div');
  controls.className = 'atlas-quick-scroll';
  controls.setAttribute('aria-label', '頁面快速捲動');

  const button = (label: string, symbol: string): HTMLButtonElement => {
    const element = doc.createElement('button');
    element.type = 'button';
    element.setAttribute('aria-label', label);
    element.title = label;
    element.innerHTML = `<span aria-hidden="true">${symbol}</span>`;
    return element;
  };

  const up = button('回到頁面頂部', '▲');
  const down = button('前往頁面底部', '▼');
  controls.append(up, down);
  doc.body.append(controls);

  const scroll = (top: number): void => {
    win.scrollTo({ top, behavior: 'instant' });
  };
  up.addEventListener('click', () => scroll(0));
  down.addEventListener('click', () => scroll(Math.max(doc.documentElement.scrollHeight, doc.body.scrollHeight) - win.innerHeight));

  const update = (): void => {
    const height = Math.max(doc.documentElement.scrollHeight, doc.body.scrollHeight);
    const canScroll = height > win.innerHeight + 120;
    up.hidden = !canScroll || win.scrollY <= 160;
    down.hidden = !canScroll || win.scrollY + win.innerHeight >= height - 80;
  };
  win.addEventListener('scroll', update, { passive: true });
  win.addEventListener('resize', update);
  const observer = new MutationObserver(update);
  observer.observe(doc.body, { childList: true, subtree: true });
  update();

  return () => {
    observer.disconnect();
    win.removeEventListener('scroll', update);
    win.removeEventListener('resize', update);
    controls.remove();
  };
}
