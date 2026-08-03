// =======================================================================
// CICS QR Code Generator - Main JavaScript
// =======================================================================
// Purpose: Handle QR generation, theme switching, and user interactions
// for single QR, bulk QR, and NFC pages
//
// Key Functions:
// - generateQR() / generateBulkQRs(): Create QR codes
// - downloadQR() / downloadSelectedZipped(): Export functions
// - applyTheme(): Light/dark mode switching
// - showToast(): Display notifications
//
// For documentation, see MODERNIZATION_GUIDE.md
// =======================================================================

// =======================================================================
// ---  1. SHARED FUNCTIONS & VARIABLES (Used by all pages)  ---
// =======================================================================

const templateImage = new Image();
templateImage.src = './assets/template-background.png';

/**
 * Displays a temporary "toast" message at the bottom of the screen.
 * Automatically dismisses after 2.5 seconds.
 *
 * @param {string} message The message to display to the user
 * @example showToast("QR Code generated successfully!")
 */
function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2500);
}

/**
 * Validates student ID format: must be "XX-XXXX", "XX-XXXXX", "XXX-XXXX", or "XXX-XXXXX".
 *
 * @param {string} id The student ID to validate
 * @returns {boolean} True if valid format, false otherwise
 * @example validateStudentID("24-0000"); // Returns true
 * @example validateStudentID("24-00001"); // Returns true
 * @example validateStudentID("24001"); // Returns false
 */
function validateStudentID(id) {
  const regex = /^\d{2,3}-\d{4,5}$/;
  return regex.test(id);
}

/**
 * Validates middle initial: must be 1-4 characters (letters and optional period)
 * Examples: "A", "A.", "AB", "ABC."
 *
 * @param {string} mi The middle initial to validate
 * @returns {boolean} True if valid or empty, false otherwise
 * @example validateMiddleInitial("A"); // Returns true
 * @example validateMiddleInitial("A."); // Returns true
 * @example validateMiddleInitial("AB"); // Returns true
 * @example validateMiddleInitial(""); // Returns true (optional)
 */
function validateMiddleInitial(mi) {
  if (!mi || mi.trim() === '') return true; // Optional field
  return /^[a-zA-Z]{1,4}\.?$/.test(mi);
}

/**
 * Validates name extension: optional, 1-4 letters/numbers with an optional trailing period.
 * Examples: "Jr.", "II", "III", "IV"
 *
 * @param {string} extension The suffix to validate
 * @returns {boolean} True if valid or empty, false otherwise
 * @example validateNameExtension("Jr."); // Returns true
 * @example validateNameExtension("II"); // Returns true
 * @example validateNameExtension(""); // Returns true (optional)
 */
function validateNameExtension(extension) {
  if (!extension || extension.trim() === '') return true; // Optional field
  return /^[a-zA-Z0-9]{1,4}\.?$/.test(extension);
}

/**
 * Combines first name, middle initial, extension, and last name into formatted "LASTNAME, FIRSTNAME MI, EXT" format
 *
 * @param {string} firstName The first name
 * @param {string} middleInitial The middle initial (optional)
 * @param {string} nameExtension The suffix/extension (optional)
 * @param {string} lastName The last name
 * @returns {string} Formatted full name
 * @example getFormattedName("John", "A", "Jr.", "Smith"); // Returns "SMITH, JOHN A, JR."
 */
function getFormattedName(firstName, middleInitial, nameExtension, lastName) {
  let formatted = `${lastName.trim()}, ${firstName.trim()}`;
  if (middleInitial && middleInitial.trim()) {
    formatted += ` ${middleInitial.trim()}`;
  }
  if (nameExtension && nameExtension.trim()) {
    formatted += `, ${nameExtension.trim()}`;
  }
  return formatted.toUpperCase();
}

/**
 * Calculates an appropriate font size for canvas text based on input length.
 * Prevents text overflow on the QR code template.
 *
 * @param {string} name The text that will be rendered on the QR code
 * @returns {number} Calculated font size in pixels
 * @example const size = getFontSize("SMITH, JOHN A"); // Returns 110
 */
function getFontSize(name) {
  const baseSize = 140; // Increased to fill the width of the blue lines
  if (name.length <= 10) return baseSize;
  if (name.length <= 20) return baseSize - 30; // Sharper decrease for longer names
  if (name.length <= 30) return baseSize - 50;
  return baseSize - 70;
}

/**
 * Stores user's cookie consent choice and hides the banner.
 * User interaction: Accepted (allows tracking cookies)
 */
function acceptCookies() {
  localStorage.setItem("cookieConsent", "accepted");
  const consentEl = document.getElementById("cookieConsent");
  if (consentEl) consentEl.style.display = "none";
}

/**
 * Stores user's cookie consent choice and hides the banner.
 * User interaction: Dismissed (opt-out, site still functions)
 */
function dismissCookies() {
  localStorage.setItem("cookieConsent", "dismissed");
  const consentEl = document.getElementById("cookieConsent");
  if (consentEl) consentEl.style.display = "none";
}


// =======================================================================
// ---  2. PAGE-SPECIFIC LOGIC (Runs based on body class)  ---
// =======================================================================

