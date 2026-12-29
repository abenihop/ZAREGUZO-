/**
 * One-time fade-in-up for blocks marked data-reveal (and the children of
 * data-reveal-stagger grids, 60ms apart) as they scroll into view. Plain
 * IntersectionObserver, started before the page paints so nothing flickers;
 * off when the visitor prefers reduced motion. New content from client-side
 * navigation is picked up by a MutationObserver.
 */
const CODE = `(function(){try{
var d=document.documentElement,w=window;
if(!('IntersectionObserver' in w)||w.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
d.setAttribute('data-reveal-on','');
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){var t=e.target;t.setAttribute('data-in','');io.unobserve(t);setTimeout(function(){t.setAttribute('data-done','');},(parseInt(t.style.getPropertyValue('--reveal-delay'))||0)+450);}});},{rootMargin:'0px 0px -32px 0px',threshold:0.01});
var queued=false;
function scan(){queued=false;
d.querySelectorAll('[data-reveal-stagger]:not([data-rs])').forEach(function(g){g.setAttribute('data-rs','');for(var i=0;i<g.children.length;i++){var c=g.children[i];if(!c.hasAttribute('data-reveal')){c.setAttribute('data-reveal','');c.style.setProperty('--reveal-delay',Math.min(i,8)*60+'ms');}}});
d.querySelectorAll('[data-reveal]:not([data-ro])').forEach(function(el){el.setAttribute('data-ro','');io.observe(el);});}
function queue(){if(!queued){queued=true;(w.requestAnimationFrame||setTimeout)(scan);}}
new MutationObserver(queue).observe(d,{childList:true,subtree:true});
queue();

}catch(e){document.documentElement.removeAttribute('data-reveal-on');}})();`;

export function RevealScript() {
  return <script dangerouslySetInnerHTML={{ __html: CODE }} />;
}
