/** Opens the site search from anywhere (navbar, mobile bar, drawer). */
export const SEARCH_EVENT = "zg:open-search";
export const openSearch = () => window.dispatchEvent(new Event(SEARCH_EVENT));