document.addEventListener('DOMContentLoaded', () => {

  // --- GLOBAL STATE & ELEMENTS ---
  let dataToGenerate = null;
  let isBulkGeneration = false;

  // FIXED: Placeholders are only needed for the Confirmation Logic
  let startSingleGeneration = null;
  let startBulkGeneration = null;

  const alertModal = document.getElementById('customAlert');
  const alertMessageEl = document.getElementById('alertMessage');
  const alertOkBtn = document.getElementById('alertOkBtn');

  const confirmModal = document.getElementById('confirmModal');
  const confirmIDEl = document.getElementById('confirmID');
  const confirmNameEl = document.getElementById('confirmName');

  const confirmBtn = document.getElementById('confirmBtn');
  const cancelBtn = document.getElementById('cancelBtn');

  // --- THEME TOGGLE LOGIC (UNCHANGED) ---
  const themeToggle = document.getElementById('themeToggle');
  const body = document.body;

  // Function to apply the theme
  const applyTheme = (theme) => {
    if (theme === 'dark') {
      body.classList.add('dark-mode');
      if (themeToggle) themeToggle.textContent = '☀️'; // Sun icon
    } else {
      body.classList.remove('dark-mode');
      if (themeToggle) themeToggle.textContent = '🌙'; // Moon icon
    }
  };

  // Check for saved theme in localStorage
  let currentTheme = localStorage.getItem('theme');

  // If no saved theme, check system preference
  if (!currentTheme) {
    currentTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  // Apply the determined theme on load
  applyTheme(currentTheme);

  // Add click event to the toggle button
  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const newTheme = body.classList.contains('dark-mode') ? 'light' : 'dark';
      localStorage.setItem('theme', newTheme);
      applyTheme(newTheme);
    });
  }

  // --- Cookie consent logic (UNCHANGED) ---
  if (!localStorage.getItem("cookieConsent")) {
    const consentBanner = document.getElementById("cookieConsent");
    if (consentBanner) {
      consentBanner.style.display = "block";
    }
  }

  // =======================================================
  // --- CUSTOM ALERT LOGIC (Replaces native alert()) ---
  // =======================================================

  const dismissAlert = () => {
    if (alertModal) alertModal.classList.remove('show');
  };

  const showAlert = (message) => {
    if (alertMessageEl) alertMessageEl.textContent = message;
    if (alertModal) alertModal.classList.add('show');
  };

  // Attach listeners if the alert modal exists
  if (alertModal) {
    if (alertOkBtn) alertOkBtn.onclick = dismissAlert;
    document.addEventListener('keydown', (e) => {
      if (e.key === "Escape" && alertModal.classList.contains('show')) {
        dismissAlert();
      }
    });
    window.showAlert = showAlert;
  }

  // --- SHARED MODAL LOGIC (UNCHANGED) ---
  const modal = document.getElementById('qrPreviewModal');
  const modalImg = document.getElementById('modalQrImage');
  const modalName = document.getElementById('modalQrName');
  const closeModalBtn = document.querySelector('.modal-close');

  const closeModal = () => {
    if (modal) modal.classList.remove('show');
  };

  const openModal = (imgSrc, nameText) => {
    if (modalImg) modalImg.src = imgSrc;
    if (modalName) modalName.textContent = nameText.toUpperCase();
    if (modal) modal.classList.add('show');
  };

  // Attach listeners if the modal exists
  if (modal) {
    closeModalBtn.onclick = closeModal;
    modal.onclick = (e) => {
      if (e.target === modal) {
        closeModal();
      }
    };
  }

  // =======================================================
  // --- CONFIRMATION MODAL LOGIC ---
  // =======================================================

  /**
   * Opens the confirmation modal, displaying data separately or as bulk info.
   */
  const openConfirmModal = (dataString, displayName = '', bulkMode = false) => {
    isBulkGeneration = bulkMode;
    dataToGenerate = dataString;

    if (!confirmModal) return;

    // Get headers for dynamic text update
    const h4 = confirmModal.querySelector('h4');
    const p = confirmModal.querySelector('p');

    if (bulkMode) {
      // BULK MODE (Kept simple as it's not strictly necessary)
      h4.textContent = "Confirm Bulk Generation";
      p.innerHTML = `You are processing ${dataString.length} items. The QR codes will contain data formatted as <code>ID|NAME</code>. Proceed?`;
      if (confirmIDEl) confirmIDEl.textContent = '---';
      if (confirmNameEl) confirmNameEl.textContent = 'Bulk Job: See console for raw data.';

      console.log('Bulk Data to be Processed:', dataString);

    } else {
      // SINGLE MODE: Parse and display ID and Name separately
      const parts = dataString.split('|');
      const id = parts[0].trim();
      const name = displayName || parts[1].trim();

      h4.textContent = "Confirm Single QR Generation";
      p.innerHTML = `Please verify the data below. This exact string will be encoded in the QR code:`;
      if (confirmIDEl) confirmIDEl.textContent = id;
      if (confirmNameEl) confirmNameEl.textContent = name;
    }

    confirmModal.classList.add('show');
  };

  const closeConfirmModal = () => {
    if (confirmModal) confirmModal.classList.remove('show');
  };

  // The central function that executes the action after user confirmation
  const proceedGeneration = () => {
    if (isBulkGeneration) {
      // FIXED: Calls the generation function directly 
      if (startBulkGeneration) startBulkGeneration(dataToGenerate);
    } else {
      if (startSingleGeneration) startSingleGeneration(dataToGenerate);
    }
  };

  if (confirmModal) {
    if (cancelBtn) cancelBtn.onclick = closeConfirmModal;
    if (confirmBtn) confirmBtn.onclick = () => {
      closeConfirmModal();
      proceedGeneration();
    };
  }
  // =======================================================


  // --- SINGLE PAGE LOGIC (index.html) ---
  if (document.body.classList.contains('page-single')) {

    const canvas = document.getElementById('qrCanvas');
    const ctx = canvas.getContext('2d');
    const historyListEl = document.getElementById('historyList');
    // NEW: Get the overlay element
    const singlePreviewOverlay = document.getElementById('singlePreviewOverlay');

    // FIXED: Assign function to the global placeholder
    startSingleGeneration = (qrData) => {
      // Extract name from the validated data (ID|Name)
      const name = qrData.split('|')[1].trim();

      // NEW: 1. Show the overlay immediately
      if (singlePreviewOverlay) {
        singlePreviewOverlay.classList.add('show');
      }

      // Hide the template image and prepare the canvas for drawing
      document.getElementById('previewImage').style.display = 'none';
      document.getElementById('qrCanvas').style.display = 'block';

      // NEW: 2. Implement a 1-second delay before starting the heavy lifting
      setTimeout(() => {
        // The rest of the original logic goes inside here

        QRCode.toDataURL(qrData, {
          width: 600,
          margin: 0,
          errorCorrectionLevel: 'H',
          type: 'image/png'
        }, function (err, url) {
          if (err) {
            console.error(err);
            // Hide overlay on error
            if (singlePreviewOverlay) singlePreviewOverlay.classList.remove('show');
            return;
          }

          const qrImg = new Image();
          qrImg.src = url;

          qrImg.onload = () => {
            document.fonts.load('20px ImpactCustom').then(() => {
              if (templateImage.complete || templateImage.naturalWidth !== 0) {
                safeDrawCanvas(name, qrImg);
              } else {
                templateImage.onload = () => safeDrawCanvas(name, qrImg);
                templateImage.onerror = () => safeDrawCanvas(name, qrImg);
              }
              // NEW: 3. Hide the overlay after the canvas is drawn
              if (singlePreviewOverlay) singlePreviewOverlay.classList.remove('show');
            });
          };
          // Handle image load failure (e.g., corrupted image or network)
          qrImg.onerror = () => {
            console.error("Failed to load QR image for drawing.");
            if (singlePreviewOverlay) singlePreviewOverlay.classList.remove('show');
          };
        });
      }, 1000); // 1000 milliseconds = 1 second delay
    };

    // --- Modal Open Event (using event delegation) ---
    if (historyListEl) {
      historyListEl.addEventListener('click', (e) => {
        const historyItem = e.target.closest('.history-item');
        if (!historyItem) return;

        const img = historyItem.querySelector('img');
        const name = historyItem.querySelector('p');

        if (!img || !name) return;

        openModal(img.src, name.textContent);
      });
    }

    /**
     * Draws the complete QR code with background and text onto the canvas.
     */
    function safeDrawCanvas(name, qrImg) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Draw background
      if (templateImage.complete && templateImage.naturalWidth !== 0) {
        ctx.drawImage(templateImage, 0, 0, canvas.width, canvas.height);
      } else {
        ctx.fillStyle = '#f3ede2';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      // Draw QR code
      const qrSize = 1300;
      const qrX = (canvas.width - qrSize) / 2;
      const qrY = 360;
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

      // Draw text (Only the name)
      ctx.font = `bold ${getFontSize(name)}px ImpactCustom, sans-serif`;
      ctx.fillStyle = '#e59e02'; // QR text is always black
      ctx.textAlign = 'center';
      ctx.fillText(name.toUpperCase(), canvas.width / 2, 1850);

      document.getElementById('downloadBtn').disabled = false;
      document.getElementById('resetBtn').disabled = false;

      const dataURL = canvas.toDataURL('image/png');
      addToHistory(name, dataURL);
    }

    /**
     * Single QR Code Generator (index.html)
     * Validates user input (ID and Name), shows confirmation modal, then generates QR
     *
     * User Flow:
     * 1. User enters Student ID and Name
     * 2. Clicks "Generate QR" button
     * 3. Confirmation modal appears
     * 4. User confirms
     * 5. QR code is generated on canvas
     * 6. User can download or add to history
     *
     * @window Exported as window.generateQR()
     * @triggers openConfirmModal for user confirmation
     * @example onClick="generateQR()"
     */
    window.generateQR = function () {
      const id = document.getElementById('idInput').value.trim();
      const firstName = document.getElementById('firstNameInput').value.trim();
      const middleInitial = document.getElementById('middleInitialInput').value.trim();
      const nameExtension = document.getElementById('nameExtensionInput').value.trim();
      const lastName = document.getElementById('lastNameInput').value.trim();

      if (!id || !firstName || !lastName) {
        showAlert("Please enter Student ID, First Name, and Last Name.");
        return;
      }

      if (!validateStudentID(id)) {
        showAlert("Student ID must be in one of these formats: XX-XXXX, XX-XXXXX, XXX-XXXX, or XXX-XXXXX.");
        return;
      }

      if (!validateMiddleInitial(middleInitial)) {
        showAlert("Middle Initial must be letters only, up to 4 characters (e.g., A or A.).");
        return;
      }

      if (!validateNameExtension(nameExtension)) {
        showAlert("Extension must be 1-4 letters or numbers only (e.g., Jr., II, III).");
        return;
      }

      const fullName = getFormattedName(firstName, middleInitial, nameExtension, lastName);
      const qrData = `${id}|${fullName}`;
      openConfirmModal(qrData, fullName, false); // Open confirmation for single generation
    };

    /**
     * Download Generated QR Code (index.html)
     * Exports the QR code canvas as a PNG file with formatted timestamp
     *
     * File naming: CICS_QR_[timestamp].png
     * Resolution: 2160x2160 pixels (high quality)
     *
     * @window Exported as window.downloadQR()
     * @requires Canvas must have an active QR code
     * @example onClick="downloadQR()"
     */
    window.downloadQR = function () {
      const firstName = document.getElementById('firstNameInput').value.trim();
      const lastName = document.getElementById('lastNameInput').value.trim();
      const nameExtension = document.getElementById('nameExtensionInput').value.trim();
      if (!firstName || !lastName) {
        showAlert("Please generate a QR first.");
        return;
      }
      let filename = `${lastName}_${firstName}${nameExtension ? `_${nameExtension}` : ''}`.replace(/[^a-z0-9_\-]/gi, '_');
      const link = document.createElement('a');
      link.download = `${filename}.png`;
      link.href = canvas.toDataURL();
      link.click();
    }

    /**
     * Resets the QR generator interface.
     */
    window.resetQR = function () {
      const canvasEl = document.getElementById('qrCanvas');
      const previewEl = document.getElementById('previewImage');

      canvasEl.classList.add('fade-out');
      setTimeout(() => {
        canvasEl.style.display = 'none';
        canvasEl.classList.remove('fade-out');
        previewEl.style.display = 'block';
        previewEl.classList.add('fade-in');
        setTimeout(() => previewEl.classList.remove('fade-in'), 400);
      }, 400);

      document.getElementById('idInput').value = '';
      document.getElementById('firstNameInput').value = '';
      document.getElementById('middleInitialInput').value = '';
      document.getElementById('nameExtensionInput').value = '';
      document.getElementById('lastNameInput').value = '';
      document.getElementById('downloadBtn').disabled = true;
      document.getElementById('resetBtn').disabled = true;
      document.getElementById('idInput').focus();
      showToast("Ready to generate another QR!");
    }

    /**
     * Adds a generated QR to the history list and localStorage.
     */
    function addToHistory(name, dataURL) {
      const historyList = document.getElementById('historyList');
      let saved = JSON.parse(localStorage.getItem('qrHistory')) || [];

      const exists = saved.find(item => item.name.toLowerCase() === name.toLowerCase());
      if (exists) return;

      const item = document.createElement('div');
      item.className = 'history-item';
      item.innerHTML = `
        <img src="${dataURL}" alt="${name}">
        <p>${name}</p>
      `;
      historyList.prepend(item);

      saved.push({ name, dataURL });
      localStorage.setItem('qrHistory', JSON.stringify(saved));
    }

    /**
     * Loads the QR history from localStorage on page load.
     */
    function loadHistory() {
      const historyList = document.getElementById('historyList');
      const saved = JSON.parse(localStorage.getItem('qrHistory')) || [];

      saved.reverse().forEach(({ name, dataURL }) => {
        const item = document.createElement('div');
        item.className = 'history-item';
        item.innerHTML = `
          <img src="${dataURL}" alt="${name}">
          <p>${name}</p>
        `;
        historyList.appendChild(item);
      });
    }

    /**
     * Clears the QR history from the UI and localStorage.
     */
    window.clearHistory = function () {
      document.getElementById('historyList').innerHTML = '';
      localStorage.removeItem('qrHistory');
      showToast("QR history cleared!");
    }

    // Initial run for the single page
    loadHistory();
  }

  // --- BULK PAGE LOGIC (bulk.html) ---
  if (document.body.classList.contains('page-bulk')) {

    const bulkPreviewEl = document.getElementById('bulkPreview');

    // FIXED: Assign function to the global placeholder
    startBulkGeneration = (lines) => {

      const preview = document.getElementById('bulkPreview');
      const loading = document.getElementById('loadingIndicator');
      const overlay = document.getElementById('previewOverlay');

      // Re-initialize state elements needed for the loop
      preview.innerHTML = '';
      loading.style.display = 'block';
      overlay.classList.add('show');

      let allData = [];
      let i = 0;
      let errorCount = 0;

      function generateNext() {
        if (i >= lines.length) {
          loading.style.display = 'none';
          overlay.classList.remove('show');
          localStorage.setItem('bulkQRData', JSON.stringify(allData));
          document.getElementById('zipBtn').disabled = false;
          document.getElementById('resetBulkBtn').disabled = false;

          let successMessage = `${allData.length} QR codes complete!`;
          if (errorCount > 0) {
            successMessage += ` (${errorCount} lines failed due to incorrect format.)`;
          }
          showToast(successMessage);
          return;
        }

        const line = lines[i];
        const parts = line.split('|');

        if (parts.length !== 2 || !parts[0].trim() || !parts[1].trim()) {
          console.warn(`Skipping line: "${line}". Incorrect format.`);
          errorCount++;
          i++;
          setTimeout(generateNext, 10);
          return;
        }

        const id = parts[0].trim();
        if (!validateStudentID(id)) {
          console.warn(`Skipping line: "${line}". Invalid ID format. Expected: XX-XXXX, XX-XXXXX, XXX-XXXX, or XXX-XXXXX.`);
          errorCount++;
          i++;
          setTimeout(generateNext, 10);
          return;
        }

        const qrData = line.trim();
        const nameToDraw = parts[1].trim();

        QRCode.toDataURL(qrData, { width: 600, margin: 0 }, (err, url) => {
          if (err) {
            console.error(err);
            errorCount++;
            i++;
            setTimeout(generateNext, 10);
            return;
          }

          const canvas = document.createElement('canvas');
          canvas.width = 2160;
          canvas.height = 2160;
          const ctx = canvas.getContext('2d');
          const qrImg = new Image();
          qrImg.src = url;

          qrImg.onload = () => {
            document.fonts.load('20px ImpactCustom').then(drawCanvasWithFallback);
          };

          function drawCanvasWithFallback() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            const drawQR = () => {
              const qrSize = 1300;
              const qrX = (canvas.width - qrSize) / 2;
              const qrY = 360;
              ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

              // FIX: Multiply font size by 2.4 to match the high-res canvas
              const fontSize = getFontSize(nameToDraw) * 2.6;
              ctx.font = `bold ${fontSize}px ImpactCustom, sans-serif`;

              ctx.fillStyle = '#e59e02';
              ctx.textAlign = 'center';

              // FIX: Adjusted Y position to 1950 (was 1820) to make room for larger text
              ctx.fillText(nameToDraw.toUpperCase(), canvas.width / 2, 1960);

              const dataURL = canvas.toDataURL();
              allData.push({ name: nameToDraw, image: dataURL });

              const item = createPreviewItem(nameToDraw, dataURL);
              preview.appendChild(item);

              i++;
              setTimeout(generateNext, 50);
            };

            if (templateImage.complete && templateImage.naturalWidth > 0) {
              ctx.drawImage(templateImage, 0, 0, canvas.width, canvas.height);
              drawQR();
            } else {
              ctx.fillStyle = "#f3ede2";
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              drawQR();
            }
          }
        });
      }
      generateNext();
    };


    // --- Modal Open Event (using event delegation) ---
    if (bulkPreviewEl) {
      bulkPreviewEl.addEventListener('click', (e) => {
        // Don't open modal if a checkbox was clicked
        if (e.target.matches('input[type="checkbox"]')) {
          return;
        }

        const previewItem = e.target.closest('.preview-item');
        if (!previewItem) return;

        const img = previewItem.querySelector('img');
        const label = previewItem.querySelector('label');

        // Get name from the label text, skipping the checkbox
        const name = label.textContent.trim();

        if (!img || !name) return;

        openModal(img.src, name);
      });
    }

    /**
     * Toggles all preview checkboxes based on the master "Select All" checkbox.
     */
    window.toggleSelectAll = function (masterCheckbox) {
      const checkboxes = document.querySelectorAll('.qr-checkbox');
      checkboxes.forEach(cb => cb.checked = masterCheckbox.checked);

      // FIX: Enable download button if at least one item is checked
      const count = document.querySelectorAll('.qr-checkbox:checked').length;
      document.getElementById('zipBtn').disabled = count === 0;
    }

    /**
     * Clears all generated bulk previews and localStorage.
     */
    window.clearSelection = function () {
      document.getElementById('bulkPreview').innerHTML = '';
      localStorage.removeItem('bulkQRData');
      document.getElementById('zipBtn').disabled = true;
      document.getElementById('selectAll').checked = false;
      showToast("All previews cleared.");
    }

    /**
     * Downloads all selected QR codes as a single ZIP file.
     * UPDATED: Now fetches images from DOM to prevent memory errors.
     */
    window.downloadSelectedZipped = function () {
      // Check if JSZip is loaded
      if (typeof JSZip === 'undefined') {
        showAlert("Error: JSZip library not loaded. Please refresh.");
        return;
      }

      const zip = new JSZip();
      const checkboxes = document.querySelectorAll('.qr-checkbox:checked');
      if (!checkboxes.length) return showToast("No QR selected.");

      let count = 0;

      checkboxes.forEach(cb => {
        // Find the preview item container associated with this checkbox
        const item = cb.closest('.preview-item');
        // Find the image tag within that container
        const img = item ? item.querySelector('img') : null;

        if (img && img.src) {
          const data = img.src;
          const name = cb.dataset.name.replace(/[^a-z0-9_\-]/gi, '_');

          // Extract the base64 data correctly (after "base64,")
          const base64Data = data.split(',')[1];
          if (base64Data) {
            zip.file(`${name}.png`, base64Data, { base64: true });
            count++;
          }
        }
      });

      if (count === 0) {
        showToast("Error: Could not retrieve image data.");
        return;
      }

      showToast(`Zipping ${count} files...`);

      zip.generateAsync({ type: "blob" }).then(content => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(content);
        a.download = "CICS_QR_Codes.zip";
        document.body.appendChild(a); // Required for Firefox
        a.click();
        document.body.removeChild(a);
      });
    }

    /**
     * Resets the bulk input text area.
     */
    window.resetBulkQR = function () {
      // Clear the input field
      document.getElementById('bulkInput').value = '';

      // Uncheck all boxes
      document.querySelectorAll('.qr-checkbox').forEach(cb => cb.checked = false);
      document.getElementById('selectAll').checked = false;

      // Disable the buttons again (since we are resetting)
      document.getElementById('zipBtn').disabled = true;
      document.getElementById('resetBulkBtn').disabled = true; // <-- ADD THIS TO DISABLE SELF

      showToast("Ready to generate another QR!");
    }

    /**
     * Creates a preview item element for the bulk list.
     * UPDATED: Removed heavy data from checkbox dataset.
     */
    function createPreviewItem(name, dataURL) {
      const item = document.createElement('div');
      item.className = 'preview-item';

      const img = new Image();
      img.src = dataURL;

      const label = document.createElement('label');
      label.className = 'preview-label';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'qr-checkbox';
      checkbox.dataset.name = name;
      // dataset.img REMOVED to save memory

      label.appendChild(checkbox);
      label.append(" " + name); // Add name after checkbox

      item.appendChild(img);
      item.appendChild(label);
      return item;
    }

    /**
     * Bulk QR Code Generator (bulk.html)
     * Parses CSV-like data (ID|Name format, one per line) and generates multiple QR codes
     *
     * Input Format:
     * ID123|LAST, FIRST M.I.
     * ID456|LAST, FIRST M.I.
     * ID789|LAST, FIRST M.I.
     *
     * User Flow:
     * 1. User pastes data into textarea (ID|Name pairs)
     * 2. Clicks "Generate All"
     * 3. QR codes appear as selectable items
     * 4. User can select individual codes or "Select All"
     * 5. Clicks "Download Selected as ZIP" to export
     *
     * Features:
     * - Validates each line format
     * - Shows generation progress
     * - Allows selective download
     * - Exports as ZIP file
     *
     * @window Exported as window.generateBulkQRs()
     * @example onClick="generateBulkQRs()"
     */
    window.generateBulkQRs = function () {
      const input = document.getElementById('bulkInput').value.trim();
      if (!input) return showToast("Please paste some data.");

      const lines = input.split('\n').map(l => l.trim()).filter(l => l);

      let validCount = 0;
      let invalidLines = [];

      lines.forEach((line, index) => {
        const parts = line.split('|');
        if (parts.length === 2 && parts[0].trim() && parts[1].trim()) {
          const id = parts[0].trim();
          if (validateStudentID(id)) {
            validCount++;
          } else {
            invalidLines.push(`Line ${index + 1}: Invalid ID format "${id}"`);
          }
        }
      });

      if (validCount === 0) {
        let errorMsg = "No valid ID|Name data found. Student ID format must be one of: XX-XXXX, XX-XXXXX, XXX-XXXX, or XXX-XXXXX.";
        if (invalidLines.length > 0 && invalidLines.length <= 5) {
          errorMsg += "\n\n" + invalidLines.join("\n");
        }
        return showAlert(errorMsg);
      }

      if (invalidLines.length > 0) {
        console.warn(`Skipping ${invalidLines.length} lines with invalid ID format:`, invalidLines);
      }

      // FIXED: Call the generation function directly, bypassing the confirmation modal
      if (startBulkGeneration) startBulkGeneration(lines);
    }

    // Listener for "Select All" checkbox logic
    document.addEventListener('change', (e) => {
      if (e.target.classList.contains('qr-checkbox')) {
        const all = document.querySelectorAll('.qr-checkbox');
        const checked = document.querySelectorAll('.qr-checkbox:checked');
        const selectAll = document.getElementById('selectAll');

        // Update the "Select All" box visual state
        selectAll.checked = all.length > 0 && all.length === checked.length;

        // FIX: Enable/Disable Download button based on selection
        document.getElementById('zipBtn').disabled = checked.length === 0;
      }
    });

    // Load bulk data from localStorage on page load
    const stored = localStorage.getItem('bulkQRData');
    if (stored) {
      const preview = document.getElementById('bulkPreview');
      const dataList = JSON.parse(stored);
      dataList.forEach(({ name, image }) => {
        const item = createPreviewItem(name, image);
        preview.appendChild(item);
      });

      // FIX: Enable BOTH buttons when data is loaded
      document.getElementById('zipBtn').disabled = false;
      document.getElementById('resetBulkBtn').disabled = false; // <-- ADD THIS LINE
    }
  }
});

