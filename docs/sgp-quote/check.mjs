const sourceNotes = {
  calculator: "Selected fields from the December 10, 2026 public calculator response. The request contained two illustrative prices.",
  slip: "Fictional normalized slip record. The example destination is reserved and cannot open a real betslip.",
  offer: "Fictional normalized offer record. These field names illustrate a buyer’s evidence requirements."
};

function sameSelection(one, other) {
  const keys = Object.keys(one);
  return keys.length === Object.keys(other).length && keys.every(key => one[key] === other[key]);
}

export function assess(target, record) {
  if (record.independent_baseline) {
    const price = record.independent_baseline.american_price;
    return {
      title: "Calculator result only",
      detail: `The +${price} is an independent baseline from two input prices. The response does not bind it to North Desk, this game or these selections.`,
      combinedOfferForTarget: null
    };
  }
  if (!Number.isFinite(record.combined_american_price) || Math.abs(record.combined_american_price) < 100) {
    return {
      title: "Combined offer missing",
      detail: record.slip_link ? "The record supplies a slip destination and individual leg prices. It contains no combined price for the requested parlay." : "This record contains no usable combined American price.",
      combinedOfferForTarget: null
    };
  }
  if (!record.offer_id || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(record.observed_at) || !Number.isFinite(Date.parse(record.observed_at))) {
    return {title:"Offer evidence incomplete", detail:"The teaching contract requires an offer identifier and observation time.", combinedOfferForTarget:null};
  }
  const remaining = [...(record.legs || [])];
  const sameLegs = target.legs.every(leg => {
    const index = remaining.findIndex(other => sameSelection(leg, other));
    if (index < 0) return false;
    remaining.splice(index, 1);
    return true;
  });
  if (target.league !== record.league || target.book !== record.book || target.event !== record.event || !sameLegs || remaining.length) {
    return {
      title: "Offer belongs to a different request",
      detail: "The recorded offer applies to the book, event and selections in its payload. Compare the player’s points line with the line you requested.",
      combinedOfferForTarget: null
    };
  }
  const price = record.combined_american_price;
  return {
    title: "Exact selections match the fictional offer",
    detail: `${record.book} recorded ${price > 0 ? "+" : ""}${price} at ${record.observed_at} for both selections together. This establishes the price only within the teaching snapshot.`,
    combinedOfferForTarget: price
  };
}

async function start() {
  const element = id => document.getElementById(id);
  const response = await fetch(new URL("./examples.json", import.meta.url));
  if (!response.ok) throw new Error("examples unavailable");
  const samples = await response.json();
  const recordSelect = element("record");
  const lineSelect = element("line");
  function brief() {
    const source = recordSelect.value;
    const target = {
      ...samples.target,
      legs: samples.target.legs.map(leg => leg.market === "player_points" ? {...leg, line:Number(lineSelect.value)} : leg)
    };
    const inspectedRecord = samples[source];
    return {
      requested: target,
      inspectedRecord,
      sourceNote: sourceNotes[source],
      fictionalTarget: true,
      fictionalRecord: source !== "calculator",
      finding: assess(target, inspectedRecord)
    };
  }
  function render() {
    const result = brief();
    element("finding").textContent = result.finding.title;
    element("why").textContent = result.finding.detail;
    element("source").textContent = result.sourceNote;
    element("fields").textContent = JSON.stringify(result.inspectedRecord, null, 2);
  }
  recordSelect.addEventListener("change", render);
  lineSelect.addEventListener("change", render);
  element("download").addEventListener("click", () => {
    const content = JSON.stringify(brief(), null, 2) + "\n";
    const url = URL.createObjectURL(new Blob([content], {type:"application/json"}));
    const link = document.createElement("a");
    link.href = url;
    link.download = "parlay-quote-evidence.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  render();
  element("workbench").hidden = false;
  element("load-status").hidden = true;
}

if (typeof document !== "undefined") {
  start().catch(() => {
    document.getElementById("load-status").textContent = "The interactive records could not load. Read the three worked records below.";
  });
}
