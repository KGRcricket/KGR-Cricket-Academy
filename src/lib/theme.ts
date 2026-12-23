/** Light, dark, or "system": whatever the phone or computer is set to (the default). */
export type Theme = "light" | "dark" | "system";

export const THEME_KEY = "kgr-theme";
export const THEME_EVENT = "kgr-theme";

/**
 * Runs before the page is painted, so it never flashes in the wrong colours. Puts "dark" on
 * <html>, and again whenever the choice changes here, in another tab, or on the device.
 */
export const THEME_SCRIPT = `(function(){try{
var d=document.documentElement,m=matchMedia("(prefers-color-scheme: dark)");
function apply(){var t=null;try{t=localStorage.getItem("${THEME_KEY}")}catch(e){}
d.classList.toggle("dark",t==="dark"||(t!=="light"&&m.matches))}
apply();m.addEventListener("change",apply);addEventListener("storage",apply);addEventListener("${THEME_EVENT}",apply);
}catch(e){}})()`;