// --- NFC PAGE LOGIC (nfc.html) ---
if (document.body.classList.contains('page-nfc')) {

  const nfcStatusIcon = document.getElementById('nfcStatusIcon');
  const nfcStatusText = document.getElementById('nfcStatusText');
  const nfcResultData = document.getElementById('nfcResultData');
  const externalReaderSection = document.getElementById('externalReaderSection');
  // --- NFC INSTRUCTIONS MODAL LOGIC ---
  const nfcHelpBtn = document.getElementById('nfcHelpBtn');
  const nfcInstructionsModal = document.getElementById('nfcInstructionsModal');
  const closeNfcHelp = document.getElementById('closeNfcHelp');
  const gotItBtn = document.getElementById('gotItBtn');

  const openHelpModal = () => {
    if (nfcInstructionsModal) nfcInstructionsModal.classList.add('show');
  };

  const closeHelpModal = () => {
    if (nfcInstructionsModal) nfcInstructionsModal.classList.remove('show');
  };

  if (nfcHelpBtn) nfcHelpBtn.addEventListener('click', openHelpModal);
  if (closeNfcHelp) closeNfcHelp.addEventListener('click', closeHelpModal);
  if (gotItBtn) gotItBtn.addEventListener('click', closeHelpModal);

  // Close modal if user clicks outside of it
  if (nfcInstructionsModal) {
    nfcInstructionsModal.addEventListener('click', (e) => {
      if (e.target === nfcInstructionsModal) closeHelpModal();
    });
  }
  // Check if device supports native Web NFC
  const checkNFCSupport = () => {
    if (!('NDEFReader' in window)) {
      externalReaderSection.style.display = 'block';
      showToast("Native Web NFC not supported. Use external reader.");
      return false;
    }
    return true;
  };

  checkNFCSupport();

  function updateNfcUI(status, icon, data = "", isScanning = false) {
    nfcStatusText.textContent = status;
    nfcStatusIcon.textContent = icon;
    if (data) nfcResultData.innerHTML = data;

    if (isScanning) {
      nfcStatusIcon.classList.add('scanning-pulse');
    } else {
      nfcStatusIcon.classList.remove('scanning-pulse');
    }
  }

  // NEW: Helper function to standardize the beautiful "Student Info" layout
  function getStudentInfoHtml(id, name) {
    return `
        <div style="text-align: left; display: inline-block; min-width: 220px;">
          <div style="font-weight: 800; font-size: 1.1rem; color: var(--text-main); margin-bottom: 10px; border-bottom: 2px solid var(--primary-color); padding-bottom: 4px;">Student Info</div>
          <div style="margin-bottom: 6px; font-size: 1rem;"><strong>ID:</strong> <span style="color: var(--primary-color);">${id}</span></div>
          <div style="font-size: 1rem;"><strong>Name:</strong> <span style="color: var(--primary-color);">${name}</span></div>
        </div>
      `;
  }

  // --- WRITE NATIVE NFC ---
  window.writeNFC = async function () {
    if (!checkNFCSupport()) return showAlert("Please use the external reader instead.");

    const id = document.getElementById('nfcIdInput').value.trim();
    const firstName = document.getElementById('nfcFirstNameInput').value.trim();
    const middleInitial = document.getElementById('nfcMiddleInitialInput').value.trim();
    const nameExtension = document.getElementById('nfcNameExtensionInput').value.trim();
    const lastName = document.getElementById('nfcLastNameInput').value.trim();

    if (!id || !firstName || !lastName) return showAlert("Please enter Student ID, First Name, and Last Name.");

    if (!validateStudentID(id)) return showAlert("Student ID must be in one of these formats: XX-XXXX, XX-XXXXX, XXX-XXXX, or XXX-XXXXX.");

    if (!validateMiddleInitial(middleInitial)) return showAlert("Middle Initial must be letters only, up to 4 characters (e.g., A or A.).");

    if (!validateNameExtension(nameExtension)) return showAlert("Extension must be 1-4 letters or numbers only (e.g., Jr., II, III).");

    const fullName = getFormattedName(firstName, middleInitial, nameExtension, lastName);

    // The actual raw data saved to the chip
    const dataString = `${id}|${fullName}`;

    // The formatted layout for the screen
    const displayString = getStudentInfoHtml(id, fullName);

    try {
      const ndef = new NDEFReader();
      updateNfcUI("Ready to Write", "📲", "Tap tag to back of device...", true);

      await ndef.write(dataString);

      // Updates the status text to "DATA SUCCESSFULLY WRITTEN"
      updateNfcUI("DATA SUCCESSFULLY WRITTEN", "✅", displayString);
      showToast("Data written to NFC tag successfully!");
    } catch (error) {
      updateNfcUI("Write Failed", "❌", error.message);
      console.error("NFC Write Error: ", error);
      showAlert(`Write failed: ${error.message}. Ensure NFC is enabled and tap the tag clearly.`);
    }
  };

  // --- READ NATIVE NFC ---
  window.readNFC = async function () {
    if (!checkNFCSupport()) return showAlert("Please use the external reader instead.");

    try {
      const ndef = new NDEFReader();
      updateNfcUI("Scanning...", "📡", "Hold tag near device...", true);

      await ndef.scan();

      ndef.onreadingerror = () => {
        updateNfcUI("Read Error", "⚠️", "Cannot read tag data.");
      };

      ndef.onreading = event => {
        const decoder = new TextDecoder();
        for (const record of event.message.records) {
          if (record.recordType === "text") {
            const textData = decoder.decode(record.data);
            let displayData = textData;

            if (textData.includes('|')) {
              const parts = textData.split('|');
              const scannedId = parts[0].trim();
              const scannedName = parts[1].trim();

              document.getElementById('nfcIdInput').value = scannedId;
              // Parse scanned name back into components (format: "LASTNAME, FIRSTNAME MI")
              const nameParts = scannedName.split(',').map(p => p.trim());
              if (nameParts[1]) {
                const nameAndSuffix = nameParts[1].split(/\s+/);
                const scannedFirst = nameAndSuffix[0] || '';
                const scannedMI = nameAndSuffix[1] || '';
                const scannedExtension = nameParts[2] || '';
                document.getElementById('nfcFirstNameInput').value = scannedFirst;
                document.getElementById('nfcMiddleInitialInput').value = scannedMI;
                document.getElementById('nfcNameExtensionInput').value = scannedExtension;
              }
              document.getElementById('nfcLastNameInput').value = nameParts[0] || '';

              // Uses the helper to format the output
              displayData = getStudentInfoHtml(scannedId, scannedName);
            } else {
              displayData = `RAW DATA:<br><span style="color: var(--primary-color);">${textData}</span>`;
            }

            // Updates the status text to "TAG DETECTED"
            updateNfcUI("TAG DETECTED", "🏷️", displayData);
            showToast("Tag successfully read!");
            return;
          }
        }
        updateNfcUI("Empty/Unknown Format", "❓", "No text data found on tag.");
      };
    } catch (error) {
      updateNfcUI("Scan Failed", "❌", error.message);
      showAlert(`Scan failed: ${error.message}.`);
    }
  };

  // --- EXTERNAL READER FALLBACK LOGIC (INVISIBLE SCANNER) ---
  let scanBuffer = '';
  let lastKeyTime = Date.now();

  document.addEventListener('keydown', function (e) {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    const currentTime = Date.now();

    if (currentTime - lastKeyTime > 50) {
      scanBuffer = '';
    }
    lastKeyTime = currentTime;

    if (e.key === 'Enter') {
      if (scanBuffer.trim().length > 0) {
        e.preventDefault();

        let displayData = scanBuffer;

        if (scanBuffer.includes('|')) {
          const parts = scanBuffer.split('|');
          // Uses the helper to format the output
          displayData = getStudentInfoHtml(parts[0].trim(), parts[1].trim());
        } else {
          displayData = `RAW ID / SERIAL:<br><span style="color: var(--primary-color);">${scanBuffer}</span>`;
        }

        // Updates the status text to "TAG DETECTED"
        updateNfcUI("TAG DETECTED", "🔌", displayData);
        showToast("Tag scanned successfully!");

        scanBuffer = '';
      }
      return;
    }

    if (e.key.length === 1) {
      scanBuffer += e.key;
    }
  });
}

