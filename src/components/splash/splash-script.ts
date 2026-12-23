/**
 * Runs before the page is painted, so the app never flashes up before the opening
 * animation. Marks <html data-splash="on"> when the animation should play:
 * once per browser tab, only when the app is opened on one of its front pages, and
 * never for people who asked their device for less motion. The public page plays the same
 * animation in its banner, so visitors can read at once, and it counts as played.
 * If it has not started after 4 seconds (slow internet, no WebGL), the app is shown.
 */
export const SPLASH_SCRIPT = `(function(){try{
var d=document.documentElement;
if(location.pathname==="/welcome"){sessionStorage.setItem("kgr-opened","1");return}
if(["/","/login","/portal"].indexOf(location.pathname)<0)return;
if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
if(sessionStorage.getItem("kgr-opened"))return;
sessionStorage.setItem("kgr-opened","1");
d.setAttribute("data-splash","on");
setTimeout(function(){if(d.getAttribute("data-splash")==="on")d.removeAttribute("data-splash")},4000);
}catch(e){}})()`;
