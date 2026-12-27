/**
 * Styles for a page whose scripts are off or failed to load: everything that waits
 * for a script to bring it in is shown at once. A protected article shows its public
 * opening, without the password block. The last line is for animated tiles under
 * reduced motion, whose still is drawn by a script: the poster shows, or the animation
 * if it has none.
 *
 * The `[style…]` selectors match the inline styles framer-motion writes on the
 * server, spelled exactly as it spells them, so a framer upgrade can break them
 * without an error. The check that catches it: open /, /about, /project and a case
 * study with JavaScript off, and look for text or images that stay hidden.
 */
export const STATIC_CSS = `
:is([style="opacity:0"],[style*="opacity:0;filter"],[style*="opacity:0;transform"]):not([aria-hidden],[aria-live] *,[style^="z-index"]),[data-top-bar] [style="transform:translateY(-64px)"]{opacity:1!important;transform:none!important;filter:none!important}
img:is([class*=" opacity-0"],[style^="opacity:0;transition"]){opacity:1!important}
[style="grid-template-rows:0fr"]{grid-template-rows:1fr!important}
.dg :is(.dg-part,.dg-fade,.dg-draw,.dg-line,.dg-grow,.dg-flag-cloth){opacity:1!important;transform:none!important;clip-path:none!important;stroke-dashoffset:0!important}
.hw-item,.hw-tape{opacity:1!important}
.hw-item:nth-of-type(1){--cx:22%;--cy:22%}.hw-item:nth-of-type(2){--cx:78%;--cy:20%}.hw-item:nth-of-type(3){--cx:23%;--cy:67%}.hw-item:nth-of-type(4){--cx:77%;--cy:69%}.hw-item:nth-of-type(5){--cx:50%;--cy:76%}
.reveal-content{margin-bottom:0!important}footer{position:relative!important}
@media(max-width:639px){[style="opacity:0;transform:translateY(-56px)"]{top:auto;bottom:40px}}
.pp-pile{position:relative!important;display:flex;flex-wrap:wrap;gap:24px;padding:40px 0}.pp-pile>*{position:static!important;width:120px!important}
@media(prefers-reduced-motion:reduce){canvas+img{opacity:1!important}canvas~[aria-hidden]~img{opacity:0!important}}
`;

/**
 * Turns those styles on when one of the page's own scripts fails to load, since a
 * single missing file stops all of them. Later failures are left alone: by then the
 * page is running.
 */
export const STATIC_FALLBACK_SCRIPT = `addEventListener("error",function f(e){var s=e.target;if(document.readyState!=="complete"&&s.tagName==="SCRIPT"&&s.src.includes("/_next/")){removeEventListener("error",f,true);document.head.insertAdjacentHTML("beforeend",document.getElementById("static-css").textContent)}},true)`;