// --- NFC SECURITY LOCK (FIREBASE INTEGRATION) ---

// 1. Firebase Config
const firebaseConfig = {
  apiKey: "AIzaSyAMhVex_zXgjR5FhpX_OlnxJBsyQ5wswEg",
  authDomain: "cics-qr-generator-ed5bd.firebaseapp.com",
  projectId: "cics-qr-generator-ed5bd",
  storageBucket: "cics-qr-generator-ed5bd.firebasestorage.app",
  messagingSenderId: "972248403675",
  appId: "1:972248403675:web:c1d14b18673dc6095786fe"
};

// 2. Initialize Firebase
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}
const db = firebase.firestore();

const nfcSecurityOverlay = document.getElementById('nfcSecurityOverlay');
const nfcPasswordInput = document.getElementById('nfcPasswordInput');
const nfcUnlockBtn = document.getElementById('nfcUnlockBtn');
const nfcSecurityError = document.getElementById('nfcSecurityError');

// Check if the user already unlocked it during this browser session
if (sessionStorage.getItem('nfcUnlocked') === 'true') {
  if (nfcSecurityOverlay) nfcSecurityOverlay.style.display = 'none';
}

// Helper to show errors cleanly
const showSecurityError = (msg) => {
  nfcSecurityError.textContent = msg;
  nfcPasswordInput.value = '';
  nfcPasswordInput.focus();
  setTimeout(() => nfcSecurityError.textContent = "", 3000);
};

