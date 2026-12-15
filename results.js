/* Browser-native Figures 3–4. Data and paper method identities live in results-data.js. */
(() => {
  const data = window.FWM_RESULTS;
  if (!data) return;
  const methods = Object.fromEntries(data.methods.map(method => [method.id, method]));
  const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;
  const fixed = value => value.toFixed(1);
  const make = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const svg = (tag, attributes = {}, text) => {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const shape = (type, radius) => {
    if (type === 'circle') return svg('circle', { r: radius });
    let points;
    if (type === 'cross') {
      points = [[-.34,-1],[.34,-1],[.34,-.34],[1,-.34],[1,.34],[.34,.34],[.34,1],[-.34,1],[-.34,.34],[-1,.34],[-1,-.34],[-.34,-.34]];
    } else if (type === 'square') points = [[-.8,-.8],[.8,-.8],[.8,.8],[-.8,.8]];
    else if (type === 'diamond') points = [[0,-1.1],[1.1,0],[0,1.1],[-1.1,0]];
    else if (type === 'triangle') points = [[0,-1],[1,.85],[-1,.85]];
    else if (type === 'down') points = [[0,1],[-1,-.85],[1,-.85]];
    else {
      const count = type === 'star' ? 10 : 5;
      points = Array.from({ length: count }, (_, i) => {
        const angle = -Math.PI / 2 + i * Math.PI * 2 / count;
        const factor = type === 'star' && i % 2 ? .44 : 1;
        return [Math.cos(angle) * factor, Math.sin(angle) * factor];
      });
    }
    return svg('polygon', { points: points.map(([x, y]) => x * radius + ',' + y * radius).join(' ') });
  };
  const icon = (method, className = '') => {
    const mark = svg('svg', { viewBox: '-12 -12 24 24', class: 'method-symbol ' + className, 'aria-hidden': 'true' });
    mark.append(shape(method.shape, method.id === 'ours' ? 10.5 : 9));
    return mark;
  };

  function renderScenes() {
    const chart = document.getElementById('scene-chart');
    if (!chart) return;
    const toolbar = make('div', 'chart-toolbar');
    const heading = make('div');
    heading.append(make('h3', '', 'World persistence across scenes'));
    heading.append(make('p', '', 'SceneWorldBench · 20 scenes · five evaluations per video'));
    toolbar.append(heading);
    const legend = make('div', 'method-legend');
    legend.setAttribute('role', 'group');
    legend.setAttribute('aria-label', 'Highlight a method across all four plots');
    const all = make('button', 'method-key all-methods-key', 'All methods');
    all.type = 'button';
    legend.append(all);
    const buttons = new Map();
    const seriesGroups = [];
    let selected = null;
    const setHighlight = (id = selected) => {
      seriesGroups.forEach(group => {
        group.classList.toggle('is-muted', !!id && group.dataset.method !== id);
        group.classList.toggle('is-emphasized', !!id && group.dataset.method === id);
      });
    };
    const selectMethod = (id, toggle = true) => {
      selected = toggle && selected === id ? null : id;
      all.setAttribute('aria-pressed', String(!selected));
      buttons.forEach((button, key) => button.setAttribute('aria-pressed', String(key === selected)));
      setHighlight();
    };
    all.addEventListener('click', () => { selected = null; selectMethod(null); hideTooltip(); });
    data.methods.forEach(method => {
      const button = make('button', 'method-key');
      button.type = 'button';
      button.style.setProperty('--method-color', method.color);
      button.append(icon(method), make('span', '', method.name));
      button.setAttribute('aria-label', 'Highlight ' + method.name);
      button.addEventListener('click', () => { selectMethod(method.id); hideTooltip(); });
      button.addEventListener('pointerenter', () => setHighlight(method.id));
      button.addEventListener('pointerleave', () => setHighlight());
      button.addEventListener('focus', () => setHighlight(method.id));
      button.addEventListener('blur', () => setHighlight());
      legend.append(button);
      buttons.set(method.id, button);
    });
    const key = make('p', 'chart-reading-key');
    key.innerHTML = '<span>Small markers <b>scene means</b></span><span>Large markers <b>method means</b></span><span>Ellipses <b>1σ spread</b></span>';
    const grid = make('div', 'scene-chart-grid');
    const tooltip = make('div', 'chart-tooltip');
    tooltip.id = 'scene-chart-tooltip';
    tooltip.hidden = true;
    tooltip.setAttribute('role', 'tooltip');
    let tooltipTarget = null;
    function hideTooltip() {
      tooltip.hidden = true;
      tooltipTarget?.removeAttribute('aria-describedby');
      tooltipTarget = null;
    }
    const showTooltip = (target, event, method, context, x, y) => {
      tooltipTarget?.removeAttribute('aria-describedby');
      tooltipTarget = target;
      target.setAttribute('aria-describedby', tooltip.id);
      const title = make('strong', '', method.name);
      title.style.color = method.color;
      const metrics = make('div', 'tooltip-metrics');
      [['Specialty', x], ['Foundations', y]].forEach(([label, value]) => {
        const item = make('span', '', label);
        item.append(make('b', '', fixed(value)));
        metrics.append(item);
      });
      tooltip.replaceChildren(title, make('span', 'tooltip-context', context), metrics);
      tooltip.hidden = false;
      const bounds = chart.getBoundingClientRect();
      const point = target.getBoundingClientRect();
      const clientX = event?.clientX ?? point.x + point.width / 2;
      const clientY = event?.clientY ?? point.y + point.height / 2;
      tooltip.style.left = Math.max(8, Math.min(bounds.width - tooltip.offsetWidth - 8, clientX - bounds.left + 14)) + 'px';
      tooltip.style.top = Math.max(8, Math.min(bounds.height - tooltip.offsetHeight - 8, clientY - bounds.top - tooltip.offsetHeight - 12)) + 'px';
    };
    const left = 49, top = 15, width = 288, height = 239;
    const sx = width / 87, sy = height / 87;
    const px = value => left + (value - 15) * sx;
    const py = value => top + (102 - value) * sy;
    data.scenes.forEach(panelData => {
      const panel = make('section', 'scene-panel');
      const head = make('div', 'scene-panel-heading');
      const title = make('h4', '', panelData.title);
      title.id = 'scene-' + panelData.id + '-title';
      panel.setAttribute('aria-labelledby', title.id);
      head.append(make('span', 'dimension-code', panelData.id), title);
      panel.append(head);
      const plot = svg('svg', { viewBox: '0 0 360 306', class: 'scene-plot', role: 'group', 'aria-label': panelData.title + ': specialty score against mean narrative fidelity and entity consistency.' });
      const defs = svg('defs');
      const clipId = 'plot-clip-' + panelData.id;
      const clip = svg('clipPath', { id: clipId });
      clip.append(svg('rect', { x: left, y: top, width, height }));
      defs.append(clip);
      plot.append(defs);
      plot.append(svg('rect', { x: left, y: top, width, height, class: 'plot-surface' }));
      const [medianX, medianY] = panelData.median;
      plot.append(svg('rect', { x: px(medianX), y: top, width: px(102) - px(medianX), height: py(medianY) - top, class: 'median-zone' }));
      [20, 40, 60, 80, 100].forEach(tick => {
        plot.append(svg('line', { x1: px(tick), y1: top, x2: px(tick), y2: top + height, class: 'plot-gridline' }));
        plot.append(svg('line', { x1: left, y1: py(tick), x2: left + width, y2: py(tick), class: 'plot-gridline' }));
        plot.append(svg('text', { x: px(tick), y: top + height + 16, class: 'plot-tick', 'text-anchor': 'middle' }, tick));
        plot.append(svg('text', { x: left - 10, y: py(tick) + 3.5, class: 'plot-tick', 'text-anchor': 'end' }, tick));
      });
      plot.append(svg('line', { x1: px(medianX), y1: top, x2: px(medianX), y2: top + height, class: 'median-line' }));
      plot.append(svg('line', { x1: left, y1: py(medianY), x2: left + width, y2: py(medianY), class: 'median-line' }));
      plot.append(svg('text', { x: left + width / 2, y: 296, class: 'plot-axis-label', 'text-anchor': 'middle' }, 'Specialty score'));
      plot.append(svg('text', { transform: 'translate(13 ' + (top + height / 2) + ') rotate(-90)', class: 'plot-axis-label', 'text-anchor': 'middle' }, 'Global foundations (F & C)'));
      const regionKey = make('p', 'median-note');
      regionKey.innerHTML = '<i aria-hidden="true"></i>Above both method-centroid medians';
      const ellipses = svg('g', { 'clip-path': 'url(#' + clipId + ')' });
      const samples = svg('g');
      const means = svg('g');
      panelData.series.forEach(series => {
        const method = methods[series.method];
        const groupAttrs = { 'data-method': method.id, class: 'scatter-series' + (method.id === 'ours' ? ' is-ours' : '') };
        const ellipseGroup = svg('g', groupAttrs);
        const sampleGroup = svg('g', groupAttrs);
        const meanGroup = svg('g', groupAttrs);
        [ellipseGroup, sampleGroup, meanGroup].forEach(group => {
          group.style.setProperty('--method-color', method.color);
          seriesGroups.push(group);
        });
        const [mx, my] = series.mean;
        const { rx, ry, angle } = series.ellipse;
        const c = Math.cos(angle), s = Math.sin(angle);
        const matrix = [sx * c, -sy * s, -sx * s, -sy * c, px(mx), py(my)];
        ellipseGroup.append(svg('ellipse', { cx: 0, cy: 0, rx, ry, transform: 'matrix(' + matrix.join(' ') + ')', class: 'covariance-ellipse', 'vector-effect': 'non-scaling-stroke' }));
        series.points.forEach(point => {
          const group = svg('g', { transform: 'translate(' + px(point.x) + ' ' + py(point.y) + ')', class: 'scene-sample', role: 'img', 'aria-label': method.name + ', ' + point.scene + ': specialty ' + fixed(point.x) + ', foundations ' + fixed(point.y), 'data-x': point.x, 'data-y': point.y, 'data-scene': point.scene });
          group.append(shape(method.shape, method.id === 'ours' ? 4.5 : 3.5));
          group.addEventListener('pointerenter', event => showTooltip(group, event, method, point.scene + ' · mean of five evaluations', point.x, point.y));
          group.addEventListener('pointerleave', hideTooltip);
          group.addEventListener('click', event => showTooltip(group, event, method, point.scene + ' · mean of five evaluations', point.x, point.y));
          sampleGroup.append(group);
        });
        const centroid = svg('g', { transform: 'translate(' + px(mx) + ' ' + py(my) + ')', class: 'scatter-centroid', tabindex: 0, role: 'button', 'data-method': method.id, 'data-category': panelData.id, 'data-x': mx, 'data-y': my, 'aria-label': method.name + ', ' + panelData.title + '. Mean specialty ' + fixed(mx) + ', mean foundations ' + fixed(my) + '. Highlight method.' });
        centroid.append(svg('circle', { r: 14, class: 'centroid-hit' }));
        centroid.append(svg('circle', { r: 12, class: 'centroid-focus' }));
        centroid.append(shape(method.shape, method.id === 'ours' ? 9 : 6.8));
        centroid.addEventListener('pointerenter', event => showTooltip(centroid, event, method, panelData.id + ' · mean across five scenes', mx, my));
        centroid.addEventListener('pointerleave', hideTooltip);
        centroid.addEventListener('focus', () => showTooltip(centroid, null, method, panelData.id + ' · mean across five scenes', mx, my));
        centroid.addEventListener('blur', hideTooltip);
        const activate = event => {
          selectMethod(method.id, false);
          showTooltip(centroid, event.type === 'click' && event.detail ? event : null, method, panelData.id + ' · mean across five scenes', mx, my);
        };
        centroid.addEventListener('click', activate);
        centroid.addEventListener('keydown', event => {
          if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); activate(event); }
          if (event.key === 'Escape') hideTooltip();
        });
        meanGroup.append(centroid);
        ellipses.append(ellipseGroup);
        samples.append(sampleGroup);
        means.append(meanGroup);
      });
      plot.append(ellipses, samples, means);
      panel.append(plot, regionKey);
      grid.append(panel);
    });
    chart.append(toolbar, legend, key, grid, tooltip);
    chart.addEventListener('pointerleave', hideTooltip);
    document.addEventListener('pointerdown', event => { if (!chart.contains(event.target)) hideTooltip(); });
    document.addEventListener('keydown', event => { if (event.key === 'Escape') hideTooltip(); });
    selectMethod(null);
    document.getElementById('scene-chart-fallback').hidden = true;
    chart.hidden = false;
  }

  function renderNovels() {
    const chart = document.getElementById('novel-chart');
    if (!chart) return;
    const novelData = data.novels;
    const metrics = [{ key: 'fc', label: 'Film consistency', code: 'FC' }, { key: 'nf', label: 'Novel fidelity', code: 'NF' }];
    const position = value => ((value - 80) / 20 * 100).toFixed(6) + '%';
    const toolbar = make('div', 'chart-toolbar');
    const heading = make('div');
    heading.append(make('h3', '', 'Across five novels'));
    heading.append(make('p', '', 'FilmEval-Hard · shared score axis, 80–100'));
    const label = make('label', 'novel-filter', 'Novel');
    label.htmlFor = 'novel-filter';
    const select = make('select');
    select.id = 'novel-filter';
    const all = make('option', '', 'All novels');
    all.value = 'all';
    select.append(all);
    novelData.novels.forEach((name, index) => {
      const option = make('option', '', name);
      option.value = String(index);
      select.append(option);
    });
    label.append(select);
    toolbar.append(heading, label);
    const legend = make('div', 'chart-reading-key novel-reading-key');
    legend.innerHTML = '<span><i class="key-range" aria-hidden="true"></i>Min–max range</span><span><i class="key-small" aria-hidden="true"></i>Each novel</span><span><i class="key-large" aria-hidden="true"></i>Mean</span>';
    const panels = make('div', 'novel-chart-panels');
    const rows = [];
    const columnLabels = [];
    const emphasize = id => rows.forEach(({ row, method }) => {
      row.classList.toggle('is-emphasized', id === method.id);
    });
    metrics.forEach(metric => {
      const panel = make('section', 'novel-panel');
      panel.setAttribute('aria-labelledby', 'novel-' + metric.key + '-title');
      const head = make('div', 'novel-panel-heading');
      const title = make('h4', '', metric.label);
      title.id = 'novel-' + metric.key + '-title';
      title.prepend(make('span', 'metric-code', metric.code));
      const columnLabel = make('span', '', 'Mean / range');
      columnLabels.push(columnLabel);
      head.append(title, columnLabel);
      const axis = make('div', 'novel-axis');
      axis.setAttribute('aria-hidden', 'true');
      const ticks = make('div', 'novel-ticks');
      [80, 85, 90, 95, 100].forEach(value => ticks.append(make('span', '', value)));
      axis.append(make('span'), ticks, make('span'));
      panel.append(head, axis);
      novelData.methods.forEach(record => {
        const method = methods[record.method];
        const values = record[metric.key];
        const row = make('div', 'novel-row' + (method.id === 'ours' ? ' is-ours' : ''));
        row.style.setProperty('--method-color', method.color);
        row.dataset.method = method.id;
        row.setAttribute('role', 'img');
        row.tabIndex = 0;
        const name = make('span', 'novel-method');
        name.append(icon(method), make('span', '', method.name));
        const track = make('span', 'novel-track');
        track.setAttribute('aria-hidden', 'true');
        const range = make('span', 'novel-range');
        range.style.left = position(Math.min(...values));
        range.style.width = ((Math.max(...values) - Math.min(...values)) / 20 * 100).toFixed(6) + '%';
        track.append(range);
        const dots = values.map((value, index) => {
          const dot = make('span', 'novel-point');
          dot.style.left = position(value);
          dot.title = novelData.novels[index] + ': ' + fixed(value);
          dot.append(icon(method));
          track.append(dot);
          return dot;
        });
        const average = make('span', 'novel-mean');
        average.style.left = position(mean(values));
        average.title = 'Mean: ' + fixed(mean(values));
        average.append(icon(method));
        track.append(average);
        const summary = make('span', 'novel-summary');
        const score = make('strong', 'novel-score', fixed(mean(values)));
        const extent = fixed(Math.min(...values)) + '–' + fixed(Math.max(...values));
        summary.append(score, make('small', 'novel-extent', extent));
        row.append(name, track, summary);
        row.addEventListener('pointerenter', () => emphasize(method.id));
        row.addEventListener('pointerleave', () => emphasize(null));
        row.addEventListener('focus', () => emphasize(method.id));
        row.addEventListener('blur', () => emphasize(null));
        panel.append(row);
        rows.push({ row, dots, score, values, method, metric: metric.label });
      });
      panels.append(panel);
    });
    const status = make('p', 'sr-only');
    status.setAttribute('role', 'status');
    const update = (announce = false) => {
      const showAll = select.value === 'all';
      const index = Number(select.value);
      chart.classList.toggle('is-filtered', !showAll);
      columnLabels.forEach(label => label.textContent = showAll ? 'Mean / range' : 'Score / range');
      rows.forEach(({ row, dots, score, values, method, metric }) => {
        score.textContent = fixed(showAll ? mean(values) : values[index]);
        dots.forEach((dot, i) => dot.classList.toggle('is-selected', !showAll && i === index));
        const range = fixed(Math.min(...values)) + ' to ' + fixed(Math.max(...values));
        const description = showAll
          ? 'mean ' + fixed(mean(values)) + ', range ' + range + '. ' + novelData.novels.map((novel, i) => novel + ': ' + fixed(values[i])).join('; ')
          : novelData.novels[index] + ': ' + fixed(values[index]) + '. Five-novel range: ' + range;
        row.setAttribute('aria-label', method.name + ', ' + metric + ': ' + description);
      });
      if (announce) status.textContent = showAll ? 'Showing means and ranges across all five novels.' : 'Showing scores for ' + novelData.novels[index] + '. Ranges span all five novels.';
    };
    chart.append(toolbar, legend, panels, status);
    select.addEventListener('change', () => update(true));
    update();
    document.getElementById('novel-chart-fallback').hidden = true;
    chart.hidden = false;
  }

  renderScenes();
  renderNovels();
})();
