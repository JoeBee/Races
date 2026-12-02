'use strict';

// Global state
let raceData = [];
let originalRaceData = [];
let raceNameSearchQuery = "";
let currentSort = { key: "OverallOrder", direction: "asc" };

const COLUMN_NAMES = [
  "OverallOrder",
  "MarathonNumber",
  "RaceName",
  "Date",
  "FinishTime",
  "IsMarathon",
  "OfficialEntrant",
  "Link",
  "Images"
];

// ===== Event Listeners =====

document.addEventListener("DOMContentLoaded", initializeApp);

function initializeApp() {
  // Ensure layout class is applied as early as possible
  applyLayoutClass();

  // Set up scroll button event listeners and visibility watcher
  const scrollUpBtn = document.getElementById("scroll-up");
  const scrollDownBtn = document.getElementById("scroll-down");
  if (scrollUpBtn) scrollUpBtn.addEventListener("click", scrollToTop);
  if (scrollDownBtn) scrollDownBtn.addEventListener("click", scrollToBottom);
  window.addEventListener("scroll", updateScrollButtons, { passive: true });
  window.addEventListener("resize", updateScrollButtons, { passive: true });

  // Reflect initial sort state in table & mobile headers
  updateSortIndicators();

  // Load race data
  loadRaceData();

  // Re-render when switching between mobile and desktop layouts
  setupLayoutWatcher();
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function scrollToBottom() {
  window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });
}

function updateScrollButtons() {
  const scrollUpBtn = document.getElementById("scroll-up");
  const scrollDownBtn = document.getElementById("scroll-down");
  if (!scrollUpBtn || !scrollDownBtn) return;

  const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

  scrollUpBtn.classList.toggle("is-visible", scrollY > 300);
  scrollDownBtn.classList.toggle("is-visible", maxScroll > 400 && scrollY < maxScroll - 200);
}

// ===== Data Loading =====

function loadRaceData() {
  const tableBody = document.getElementById("tableBody");
  if (tableBody) {
    tableBody.innerHTML = "<tr><td colspan='9' class='status-cell'>Loading races…</td></tr>";
  }
  showCardMessage("Loading races…", false);

  fetch("races.json")
    .then(response => {
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }
      return response.json();
    })
    .then(data => {
      if (!Array.isArray(data)) {
        throw new Error("Invalid data format: expected an array");
      }
      raceData = data;
      originalRaceData = JSON.parse(JSON.stringify(data));
      updateCareerStats(originalRaceData);
      applyLayoutClass();
      renderUI();
      updateScrollButtons();
    })
    .catch(error => {
      console.error("Error fetching or processing data:", error);
      if (tableBody) {
        tableBody.innerHTML = `<tr><td colspan='9' class='status-cell status-cell--error'>Error loading data: ${escapeHtml(error.message)}</td></tr>`;
      }
      showCardMessage(`Error loading data: ${error.message}`, true);
    });
}

function updateCareerStats(allRaces) {
  const statsEl = document.getElementById("careerStats");
  if (!statsEl || !Array.isArray(allRaces) || allRaces.length === 0) return;

  const totalRaces = allRaces.length;
  const totalMarathons = allRaces.filter(r => r.IsMarathon === "TRUE").length;

  const items = [
    { value: totalRaces.toLocaleString(), label: "Races" },
    { value: totalMarathons.toLocaleString(), label: "Marathons & Ultras" }
  ];

  statsEl.innerHTML = "";
  items.forEach(item => {
    const stat = document.createElement("div");
    stat.className = "career-stat";

    const val = document.createElement("span");
    val.className = "career-stat-value";
    val.textContent = item.value;

    const lbl = document.createElement("span");
    lbl.className = "career-stat-label";
    lbl.textContent = item.label;

    stat.appendChild(val);
    stat.appendChild(lbl);
    statsEl.appendChild(stat);
  });
}

// ===== Event Handlers =====

function syncFilterCheckboxes(columnKey, checked) {
  const desktopCheckbox = document.getElementById(columnKey);
  const mobileCheckbox = document.getElementById(`mobile${columnKey}`);
  if (desktopCheckbox) desktopCheckbox.checked = checked;
  if (mobileCheckbox) mobileCheckbox.checked = checked;
}

function handleCheckboxClick(columnKey, sourceEl) {
  const checkbox = sourceEl || document.getElementById(columnKey);
  if (checkbox) {
    syncFilterCheckboxes(columnKey, checkbox.checked);
  }
  renderUI();
}

