/* Carrusel de Tomwanda: fotos recortadas (hechas con IA) que caen con rebote,
   flotan en capas con profundidad, se inclinan al arrastrar y se "desarman" al tocar. */
window.TomHero = (function () {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ease = "cubic-bezier(.2,.9,.3,1)";

  function start(stage, scene, labelsEl, slides) {
    let cur = -1, items = [], exploded = false, S = 300;
    const measure = () => { S = Math.min(stage.clientWidth, stage.clientHeight * 1.05); };
    measure();
    new ResizeObserver(() => { measure(); items.forEach(place); }).observe(stage);

    function place(it) {
      const d = it.def, ex = exploded && d.ex !== undefined;
      const k = exploded && d.main ? 1.22 : 1;
      const x = (ex ? d.ex : d.x * k) * S / 2, y = (ex ? d.ey : d.y * k) * S / 2;
      const sc = ex ? " scale(" + (d.es !== undefined ? d.es : 1.25) + ")" : "";
      it.el.style.width = d.w * S + "px";
      it.home = `translate3d(${x}px,${y}px,${d.z || 0}px) rotate(${(d.r || 0) + (exploded && d.main ? d.spin || 0 : 0)}deg)${sc}`;
      it.el.style.transform = it.home;
      if (it.lab) { it.lab.style.left = `calc(50% + ${x + (d.lx || 0) * S / 2}px)`; it.lab.style.top = `calc(50% + ${y + (d.ly === undefined ? -.2 : d.ly) * S / 2}px)`; }
    }

    function build(def) {
      const w = document.createElement("div");
      w.className = "it" + (def.main ? " main" : " float") + (def.w < .19 ? " sm" : "");
      if (def.drop) { w.innerHTML = `<i class="drop"></i>`; }
      else if (def.dot) { w.innerHTML = `<i class="dot ${def.dot}"></i>`; }
      else w.innerHTML = `<img src="${def.src}" alt="" draggable="false">`;
      w.style.setProperty("--d", (2.6 + Math.random() * 2).toFixed(2) + "s");
      w.style.setProperty("--a", (Math.random() * -3).toFixed(2) + "s");
      scene.appendChild(w);
      const it = { el: w, def };
      if (def.label) { it.lab = document.createElement("span"); it.lab.textContent = def.label; labelsEl.appendChild(it.lab); }
      place(it);
      return it;
    }

    function dropIn(it, i, dir) {
      if (reduce) return;
      const d = it.def, h = it.home;
      if (d.main) {
        it.el.animate([
          { transform: `translate3d(${dir * 30}px,${-S * 1.4}px,0) rotate(${(d.r || 0) - 50 * dir}deg) scale(.7)`, opacity: 0 },
          { transform: h, opacity: 1, offset: .55 },
          { transform: h.replace(/translate3d\(([^,]+),([^,]+)px/, (m, a, b) => `translate3d(${a},${+b - S * .09}px`), offset: .72 },
          { transform: h, offset: .86 },
          { transform: h.replace(/translate3d\(([^,]+),([^,]+)px/, (m, a, b) => `translate3d(${a},${+b - S * .025}px`), offset: .94 },
          { transform: h }
        ], { duration: 1100, delay: d.delay !== undefined ? d.delay : 120 + i * 110, easing: "cubic-bezier(.45,0,.55,1)", fill: "backwards" });
      } else {
        it.el.animate([
          d.fx !== undefined ? (() => {
            /* salpicadura: sale del bowl, sube en arco y queda flotando */
            const fx = d.fx * S / 2, fy = d.fy * S / 2, hx = d.x * S / 2, hy = d.y * S / 2;
            const mx = fx + (hx - fx) * .6, my = Math.min(fy, hy) - S * (.12 + (i % 3) * .04);
            return { transform: `translate3d(${fx}px,${fy}px,${d.z || 0}px) rotate(${(d.r || 0) - 120}deg) scale(.2)`, opacity: 0 };
          })() : { transform: `translate3d(0,0,0) rotate(${(d.r || 0) + 180}deg) scale(.15)`, opacity: 0 },
          d.fx !== undefined
            ? { transform: `translate3d(${(d.fx + (d.x - d.fx) * .6) * S / 2}px,${(Math.min(d.fy, d.y) - .3 - (i % 3) * .08) * S / 2}px,${d.z || 0}px) rotate(${(d.r || 0) - 40}deg) scale(1.05)`, opacity: 1, offset: .5 }
            : { transform: h + " scale(1.15)", opacity: 1, offset: .7 },
          { transform: h }
        ], { duration: d.fx !== undefined ? 1300 : 900, delay: d.delay !== undefined ? d.delay : 520 + i * 70, easing: d.fx !== undefined ? "cubic-bezier(.25,.8,.35,1)" : ease, fill: "backwards" });
      }
    }

    function show(i, dir) {
      dir = dir || 1;
      const old = items; items = []; exploded = false; scene.classList.remove("open");
      old.forEach((it, j) => {
        const a = reduce ? null : it.el.animate([
          { transform: it.home, opacity: 1 },
          { transform: `translate3d(${-dir * S * 1.3}px,${-S * .25 + j * 6}px,0) rotate(${-dir * 160}deg) scale(.6)`, opacity: 0 }
        ], { duration: 520, delay: j * 25, easing: "cubic-bezier(.5,0,.75,0)", fill: "forwards" });
        if (a) a.onfinish = () => it.el.remove(); else it.el.remove();
      });
      cur = i;
      labelsEl.innerHTML = "";
      slides[i].items.forEach(def => items.push(build(def)));
      items.forEach((it, j) => dropIn(it, j, dir));
    }

    function toggle() {
      exploded = !exploded;
      scene.classList.toggle("open", exploded);
      items.forEach(it => {
        const from = it.el.style.transform;
        place(it);
        if (!reduce) it.el.animate([{ transform: from }, { transform: it.home }], { duration: 650, easing: "cubic-bezier(.3,1.5,.5,1)" });
      });
      return exploded;
    }

    // inclinación 3D al arrastrar el dedo o mover el mouse
    let tx = 0, ty = 0, rx = 0, ry = 0, raf = 0;
    function tick() {
      rx += (ty - rx) * .12; ry += (tx - ry) * .12;
      scene.style.setProperty("--rx", rx.toFixed(2) + "deg");
      scene.style.setProperty("--ry", ry.toFixed(2) + "deg");
      raf = Math.abs(ty - rx) + Math.abs(tx - ry) > .05 ? requestAnimationFrame(tick) : 0;
    }
    function tilt(x, y) { tx = x * 18; ty = -y * 14; if (!raf) raf = requestAnimationFrame(tick); }

    return { show, toggle, tilt, get open() { return exploded; } };
  }
  return { start };
})();
