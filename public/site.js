const engineList = window.T0API_ENGINES || [];

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function link(text, href, className) {
  const element = node("a", className, text);
  element.href = href;
  return element;
}

async function loadPreviewData() {
  const response = await fetch("/preview-data.json", { cache: "no-cache" });
  if (!response.ok) throw new Error(`Preview data unavailable (HTTP ${response.status}).`);
  return response.json();
}

function engineStatus(engine, previews) {
  if (previews.some((preview) => preview.id === engine.id && preview.success)) {
    return { label: "LOCAL · TEST PASS", className: "pass" };
  }
  if (engine.tag === "proxy" || engine.id === "wearedev") {
    return { label: "EXTERNAL PROXY", className: "external" };
  }
  if (engine.id === "azurevm") return { label: "SERVICE REQUIRED", className: "external" };
  if (engine.tag === "exp") return { label: "EXPERIMENTAL", className: "missing" };
  return { label: "LOCAL ROUTE", className: "missing" };
}

function renderCatalog(previews) {
  const grid = document.getElementById("engine-grid");
  const count = document.getElementById("engine-count");
  const search = document.getElementById("engine-search");
  const error = document.getElementById("catalog-error");
  if (!grid || engineList.length === 0) {
    if (error) error.textContent = "Engine catalog could not be loaded.";
    return;
  }

  function draw(query = "") {
    const needle = query.trim().toLowerCase();
    const filtered = engineList.filter((engine) =>
      `${engine.name} ${engine.id} ${engine.desc}`.toLowerCase().includes(needle)
    );
    grid.replaceChildren();

    for (const engine of filtered) {
      const status = engineStatus(engine, previews);
      const card = node("article", "engine-card");
      const head = node("div", "engine-card-head");
      head.append(node("h2", "", engine.name), node("span", `status-chip ${status.className}`, status.label));
      card.append(head);
      card.append(node("p", "", engine.desc));
      card.append(link("Thông tin & tester riêng ↗", `/engine?engine=${encodeURIComponent(engine.id)}`, "card-link"));
      grid.append(card);
    }

    if (count) count.textContent = `${filtered.length} / ${engineList.length} engines`;
    if (error) error.textContent = filtered.length ? "" : "Không tìm thấy engine phù hợp.";
  }

  search?.addEventListener("input", () => draw(search.value));
  draw();
}

function addMetaItem(list, label, value, isCode = false) {
  list.append(node("dt", "", label));
  const valueElement = node("dd");
  valueElement.append(isCode ? node("code", "", value) : document.createTextNode(value));
  list.append(valueElement);
}

function renderEngineDetail(previews) {
  const root = document.getElementById("engine-detail");
  if (!root) return;

  const id = new URLSearchParams(window.location.search).get("engine");
  const engine = engineList.find((item) => item.id === id);
  if (!engine) {
    root.replaceChildren(node("p", "notice error-notice", "Engine không tồn tại. Hãy chọn một engine trong danh mục."));
    root.append(link("Mở engine directory", "/engines", "button-link"));
    return;
  }

  const preview = previews.find((item) => item.id === engine.id);
  const status = engineStatus(engine, previews);
  const intro = node("section", "page-heading");
  const kicker = node("div", "detail-kicker");
  kicker.append(node("p", "eyebrow", `ENGINE / ${engine.id.toUpperCase()}`));
  kicker.append(node("span", `status-chip ${status.className}`, status.label));
  intro.append(kicker, node("h1", "detail-title", engine.name), node("p", "detail-description", engine.desc));

  const actions = node("div", "detail-actions");
  actions.append(link("Mở tester riêng →", `/tester?engine=${encodeURIComponent(engine.id)}`, "button-link primary"));
  if (preview) actions.append(link("Xem test preview", `/preview?engine=${encodeURIComponent(engine.id)}`, "button-link"));
  actions.append(link("Tất cả engines", "/engines", "button-link"));

  const details = node("section", "detail-grid");
  const infoPanel = node("article", "detail-panel");
  infoPanel.append(node("h2", "", "Thông tin"));
  const infoList = node("dl", "meta-list");
  addMetaItem(infoList, "Endpoint", engine.endpoint, true);
  addMetaItem(infoList, "Input field", engine.field || "source", true);
  addMetaItem(infoList, "Trạng thái", status.label);
  infoPanel.append(infoList);

  if (engine.presets?.length) {
    const presetPanel = node("article", "detail-panel");
    presetPanel.append(node("h2", "", "Preset"));
    const presetList = node("p");
    presetList.textContent = engine.presets.join(" · ");
    presetPanel.append(presetList);
    details.append(infoPanel, presetPanel);
  } else {
    details.append(infoPanel);
  }

  root.replaceChildren(intro, actions, details);

  if (!preview) {
    root.append(node("p", "notice", "Engine này chưa có output trong bộ smoke test local. Mẫu test preview chỉ có cho engine được chạy local."));
    return;
  }

  const sampleSection = node("section", "preview-grid detail-preview");
  const inputPanel = node("article", "preview-panel");
  inputPanel.append(node("h2", "", "Input mẫu"));
  const inputCode = node("pre");
  inputCode.append(node("code", "", preview.input));
  inputPanel.append(inputCode);

  const outputPanel = node("article", "preview-panel");
  outputPanel.append(node("h2", "", "Output mẫu"));
  outputPanel.append(node("p", "panel-caption", `${preview.outputBytes.toLocaleString()} bytes · preview ${preview.truncated ? "rút gọn" : "đầy đủ"}`));
  const outputCode = node("pre");
  outputCode.append(node("code", "", preview.outputPreview));
  outputPanel.append(outputCode);
  sampleSection.append(inputPanel, outputPanel);
  root.append(sampleSection, node("p", "notice", "Đây là output tĩnh từ test/sample.lua; trang không thực thi mã output."));
}

