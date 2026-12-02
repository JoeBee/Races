'use strict';

// Module for Image Viewer functionality
const ImageViewer = (function () {
    // Variables
    let currentImageIndex = 0;
    let currentImages = [];
    let currentRaceData = null;
    let currentRaceIndex = 0;
    let racesWithImages = [];
    let templateLoadFailed = false;
    let touchStartX = null;

    // Initialize the viewer
    function init() {
        loadImageViewerHTML();
    }

    // Load the image viewer HTML from template
    function loadImageViewerHTML() {
        fetch('components/imageViewer.html')
            .then(response => {
                if (!response.ok) {
                    throw new Error(`HTTP error! Status: ${response.status}`);
                }
                return response.text();
            })
            .then(html => {
                const temp = document.createElement('div');
                temp.innerHTML = html;
                document.body.appendChild(temp.firstElementChild);
                setupEventListeners();
            })
            .catch(error => {
                templateLoadFailed = true;
                console.error('Error loading image viewer:', error);
            });
    }

    // Set up event listeners for the viewer
    function setupEventListeners() {
        const modal = document.getElementById('imageViewerModal');
        const closeButton = document.querySelector('.close-button');
        const prevImageButton = document.getElementById('prevImageBtn');
        const nextImageButton = document.getElementById('nextImageBtn');
        const prevRaceButton = document.getElementById('prevRaceBtn');
        const nextRaceButton = document.getElementById('nextRaceBtn');
        const imageContainer = modal ? modal.querySelector('.image-container') : null;

        if (prevImageButton) prevImageButton.addEventListener('click', showPreviousImage);
        if (nextImageButton) nextImageButton.addEventListener('click', showNextImage);

        if (prevRaceButton) prevRaceButton.addEventListener('click', showPreviousRace);
        if (nextRaceButton) nextRaceButton.addEventListener('click', showNextRace);

        if (closeButton) {
            closeButton.addEventListener('click', closeImageViewer);
        }

        if (modal) {
            modal.addEventListener('click', function (event) {
                if (event.target === modal) {
                    closeImageViewer();
                }
            });
        }

        // Touch swipe support for mobile photo navigation
        if (imageContainer) {
            imageContainer.addEventListener('touchstart', function (e) {
                if (e.touches && e.touches.length === 1) {
                    touchStartX = e.touches[0].clientX;
                }
            }, { passive: true });

            imageContainer.addEventListener('touchend', function (e) {
                if (touchStartX === null || !e.changedTouches || e.changedTouches.length === 0) return;
                const deltaX = e.changedTouches[0].clientX - touchStartX;
                touchStartX = null;
                if (Math.abs(deltaX) > 40) {
                    if (deltaX < 0) showNextImage();
                    else showPreviousImage();
                }
            }, { passive: true });
        }
    }

    // Open the image viewer with a set of images
    function openImageViewer(images, startIndex, raceData, races = [], attempt = 0) {
        const modal = document.getElementById('imageViewerModal');

        if (!modal) {
            if (templateLoadFailed || attempt >= 20) {
                console.error('Image viewer modal failed to load.');
                return;
            }
            setTimeout(() => openImageViewer(images, startIndex, raceData, races, attempt + 1), 100);
            return;
        }

        currentImages = Array.isArray(images) ? images.filter(Boolean) : [];
        if (currentImages.length === 0) return;

        currentImageIndex = Math.max(0, Math.min(startIndex || 0, currentImages.length - 1));
        currentRaceData = raceData;

        racesWithImages = races.filter(race => Array.isArray(race.Images) && race.Images.length > 0);

        currentRaceIndex = 0;
        if (raceData && racesWithImages.length > 0) {
            const matchedIndex = racesWithImages.findIndex(race =>
                race === raceData ||
                (race.OverallOrder != null && race.OverallOrder !== '' && race.OverallOrder === raceData.OverallOrder)
            );
            currentRaceIndex = matchedIndex !== -1 ? matchedIndex : 0;
        }

        updateImageDisplay();
        updateRaceNavigation();
        modal.style.display = 'flex';
        document.body.classList.add('modal-open');

        document.removeEventListener('keydown', handleKeyboardNavigation);
        document.addEventListener('keydown', handleKeyboardNavigation);
    }

    // Update the displayed image and image nav button states
    function updateImageDisplay() {
        const imageElement = document.getElementById('currentImage');
        const counter = document.getElementById('imageCounter');
        const caption = document.getElementById('imageCaption');
        const prevImageBtn = document.getElementById('prevImageBtn');
        const nextImageBtn = document.getElementById('nextImageBtn');

        if (!imageElement || !counter) return;

        const imagePath = currentImages[currentImageIndex] || '';
        const isDirectPath = imagePath.startsWith('./') || imagePath.startsWith('/');
        const encodedPath = imagePath.split('/').map((seg, idx) =>
            idx === 0 && (seg === '.' || seg === '') ? seg : encodeURIComponent(seg)
        ).join('/');
        const baseName = imagePath.split('/').pop() || '';

        imageElement.src = isDirectPath ? encodedPath : `./marathonPix/${encodedPath}`;
        imageElement.alt = currentRaceData && currentRaceData.RaceName
            ? `${currentRaceData.RaceName} (${currentImageIndex + 1} of ${currentImages.length})`
            : 'Race image';

        counter.textContent = `${currentImageIndex + 1} / ${currentImages.length}`;

        if (caption) {
            caption.textContent = baseName;
        }

        // Disable prev/next photo arrows when the race only has a single image
        const isSingleImage = currentImages.length <= 1;
        if (prevImageBtn) prevImageBtn.disabled = isSingleImage;
        if (nextImageBtn) nextImageBtn.disabled = isSingleImage;

        updateRaceInfo();
    }

    // Update the race information header
    function updateRaceInfo() {
        const marathonNumber = document.getElementById('raceMarathonNumber');
        const raceName = document.getElementById('raceName');
        const raceDate = document.getElementById('raceDate');

        if (marathonNumber && raceName && raceDate && currentRaceData) {
            if (currentRaceData.MarathonNumber) {
                marathonNumber.textContent = `Marathon #${currentRaceData.MarathonNumber}`;
                marathonNumber.style.display = '';
            } else {
                marathonNumber.textContent = '';
                marathonNumber.style.display = 'none';
            }
            raceName.textContent = currentRaceData.RaceName || '';
            raceDate.textContent = currentRaceData.Date || '';
        }
    }

    // Update race navigation display
    function updateRaceNavigation() {
        const raceNavSection = document.querySelector('.race-navigation-buttons');
        const raceCounter = document.getElementById('raceCounter');
        const prevRaceBtn = document.getElementById('prevRaceBtn');
        const nextRaceBtn = document.getElementById('nextRaceBtn');

        if (!raceCounter || !prevRaceBtn || !nextRaceBtn) return;

        const totalRacesWithImages = racesWithImages.length;
        if (raceNavSection) {
            raceNavSection.style.display = totalRacesWithImages > 0 ? '' : 'none';
        }

        raceCounter.textContent = totalRacesWithImages > 0
            ? `Race ${currentRaceIndex + 1} of ${totalRacesWithImages}`
            : 'Race 0 of 0';

        prevRaceBtn.disabled = currentRaceIndex <= 0;
        nextRaceBtn.disabled = currentRaceIndex >= totalRacesWithImages - 1;
    }

    function showPreviousImage() {
        if (currentImages.length <= 1) return;
        currentImageIndex = (currentImageIndex - 1 + currentImages.length) % currentImages.length;
        updateImageDisplay();
    }

    function showNextImage() {
        if (currentImages.length <= 1) return;
        currentImageIndex = (currentImageIndex + 1) % currentImages.length;
        updateImageDisplay();
    }

    function showPreviousRace() {
        if (currentRaceIndex > 0) {
            currentRaceIndex--;
            const raceData = racesWithImages[currentRaceIndex];
            if (raceData && Array.isArray(raceData.Images) && raceData.Images.length > 0) {
                currentImages = raceData.Images.filter(Boolean);
                currentImageIndex = 0;
                currentRaceData = raceData;
                updateImageDisplay();
                updateRaceNavigation();
            }
        }
    }

    function showNextRace() {
        if (currentRaceIndex < racesWithImages.length - 1) {
            currentRaceIndex++;
            const raceData = racesWithImages[currentRaceIndex];
            if (raceData && Array.isArray(raceData.Images) && raceData.Images.length > 0) {
                currentImages = raceData.Images.filter(Boolean);
                currentImageIndex = 0;
                currentRaceData = raceData;
                updateImageDisplay();
                updateRaceNavigation();
            }
        }
    }

    function handleKeyboardNavigation(event) {
        const modal = document.getElementById('imageViewerModal');
        if (!modal || modal.style.display === 'none' || !modal.style.display) {
            return;
        }

        switch (event.key) {
            case 'ArrowLeft':
                event.preventDefault();
                if (event.shiftKey) showPreviousRace();
                else showPreviousImage();
                break;
            case 'ArrowRight':
                event.preventDefault();
                if (event.shiftKey) showNextRace();
                else showNextImage();
                break;
            case 'Escape':
                event.preventDefault();
                closeImageViewer();
                break;
        }
    }

    function closeImageViewer() {
        const modal = document.getElementById('imageViewerModal');
        if (modal) modal.style.display = 'none';
        document.body.classList.remove('modal-open');
        document.removeEventListener('keydown', handleKeyboardNavigation);
    }

    return {
        init: init,
        openImageViewer: openImageViewer,
        closeImageViewer: closeImageViewer
    };
})();

document.addEventListener('DOMContentLoaded', ImageViewer.init);
window.ImageViewer = ImageViewer;