function handleResetClick() {
  // Reset desktop and mobile checkboxes
  syncFilterCheckboxes("IsMarathon", false);
  syncFilterCheckboxes("OfficialEntrant", false);

  // Reset search
  raceNameSearchQuery = "";
  const searchInput = document.getElementById("searchInput");
  if (searchInput) searchInput.value = "";

  // Reset sort state to default Order ascending
  currentSort = { key: "OverallOrder", direction: "asc" };
  updateSortIndicators();

  // Reset data to original order
  raceData = JSON.parse(JSON.stringify(originalRaceData));

  // Update display
  renderUI();
}

function handleSearchInput() {
  const searchInput = document.getElementById("searchInput");
  raceNameSearchQuery = (searchInput ? searchInput.value : "").trim().toLowerCase();
  renderUI();
}

function openHeaderBib() {
  if (!window.ImageViewer) return;
  window.ImageViewer.openImageViewer(
    ["./assets/burning-man-242-bib.jpg"],
    0,
    {
      MarathonNumber: "242",
      RaceName: "Burning Man Ultramarathon (BRC 50k)",
      Date: "8/30/2016"
    },
    []
  );
}

// ===== Data Processing =====

function filterDatacheck() {
  const elyIsMarathon = document.getElementById("IsMarathon");
  const elyOfficialEntrant = document.getElementById("OfficialEntrant");

  let filteredData = [...raceData];

  if (elyIsMarathon && elyIsMarathon.checked) {
    filteredData = filteredData.filter(item => item["IsMarathon"] === "TRUE");
  }

  if (elyOfficialEntrant && elyOfficialEntrant.checked) {
    filteredData = filteredData.filter(item => item["OfficialEntrant"] === "TRUE");
  }

  if (raceNameSearchQuery) {
    filteredData = filteredData.filter(item => {
      const name = (item && item["RaceName"] != null) ? String(item["RaceName"]) : "";
      const date = (item && item["Date"] != null) ? String(item["Date"]) : "";
      return name.toLowerCase().includes(raceNameSearchQuery) ||
        date.toLowerCase().includes(raceNameSearchQuery);
    });
  }

  writeHeaderInfo(filteredData.length, raceData.length);
  updateMobileCount(filteredData.length, raceData.length);

  return filteredData;
}

function sortTable(colKey) {
  if (!COLUMN_NAMES.includes(colKey)) {
    console.error(`Invalid column key: ${colKey}`);
    return;
  }

  // Toggle direction if re-clicking the active column; otherwise start ascending
  if (currentSort.key === colKey) {
    currentSort.direction = currentSort.direction === "asc" ? "desc" : "asc";
  } else {
    currentSort = { key: colKey, direction: "asc" };
  }

  const isAsc = currentSort.direction === "asc";

  raceData.sort((a, b) => {
    const aValue = a[colKey] != null ? String(a[colKey]) : "";
    const bValue = b[colKey] != null ? String(b[colKey]) : "";

    let cmp = 0;
    if (colKey === "OverallOrder" || colKey === "MarathonNumber") {
      cmp = handleNumericSort(aValue, bValue, isAsc);
    } else if (colKey === "Date") {
      cmp = handleDateSort(aValue, bValue, isAsc);
    } else if (colKey === "FinishTime") {
      cmp = handleTimeSort(aValue, bValue, isAsc);
    } else {
      cmp = isAsc
        ? aValue.localeCompare(bValue, undefined, { sensitivity: "base" })
        : bValue.localeCompare(aValue, undefined, { sensitivity: "base" });
    }

    // Deterministic tie-breaker using OverallOrder
    if (cmp === 0 && colKey !== "OverallOrder") {
      return handleNumericSort(String(a.OverallOrder || ""), String(b.OverallOrder || ""), true);
    }
    return cmp;
  });

  updateSortIndicators();
  renderUI();
}

function updateSortIndicators() {
  const sortableEls = document.querySelectorAll("[data-sort-key]");
  sortableEls.forEach(el => {
    const key = el.getAttribute("data-sort-key");
    if (key === currentSort.key) {
      el.setAttribute("data-sort-dir", currentSort.direction);
      if (el.tagName === "TH") {
        el.setAttribute("aria-sort", currentSort.direction === "asc" ? "ascending" : "descending");
      }
    } else {
      el.removeAttribute("data-sort-dir");
      if (el.tagName === "TH") {
        el.setAttribute("aria-sort", "none");
      }
    }
  });
}

