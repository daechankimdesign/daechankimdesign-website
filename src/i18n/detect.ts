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
// Keep the languages in sync with routing.ts.
export const LOCALE_SCRIPT = `(function(){try{var d=document,l=location,p=l.pathname,m=p.match(/^\\/(ko|es)(\\/|$)/),c,a,i,b;
if(m){d.cookie="NEXT_LOCALE="+m[1]+";path=/;samesite=lax";return}
if(!navigator.cookieEnabled)return;
c=(d.cookie.match(/(?:^|; )NEXT_LOCALE=(en|ko|es)(?:;|$)/)||[])[1];a=navigator.languages||[];
for(i=0;!c&&i<a.length;i++){b=a[i].split("-")[0].toLowerCase();if(/^(en|ko|es)$/.test(b))c=b}
if(c&&c!=="en"){d.documentElement.style.visibility="hidden";
addEventListener("pageshow",function(e){if(e.persisted)l.reload()});
l.replace("/"+c+(p==="/"?"":p)+l.search+l.hash)}}catch(e){}})()`;
