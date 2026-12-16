/** Close native details menus when the pointer moves to another map area. */
export function bindMapOverlayDismissal(root: HTMLElement): () => void {
  const onPointerDown = (event: PointerEvent): void => {
    const target = event.target;
    const elementConstructor = root.ownerDocument.defaultView?.Element;
    const activeMenu = elementConstructor && target instanceof elementConstructor ? target.closest('details') : null;
    root.querySelectorAll<HTMLDetailsElement>('details[open]').forEach(menu => {
      if (menu !== activeMenu) menu.open = false;
    });
  };
  root.addEventListener('pointerdown', onPointerDown);
  return () => root.removeEventListener('pointerdown', onPointerDown);
}