// 3. Connect to database to verify password
const attemptUnlock = async () => {
  const enteredPassword = nfcPasswordInput.value.trim();
  if (!enteredPassword) return showSecurityError("Please enter a password.");

  // Change UI to show it's loading
  nfcUnlockBtn.disabled = true;
  nfcUnlockBtn.textContent = "Checking...";

  try {
    // Fetch the password from Firestore
    const doc = await db.collection("admin_settings").doc("security").get();

    if (doc.exists) {
      const actualPassword = doc.data().nfc_password;

      if (enteredPassword === actualPassword) {
        // Correct password: Save session and fade out overlay
        sessionStorage.setItem('nfcUnlocked', 'true');
        nfcSecurityOverlay.style.opacity = '0';
        setTimeout(() => nfcSecurityOverlay.style.display = 'none', 400);
      } else {
        showSecurityError("Incorrect password.");
      }
    } else {
      showSecurityError("Database setup error: Document missing.");
    }
  } catch (error) {
    console.error("Firebase Error:", error);
    showSecurityError("Connection error. Check your internet.");
  } finally {
    // Reset the button state
    nfcUnlockBtn.disabled = false;
    nfcUnlockBtn.textContent = "Unlock";
  }
};

if (nfcUnlockBtn) {
  nfcUnlockBtn.addEventListener('click', attemptUnlock);
  nfcPasswordInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') attemptUnlock();
  });
}

// =======================================================================
// ---  3. PWA SERVICE WORKER (Runs on all pages)  ---
// =======================================================================

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('service-worker.js')
    .then(() => console.log('✅ Service Worker Registered'))
    .catch(err => console.error('Service Worker failed:', err));
}

// End of NFC page logic