'use strict';

// Global variables
let raceData = [];
let originalRaceData = [];
let columnSortDirections = [];
let isDevelopmentServer = false;
let raceNameSearchQuery = "";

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
  // Determine if we're running on development server
  isDevelopmentServer = window.location.hostname === "localhost";

  // Initialize sort direction state to match columns
  columnSortDirections = Array(COLUMN_NAMES.length).fill(false);

  // Ensure layout class is applied as early as possible
  applyLayoutClass();

  // Set up scroll button event listeners
  document.getElementById("scroll-up").addEventListener("click", scrollToTop);
  document.getElementById("scroll-down").addEventListener("click", scrollToBottom);

  // Load race data
  loadRaceData();

  // Re-render when switching between mobile and desktop layouts
  setupLayoutWatcher();
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function scrollToBottom() {
  window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
}

// ===== Data Loading =====

function loadRaceData() {
  // Show loading indicator
  const tableBody = document.getElementById("tableBody");
  tableBody.innerHTML = "<tr><td colspan='9' style='text-align:center;'>Loading data...</td></tr>";
  showCardMessage("Loading data...", false);

  fetch("races.json")
    .then(response => {
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }
      return response.json();
    })
    .then(data => {
      if (!Array.isArray(data)) {
        throw new Error('Invalid data format: expected an array');
      }
      raceData = data;
      originalRaceData = JSON.parse(JSON.stringify(data)); // Deep copy
      applyLayoutClass(); // now that JS is running, enable cards on mobile
      renderUI();
    })
    .catch(error => {
      console.error("Error fetching or processing data:", error);
      tableBody.innerHTML = `<tr><td colspan='9' style='text-align:center;color:red;'>Error loading data: ${error.message}</td></tr>`;
      showCardMessage(`Error loading data: ${error.message}`, true);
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

  // Reset sort directions
  columnSortDirections = Array(COLUMN_NAMES.length).fill(false);

  // Reset data to original
  raceData = JSON.parse(JSON.stringify(originalRaceData)); // Deep copy

  // Update display
  renderUI();
}

function handleSearchInput() {
  const searchInput = document.getElementById("searchInput");
  raceNameSearchQuery = (searchInput ? searchInput.value : "").trim().toLowerCase();
  renderUI();
}

// ===== Data Processing =====

function filterDatacheck() {
  const elyIsMarathon = document.getElementById("IsMarathon");
  const elyOfficialEntrant = document.getElementById("OfficialEntrant");

  // Start with all data
  let filteredData = [...raceData];

  // Filter for marathon events
  if (elyIsMarathon && elyIsMarathon.checked) {
    filteredData = filteredData.filter(item => item["IsMarathon"] === "TRUE");
  }

  // Filter for official entrants
  if (elyOfficialEntrant && elyOfficialEntrant.checked) {
    filteredData = filteredData.filter(item => item["OfficialEntrant"] === "TRUE");
  }

  // Filter by Race Name search
  if (raceNameSearchQuery) {
    filteredData = filteredData.filter(item => {
      const name = (item && item["RaceName"] != null) ? String(item["RaceName"]) : "";
      return name.toLowerCase().includes(raceNameSearchQuery);
    });
  }

  // Update header with count information
  writeHeaderInfo(filteredData.length, raceData.length);
  updateMobileCount(filteredData.length, raceData.length);

  return filteredData;
}

function sortTable(colKey) {
  if (!COLUMN_NAMES.includes(colKey)) {
    console.error(`Invalid column key: ${colKey}`);
    return;
  }

  const colIndex = COLUMN_NAMES.indexOf(colKey);
  const isSortAscending = !columnSortDirections[colIndex];
  columnSortDirections[colIndex] = isSortAscending;

  raceData.sort((a, b) => {
    let aValue = a[colKey] || '';
    let bValue = b[colKey] || '';

    // Ensure we have string values for comparison
    aValue = String(aValue);
    bValue = String(bValue);

    if (colKey === "OverallOrder" || colKey === "MarathonNumber") {
      return handleNumericSort(aValue, bValue, isSortAscending);
    }
    else if (colKey === "Date") {
      return handleDateSort(aValue, bValue, isSortAscending);
    }
    else if (colKey === "FinishTime") {
      return handleTimeSort(aValue, bValue, isSortAscending);
    }
    else {
      // Default string comparison
      return isSortAscending ? bValue.localeCompare(aValue) : aValue.localeCompare(bValue);
    }
  });

  renderUI();
}

function handleNumericSort(aValue, bValue, isSortAscending) {
  // Handle empty values for numerical sorting
  if (aValue === "") aValue = isSortAscending ? "-9999" : "9999";
  if (bValue === "") bValue = isSortAscending ? "-9999" : "9999";

  const intA = parseInt(aValue, 10) || 0;
  const intB = parseInt(bValue, 10) || 0;

  return isSortAscending ? intB - intA : intA - intB;
}

function handleDateSort(aValue, bValue, isSortAscending) {
  if (isValidDate(aValue) && isValidDate(bValue)) {
    const dateA = parseDate(aValue);
    const dateB = parseDate(bValue);
    return isSortAscending ? dateB - dateA : dateA - dateB;
  }
  return isSortAscending ? bValue.localeCompare(aValue) : aValue.localeCompare(bValue);
}

function handleTimeSort(aValue, bValue, isSortAscending) {
  const timeA = parseTime(aValue);
  const timeB = parseTime(bValue);
  return isSortAscending ? timeB - timeA : timeA - timeB;
}

// ===== UI Functions =====

function makeDisplayTable() {
  // Backwards-compatible name used throughout the app
  renderUI();
}

function renderUI() {
  const displayData = filterDatacheck();
  if (isMobileLayout()) {
    renderCards(displayData);
    clearTable();
  } else {
    renderTable(displayData);
    clearCards();
  }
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
  // Only enable card layout when JS is running (prevents "blank page" if JS fails)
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
  cardContainer.innerHTML = `<div style="padding:12px;${isError ? 'color:red;' : ''}">${escapeHtml(message)}</div>`;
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

  // Create a document fragment for better performance
  const fragment = document.createDocumentFragment();

  // Clear existing content
  tableBody.innerHTML = "";

  displayData.forEach((rowData) => {
    const row = document.createElement("tr");

    // Store the row data for easy access
    row.__data__ = rowData;

    COLUMN_NAMES.forEach((key) => {
      if (!rowData.hasOwnProperty(key)) return;

      const keyValue = rowData[key];
      const cell = document.createElement("td");

      if (key === "Link") {
        renderLinkCell(cell, rowData[key]);
      } else if (key === "Images" || key === "BackupImages") {
        renderImagesCell(cell, rowData[key]);
      } else if (key === "IsMarathon" || key === "OfficialEntrant") {
        cell.textContent = keyValue === "TRUE" ? "✓" : "";
        cell.style.textAlign = "center";
      } else {
        cell.textContent = rowData[key] || "";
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

  displayData.forEach((rowData) => {
    const details = document.createElement("details");
    details.className = "race-card";

    const summary = document.createElement("summary");
    summary.className = "race-card-summary";

    const mar = document.createElement("span");
    mar.className = "pill";
    mar.textContent = rowData.MarathonNumber || "";

    const year = document.createElement("span");
    year.className = "pill";
    year.textContent = getYearFromDateField(rowData.Date);

    const name = document.createElement("span");
    name.className = "race-name";
    name.textContent = rowData.RaceName || "";

    summary.appendChild(mar);
    summary.appendChild(year);
    summary.appendChild(name);

    const content = document.createElement("div");
    content.className = "race-card-details";

    addDetailRow(content, "Date", rowData.Date || "");
    addDetailRow(content, "Finish", rowData.FinishTime || "");
    addDetailRow(content, "Marathon/Ultra", rowData.IsMarathon === "TRUE" ? "✓" : "");
    addDetailRow(content, "Official entrant", rowData.OfficialEntrant === "TRUE" ? "✓" : "");

    // Playlist/Link
    const linkValue = document.createElement("div");
    linkValue.className = "value";
    appendLinks(linkValue, rowData.Link);
    addDetailRowNode(content, "Playlist", linkValue);

    // Images
    const imagesValue = document.createElement("div");
    imagesValue.className = "value";
    imagesValue.appendChild(createImagesLinks(rowData.Images, rowData, displayData));
    addDetailRowNode(content, "Images", imagesValue);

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

function createImagesLinks(imgs, rowData, displayData) {
  const imageContainer = document.createElement("div");
  imageContainer.className = "image-links-container";

  if (!Array.isArray(imgs) || imgs.length === 0) {
    return imageContainer;
  }

  let characterCount = 0;
  imgs.forEach((imgPath, index) => {
    if (!imgPath) return;
    characterCount += imgPath.length;

    const anchor = document.createElement("a");
    anchor.href = "#";
    anchor.textContent = imgPath;
    anchor.dataset.index = index;
    anchor.dataset.imagePath = imgPath;
    anchor.addEventListener("click", function (e) {
      e.preventDefault();
      if (window.ImageViewer && rowData) {
        window.ImageViewer.openImageViewer(imgs, index, rowData, displayData);
      }
    });

    imageContainer.appendChild(anchor);

    if (characterCount > 85) {
      imageContainer.appendChild(document.createElement("br"));
      characterCount = 0;
    }
  });

  return imageContainer;
}

function appendLinks(container, links) {
  if (!Array.isArray(links) || links.length === 0) return;

  // Keep valid links and deduplicate identical URLs
  const seenUrls = new Set();
  const validLinks = [];
  links.forEach((link) => {
    if (!link || !link.URL || !link.Desc) return;
    if (seenUrls.has(link.URL)) return;
    seenUrls.add(link.URL);
    validLinks.push(link);
  });

  if (validLinks.length === 0) return;

  // Count duplicate descriptions so distinct links with the same label are numbered
  const descTotals = {};
  validLinks.forEach((link) => {
    descTotals[link.Desc] = (descTotals[link.Desc] || 0) + 1;
  });

  const descCounts = {};
  const wrapper = document.createElement('div');
  wrapper.className = 'playlist-links-container';

  validLinks.forEach((link) => {
    descCounts[link.Desc] = (descCounts[link.Desc] || 0) + 1;
    const label = descTotals[link.Desc] > 1
      ? `${link.Desc} ${descCounts[link.Desc]}`
      : link.Desc;

    const anchor = document.createElement('a');
    anchor.href = link.URL;
    anchor.textContent = label;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer"; // Security best practice
    wrapper.appendChild(anchor);
  });

  container.appendChild(wrapper);
}

function renderLinkCell(cell, links) {
  appendLinks(cell, links);
}

function renderImagesCell(cell, imgs) {
  if (!Array.isArray(imgs) || imgs.length === 0) return;

  let characterCount = 0;

  // Create a container for the image links
  const imageContainer = document.createElement('div');
  imageContainer.className = 'image-links-container';

  // Get the current row data object
  const rowData = cell.parentNode ? cell.parentNode.__data__ : null;

  imgs.forEach((imgPath, index) => {
    if (!imgPath) return;

    characterCount += imgPath.length;

    const anchor = document.createElement('a');
    anchor.href = "#";
    anchor.textContent = imgPath;
    anchor.dataset.index = index;
    anchor.dataset.imagePath = imgPath;
    anchor.addEventListener('click', function (e) {
      e.preventDefault();

      // Get the row data
      const currentRow = this.closest('tr');
      if (!currentRow) return;

      // Find the race data from the displayed rows
      const rowIndex = Array.from(currentRow.parentNode.children).indexOf(currentRow);
      const displayData = filterDatacheck();
      const raceData = displayData[rowIndex];

      // Use the ImageViewer component to show images
      if (window.ImageViewer && raceData) {
        window.ImageViewer.openImageViewer(imgs, index, raceData, displayData);
      }
    });

    imageContainer.appendChild(anchor);

    // Add line break if needed
    if (characterCount > 85) {
      imageContainer.appendChild(document.createElement('br'));
      characterCount = 0;
    }
  });

  cell.appendChild(imageContainer);
}

function writeHeaderInfo(iDisplaying, iTotalRecs) {
  const myDiv = document.getElementById("dynamicText");
  let displayText = "";
  if (iDisplaying === iTotalRecs) {
    displayText = `Displaying all ${iTotalRecs} records`;
  } else {
    displayText = `Displaying ${iDisplaying} of ${iTotalRecs} records`;
  }
  myDiv.textContent = displayText;
}

function updateMobileCount(iDisplaying, iTotalRecs) {
  const el = document.getElementById("mobileCount");
  if (!el) return;
  el.textContent = `${iDisplaying}/${iTotalRecs}`;
}

// ===== Helper Functions =====

/**
 * Checks if a string represents a valid date
 * @param {string} dateString - The date string to validate
 * @return {boolean} - True if the date is valid
 */
function isValidDate(dateString) {
  if (!dateString || typeof dateString !== 'string') {
    return false;
  }

  // Check if the date format is MM/DD/YYYY
  const dateRegex = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
  if (!dateRegex.test(dateString)) {
    return false;
  }

  // Parse the date parts and check if they form a valid date
  const [, month, day, year] = dateString.match(dateRegex);

  // Create a new date and verify the components match what was provided
  const date = new Date(parseInt(year, 10), parseInt(month, 10) - 1, parseInt(day, 10));
  return (
    date.getFullYear() === parseInt(year, 10) &&
    date.getMonth() === parseInt(month, 10) - 1 &&
    date.getDate() === parseInt(day, 10)
  );
}

/**
 * Parses a date string in MM/DD/YYYY format
 * @param {string} dateString - The date string to parse
 * @return {Date} - The parsed Date object
 */
function parseDate(dateString) {
  if (!dateString || !isValidDate(dateString)) {
    // Return a default date if input is invalid
    return new Date(1970, 0, 1);
  }

  const parts = dateString.split('/');
  const month = parseInt(parts[0], 10) - 1; // Months are 0-based in JavaScript
  const day = parseInt(parts[1], 10);
  const year = parseInt(parts[2], 10);

  return new Date(year, month, day);
}

function getYearFromDateField(dateString) {
  if (isValidDate(dateString)) {
    return String(parseDate(dateString).getFullYear());
  }
  const match = String(dateString || "").match(/(\d{4})/);
  return match ? match[1] : "";
}

/**
 * Parses a time string in HH:MM:SS format
 * @param {string} timeString - The time string to parse
 * @return {Date} - The parsed Date object for comparison
 */
function parseTime(timeString) {
  // Handle null or undefined values
  if (!timeString) return new Date(1970, 0, 1, 0, 0, 0);

  // Clean up the time string
  timeString = timeString.replace("~", "")
    .replace("?", "0")
    .replace("x", "0")
    .replace("~unknown~", "")
    .replace("unknown~", "");

  // Split into hours, minutes, seconds
  let timeParts = timeString.split(":");

  // Add seconds if needed
  if (timeParts.length !== 3) {
    timeParts.push("00");
  }

  // Ensure all parts are valid numbers
  const hours = parseInt(timeParts[0]) || 0;
  const minutes = parseInt(timeParts[1]) || 0;
  const seconds = parseInt(timeParts[2]) || 0;

  return new Date(1970, 0, 1, hours, minutes, seconds);
}
