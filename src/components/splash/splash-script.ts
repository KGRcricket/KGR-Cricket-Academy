/**
 * Runs before the page is painted, so the app never flashes up before the opening
 * animation. Marks <html data-splash="on"> when the animation should play:
 * once a day on each device, only when the app is opened on one of its front pages, and
 * never for people who asked their device for less motion. The public page plays the same
 * animation in its banner, so visitors can read at once, and it counts as played.
 * If it has not started after 2.5 seconds (slow internet, no WebGL), the app is shown.
 */
export const SPLASH_SCRIPT = `(function(){try{
var d=document.documentElement;
var today=new Date().toDateString();
if(location.pathname==="/welcome"){localStorage.setItem("kgr-opened",today);return}
if(["/","/login","/portal"].indexOf(location.pathname)<0)return;
if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
if(localStorage.getItem("kgr-opened")===today)return;
localStorage.setItem("kgr-opened",today);
d.setAttribute("data-splash","on");
setTimeout(function(){if(d.getAttribute("data-splash")==="on")d.removeAttribute("data-splash")},2500);
}catch(e){}})()`;
