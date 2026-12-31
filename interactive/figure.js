'use strict';
// Each Reader pane owns its model, controls and current selection.
function createPlateControls($, element) {
  const INV_SQRT2PI = 1 / Math.sqrt(2 * Math.PI);

  // P(N ≤ x) for a standard normal N, to double precision and accurate in the lower tail (Hart 1968).
  function lower(x) {
    const a = Math.abs(x);
    let tail = 0;
    if (a < 7.07106781186547) {
      const top = [0.0352624965998911, 0.700383064443688, 6.37396220353165, 33.912866078383, 112.079291497871, 221.213596169931, 220.206867912376];
      const bottom = [0.0883883476483184, 1.75566716318264, 16.064177579207, 86.7807322029461, 296.564248779674, 637.333633378831, 793.826512519948, 440.413735824752];
      const horner = list => list.reduce((sum, c) => sum * a + c, 0);
      tail = Math.exp(-a * a / 2) * horner(top) / horner(bottom);
    } else if (a < 38) {
      tail = phi(a) / (a + 1 / (a + 2 / (a + 3 / (a + 4 / (a + 0.65)))));
    }
    return x > 0 ? 1 - tail : tail;
  }

  // P(lo < N < hi), without cancellation in the upper tail.
  function between(lo, hi) {
    return lo > 0 ? lower(-lo) - lower(-hi) : lower(hi) - lower(lo);
  }

  // An antiderivative of lower.
  function primitive(x) {
    return x * lower(x) + phi(x);
  }

  function phi(z) {
    return INV_SQRT2PI * Math.exp(-0.5 * z * z);
  }

  const scenes = {
    shells:
      '<p>Two letters, so the local density <i>f</i> lives on a line. It is constant on a ball of radius <i>R</i>, with the largest height that the scale <i>λ</i> allows. Change the ratio <i>C</i> of observed to released letters and compare <i>w</i>(<i>u</i>) with <i>t</i> outside the ball.</p>' +
      '<div class="figure-controls pm-presets">' +
        '<div id="cPresets" role="group" aria-label="Sample ratio presets">' +
          '<button type="button" data-c="1"><i>C</i> = 1</button>' +
          '<button type="button" data-c="3"><i>C</i> = 3</button>' +
          '<button type="button" data-c="inf"><i>C</i> = ∞</button>' +
        '</div>' +
        '<button type="button" id="bestBall">Best ball <i>R</i></button>' +
        '<button type="button" id="outerShell" aria-pressed="false">Add outer shell</button>' +
      '</div>' +
      '<div class="pm-sliders">' +
        '<label for="sliderC"><span><i>C</i> = <output id="valC"></output></span><input id="sliderC" type="range" min="1" max="10" step="0.2" value="3"></label>' +
        '<label for="sliderLam"><span><i>λ</i> = <output id="valLam"></output></span><input id="sliderLam" type="range" min="0.5" max="8" step="0.1" value="3"></label>' +
        '<label for="sliderR"><span><i>R</i> = <output id="valR"></output></span><input id="sliderR" type="range" min="0.2" max="3" step="0.05" value="1.2"></label>' +
      '</div>' +
      '<svg id="shellsSvg" viewBox="0 0 460 285" role="img" aria-label="The target, the smoothed density, the local density and the value w on a line"></svg>' +
      '<p id="result" class="figure-result" role="status"></p>' +
      '<p id="detail" class="pm-detail"></p>',

    band:
      '<p>For <i>N</i> = 3 binary draws, privacy puts every output law of the simulator between a common floor <i>g</i> = (<i>u</i>, <i>v</i>, <i>v</i>, <i>u</i>) and the cap <i>ag</i>. The bars show the target <i>P</i><sub><i>p</i></sub><sup>3</sup>, which can leave this band. The error is the larger of two misfits, target mass above the cap and floor mass above the target.</p>' +
      '<div class="figure-controls pm-presets">' +
        '<div id="aPresets" role="group" aria-label="Privacy factor presets">' +
          '<button type="button" data-a="1"><i>a</i> = 1</button>' +
          '<button type="button" data-a="10.6"><i>a</i> = 53/5</button>' +
          '<button type="button" data-a="16"><i>a</i> = 16</button>' +
        '</div>' +
        '<div id="pPresets" role="group" aria-label="Bernoulli parameter presets">' +
          '<button type="button" data-p="0"><i>p</i> = 0</button>' +
          '<button type="button" data-p="0.3333333333"><i>p</i> = 1/3</button>' +
          '<button type="button" data-p="0.5"><i>p</i> = 1/2</button>' +
        '</div>' +
      '</div>' +
      '<div class="pm-sliders">' +
        '<label for="sliderA"><span><i>a</i> = <i>e</i><sup><i>ε</i></sup> = <output id="valA"></output></span><input id="sliderA" type="range" min="1" max="20" step="0.1" value="6"></label>' +
        '<label for="sliderP"><span><i>p</i> = <output id="valP"></output></span><input id="sliderP" type="range" min="0" max="1" step="0.01" value="0.5"></label>' +
      '</div>' +
      '<svg id="bandSvg" viewBox="0 -14 460 229" role="img" aria-label="Four-bar privacy band for three binary outputs"></svg>' +
      '<p id="result" class="figure-result" role="status"></p>' +
      '<p id="detail" class="pm-detail"></p>'
  };

  let current = null;

  function show(scene) {
    if (!scene || !scenes[scene]) {
      current = null;
      return;
    }
    const model = $('model');
    const plate = model.firstElementChild;
    const heading = { figtitle: $('figtitle')?.textContent, kind: $('kind')?.textContent, caption: $('caption').textContent };
    const box = element('div', '', 'figure-body pm-figure');
    box.innerHTML = scenes[scene];
    const caption = scene === 'shells'
      ? 'Top: the target \\(\\varphi\\) (blue), the smoothed density \\(G*f\\) (rust) and their overlap (shaded). Bottom: \\(f\\) (rust) and, for finite \\(C\\), the chance \\(w(u)\\) (blue) that mass from \\(u\\) lands where \\(G*f<\\varphi\\). The dashed line is \\(t=\\int wf\\).'
      : 'Exact three-draw minimax error \\(R=1-B_{\\mathrm{law}}(3,a)=\\max\\{\\tfrac{7}{4(a+2)},\\tfrac{17}{9(a+3)}\\}\\), switching at \\(a=53/5\\).';

    // The printed plate stays one click away.
    let showingPlate = false, toggle = null;
    function mount() {
      model.replaceChildren(showingPlate ? plate : box);
      if ($('figtitle')) $('figtitle').textContent = showingPlate ? heading.figtitle : 'Interactive figure';
      if ($('kind')) $('kind').textContent = showingPlate ? heading.kind : '';
      $('caption').textContent = showingPlate ? heading.caption : caption;
      if (toggle) toggle.textContent = showingPlate ? 'Use the interactive figure' : 'Show the printed plate';
    }
    if (plate && $('choices')) {
      toggle = element('button', '');
      toggle.type = 'button';
      toggle.onclick = () => { showingPlate = !showingPlate; mount(); };
      $('choices').append(toggle);
    }
    mount();

    const el = id => box.querySelector('#' + id);

    if (scene === 'shells') {
      runShells(el);
    } else if (scene === 'band') {
      runBand(el);
    }
    const inner = current;
    current = {
      save: () => ({ ...inner.save(), showingPlate }),
      restore: s => { showingPlate = Boolean(plate && s.showingPlate); mount(); inner.restore(s); }
    };
  }

  function runShells(el) {
    let C = 3;
    let isInf = false;
    let lam = 3;
    let R = 1.2;
    let useOuter = false;

    const FAR = 14;       // beyond this radius both densities are below 1e-42
    const VIEW_X = 4.5;
    const LAST = 4.45;    // a shell drawn in the picture ends here at the latest
    const GAIN = 2e-5;    // the smallest gain that the text reports

    // Overlap, threshold and marginal value of f = h 1_S for S given by its intervals, at finite C.
    // The crossings of G*f and φ are bisected and every integral between them is in closed form.
    function evaluate(intervals, exact = true) {
      const step = exact ? 0.02 : 0.05;
      const s = Math.sqrt(C);
      let vol = 0;
      for (const [a, b] of intervals) vol += b - a;
      const h = 1 / (vol + 1 / lam);
      const smooth = z => {
        let sum = 0;
        for (const [a, b] of intervals) sum += between(s * (a - z), s * (b - z));
        return h * sum;
      };
      const lifted = z => smooth(z) - phi(z);
      // Grid points, and the turning points where G*f and φ come close and may cross twice within one step.
      const count = Math.round(FAR / step), nodes = [];
      let p = lifted(0), q = lifted(step);
      nodes.push([0, p]);
      for (let i = 1; i < count; i++) {
        const n = lifted((i + 1) * step);
        if (exact && Math.abs(q) < 0.01 && Math.sign(p) === Math.sign(q) && Math.sign(q) === Math.sign(n) && Math.abs(q) <= Math.abs(p) && Math.abs(q) <= Math.abs(n)) {
          let lo = (i - 1) * step, hi = (i + 1) * step;
          for (let k = 0; k < 40; k++) {
            const a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3;
            if (Math.sign(q) * (lifted(a) - lifted(b)) > 0) lo = a; else hi = b;
          }
          nodes.push([(lo + hi) / 2, lifted((lo + hi) / 2)]);
        } else {
          nodes.push([i * step, q]);
        }
        p = q;
        q = n;
      }
      nodes.push([FAR, q]);
      const deficit = [];
      let mass = 0, t = 0, start = 0, before = nodes[0][1];
      const close = end => {
        if (before < 0) {
          let part = 0;
          for (const [a, b] of intervals)
            part += primitive(s * (b - start)) - primitive(s * (b - end)) - primitive(s * (a - start)) + primitive(s * (a - end));
          t += 2 * h * part / s;
          deficit.push([start, end]);
        } else {
          mass += 2 * between(start, end);
        }
      };
      for (let i = 1; i < nodes.length; i++) {
        const [z, now] = nodes[i];
        if ((now < 0) !== (before < 0)) {
          let lo = nodes[i - 1][0], hi = z;
          for (let k = 0; k < 48; k++) {
            const mid = (lo + hi) / 2;
            if ((lifted(mid) < 0) === (before < 0)) lo = mid; else hi = mid;
          }
          close(hi);
          start = hi;
          before = now;
        }
      }
      close(FAR);
      if (deficit.length && deficit.at(-1)[1] === FAR) deficit.at(-1)[1] = Infinity;
      const w = u => {
        let sum = 0;
        for (const [a, b] of deficit) sum += between(s * (a - u), s * (b - u)) + between(s * (-b - u), s * (-a - u));
        return sum;
      };
      return { h, mass: h * vol, H: mass + t, t, smooth, w };
    }

    // The known law: nothing is smoothed, and the overlap is that of φ with h 1_{|u|<R}.
    function evaluateKnown() {
      const h = 1 / (2 * R + 1 / lam);
      const cut = Math.min(R, clipRadius(h));
      return { h, mass: 2 * R * h, H: 2 * (h * cut + between(cut, R)), smooth: z => Math.abs(z) < R ? h : 0 };
    }
    function clipRadius(h) {
      return h < phi(0) ? Math.sqrt(-2 * Math.log(h / phi(0))) : 0;
    }
    // B_∞(λ) is the common value of 1 - h/λ and F(h).
    function knownOptimum() {
      let lo = 0, hi = phi(0);
      for (let k = 0; k < 60; k++) {
        const h = (lo + hi) / 2, r = clipRadius(h);
        if (2 * (h * r + between(r, Infinity)) < 1 - h / lam) lo = h; else hi = h;
      }
      return 1 - lo / lam;
    }

    const ball = r => [[-r, r]];
    const withShell = (a, b) => [[-R, R], [a, b], [-b, -a]];

    function bestBall() {
      const keep = R;
      const score = r => {
        R = r;
        return isInf ? evaluateKnown().H : evaluate(ball(r), false).H;
      };
      let best = 0.2, top = -1;
      for (let i = 0; i <= 56; i++) {
        const r = 0.2 + 0.05 * i, H = score(r);
        if (H > top) { top = H; best = r; }
      }
      let lo = Math.max(0.2, best - 0.05), hi = Math.min(3, best + 0.05);
      const golden = (Math.sqrt(5) - 1) / 2;
      for (let k = 0; k < 40; k++) {
        const a = hi - golden * (hi - lo), b = lo + golden * (hi - lo);
        if (score(a) < score(b)) lo = a; else hi = b;
      }
      R = keep;
      return (lo + hi) / 2;
    }

    // The best separate shell that a grid and a pattern search find in the picture.
    function findShell(alone) {
      const first = R + 0.05;
      const score = (a, width) => a < first || width < 0.002 || a + width > LAST ? -1 : evaluate(withShell(a, a + width), false).H;
      let a = 0, width = 0, top = -1;
      for (let x = first; x < LAST; x += 0.15)
        for (const y of [0.01, 0.04, 0.12, 0.3]) {
          const H = score(x, y);
          if (H > top) { top = H; a = x; width = y; }
        }
      if (top < 0) return null;
      for (let move = 0.08; move > 0.0005; move /= 2)
        for (let again = true; again;) {
          again = false;
          for (const [x, y] of [[a + move, width], [a - move, width], [a, width + move], [a, width - move], [a - move, width + move], [a + move, width - move]]) {
            const H = score(x, y);
            if (H > top + 1e-12) { top = H; a = x; width = y; again = true; }
          }
        }
      const res = evaluate(withShell(a, a + width));
      return res.H - alone.H >= GAIN ? { a, b: a + width, res } : null;
    }

    // The first radius beyond the ball, within the picture, where w exceeds t.
    function worthRadius(res) {
      for (let i = Math.round(R * 100) + 1; i <= 100 * VIEW_X; i++)
        if (res.w(i / 100) > res.t) return i / 100;
      return null;
    }

    function describe(alone, shell) {
      if (isInf)
        return 'At C = ∞ the law is known and nothing is smoothed, so G * f = f. The best density is min(φ, h₀), with overlap ' + knownOptimum().toFixed(4) + '. A constant density on a set stays below that.';
      if (C === 1)
        return 'At C = 1 the value w(u) falls strictly with |u|, so the points with w > t form one ball. The best shape is a ball.';
      if (shell)
        return 'The shell ' + shell.a.toFixed(2) + ' < |u| < ' + shell.b.toFixed(2) + ' raises the overlap from ' + alone.H.toFixed(5) + ' to ' + shell.res.H.toFixed(5) + '.';
      if (useOuter)
        return 'The search found no separate shell in this picture that raises the overlap by 0.00002 or more.';
      if (alone.w(R) > alone.t + 5e-4)
        return 'At the edge of the ball w is above t, so a slightly larger ball is better. Try “Best ball R”.';
      const worth = worthRadius(alone);
      if (worth !== null)
        return 'At |u| = ' + worth.toFixed(2) + ', beyond the ball, w is above t. Mass is worth placing there, and a thin enough shell raises the overlap. Try “Add outer shell”.';
      return 'Beyond the ball w stays at or below t in this picture. It exceeds t farther out, since w(u) → 1 and t < 1.';
    }

    function draw() {
      el('sliderC').value = String(C);
      el('sliderC').disabled = isInf;
      el('valC').textContent = isInf ? '∞' : C.toFixed(1);
      el('sliderLam').value = String(lam);
      el('valLam').textContent = lam.toFixed(1);
      el('sliderR').value = String(R);
      el('valR').textContent = R.toFixed(2);

      for (const b of el('cPresets').querySelectorAll('button')) {
        const active = b.dataset.c === 'inf' ? isInf : !isInf && Number(b.dataset.c) === C;
        b.setAttribute('aria-pressed', String(active));
      }

      const alone = isInf ? evaluateKnown() : evaluate(ball(R));
      const shell = useOuter && !isInf && C > 1 ? findShell(alone) : null;
      const intervals = shell ? withShell(shell.a, shell.b) : ball(R);
      const res = shell ? shell.res : alone;

      const outerBtn = el('outerShell');
      outerBtn.disabled = isInf || C === 1;
      outerBtn.setAttribute('aria-pressed', String(useOuter));

      // Two aligned panels share the axis u, z in [-VIEW_X, VIEW_X].
      const W = 460, padL = 36, padR = 14, plotW = W - padL - padR;
      const topY0 = 16, topH = 104, topBase = topY0 + topH;
      const botY0 = 152, botH = 104, botBase = botY0 + botH;
      const xOf = x => padL + ((x + VIEW_X) / (2 * VIEW_X)) * plotW;
      const maxTop = Math.max(0.44, isInf ? res.h * 1.05 : 0);
      const yTop = v => topBase - (Math.min(v, maxTop) / maxTop) * topH;
      const maxBot = Math.max(1.05, res.h * 1.15);
      const yBot = v => botBase - (Math.min(v, maxBot) / maxBot) * botH;

      const NS = 180;
      const phiPts = [], gfPts = [], ovPts = [], wPts = [];
      for (let i = 0; i <= NS; i++) {
        const x = -VIEW_X + (2 * VIEW_X * i) / NS;
        const px = xOf(x).toFixed(1);
        const pv = phi(x), gv = res.smooth(x);
        phiPts.push(px + ',' + yTop(pv).toFixed(1));
        gfPts.push(px + ',' + yTop(gv).toFixed(1));
        ovPts.push(px + ',' + yTop(Math.min(pv, gv)).toFixed(1));
        if (!isInf) wPts.push(px + ',' + yBot(res.w(x)).toFixed(1));
      }
      const ovPoly = xOf(-VIEW_X).toFixed(1) + ',' + topBase + ' ' + ovPts.join(' ') + ' ' + xOf(VIEW_X).toFixed(1) + ',' + topBase;

      const fBars = intervals.map(([a, b]) => {
        const xa = xOf(a), xb = xOf(b), y = yBot(res.h);
        return '<rect class="pm-fbar" x="' + xa.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + Math.max(0.5, xb - xa).toFixed(1) + '" height="' + (botBase - y).toFixed(1) + '"/>';
      }).join('');

      const ticks = [-4, -2, 0, 2, 4].map(v => {
        const x = xOf(v).toFixed(1);
        return '<line class="pm-tick" x1="' + x + '" y1="' + botBase + '" x2="' + x + '" y2="' + (botBase + 4) + '"/>' +
          '<text class="pm-axis-label" x="' + x + '" y="' + (botBase + 16) + '" text-anchor="middle">' + v + '</text>';
      }).join('');

      const rX = xOf(R).toFixed(1);
      const mrX = xOf(-R).toFixed(1);
      const tY = isInf ? '' : yBot(res.t).toFixed(1);

      el('shellsSvg').innerHTML =
        '<line class="pm-axis" x1="' + padL + '" y1="' + topBase + '" x2="' + (W - padR) + '" y2="' + topBase + '"/>' +
        '<line class="pm-axis" x1="' + xOf(0).toFixed(1) + '" y1="' + topY0 + '" x2="' + xOf(0).toFixed(1) + '" y2="' + topBase + '"/>' +
        '<polygon class="pm-overlap" points="' + ovPoly + '"/>' +
        '<polyline class="pm-phi" points="' + phiPts.join(' ') + '"/>' +
        '<polyline class="pm-gf" points="' + gfPts.join(' ') + '"/>' +
        '<text class="pm-panel-title" x="' + (padL + 2) + '" y="' + (topY0 + 10) + '">Output z</text>' +
        '<text class="pm-legend-cool" x="' + (W - padR) + '" y="' + (topY0 + 10) + '" text-anchor="end">φ</text>' +
        '<text class="pm-legend-warm" x="' + (W - padR - 18) + '" y="' + (topY0 + 10) + '" text-anchor="end">G * f</text>' +
        // The guides leave out the row of labels between the panels.
        [rX, mrX].map(x => [[topY0, topBase], [botY0, botBase]].map(([from, to]) =>
          '<line class="pm-guide" x1="' + x + '" y1="' + from + '" x2="' + x + '" y2="' + to + '"/>').join('')).join('') +
        '<line class="pm-axis" x1="' + padL + '" y1="' + botBase + '" x2="' + (W - padR) + '" y2="' + botBase + '"/>' +
        '<line class="pm-axis" x1="' + xOf(0).toFixed(1) + '" y1="' + botY0 + '" x2="' + xOf(0).toFixed(1) + '" y2="' + botBase + '"/>' +
        fBars +
        (isInf ? '' :
          '<line class="pm-thresh" x1="' + padL + '" y1="' + tY + '" x2="' + (W - padR) + '" y2="' + tY + '"/>' +
          '<text class="pm-thresh-label" x="' + (padL - 4) + '" y="' + (Number(tY) + 3).toFixed(1) + '" text-anchor="end">t</text>' +
          '<polyline class="pm-w" points="' + wPts.join(' ') + '"/>' +
          '<text class="pm-legend-cool" x="' + (W - padR) + '" y="' + (botY0 - 6) + '" text-anchor="end">w(u)</text>') +
        '<text class="pm-panel-title" x="' + (padL + 2) + '" y="' + (botY0 - 6) + '">Input u</text>' +
        '<text class="pm-legend-warm" x="' + (W - padR - 44) + '" y="' + (botY0 - 6) + '" text-anchor="end">f(u)</text>' +
        ticks;

      el('result').textContent = 'Overlap H(f) = ' + res.H.toFixed(4) + ' · height h = ' + res.h.toFixed(3) +
        (isInf ? '' : ' · threshold t = ' + res.t.toFixed(3));
      el('detail').textContent = describe(alone, shell);
    }

    el('sliderC').oninput = e => { isInf = false; C = Number(e.target.value); if (C === 1) useOuter = false; draw(); };
    el('sliderLam').oninput = e => { lam = Number(e.target.value); draw(); };
    el('sliderR').oninput = e => { R = Number(e.target.value); draw(); };
    for (const b of el('cPresets').querySelectorAll('button')) {
      b.onclick = () => {
        isInf = b.dataset.c === 'inf';
        if (!isInf) C = Number(b.dataset.c);
        if (isInf || C === 1) useOuter = false;
        draw();
      };
    }
    el('bestBall').onclick = () => { R = bestBall(); draw(); };
    el('outerShell').onclick = () => { if (!isInf && C > 1) { useOuter = !useOuter; draw(); } };

    current = {
      save: () => ({ scene: 'shells', C, isInf, lam, R, useOuter }),
      restore: s => { C = s.C; isInf = s.isInf; lam = s.lam; R = s.R; useOuter = s.useOuter; draw(); }
    };
    draw();
  }

  function runBand(el) {
    let a = 6.0;
    let p = 0.5;
    const SWITCH = 53 / 5; // 10.6

    function draw() {
      el('sliderA').value = String(a);
      el('valA').textContent = a.toFixed(1) + ' (ε = ' + Math.log(a).toFixed(2) + ')';
      el('sliderP').value = String(p);
      el('valP').textContent = Math.abs(p - 1 / 3) < 1e-6 ? '1/3' : p.toFixed(2);

      for (const b of el('aPresets').querySelectorAll('button')) {
        b.setAttribute('aria-pressed', String(Number(b.dataset.a) === a));
      }
      for (const b of el('pPresets').querySelectorAll('button')) {
        b.setAttribute('aria-pressed', String(Number(b.dataset.p) === p));
      }

      const rMid = 7 / (4 * (a + 2));
      const rSing = 17 / (9 * (a + 3));
      const R = Math.max(rMid, rSing);
      const u = (1 - R) / a;
      const v = Math.max((0.75 - R) / 2, 4 / 9 - R) / a;
      const g = [u, v, v, u];
      const ag = g.map(val => a * val);
      const x = 2 * u + 2 * v;
      const q = 1 - p;
      const P = [q * q * q, 3 * p * q * q, 3 * p * p * q, p * p * p];

      let ovG = 0, ovAG = 0;
      for (let y = 0; y < 4; y++) {
        ovG += Math.min(P[y], g[y]);
        ovAG += Math.min(P[y], ag[y]);
      }
      const bestOv = Math.min(1 - x + ovG, ovAG);
      const errP = 1 - bestOv;

      // SVG 4-bar chart
      const W = 460, padL = 42, padR = 16, topY = 18, plotH = 160, baseY = topY + plotH;
      const plotW = W - padL - padR;
      const slotW = plotW / 4;
      const yOf = val => baseY - Math.min(val, 1) * plotH;

      let grid = '';
      for (const tick of [0, 0.25, 0.5, 0.75, 1]) {
        const ty = yOf(tick).toFixed(1);
        grid += '<line class="pm-grid" x1="' + padL + '" y1="' + ty + '" x2="' + (W - padR) + '" y2="' + ty + '"/>' +
          '<text class="pm-axis-label" x="' + (padL - 5) + '" y="' + (Number(ty) + 4).toFixed(1) + '" text-anchor="end">' + tick.toFixed(2) + '</text>';
      }

      let bars = '';
      for (let y = 0; y < 4; y++) {
        const cx = padL + (y + 0.5) * slotW;
        const bw = slotW * 0.54;
        const bx = cx - bw / 2;
        const yFloor = yOf(g[y]);
        const yCap = yOf(Math.min(1, ag[y]));
        const yP = yOf(P[y]);

        // Shaded privacy band [g(y), min(1, ag(y))]
        bars += '<rect class="pm-band-box" x="' + (bx - 5).toFixed(1) + '" y="' + yCap.toFixed(1) + '" width="' + (bw + 10).toFixed(1) + '" height="' + Math.max(1, yFloor - yCap).toFixed(1) + '"/>';
        // Target P_p^3(y) bar
        bars += '<rect class="pm-pbar" x="' + bx.toFixed(1) + '" y="' + yP.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(0.5, baseY - yP).toFixed(1) + '"/>';
        // Floor g(y) and cap ag(y) ticks
        bars += '<line class="pm-floor" x1="' + (bx - 7).toFixed(1) + '" y1="' + yFloor.toFixed(1) + '" x2="' + (bx + bw + 7).toFixed(1) + '" y2="' + yFloor.toFixed(1) + '"/>';
        bars += '<line class="pm-cap" x1="' + (bx - 7).toFixed(1) + '" y1="' + yCap.toFixed(1) + '" x2="' + (bx + bw + 7).toFixed(1) + '" y2="' + yCap.toFixed(1) + '"/>';
        // The value stands above the plot, clear of the bars and of the floor and cap lines.
        bars += '<text class="pm-axis-label" x="' + cx.toFixed(1) + '" y="' + (baseY + 18) + '" text-anchor="middle">y = ' + y + '</text>';
        bars += '<text class="pm-bar-val" x="' + cx.toFixed(1) + '" y="' + (topY - 15) + '" text-anchor="middle">' + P[y].toFixed(3) + '</text>';
      }

      el('bandSvg').innerHTML =
        grid +
        '<line class="pm-axis" x1="' + padL + '" y1="' + baseY + '" x2="' + (W - padR) + '" y2="' + baseY + '"/>' +
        bars;

      let regime;
      if (Math.abs(a - SWITCH) < 1e-9) {
        regime = 'Switch point a = 53/5: both middle-pair and singleton caps are active';
      } else if (a < SWITCH) {
        regime = 'Active interior cap: middle pair {1, 2} at p = 1/2';
      } else {
        regime = 'Active interior cap: singleton {1} at p = 1/3';
      }

      el('result').textContent = 'Worst error over all p: R = ' + R.toFixed(4) + ' · overlap at this p: ' + bestOv.toFixed(4) + ' (error ' + errP.toFixed(4) + ')';
      el('detail').textContent = regime + ' · floor g = (' + u.toFixed(3) + ', ' + v.toFixed(3) + ', ' + v.toFixed(3) + ', ' + u.toFixed(3) + '), mass x = ' + x.toFixed(3) + '.';
    }

    el('sliderA').oninput = e => { a = Number(e.target.value); draw(); };
    el('sliderP').oninput = e => { p = Number(e.target.value); draw(); };
    for (const b of el('aPresets').querySelectorAll('button')) {
      b.onclick = () => { a = Number(b.dataset.a); draw(); };
    }
    for (const b of el('pPresets').querySelectorAll('button')) {
      b.onclick = () => { p = Number(b.dataset.p); draw(); };
    }

    current = {
      save: () => ({ scene: 'band', a, p }),
      restore: s => { a = s.a; p = s.p; draw(); }
    };
    draw();
  }

  return {
    show,
    save: () => current?.save(),
    restore(scene, s) {
      if (s && s.scene === scene) current?.restore(s);
    }
  };
}
