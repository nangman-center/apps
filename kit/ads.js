// Ad placeholder. No network is connected, so .ad-slot stays hidden and takes no space.
// After approval, set `render` here once. Place slots after the result and share buttons only.
const render = null; // (slotElement) => void

if (render) {
  for (const slot of document.querySelectorAll('.ad-slot')) {
    slot.hidden = false;
    render(slot);
  }
}
