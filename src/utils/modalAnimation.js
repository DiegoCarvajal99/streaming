// Anima el cierre de cualquier modal (`fixed inset-0 flex`): React ya lo quito, asi que se anima una copia.
export function animateModalClose() {
  const scrolls = new WeakMap();
  document.addEventListener('scroll', (e) => scrolls.set(e.target, e.target.scrollTop), true);
  new MutationObserver((mutations) => {
    for (const node of mutations.flatMap((m) => [...m.removedNodes])) {
      if (!node.matches?.('.fixed.inset-0.flex:not(.modal-out)')) continue;
      const copy = node.cloneNode(true);
      copy.classList.add('modal-out');
      copy.inert = true;
      document.body.appendChild(copy);
      const copies = copy.querySelectorAll('*');
      node.querySelectorAll('*').forEach((el, i) => { if (scrolls.get(el)) copies[i].scrollTop = scrolls.get(el); });
      setTimeout(() => copy.remove(), 200);
    }
  }).observe(document.getElementById('root'), { childList: true, subtree: true });
}