function parseIntegerOrNull(value) {
  if (value == null) return null;
  const trimmed = String(value).trim();
  if (!trimmed || !/^-?\d+$/.test(trimmed)) return null;
  return parseInt(trimmed, 10);
}

function handleNumericSort(aValue, bValue, isAsc) {
  const intA = parseIntegerOrNull(aValue);
  const intB = parseIntegerOrNull(bValue);

  // Always keep empty/non-numeric entries at the bottom in either direction
  if (intA === null && intB === null) return 0;
  if (intA === null) return 1;
  if (intB === null) return -1;

  return isAsc ? intA - intB : intB - intA;
}

function handleDateSort(aValue, bValue, isAsc) {
  const tsA = parseDateTimestamp(aValue);
  const tsB = parseDateTimestamp(bValue);

  // Strict weak ordering: unparseable dates always sink to the bottom
  if (tsA === null && tsB === null) return 0;
  if (tsA === null) return 1;
  if (tsB === null) return -1;

  return isAsc ? tsA - tsB : tsB - tsA;
}

function handleTimeSort(aValue, bValue, isAsc) {
  const secA = parseTimeToSeconds(aValue);
  const secB = parseTimeToSeconds(bValue);

  // Unknown / missing times (e.g. "~unknown~") always sink to the bottom
  if (secA === null && secB === null) return 0;
  if (secA === null) return 1;
  if (secB === null) return -1;

  return isAsc ? secA - secB : secB - secA;
}

// ===== UI Functions =====

function renderUI() {
  const displayData = filterDatacheck();
  if (isMobileLayout()) {
    renderCards(displayData);
    clearTable();
  } else {
    renderTable(displayData);
    clearCards();
  }
  updateScrollButtons();
}

function isMobileLayout() {
  return window.matchMedia && window.matchMedia("(max-width: 768px)").matches;
}

let _lastIsMobile = null;
function setupLayoutWatcher() {
  if (!window.matchMedia) return;
  _lastIsMobile = isMobileLayout();

  window.addEventListener("resize", () => {
    const nowIsMobile = isMobileLayout();
    if (nowIsMobile !== _lastIsMobile) {
      _lastIsMobile = nowIsMobile;
      applyLayoutClass();
      renderUI();
    }
  });
}

function applyLayoutClass() {
  if (!document.body) return;
  if (isMobileLayout()) {
    document.body.classList.add("mobile-layout");
  } else {
    document.body.classList.remove("mobile-layout");
  }
}

