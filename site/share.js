const dialog = document.getElementById("copy-dialog");
const input = document.getElementById("copy-url");
const status = document.getElementById("shared");
let timer;

document.getElementById("dismiss").onclick = () => dialog.close();
input.onclick = () => input.select();

export async function copyLink(fragment) {
  // Exclude tracking parameters and unrelated fragments from the shared URL.
  const url = new URL("/", location.origin);
  url.hash = fragment;
  history.replaceState(null, "", url);
  clearTimeout(timer);
  try {
    await navigator.clipboard.writeText(url.href);
    status.textContent = "Link copied";
    timer = setTimeout(() => (status.textContent = ""), 2200);
  } catch {
    status.textContent = "";
    input.value = url.href;
    dialog.showModal();
    input.focus();
    input.select();
  }
}
