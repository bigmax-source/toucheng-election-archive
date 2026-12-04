'use strict';

const $ = (id) => document.getElementById(id);
const formatNumber = new Intl.NumberFormat('zh-TW');
const formatPercent = new Intl.NumberFormat('zh-TW', { style: 'percent', maximumFractionDigits: 2, minimumFractionDigits: 2 });
const sum = (counts) => counts.reduce((total, count) => total + count, 0);
const number = (value) => value == null ? '—' : formatNumber.format(value);
const percent = (value) => value == null ? '—' : formatPercent.format(value);
const signed = (value) => value == null ? '—' : (value > 0 ? '+' : '') + number(value);
const ratio = (count, total) => count == null || !total ? null : count / total;

const neutralRamp = ['#f0eeeb', '#ddd9d3', '#c4bdb3', '#a59b8b', '#736857'];
const topics = {
  margin: { title: '領先票差', metric: (row) => row.margin, unit: '票',
    cuts: [-100, -1, 0, 99], marks: ['無黨籍 ≥100', '無黨籍 1–99', '平手', '國民黨 1–99', '國民黨 ≥100'],
    show: (value) => value === 0 ? '平手' : `${value > 0 ? '國民黨' : '無黨籍'}領先 ${number(Math.abs(value))}` },
  votes: { title: '蔡文益得票數', metric: (row) => row.winner, show: number, unit: '票', ...voteBins },
  share: { title: '蔡文益得票率', metric: (row) => row.share, show: percent, ...shareBins },
  turnout: { title: '投票率', metric: (row) => row.turnout, cuts: [.599999, .649999, .699999, .749999], marks: ['<60%', '60–<65%', '65–<70%', '70–<75%', '≥75%'], show: percent },
  population: { title: '戶籍人口', metric: (row) => row.total, cuts: [499, 999, 1499, 1999], marks: ['0–499', '500–999', '1,000–1,499', '1,500–1,999', '≥2,000'], show: number, unit: '人' },
  older: { title: '65 歲以上', metric: (row) => row.older, cuts: [.199999, .249999, .299999, .349999], marks: ['<20%', '20–<25%', '25–<30%', '30–<35%', '≥35%'], show: percent }
};

const escapeText = (value) => String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const rowId = (element) => element.closest('button[data-code]')?.dataset.code;
const votingAge = 20;
const ageRanges = [
  ['0–19 歲', 0, votingAge],
  ['20–39 歲', votingAge, 40],
  ['40–64 歲', 40, 65],
  ['65 歲以上', 65]
];
const rank = (list, key) => [...list].sort((a, b) => (b[key] ?? -Infinity) - (a[key] ?? -Infinity) || a.code.localeCompare(b.code));
const dataUrl = (file) => fetch(file).then((response) => {
  if (!response.ok) throw new Error(file);
  return response.json();
});

function prepareRows(boundaries, population, election) {
  return boundaries.features.map((feature) => {
    const { VILLCODE: code, VILLNAME: name } = feature.properties;
    const { male, female } = population[name];
    const ages = male.map((value, index) => value + female[index]);
    const votes = election.villages[code];
    const valid = votes ? votes.winner + votes.runner : null;
    const total = sum(ages);
    return {
      code, name, male, female, ages, total,
      older: ratio(sum(ages.slice(65)), total),
      winner: votes?.winner, runner: votes?.runner, valid,
      invalid: votes?.invalid, ballots: votes?.ballots, electors: votes?.electors, stations: votes?.stations ?? [],
      share: ratio(votes?.winner, valid),
      turnout: ratio(votes?.ballots, votes?.electors),
      margin: votes ? votes.winner - votes.runner : null
    };
  }).sort((a, b) => a.code.localeCompare(b.code));
}

