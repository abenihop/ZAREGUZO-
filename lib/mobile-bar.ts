/** Public pages that show the mobile bottom bar (Send · Travel · Search). */
const SHOWN = [/^\/$/, /^\/live-journeys/, /^\/routes/, /^\/blog/, /^\/travellers\//, /^\/how-it-works/, /^\/pricing/, /^\/about/, /^\/trust-safety/, /^\/business/, /^\/help/, /^\/hubs/];
export const showsMobileBar = (pathname: string) => SHOWN.some((r) => r.test(pathname));
