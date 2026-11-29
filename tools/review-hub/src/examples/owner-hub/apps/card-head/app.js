// A made-up stand-in for a built app: three card headers, the icon at three heights, and a guide-line switch.
const cards = document.getElementById("cards");
const positions = [["As built", 0], ["1px up", -1], ["On the baseline", -1.5]];
for (const [name, dy] of positions) {
  const card = document.createElement("article");
  card.className = "card";
  card.innerHTML = `<div class="head"><svg viewBox="0 0 16 16" aria-hidden="true" style="transform: translateY(${dy}px)"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg><span></span></div><p>Sample card for the example.</p>`;
  card.querySelector("span").textContent = name;
  cards.append(card);
}
const guides = document.getElementById("guides");
guides.addEventListener("click", () => {
  const on = guides.getAttribute("aria-pressed") !== "true";
  guides.setAttribute("aria-pressed", String(on));
  for (const c of cards.children) c.toggleAttribute("data-guides", on);
});
