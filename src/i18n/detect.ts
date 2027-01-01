import { ASKED_ZONES } from "@/lib/consent";

// Sends a first-time visitor to their language. This runs in the browser, not in
// the proxy, so the server's answer depends only on the address and the CDN can
// keep one copy of a page for everyone.
//
// Inlined first in <head>, before anything paints. On /ko and /es it remembers the
// language, as the server's cookie used to. On an English address it looks at the
// remembered language, then the browser's list, and moves on to /ko or /es with the
// query and hash kept. The page is hidden meanwhile so no English shows; if the
// browser brings that hidden page back from its back/forward cache, it loads again.
// With cookies off it stays put, or a switch to English would never hold.
//
// Moving on makes the English page the referrer of the next one. So the real one is
// kept in this tab for that page, which puts it back in document.referrer, where
// PostHog looks for the source of a visit. It is only used right after such a move:
// anyone arriving from another site already has the right referrer. It serves only
// analytics, so it is kept only where they may run (analyticsAllowed in lib/consent.ts).
// Keep the languages in sync with routing.ts.
export const LOCALE_SCRIPT = `(function(){try{var d=document,l=location,p=l.pathname,m=p.match(/^\\/(ko|es)(\\/|$)/),c,a,i,b;
if(m){d.cookie="NEXT_LOCALE="+m[1]+";path=/;samesite=lax";
a=sessionStorage.getItem("referrer");sessionStorage.removeItem("referrer");
if(a!==null&&d.referrer.indexOf(l.origin+"/")===0)Object.defineProperty(d,"referrer",{value:a,configurable:true});return}
if(!navigator.cookieEnabled)return;
c=(d.cookie.match(/(?:^|; )NEXT_LOCALE=(en|ko|es)(?:;|$)/)||[])[1];a=navigator.languages||[];
for(i=0;!c&&i<a.length;i++){b=a[i].split("-")[0].toLowerCase();if(/^(en|ko|es)$/.test(b))c=b}
if(c&&c!=="en"){d.documentElement.style.visibility="hidden";
addEventListener("pageshow",function(e){if(e.persisted)l.reload()});
try{a=localStorage.getItem("analytics-consent");if(a==="full"||a!=="necessary"&&!${ASKED_ZONES}.test(Intl.DateTimeFormat().resolvedOptions().timeZone||""))sessionStorage.setItem("referrer",d.referrer)}catch(e){}
l.replace("/"+c+(p==="/"?"":p)+l.search+l.hash)}}catch(e){}})()`;