function showCardMessage(message, isError) {
  const cardContainer = document.getElementById("cardContainer");
  if (!cardContainer) return;
  cardContainer.innerHTML = `<div class="card-status-message${isError ? " card-status-message--error" : ""}">${escapeHtml(message)}</div>`;
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function clearTable() {
  const tableBody = document.getElementById("tableBody");
  if (tableBody) tableBody.innerHTML = "";
}

function clearCards() {
  const cardContainer = document.getElementById("cardContainer");
  if (cardContainer) cardContainer.innerHTML = "";
}

function renderTable(displayData) {
  const tableBody = document.getElementById("tableBody");
  if (!tableBody) return;

  const fragment = document.createDocumentFragment();
  tableBody.innerHTML = "";

  if (displayData.length === 0) {
    const emptyRow = document.createElement("tr");
    const emptyCell = document.createElement("td");
    emptyCell.colSpan = COLUMN_NAMES.length;
    emptyCell.className = "status-cell";
    emptyCell.textContent = "No races match the current filters.";
    emptyRow.appendChild(emptyCell);
    tableBody.appendChild(emptyRow);
    return;
  }

  displayData.forEach((rowData) => {
    const row = document.createElement("tr");
    row.__data__ = rowData;

    COLUMN_NAMES.forEach((key) => {
      const keyValue = rowData.hasOwnProperty(key) ? rowData[key] : "";
      const cell = document.createElement("td");

      if (key === "MarathonNumber") {
        if (keyValue) {
          const badge = document.createElement("span");
          badge.className = "marathon-badge";
          badge.textContent = keyValue;
          cell.appendChild(badge);
        } else {
          const dash = document.createElement("span");
          dash.className = "muted-dash";
          dash.textContent = "—";
          cell.appendChild(dash);
        }
      } else if (key === "RaceName") {
        cell.className = "race-name-cell";
        cell.textContent = keyValue || "";
      } else if (key === "Link") {
        renderLinkCell(cell, keyValue);
      } else if (key === "Images") {
        renderImagesCell(cell, keyValue, rowData, displayData);
      } else if (key === "IsMarathon" || key === "OfficialEntrant") {
        if (keyValue === "TRUE") {
          const check = document.createElement("span");
          check.className = "check-badge";
          check.setAttribute("aria-label", "Yes");
          check.textContent = "✓";
          cell.appendChild(check);
        }
      } else {
        cell.textContent = keyValue || "";
      }

      row.appendChild(cell);
    });

    fragment.appendChild(row);
  });

  tableBody.appendChild(fragment);
}

function renderCards(displayData) {
  const cardContainer = document.getElementById("cardContainer");
  if (!cardContainer) return;

  const fragment = document.createDocumentFragment();
  cardContainer.innerHTML = "";

  if (displayData.length === 0) {
    showCardMessage("No races match the current filters.", false);
    return;
  }

  displayData.forEach((rowData) => {
    const details = document.createElement("details");
    details.className = "race-card";

    const summary = document.createElement("summary");
    summary.className = "race-card-summary";

    const mar = document.createElement("span");
    if (rowData.MarathonNumber) {
      mar.className = "pill pill--marathon";
      mar.textContent = rowData.MarathonNumber;
    } else {
      mar.className = "pill pill--empty";
      mar.textContent = "—";
      mar.setAttribute("aria-label", "Non-marathon event");
    }

    const year = document.createElement("span");
    year.className = "pill";
    year.textContent = getYearFromDateField(rowData.Date) || "—";

    const name = document.createElement("span");
    name.className = "race-name";
    name.textContent = rowData.RaceName || "";

    const chevron = document.createElement("span");
    chevron.className = "card-chevron";
    chevron.setAttribute("aria-hidden", "true");
    chevron.textContent = "▸";

    summary.appendChild(mar);
    summary.appendChild(year);
    summary.appendChild(name);
    summary.appendChild(chevron);

    const content = document.createElement("div");
    content.className = "race-card-details";

    addDetailRow(content, "Date", rowData.Date || "—");
    addDetailRow(content, "Finish", rowData.FinishTime || "—");
    addDetailRow(content, "Marathon / Ultra", rowData.IsMarathon === "TRUE" ? "✓ Yes" : "No");
    addDetailRow(content, "Official Entrant", rowData.OfficialEntrant === "TRUE" ? "✓ Yes" : "No");

    // Playlist / Links
    const linkValue = document.createElement("div");
    linkValue.className = "value";
    appendLinks(linkValue, rowData.Link);
    if (!linkValue.hasChildNodes()) {
      linkValue.classList.add("value--muted");
      linkValue.textContent = "—";
    }
    addDetailRowNode(content, "Links", linkValue);

    // Photos button
    const imagesValue = document.createElement("div");
    imagesValue.className = "value";
    const galleryBtn = createGalleryButton(rowData.Images, rowData, displayData);
    if (galleryBtn) {
      imagesValue.appendChild(galleryBtn);
    } else {
      imagesValue.classList.add("value--muted");
      imagesValue.textContent = "No photos";
    }
    addDetailRowNode(content, "Photos", imagesValue);

    details.appendChild(summary);
    details.appendChild(content);
    fragment.appendChild(details);
  });

  cardContainer.appendChild(fragment);
}

function addDetailRow(container, labelText, valueText) {
  const label = document.createElement("div");
  label.className = "label";
  label.textContent = labelText;

  const value = document.createElement("div");
  value.className = "value";
  value.textContent = valueText;

  container.appendChild(label);
  container.appendChild(value);
}

function addDetailRowNode(container, labelText, valueNode) {
  const label = document.createElement("div");
  label.className = "label";
  label.textContent = labelText;

  container.appendChild(label);
  container.appendChild(valueNode);
}

function createGalleryButton(imgs, rowData, displayData) {
  if (!Array.isArray(imgs) || imgs.length === 0) return null;

  const validImgs = imgs.filter(Boolean);
  if (validImgs.length === 0) return null;

  const count = validImgs.length;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "photo-trigger-btn";
  btn.setAttribute(
    "aria-label",
    `View ${count} ${count === 1 ? "photo" : "photos"} for ${rowData.RaceName || "this race"}`
  );
  btn.innerHTML = `<svg class="photo-trigger-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M21 19V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2ZM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5Z"/></svg><span>${count} ${count === 1 ? "photo" : "photos"}</span>`;

  btn.addEventListener("click", function () {
    if (window.ImageViewer && rowData) {
      window.ImageViewer.openImageViewer(validImgs, 0, rowData, displayData);
    }
  });

  return btn;
}

function appendLinks(container, links) {
  if (!Array.isArray(links) || links.length === 0) return;

  const seenUrls = new Set();
  const validLinks = [];
  links.forEach((link) => {
    if (!link || !link.URL || !link.Desc) return;
    if (seenUrls.has(link.URL)) return;
    seenUrls.add(link.URL);
    validLinks.push(link);
  });

  if (validLinks.length === 0) return;

  const descTotals = {};
  validLinks.forEach((link) => {
    descTotals[link.Desc] = (descTotals[link.Desc] || 0) + 1;
  });

  const descCounts = {};
  const wrapper = document.createElement("div");
  wrapper.className = "playlist-links-container";

  validLinks.forEach((link) => {
    descCounts[link.Desc] = (descCounts[link.Desc] || 0) + 1;
    const label = descTotals[link.Desc] > 1
      ? `${link.Desc} ${descCounts[link.Desc]}`
      : link.Desc;

    const anchor = document.createElement("a");
    anchor.className = "race-link-pill";
    anchor.href = link.URL;
    anchor.textContent = label;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    wrapper.appendChild(anchor);
  });

  container.appendChild(wrapper);
}

function renderLinkCell(cell, links) {
  appendLinks(cell, links);
}

function renderImagesCell(cell, imgs, rowData, displayData) {
  const btn = createGalleryButton(imgs, rowData, displayData);
  if (btn) {
    cell.appendChild(btn);
  }
}

function writeHeaderInfo(iDisplaying, iTotalRecs) {
  const myDiv = document.getElementById("dynamicText");
  if (!myDiv) return;
  if (iDisplaying === iTotalRecs) {
    myDiv.textContent = `Showing all ${iTotalRecs} races`;
  } else {
    myDiv.textContent = `Showing ${iDisplaying} of ${iTotalRecs} races`;
  }
}

function updateMobileCount(iDisplaying, iTotalRecs) {
  const el = document.getElementById("mobileCount");
  if (!el) return;
  el.textContent = `${iDisplaying}/${iTotalRecs}`;
}

// ===== Helper Functions =====

/**
 * Extracts a valid calendar Date from "M/D/YYYY" or date ranges like "8/3-8/4/2001"
 * @param {string} dateString
 * @return {Date|null}
 */
function parseFlexibleDate(dateString) {
  if (!dateString || typeof dateString !== "string") {
    return null;
  }

  const trimmed = dateString.trim();

  // Standard single date: M/D/YYYY
  let match = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  // Date range: M/D-M/D/YYYY or M/D-D/YYYY (use start date for chronological ordering)
  if (!match) {
    match = trimmed.match(/^(\d{1,2})\/(\d{1,2})\s*-\s*(?:\d{1,2}\/)?\d{1,2}\/(\d{4})$/);
  }
  if (!match) {
    return null;
  }

  const month = parseInt(match[1], 10);
  const day = parseInt(match[2], 10);
  const year = parseInt(match[3], 10);

  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

function parseDateTimestamp(dateString) {
  const date = parseFlexibleDate(dateString);
  return date ? date.getTime() : null;
}

function getYearFromDateField(dateString) {
  const parsed = parseFlexibleDate(dateString);
  if (parsed) {
    return String(parsed.getFullYear());
  }
  const match = String(dateString || "").match(/(\d{4})/);
  return match ? match[1] : "";
}

/**
 * Parses a finish time string (HH:MM:SS, HH:MM:SS.d, HH:MM, ~3:15, 3:23?, 3:53:xx) into total seconds.
 * Returns null for unknown or unparseable values so they sort consistently to the bottom.
 * @param {string} timeString
 * @return {number|null}
 */
function parseTimeToSeconds(timeString) {
  if (!timeString || typeof timeString !== "string") return null;

  const trimmed = timeString.trim();
  if (!trimmed || /unknown/i.test(trimmed)) return null;

  // Strip approximate markers (~, ?) and replace placeholder x digits (e.g. 3:53:xx -> 3:53:00)
  const cleaned = trimmed
    .replace(/[~?]/g, "")
    .replace(/x/gi, "0")
    .trim();

  if (!cleaned) return null;

  const parts = cleaned.split(":");
  if (parts.length < 2 || parts.length > 3) return null;

  const hours = parseInt(parts[0], 10);
  const minutes = parseInt(parts[1], 10);
  const seconds = parts.length === 3 ? parseFloat(parts[2]) : 0;

  if (Number.isNaN(hours) || Number.isNaN(minutes) || Number.isNaN(seconds)) {
    return null;
  }

  return hours * 3600 + minutes * 60 + seconds;
}