function populationDetails(row) {
  const age20Plus = sum(row.ages.slice(votingAge));
  const groups = ageRanges.map(([label, start, end]) => {
    const value = sum(row.ages.slice(start, end));
    return `<div class="age-band"><span>${label}</span><meter min="0" max="${row.total || 1}" value="${value}" aria-label="${label} ${number(value)} 人"></meter><strong>${number(value)} 人</strong></div>`;
  }).join('');
  const ageTable = [];
  for (let start = 0; start <= 100; start += 5) {
    const label = start === 100 ? '100 歲以上' : `${start}–${start + 4} 歲`;
    const male = sum(row.male.slice(start, start + 5));
    const female = sum(row.female.slice(start, start + 5));
    ageTable.push(`<tr><td>${label}</td><td>${number(male)}</td><td>${number(female)}</td><td>${number(male + female)}</td></tr>`);
  }
  return `<div class="detail-banner"><span class="banner-label">2026 年 10 月底戶籍人口</span><strong>${number(row.total)}</strong><span class="unit">人</span></div>
    <dl class="stats-grid">
      <div><dt>男性</dt><dd>${number(sum(row.male))} 人</dd></div>
      <div><dt>女性</dt><dd>${number(sum(row.female))} 人</dd></div>
    </dl>
    <div class="population-ages"><h4>年齡結構</h4>${groups}
      <p class="age-total">20 歲以上戶籍人口 <strong>${number(age20Plus)} 人（${percent(ratio(age20Plus, row.total))}）</strong></p>
      <p class="detail-note">65 歲以上占 ${percent(row.older)}。實際選舉人數見各項開票明細。</p>
    </div>
    <details class="age-detail"><summary>查看五歲年齡組與性別明細</summary>
      <div class="data-table-wrap" tabindex="0" role="region" aria-label="各年齡組男女戶籍人口">
        <table><thead><tr><th scope="col">年齡</th><th scope="col">男</th><th scope="col">女</th><th scope="col">合計</th></tr></thead><tbody>${ageTable.join('')}</tbody></table>
      </div>
    </details>`;
}

function electionDetails(row, election, topTen) {
  if (row.winner == null) return '<p class="detail-note">尚缺此里的鎮長開票資料。</p>';
  const place = topTen.findIndex((item) => item.code === row.code);
  const leading = row.margin > 0 ? election.winner : election.runner;
  const heading = row.margin === 0 ? '兩位候選人同票' : `${leading}在此里領先`;
  const detail = (name, party, count, label = '') => {
    const share = ratio(count, row.valid);
    return `<div class="candidate-row" style="--party-color:${partyInk(party)}"><div><span>${name} ${partyBadge(party)}<small>${label}</small></span><span>${number(count)} 票 · ${percent(share)}</span></div><meter min="0" max="${row.valid || 1}" value="${count}" aria-label="${name}得票率 ${percent(share)}"></meter></div>`;
  };
  return `<div class="detail-banner"><span class="banner-label">${heading}</span><strong>${number(Math.abs(row.margin))}</strong><span class="unit">票</span></div>
    ${detail(election.winner, election.winnerParty, row.winner, '全鎮當選')}${detail(election.runner, election.runnerParty, row.runner)}
    <dl class="stats-grid"><div><dt>投票率</dt><dd>${percent(row.turnout)}</dd></div><div><dt>選舉人數</dt><dd>${number(row.electors)}</dd></div>
      <div><dt>有效票</dt><dd>${number(row.valid)}</dd></div><div><dt>無效票</dt><dd>${number(row.invalid)}</dd></div></dl>
    <p class="detail-note">${place >= 0 ? `蔡文益票倉第 ${place + 1} 名 · ` : ''}投開票所 ${row.stations.join('、')}</p>`;
}

