/** Opens the site search from anywhere (navbar, mobile bar, drawer). */
export const SEARCH_EVENT = "zg:open-search";
export const openSearch = () => window.dispatchEvent(new Event(SEARCH_EVENT));
/** Fired with detail true/false when the search dialog opens or closes. */
export const SEARCH_STATE_EVENT = "zg:search-state";
