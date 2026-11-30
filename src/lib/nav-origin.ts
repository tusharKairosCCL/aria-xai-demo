// Remembers whether the next navigation came from the menus (rail, section panel, search)
// or from a link inside a page, so in-page journeys can offer a way back.
let viaMenu = false;
export const markMenuNav = () => {
  viaMenu = true;
};
export const consumeMenuNav = () => {
  const v = viaMenu;
  viaMenu = false;
  return v;
};
