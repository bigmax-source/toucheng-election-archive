'use strict';

const partyStyles = {
  kmt: { label: '國民黨', colors: ['#eff5ff', '#d3e5ff', '#a8c9f7', '#75a8e5', '#3d79bd', '#145292'] },
  dpp: { label: '民進黨', colors: ['#edf8ef', '#d1edda', '#a3d8b4', '#6cb98c', '#318359', '#12593a'] },
  independent: { label: '無黨籍', colors: ['#f3edff', '#e1d1fa', '#c5a5f2', '#9d73d5', '#7447b7', '#4d227e'] },
  pfp: { label: '親民黨', colors: ['#fff5e9', '#ffe6c6', '#fac888', '#e89e4d', '#b76b25', '#8c4812'] },
  other: { label: '其他政黨', colors: ['#eef5f5', '#d6e9e9', '#aed2d2', '#79aaaa', '#477c7c', '#245759'] }
};

const partyKeys = new Map([
  ['中國國民黨', 'kmt'],
  ['民主進步黨', 'dpp'],
  ['無黨籍及未經政黨推薦', 'independent'],
  ['無黨籍', 'independent'],
  ['親民黨', 'pfp']
]);
const partyKey = (party) => partyKeys.get(party) ?? 'other';
const partyStyle = (party) => partyStyles[partyKey(party)];
const partyInk = (party) => partyStyle(party).colors[5];
const voteBins = { cuts: [0, 99, 249, 499, 799], marks: ['0', '1–99', '100–249', '250–499', '500–799', '≥800'] };
const shareBins = { cuts: [0, .249999, .499999, .749999], marks: ['0%', '>0–<25%', '25–<50%', '50–<75%', '≥75%'] };
const shareRamp = (party) => [0, 1, 2, 4, 5].map((index) => partyStyle(party).colors[index]);
const noDataColor = '#c8d3d0';
const tieColor = '#ead9a7';

function colorBin(value, cuts, palette) {
  const bin = cuts.findIndex((limit) => value <= limit);
  return palette[bin < 0 ? palette.length - 1 : bin];
}

function partyBadge(party) {
  return `<span class="party-badge"><i aria-hidden="true" style="background:${partyInk(party)}"></i>${escapeText(partyStyle(party).label)}</span>`;
}

function partyChoices(race, mayor, extra) {
  const names = race === 'mayor' ? [mayor.winnerParty, mayor.runnerParty] :
    extra[race].flatMap((district) => district.candidates.map((person) => person.party));
  const keys = new Set(names.map(partyKey));
  return Object.keys(partyStyles).filter((key) => keys.has(key));
}

function partyResults(row, race, mayor, extra) {
  let candidates;
  if (race === 'mayor') {
    candidates = [
      { party: mayor.winnerParty, votes: row.winner },
      { party: mayor.runnerParty, votes: row.runner }
    ];
  } else {
    const district = findDistrict(extra, race, row.code);
    const local = district?.villages?.[row.code];
    candidates = race === 'chief' ? district?.candidates :
      district?.candidates.map((person) => ({ party: person.party, votes: local?.votes[person.number] }));
  }
  if (!candidates?.length || candidates.some((person) => person.votes == null)) return null;
  const totals = new Map();
  for (const person of candidates) {
    const key = partyKey(person.party);
    totals.set(key, (totals.get(key) ?? 0) + person.votes);
  }
  return totals;
}

function partyVoteTopic(rows, race, mayor, extra, onlyParty) {
  const totalsByVillage = new Map(rows.map((row) => [row.code, partyResults(row, race, mayor, extra)]));
  if (onlyParty) {
    const style = partyStyles[onlyParty];
    return {
      title: `${style.label}合計得票`, unit: '票',
      metric: (row) => totalsByVillage.get(row.code)?.get(onlyParty),
      availability: (row) => totalsByVillage.get(row.code) ? '本里無此類候選人' : '尚缺資料',
      palette: style.colors, show: number, ...voteBins
    };
  }

  const byVillage = new Map();
  for (const [code, totals] of totalsByVillage) {
    if (!totals) continue;
    const votes = Math.max(...totals.values());
    const leaders = [...totals].filter((entry) => entry[1] === votes).map(([key]) => key);
    byVillage.set(code, { votes, leaders });
  }
  const keys = partyChoices(race, mayor, extra);
  const legend = keys.map((key) => ({ label: partyStyles[key].label, colors: partyStyles[key].colors }));
  const hasTie = [...byVillage.values()].some((row) => row.leaders.length > 1);
  return {
    title: '各里最高票類別', unit: '票', metric: (row) => byVillage.get(row.code)?.votes,
    color: (row, count) => {
      const leaders = byVillage.get(row.code).leaders;
      return leaders.length > 1 ? tieColor : colorBin(count, voteBins.cuts, partyStyles[leaders[0]].colors);
    },
    show: (value, row) => {
      const labels = byVillage.get(row.code).leaders.map((key) => partyStyles[key].label);
      return `${labels.join('、')}${labels.length > 1 ? '並列' : ''} ${number(value)}`;
    },
    legend, hasTie, ...voteBins
  };
}