function createAtlas(boundaries, population, election, extraElections, surroundings) {
  const rows = prepareRows(boundaries, population, election);
  const byCode = new Map(rows.map((row) => [row.code, row]));
  const topTen = rank(rows.filter((row) => row.winner != null), 'winner').slice(0, 10);
  let current = byCode.get(new URLSearchParams(location.search).get('village')) ?? topTen[0] ?? rows[0];
  let activeTab = topTen.length ? 'election' : 'population';
  let activeLayer = 'margin';
  let race = 'mayor';
  let candidate = '';
  let selectedParty = 'kmt';
  let topic = topics.margin;

  $('town-population').textContent = number(sum(rows.map((row) => row.total)));
  $('winner-name').textContent = election.winner;
  $('winner-percent').textContent = ' ' + percent(ratio(election.totalWinner, election.totalWinner + election.totalRunner));
  $('village-select').innerHTML = rows.map((row) => `<option value="${row.code}">${row.name}</option>`).join('');
  $('workspace').hidden = false;
  $('loading').hidden = true;

  const map = L.map('village-map', {
    zoomControl: false, attributionControl: false, scrollWheelZoom: false,
    minZoom: 9, maxZoom: 16, zoomSnap: .25, zoomDelta: 1
  });
  if (surroundings) {
    L.geoJSON(surroundings, { interactive: false, style: { color: '#b5c9c0', weight: 1, fillColor: '#e9efdd', fillOpacity: .94 } }).addTo(map);
  }
  L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);

  const villages = new Map();
  const labelLayer = L.layerGroup().addTo(map);
  const largestMargin = Math.max(1, ...rows.map((row) => Math.abs(row.margin ?? 0)));
  const villageLayer = L.geoJSON(boundaries, {
    style: { color: '#f9fdf7', weight: 1.4, fillOpacity: .97 },
    onEachFeature(feature, path) {
      const row = byCode.get(feature.properties.VILLCODE);
      villages.set(row.code, path);
      path.bindTooltip('', { sticky: true, className: 'village-tip' });
      path.on('click', () => selectVillage(row));
      path.on('mouseover', () => { if (row !== current) path.setStyle({ weight: 2.6, color: '#1b4740' }); });
      path.on('mouseout', () => styleVillage(row));
    }
  }).addTo(map);

  const bounds = villageLayer.getBounds();
  let overview = true;
  function resetView() {
    overview = true;
    map.fitBounds(bounds, { paddingTopLeft: [16, 25], paddingBottomRight: [16, 24], animate: false });
  }
  function locate(row) {
    overview = false;
    const target = villages.get(row.code).getBounds();
    map.fitBounds(target, { padding: [55, 55], maxZoom: 14.25, animate: false });
  }
  function styleVillage(row) {
    const value = topic.metric(row);
    const palette = topic.palette ?? neutralRamp;
    const path = villages.get(row.code);
    path.setStyle({
      fillColor: value == null ? noDataColor : topic.color?.(row, value) ?? colorBin(value, topic.cuts, palette),
      color: row === current ? '#123c36' : '#f9fdf7',
      weight: row === current ? 3 : 1.4
    });
    path.getElement()?.setAttribute('aria-pressed', String(row === current));
    const label = value == null ? (topic.availability?.(row) ?? '尚缺資料') : topic.show(value, row);
    path.setTooltipContent(`${escapeText(row.name)}・${escapeText(label)}${value != null && topic.unit && !(activeLayer === 'margin' && value === 0) ? ' ' + topic.unit : ''}`);
  }
  function drawLabels() {
    labelLayer.clearLayers();
    const occupied = [];
    const ordered = [current, ...rows.filter((row) => row !== current)];
    for (const row of ordered) {
      const path = villages.get(row.code);
      const center = path.getCenter();
      const point = map.latLngToContainerPoint(center);
      const width = map.getSize().x;
      const height = map.getSize().y;
      if (point.x < 27 || point.x > width - 28 || point.y < 15 || point.y > height - 15) continue;
      if (occupied.some((other) => Math.abs(other.x - point.x) < 51 && Math.abs(other.y - point.y) < 19)) continue;
      occupied.push(point);
      L.marker(center, {
        icon: L.divIcon({ className: 'map-label' + (row === current ? ' selected' : ''), html: escapeText(row.name), iconSize: [50, 19], iconAnchor: [25, 9] }),
        keyboard: false, interactive: false
      }).addTo(labelLayer);
    }
  }
  function drawLegend() {
    const palette = topic.palette ?? neutralRamp;
    const units = topic.unit ? '・' + topic.unit : '';
    const unavailable = [...new Set(rows.filter((row) => topic.metric(row) == null)
      .map((row) => topic.availability?.(row) ?? '尚缺資料'))];
    const item = (label, color) => `<span class="legend-item"><i style="background:${color}" aria-hidden="true"></i>${escapeText(label)}</span>`;
    const scale = topic.legend
      ? `<div class="vote-legend">${topic.legend.map(({ label, colors }) => `<div class="vote-legend-row"><span>${escapeText(label)}</span>
          <div>${topic.marks.map((mark, index) => item(mark, colors[index])).join('')}</div></div>`).join('')}</div>`
      : topic.marks.map((label, index) => item(label, palette[index])).join('');
    $('map-legend').innerHTML = `<strong>${escapeText(topic.title)}${units}</strong>` + scale
      + (topic.hasTie ? item('並列', tieColor) : '')
      + (unavailable.length ? item(unavailable.join('／'), noDataColor) : '');
  }
  function drawDetails() {
    $('village-title').textContent = current.name;
    $('village-select').value = current.code;
    $('show-population').setAttribute('aria-pressed', String(activeTab === 'population'));
    $('show-election').setAttribute('aria-pressed', String(activeTab === 'election'));
    $('village-data').innerHTML = activeTab === 'population' ? populationDetails(current) :
      race === 'mayor' ? electionDetails(current, election, topTen) : alternateDetails(extraElections, race, current, candidate);
  }
  function markSelection() {
    document.querySelectorAll('#ranking button[data-code]').forEach((button) => {
      const selected = button.dataset.code === current.code;
      button.setAttribute('aria-current', String(selected));
      button.closest('tr')?.classList.toggle('is-selected', selected);
    });
  }
  function selectVillage(row, { focus = false, move = false } = {}) {
    const previous = current;
    current = row;
    styleVillage(previous);
    styleVillage(row);
    villages.get(row.code).bringToFront();
    drawDetails();
    markSelection();
    if (move) locate(row);
    drawLabels();
    if (focus) {
      $('village-details').scrollIntoView({ block: 'start' });
      $('village-title').tabIndex = -1;
      $('village-title').focus({ preventScroll: true });
    }
  }
  function drawComparisons() {
    const sort = $('table-sort').value;
    const ordered = sort === 'official' ? rows : rank(rows, sort === 'votes' ? 'winner' : sort);
    $('result-rows').innerHTML = ordered.map((row) => {
      const rowClass = row.margin > 0 ? 'positive' : row.margin < 0 ? 'negative' : '';
      const marginBar = row.margin == null ? '' : `<span class="margin-scale" aria-hidden="true"><span class="${rowClass}" style="--extent:${50 * Math.abs(row.margin) / largestMargin}%"></span></span>`;
      return `<tr><td><button type="button" data-code="${row.code}">${row.name}</button></td>
        <td>${number(row.winner)}</td><td>${number(row.runner)}</td><td>${percent(row.share)}</td>
        <td class="margin-cell ${rowClass}">${signed(row.margin)}${marginBar}</td><td>${percent(row.turnout)}</td></tr>`;
    }).join('');
    markSelection();
  }
  function drawRanking() {
    if (!topTen.length) {
      $('rank-summary').textContent = '尚缺逐里得票資料，票倉排名待補。';
      return;
    }
    const coverage = percent(ratio(sum(topTen.map((row) => row.winner)), election.totalWinner));
    $('rank-summary').textContent = `按各里實得票數排序・前十里占蔡文益全鎮得票 ${coverage}`;
    $('top-ten').innerHTML = topTen.map((row) => `<li><button type="button" data-code="${row.code}">
      <strong>${row.name}</strong><span class="rank-track" aria-hidden="true" style="--party-color:${partyInk(election.winnerParty)}"><span style="width:${100 * row.winner / topTen[0].winner}%"></span></span>
      <strong>${number(row.winner)} 票</strong></button></li>`).join('');
  }

  function updateLayer() {
    const winner = partyStyle(election.winnerParty).colors;
    const runner = partyStyle(election.runnerParty).colors;
    if (activeLayer === 'party-lead' || activeLayer === 'party-votes') {
      topic = partyVoteTopic(rows, race, election, extraElections, activeLayer === 'party-votes' ? selectedParty : null);
    } else {
      const mayorPalettes = { margin: [runner[5], runner[3], tieColor, winner[3], winner[5]], votes: winner,
        share: shareRamp(election.winnerParty) };
      topic = topics[activeLayer] ? { ...topics[activeLayer], palette: mayorPalettes[activeLayer] } :
        alternateTopic(extraElections, race, activeLayer, candidate);
    }
    $('party-field').hidden = activeLayer !== 'party-votes';
    rows.forEach(styleVillage);
    villages.get(current.code).bringToFront();
    drawLegend();
    drawDetails();
  }
  function updateAnalysis() {
    $('ranking-title').textContent = `2026 ${raceNames[race]}選舉分析`;
    $('ranking-subtitle').textContent = race === 'mayor'
      ? `2026 年 11 月 28 日投票 · ${election.winner} ${number(election.totalWinner)} 票，${election.runner} ${number(election.totalRunner)} 票 · 全鎮票差 ${number(election.totalWinner - election.totalRunner)} 票`
      : '2026 年 11 月 28 日投票 · 資料依中選會開票註記呈現';
    $('analysis-grid').hidden = race !== 'mayor';
    $('other-analysis').hidden = race === 'mayor';
    if (race !== 'mayor') $('other-analysis').innerHTML = alternateAnalysis(extraElections, race, rows, candidate);
    markSelection();
  }
  function selectRace(value) {
    race = value;
    activeTab = 'election';
    $('race-select').value = value;
    $('show-election').textContent = race === 'mayor' ? '鎮長開票' : '選舉開票';

    const layers = raceLayers(race);
    $('layer-select').innerHTML = layers.map(([key,label]) => `<option value="${key}">${label}</option>`).join('');
    activeLayer = layers[0][0];
    const parties = districtOnly(race) ? [] : partyChoices(race, election, extraElections);
    selectedParty = parties[0] ?? '';
    $('party-select').innerHTML = parties.map((key) => `<option value="${key}">${partyStyles[key].label}</option>`).join('');
    $('party-select').value = selectedParty;
    const options = candidateOptions(extraElections, race, current);
    candidate = options.selected;
    $('candidate-field').hidden = !options.html;
    $('candidate-select').innerHTML = options.html;
    $('candidate-select').value = candidate;
    updateLayer();
    updateAnalysis();
  }

  $('race-select').addEventListener('change', (event) => selectRace(event.target.value));
  $('candidate-select').addEventListener('change', (event) => {
    candidate = event.target.value;
    if (!['candidate-votes', 'candidate-share'].includes(activeLayer)) {
      activeLayer = 'candidate-votes';
      $('layer-select').value = activeLayer;
    }
    activeTab = 'election';
    updateLayer();
    updateAnalysis();
  });
  $('party-select').addEventListener('change', (event) => {
    selectedParty = event.target.value;
    updateLayer();
  });
  $('layer-select').addEventListener('change', (event) => {
    activeLayer = event.target.value;
    activeTab = ['population', 'older'].includes(activeLayer) ? 'population' : 'election';
    updateLayer();
  });
  $('village-select').addEventListener('change', (event) => selectVillage(byCode.get(event.target.value), { move: true }));
  $('show-population').addEventListener('click', () => { activeTab = 'population'; drawDetails(); });
  $('show-election').addEventListener('click', () => { activeTab = 'election'; drawDetails(); });
  $('zoom-in').addEventListener('click', () => { overview = false; map.zoomIn(); });
  $('zoom-out').addEventListener('click', () => { overview = false; map.zoomOut(); });
  $('map-reset').addEventListener('click', resetView);
  $('map-locate').addEventListener('click', () => {
    locate(current);
    $('village-map').scrollIntoView({ block: 'nearest' });
  });
  $('table-sort').addEventListener('change', drawComparisons);
  for (const id of ['top-ten', 'result-rows', 'other-analysis']) {
    $(id).addEventListener('click', (event) => {
      const code = rowId(event.target);
      if (!code) return;
      activeTab = 'election';
      selectVillage(byCode.get(code), { focus: true, move: true });
    });
  }
  map.on('dragstart', () => { overview = false; });
  map.on('boxzoomstart', () => { overview = false; });
  map.on('dblclick', () => { overview = false; });
  map.getContainer().addEventListener('touchstart', (event) => { if (event.touches.length > 1) overview = false; }, { passive: true });
  resetView();
  villages.forEach((path, code) => {
    const element = path.getElement();
    element.setAttribute('tabindex', '0');
    element.setAttribute('role', 'button');
    element.setAttribute('aria-label', byCode.get(code).name);
    element.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      event.stopPropagation();
      selectVillage(byCode.get(code));
    });
  });
  map.on('moveend zoomend', () => {
    drawLabels();
    $('zoom-in').disabled = map.getZoom() >= map.getMaxZoom();
    $('zoom-out').disabled = map.getZoom() <= map.getMinZoom();
  });
  const resize = new ResizeObserver(() => {
    map.invalidateSize({ pan: false });
    if (overview) resetView();
  });
  resize.observe(map.getContainer());
  drawLabels();
  drawRanking();
  drawComparisons();
  selectRace('mayor');
}

Promise.all([
  dataUrl('boundaries.geojson'),
  dataUrl('population.json'),
  dataUrl('election.json'),
  dataUrl('additional-elections.json'),
  dataUrl('surroundings.geojson').catch(() => null)
]).then((data) => createAtlas(...data)).catch((error) => {
  $('workspace').hidden = true;
  $('analysis-grid').hidden = true;
  $('other-analysis').hidden = true;
  $('loading').hidden = false;
  $('loading').textContent = '地圖資料載入失敗，請重新整理頁面。';
  console.error(error);
});
