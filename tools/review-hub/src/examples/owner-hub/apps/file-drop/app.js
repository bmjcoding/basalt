// A made-up stand-in for a built app: five versions of a drop box; ?take=b shows one.
const root = document.getElementById("root");
const only = new URLSearchParams(location.search).get("take");
const takes = { a: "Today", b: "The plus", c: "The well", d: "The row", e: "Shrinks" };
for (const [id, name] of Object.entries(takes)) {
  if (only && only !== id) continue;
  const el = document.createElement("section");
  el.className = "take";
  el.innerHTML = "<h2></h2><div class=\"well\">Drop sample files here</div>";
  el.querySelector("h2").textContent = `${id.toUpperCase()}, ${name}`;
  root.append(el);
}
