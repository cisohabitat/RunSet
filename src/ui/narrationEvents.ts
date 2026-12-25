/** Stop a manual reading when another one starts or any enclosing menu closes. */
export function watchNarration(group: HTMLElement | null, stop: () => void) {
  const onToggle = (event: Event) => {
    const menu = event.target;
    if (menu instanceof HTMLDetailsElement && !menu.open && group && menu.contains(group)) {
      stop();
    }
  };
  // Toggle does not bubble. Capture also covers examples nested inside Help me.
  document.addEventListener("toggle", onToggle, true);
  window.addEventListener("runset-listen", stop);
  return () => {
    document.removeEventListener("toggle", onToggle, true);
    window.removeEventListener("runset-listen", stop);
  };
}
