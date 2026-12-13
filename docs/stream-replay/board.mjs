import {replay} from "./replay.mjs";
const byId = id => document.getElementById(id);
const captions = [
  ["First price", "North sent +115 for Mesa. The starting view covers the one selection we need."],
  ["A heartbeat arrives", ""],
  ["The price moves", "North changed Mesa to −105. A matching price resets the local timer."],
  ["The book pulls the offer", "The row still says −105, but the withdrawal takes priority. Even a generous age limit cannot bring that quote back."],
  ["Connection lost", "Discard the old state. Pause the display while the client reconnects."],
  ["A partial view arrives", "This sample includes −120. Our example requires a complete starting view for the selected scope, so it waits."],
  ["Back on the board", "A complete replacement for this scope includes −110. The display can resume."]
];
async function start() {
  const response = await fetch("./possession.json", {credentials: "omit"});
  if (!response.ok) throw new Error("Sample unavailable");
  const frames = await response.json();
  const expected = [115, null, -105, null, null, null, -110];
  if (frames.length !== expected.length || replay(frames).some((r,i) =>
    r.display !== expected[i] || r.second !== [0,8,9,10,11,13,14][i])) throw new Error("Unexpected sample");
  const seek = byId("seek"), threshold = byId("threshold");
  function draw() {
    const i = Number(seek.value), limit = Number(threshold.value);
    const state = replay(frames, limit)[i];
    const price = state.display === null ? "Hidden" : (state.display > 0 ? "+" : "−") + Math.abs(state.display);
    byId("quote").textContent = price;
    byId("clock").textContent = "Replay +" + state.second + "s";
    byId("age").textContent = state.age === null ? "No accepted quote" : "Quote seen " + state.age + "s ago";
    byId("counter").textContent = "Frame " + (i+1) + " of 7";
    byId("event").textContent = captions[i][0];
    byId("decision").textContent = i === 1 ?
      (state.display === null ? "Hide +115. Eight seconds exceeds your five-second limit." :
      "Keep +115. Eight seconds is within your " + limit + "-second limit.") +
      " The heartbeat carries no new price. Change the limit to compare." : captions[i][1];
    byId("back").disabled = i === 0;
    byId("next").textContent = i === 6 ? "Restart" : "Next →";
    byId("frame").textContent = JSON.stringify(frames[i], null, 2);
    seek.setAttribute("aria-valuetext", captions[i][0] + ", " + state.second + " seconds, " + price);
  }
  byId("next").onclick = () => {seek.value = (Number(seek.value)+1)%7; draw()};
  byId("back").onclick = () => {seek.value = Number(seek.value)-1; draw()};
  seek.oninput = threshold.onchange = draw;
  draw();
  byId("play").hidden = false;
  byId("fallback").hidden = true;
}
start().catch(() => {
  byId("fallback").textContent = "The interactive replay could not load. Read all seven decisions below.";
});