function renderPreview(data) {
  const select = document.getElementById("preview-engine");
  const content = document.getElementById("preview-content");
  const status = document.getElementById("preview-status");
  const error = document.getElementById("preview-error");
  if (!select || !content || !status) return;

  const successful = data.engines.filter((item) => item.success);
  select.replaceChildren();
  for (const item of successful) {
    const option = node("option", "", item.name);
    option.value = item.id;
    select.append(option);
  }

  if (successful.length === 0) {
    error.textContent = "Chưa có output test thành công để preview.";
    return;
  }

  const requested = new URLSearchParams(window.location.search).get("engine");
  select.value = successful.some((item) => item.id === requested) ? requested : successful[0].id;

  function draw() {
    const item = successful.find((entry) => entry.id === select.value);
    if (!item) return;
    const inputPanel = node("article", "preview-panel");
    inputPanel.append(node("h2", "", "Input mẫu"));
    const inputCode = node("pre");
    inputCode.append(node("code", "", data.input));
    inputPanel.append(inputCode);

    const outputPanel = node("article", "preview-panel");
    outputPanel.append(node("h2", "", `Output · ${item.name}`));
    outputPanel.append(node("p", "panel-caption", `${item.outputBytes.toLocaleString()} bytes · ${item.truncated ? "hiển thị 1.200 ký tự đầu" : "output đầy đủ"}`));
    const outputCode = node("pre");
    outputCode.append(node("code", "", item.outputPreview));
    outputPanel.append(outputCode);

    const copyButton = node("button", "secondary", "Copy đoạn preview");
    copyButton.type = "button";
    copyButton.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(item.outputPreview);
        copyButton.textContent = "Đã copy";
      } catch {
        copyButton.textContent = "Không copy được";
      }
    });
    outputPanel.append(copyButton);
    content.replaceChildren(inputPanel, outputPanel);
    status.textContent = "SMOKE TEST PASS";
    status.className = "status-chip pass";
    error.textContent = "";
    const url = new URL(window.location.href);
    url.searchParams.set("engine", item.id);
    window.history.replaceState({}, "", url);
  }

  select.addEventListener("change", draw);
  draw();
}

async function initSite() {
  const catalog = document.getElementById("engine-grid");
  const detail = document.getElementById("engine-detail");
  const preview = document.getElementById("preview-content");
  if (!catalog && !detail && !preview) return;

  try {
    const data = await loadPreviewData();
    if (catalog) renderCatalog(data.engines);
    if (detail) renderEngineDetail(data.engines);
    if (preview) renderPreview(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const errorBox = document.getElementById("catalog-error") ||
      document.getElementById("preview-error") ||
      document.getElementById("engine-detail");
    if (errorBox) errorBox.textContent = message;
  }
}

document.addEventListener("DOMContentLoaded", initSite);
