'use strict';

const raceNames = {
  mayor: '頭城鎮長',
  council: '宜蘭縣議員',
  lowland: '宜蘭縣議員・平地原住民',
  highland: '宜蘭縣議員・山地原住民',
  representative: '頭城鎮民代表',
  chief: '頭城里長'
};
const elected = (candidate) => ['◎', '●'].includes(candidate.mark);
const districtOnly = (race) => ['lowland', 'highland'].includes(race);
const markerLabels = { '◎': '當選', '●': '婦女應當選', '-': '受婦女名額排擠', '?': '同票待抽籤', '＜': '未達最低當選票數', '': '未當選' };

function raceLayers(race) {
  const partyLayers = [['party-lead', '各里最高票類別'], ['party-votes', '指定類別得票數']];
  const byRace = {
    mayor: [...partyLayers, ['margin', '鎮長票差'], ['votes', '蔡文益得票數'], ['share', '蔡文益得票率'], ['turnout', '鎮長投票率']],
    council: [...partyLayers, ['candidate-votes', '候選人得票數'], ['candidate-share', '候選人得票率'], ['contest-turnout', '議員投票率']],
    representative: [['district', '代表選區'], ...partyLayers, ['candidate-votes', '候選人得票數'], ['candidate-share', '候選人得票率'], ['contest-turnout', '代表投票率']],
    chief: [['chief-votes', '當選里長得票數'], ...partyLayers, ['chief-share', '當選里長得票率'], ['contest-turnout', '里長投票率']],
    lowland: [['summary', '行政里界（票數採全區及鎮級）']],
    highland: [['summary', '行政里界（票數採全區及鎮級）']]
  };
  return [...byRace[race], ['population', '戶籍人口'], ['older', '65 歲以上人口占比']];
}

function findDistrict(data, race, code) {
  return data[race]?.find((district) => district.members.includes(code));
}

function candidateSelection(data, race, key) {
  const [districtId, candidateNumber] = key.split(':');
  const district = data[race]?.find((item) => item.id === districtId);
  return { district, candidate: district?.candidates.find((person) => String(person.number) === candidateNumber) };
}

function candidateOptions(data, race, current) {
  const districts = data[race];
  const local = findDistrict(data, race, current.code);
  if (!local?.villages) return { html: '', selected: '' };
  const selected = [...local.candidates].filter(elected).sort((a,b) => b.votes - a.votes)[0] ?? local.candidates[0];
  const html = districts.map((district) => {
    const options = district.candidates.map((person) => {
      const label = `${person.number} 號 ${person.name}${elected(person) ? '（當選）' : ''}`;
      return `<option value="${district.id}:${person.number}">${escapeText(label)}</option>`;
    }).join('');
    return `<optgroup label="${escapeText(district.label)}">${options}</optgroup>`;
  }).join('');
  return { html, selected: `${local.id}:${selected.number}` };
}

function alternateTopic(data, race, layer, chosen) {
  const district = (row) => findDistrict(data, race, row.code);
  const localStat = (row) => {
    const region = district(row);
    return race === 'chief' ? region?.stats : region?.villages?.[row.code]?.stats;
  };
  const officeMetric = (title, metric, rate = false) => ({
    title, metric, show: rate ? percent : number,
    unit: rate ? undefined : '票',
    ...(rate ? shareBins : voteBins)
  });
  if (layer === 'district') {
    return {
      title: '鎮民代表選區', metric: (row) => Number(district(row)?.id), show: (value) => `第${value}選舉區`,
      palette: ['#a6d4c0', '#e8c38f', '#acd0ed', '#bea6d3'], cuts: [1, 2, 3],
      marks: ['第1區', '第2區', '第3區', '第4區']
    };
  }
  if (layer === 'summary') {
    return { title: '逐里票數未提供 · 詳情列官方全選區及頭城鎮合計', metric: () => 1,
      show: () => '行政里界', palette: ['#c3dad3'], cuts: [], marks: ['行政里界'] };
  }
  if (layer === 'contest-turnout') {
    return { ...topics.turnout, title: '此項選舉投票率',
      metric: (row) => ratio(localStat(row)?.ballots, localStat(row)?.electors) };
  }
  if (layer === 'chief-votes' || layer === 'chief-share') {
    const rate = layer === 'chief-share';
    const winner = (row) => district(row)?.candidates.find(elected);
    const ramp = (party) => rate ? shareRamp(party) : partyStyle(party).colors;
    const metric = officeMetric(rate ? '各里當選人得票率' : '各里當選人得票數', (row) =>
      rate ? ratio(winner(row)?.votes, localStat(row)?.valid) : winner(row)?.votes, rate);
    const parties = new Set(data[race].map((region) => region.candidates.find(elected)?.party));
    return {
      ...metric,
      color: (row, value) => colorBin(value, metric.cuts, ramp(winner(row).party)),
      legend: [...parties].map((party) => ({ label: partyStyle(party).label, colors: ramp(party) }))
    };
  }
  const selection = candidateSelection(data, race, chosen);
  const rate = layer === 'candidate-share';
  return {
    ...officeMetric(`${selection.candidate?.name ?? '候選人'}${rate ? '得票率' : '得票數'}`, (row) => {
      const votes = selection.district?.villages?.[row.code]?.votes?.[selection.candidate?.number];
      return rate ? ratio(votes, localStat(row)?.valid) : votes;
    }, rate),
    palette: rate ? shareRamp(selection.candidate?.party) : partyStyle(selection.candidate?.party).colors,
    availability: (row) => !district(row) ? '無此選區' :
      district(row).id !== selection.district?.id ? '候選人未在該區參選' : '尚缺資料'
  };
}

function sourceLinks(region) {
  const link = (url, label) => url ? `<a href="${escapeText(url)}" target="_blank" rel="noopener">${label}</a>` : '';
  return `<div class="election-source-links">
    ${link(region.source, '官方開票結果')}${link(region.townSource, '官方頭城鎮開票結果')}${link(region.statsSource, '官方選舉概況')}
  </div>`;
}

function ballotStats(stats) {
  if (!stats) return '';
  return `<dl class="stats-grid election-stats">
    <div><dt>投票率</dt><dd>${percent(ratio(stats.ballots, stats.electors))}</dd></div>
    <div><dt>選舉人數</dt><dd>${number(stats.electors)}</dd></div>
    <div><dt>有效票</dt><dd>${number(stats.valid)}</dd></div>
    <div><dt>無效票</dt><dd>${number(stats.invalid)}</dd></div>
  </dl>`;
}

function electionTable(headers, body, label) {
  return `<div class="data-table-wrap election-table" tabindex="0" role="region" aria-label="${escapeText(label)}">
    <table><thead><tr>${headers.map((header) => `<th scope="col">${header}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>
  </div>`;
}

function candidateTable(region, local, chosen) {
  const town = region.townCandidates;
  const isVillage = Boolean(local);
  const headers = ['候選人', '註記'];
  if (isVillage) headers.push('本里票數', '本里得票率', '全區票數');
  else if (town) headers.push('頭城鎮票數', '全區票數');
  else headers.push('票數', '得票率');
  const body = region.candidates.map((person) => {
    const localVotes = local?.votes[person.number];
    const total = number(person.votes);
    const cell = isVillage
      ? `<td>${number(localVotes)}</td><td>${percent(ratio(localVotes, local.stats.valid))}</td><td>${total}</td>`
      : town ? `<td>${number(town.find((row) => row.number === person.number)?.votes)}</td><td>${total}</td>`
        : `<td>${total}</td><td>${percent(person.share / 100)}</td>`;
    const name = `${person.number} 號 ${person.name}`;
    return `<tr${chosen === `${region.id}:${person.number}` ? ' class="selected-candidate"' : ''}>
      <td><strong>${escapeText(name)}</strong><span class="party" title="${escapeText(person.party)}">${partyBadge(person.party)}</span></td>
      <td class="marker">${markerLabels[person.mark]}</td>${cell}</tr>`;
  }).join('');
  return electionTable(headers, body, region.label + '候選人結果，可橫向捲動');
}

function alternateDetails(data, race, row, chosen) {
  const district = findDistrict(data, race, row.code);
  if (!district) return '<p class="detail-note">本里無此選區。</p>';
  const indigenous = districtOnly(race);
  const local = district.villages?.[row.code];
  let note = '';
  if (indigenous) {
    note = '適用具該原住民身分的選舉人。部分票所跨里集中投票，以下列中選會的頭城鎮及全選區合計，本里票數尚無法確認。';
  } else if (race !== 'chief' && !local) {
    note = '尚缺本里得票，以下列官方全區合計。';
  } else if (chosen && !chosen.startsWith(district.id + ':')) {
    note = '目前選作比較的候選人未在本里所屬選區參選。下表列本里選區的候選人。';
  }
  const stats = indigenous ? district.townStats : local?.stats ?? district.stats;
  const scope = indigenous ? '頭城鎮合計' : race === 'chief' ? '本里選舉' : local ? '本里合計' : '全區合計';
  const rule = district.womenSeats ? `，其中婦女應當選 ${district.womenSeats} 席` : '';
  return `<p class="election-ident">${escapeText(district.label)} · 應選 ${district.seats} 席${rule}</p>
    ${note ? `<p class="detail-note">${note}</p>` : ''}<p class="small muted">${scope}</p>${ballotStats(stats)}
    ${candidateTable(district, local, chosen)}
    ${local ? `<p class="detail-note">投開票所 ${local.stations.join('、')}</p>` : ''}${sourceLinks(district)}`;
}

function alternateAnalysis(data, race, rows, chosen) {
  const districts = data[race];
  const pick = (row, label = row.name) => `<button type="button" data-code="${row.code}">${escapeText(label)}</button>`;
  if (race === 'chief') {
    const headings = ['里別', '當選人', '得票', '得票率', '投票率'];
    const entries = rows.map((row) => {
      const contest = findDistrict(data, race, row.code);
      const winner = contest?.candidates.find(elected);
      return `<tr><td>${pick(row)}</td><td>${escapeText(winner?.name ?? '待確認')}</td><td>${number(winner?.votes)}</td><td>${percent(ratio(winner?.votes, contest?.stats.valid))}</td><td>${percent(ratio(contest?.stats.ballots, contest?.stats.electors))}</td></tr>`;
    }).join('');
    return `<article class="panel"><h3>24 里各自的當選結果</h3><p class="small muted rank-hint">點選里別可看該里全部候選人。各里是獨立選舉，列表按里代碼排列。</p>
      ${electionTable(headings, entries, '各里里長選舉結果，可橫向捲動')}</article>`;
  }
  if (districtOnly(race)) {
    const district = districts[0];
    return `<article class="panel"><h3>${escapeText(district.label)}</h3>
      <p class="small muted rank-hint">本區部分投開票所集中跨里選舉人。以下票數採中選會的官方合計，里級票倉待可區分里別的資料。</p>
      ${candidateTable(district, null, '')}${sourceLinks(district)}</article>`;
  }

  const { district, candidate } = candidateSelection(data, race, chosen);
  if (!district || !candidate) return '<p class="data-note">請在地圖選擇要比較的候選人。</p>';
  const eligible = rows.filter((row) => district.members.includes(row.code));
  const entries = eligible.map((row) => ({
    ...row, count: district.villages[row.code]?.votes?.[candidate.number], stats: district.villages[row.code]?.stats
  })).sort((a,b) => (b.count ?? -1) - (a.count ?? -1) || a.code.localeCompare(b.code));
  const best = entries.filter((row) => row.count != null).slice(0, 10);
  const max = Math.max(1, best[0]?.count ?? 0);
  const rankList = best.map((row) => `<li><button type="button" data-code="${row.code}">
    <strong>${escapeText(row.name)}</strong><span class="rank-track" aria-hidden="true" style="--party-color:${partyInk(candidate.party)}"><span style="width:${100 * row.count / max}%"></span></span>
    <strong>${number(row.count)} 票</strong></button></li>`).join('');
  const comparison = entries.map((row) => `<tr><td>${pick(row)}</td><td>${number(row.count)}</td>
    <td>${percent(ratio(row.count, row.stats?.valid))}</td><td>${percent(ratio(row.stats?.ballots, row.stats?.electors))}</td></tr>`).join('');
  const hint = race === 'representative' ? '其他代表選區的候選人及各里結果，可用地圖上的比較候選人選單查看。' : '';
  return `<div class="analysis-grid office-analysis"><article class="panel">
    <h3>${escapeText(candidate.name)}${best.length === 10 ? '的前十大票倉' : '各里得票排行'}</h3>
    <p class="small muted rank-hint">${escapeText(district.label)} · ${markerLabels[candidate.mark]} · 全區 ${number(candidate.votes)} 票 · 排名列出 ${best.length} 里</p>
    ${best.length ? `<ol class="ranks">${rankList}</ol>` : '<p>尚缺逐里得票。</p>'}</article><article class="panel">
    <h3>${eligible.length} 里得票比較</h3><p class="small muted rank-hint">${hint}</p>
    ${electionTable(['里別', '得票', '得票率', '投票率'], comparison, '所選候選人逐里結果，可橫向捲動')}
    ${sourceLinks(district)}</article></div>`;
}
