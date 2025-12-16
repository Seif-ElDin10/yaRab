/**
 * Face Morph Pro - Web Application
 * Real-time face morphing using MediaPipe and Canvas
 */

class FaceMorphApp {
    constructor() {
        // DOM Elements
        this.video = document.getElementById('video');
        this.outputCanvas = document.getElementById('outputCanvas');
        this.processingCanvas = document.getElementById('processingCanvas');
        this.thumbnailGrid = document.getElementById('thumbnailGrid');
        this.mobileThumbnailStrip = document.getElementById('mobileThumbnailStrip');
        this.morphSlider = document.getElementById('morphSlider');
        this.morphValue = document.getElementById('morphValue');
        this.loadingOverlay = document.getElementById('loadingOverlay');
        this.noFaceWarning = document.getElementById('noFaceWarning');
        this.statusOverlay = document.getElementById('statusOverlay');
        this.statusText = document.getElementById('statusText');
        this.scanResult = document.getElementById('scanResult');
        this.sidebar = document.getElementById('sidebar');

        // Canvas contexts
        this.outputCtx = this.outputCanvas.getContext('2d');
        this.processingCtx = this.processingCanvas.getContext('2d');

        // State
        this.state = {
            currentCategory: 'celebs',
            selectedImageIndex: 0,
            morphAmount: 0,
            isRecording: false,
            faceDetected: false,
            sidebarOpen: false,
            selectedAddon: null,
            detectedGender: null, // null = show all, 'male' or 'female' = filter
            genderModelLoaded: false
        };

        // Categories and assets
        this.categories = ['animals', 'celebs', 'history', 'races', 'addons'];
        this.assets = {};
        this.currentAssets = [];

        // Target face data
        this.targetImage = null;
        this.targetLandmarks = null;
        this.triangles = [];

        // Camera landmarks
        this.cameraLandmarks = null;

        // Morph engine
        this.morphEngine = new MorphEngine();

        // MediaPipe Face Mesh
        this.faceMesh = null;

        // Recording
        this.mediaRecorder = null;
        this.recordedChunks = [];

        // Target canvas for storing loaded target image
        this.targetCanvas = document.createElement('canvas');
        this.targetCtx = this.targetCanvas.getContext('2d');

        // Initialize
        this.init();
    }

    async init() {
        try {
            // Load asset manifest
            await this.loadAssets();

            // Initialize MediaPipe Face Mesh
            await this.initFaceMesh();

            // Initialize face-api.js for gender detection
            await this.initGenderDetection();

            // Initialize camera
            await this.initCamera();

            // Setup event listeners
            this.setupEventListeners();

            // Load initial category
            this.loadCategory(this.state.currentCategory);

            console.log('[FaceMorphApp] Initialized successfully');
        } catch (error) {
            console.error('[FaceMorphApp] Initialization error:', error);
            this.showStatus('Failed to initialize: ' + error.message, true);
        }
    }

    async initGenderDetection() {
        try {
            // Load face-api.js models from local directory
            const MODEL_URL = './models';

            console.log('[GenderDetection] Loading models...');
            await faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL);
            await faceapi.nets.ageGenderNet.loadFromUri(MODEL_URL);

            this.state.genderModelLoaded = true;
            console.log('[GenderDetection] Models loaded successfully');
        } catch (error) {
            console.warn('[GenderDetection] Failed to load models:', error);
            this.state.genderModelLoaded = false;
        }
    }



    async loadAssets() {
        // Define available assets for each category with gender property
        // Gender: 'male', 'female', 'both' (for animals)
        this.assets = {
            // Animals show for both genders
            animals: [
                { name: 'Penguin', image: 'assets/animals/Batrik.jpeg', landmarks: 'assets/landmarks/animals/Batrik.json', gender: 'both' },
                { name: 'Sloth', image: 'assets/animals/El kaslan.jpg', landmarks: 'assets/landmarks/animals/El kaslan.json', gender: 'both' },
                { name: 'Golden Retriever', image: 'assets/animals/Golden.jpeg', landmarks: 'assets/landmarks/animals/Golden.json', gender: 'both' },
                { name: 'Panda', image: 'assets/animals/panda_M.jpg', landmarks: 'assets/landmarks/animals/panda_M.json', gender: 'male' },
                { name: 'Panda', image: 'assets/animals/panda_F.jpg', landmarks: 'assets/landmarks/animals/panda_F.json', gender: 'female' }
            ],
            // Celebs - Male and Female
            celebs: [
                // Male celebs
                { name: 'Dr. Tamer', image: 'assets/celebs/Male/Dr. Tamer.jpeg', landmarks: 'assets/landmarks/celebs/Male/Dr. Tamer.json', gender: 'male' },
                { name: 'Dustin', image: 'assets/celebs/Male/Dustin.jpg', landmarks: 'assets/landmarks/celebs/Male/Dustin.json', gender: 'male' },
                { name: 'Eddie', image: 'assets/celebs/Male/Eddie.jpg', landmarks: 'assets/landmarks/celebs/Male/Eddie.json', gender: 'male' },
                { name: 'Messi (GOAT)', image: 'assets/celebs/Male/Messi(GOAT).png', landmarks: 'assets/landmarks/celebs/Male/Messi(GOAT).json', gender: 'male' },
                { name: 'Salah', image: 'assets/celebs/Male/Salah.jpeg', landmarks: 'assets/landmarks/celebs/Male/Salah.json', gender: 'male' },
                { name: 'Steve', image: 'assets/celebs/Male/Steve.jpeg', landmarks: 'assets/landmarks/celebs/Male/Steve.json', gender: 'male' },
                // Female celebs
                { name: 'Hend Sabri', image: 'assets/celebs/Female/HendSabri.png', landmarks: 'assets/landmarks/celebs/Female/HendSabri.json', gender: 'female' },
                { name: 'Mona Zaki', image: 'assets/celebs/Female/MonaZaki.png', landmarks: 'assets/landmarks/celebs/Female/MonaZaki.json', gender: 'female' }
            ],
            // History - Male and Female
            history: [
                // Male historical figures
                { name: 'Einstein', image: 'assets/history/Male/Einstein.jpeg', landmarks: 'assets/landmarks/history/Male/Einstein.json', gender: 'male' },
                { name: 'Hitler', image: 'assets/history/Male/Hitler.jpg', landmarks: 'assets/landmarks/history/Male/Hitler.json', gender: 'male' },
                { name: 'Newton', image: 'assets/history/Male/Newton.jpeg', landmarks: 'assets/landmarks/history/Male/Newton.json', gender: 'male' },
                // Female historical figures
                { name: 'Marie Curie', image: 'assets/history/Female/MarieCurie.webp', landmarks: 'assets/landmarks/history/Female/MarieCurie.json', gender: 'female' },
                { name: 'Queen Elizabeth', image: 'assets/history/Female/QueenElizabeth.png', landmarks: 'assets/landmarks/history/Female/QueenElizabeth.json', gender: 'female' }
            ],
            // Races - Male and Female
            races: [
                // Male races
                { name: 'African', image: 'assets/races/Male/African.webp', landmarks: 'assets/landmarks/races/Male/African.json', gender: 'male' },
                { name: 'Indian', image: 'assets/races/Male/Idian.jpeg', landmarks: 'assets/landmarks/races/Male/Idian.json', gender: 'male' },
                { name: 'White Guy', image: 'assets/races/Male/White guy.jpg', landmarks: 'assets/landmarks/races/Male/White guy.json', gender: 'male' },
                // Female races
                { name: 'Latina', image: 'assets/races/Female/Latina.webp', landmarks: 'assets/landmarks/races/Female/Latina.json', gender: 'female' },
                { name: 'Korean', image: 'assets/races/Female/korean.png', landmarks: 'assets/landmarks/races/Female/korean.json', gender: 'female' }
            ],
            // Addons - Male and Female
            addons: [
                // Male addons
                { name: 'Hitler Moustache', image: 'assets/addons/Male/Hitler.png', isAddon: true, type: 'moustache', gender: 'male' },
                { name: 'Sunglasses', image: 'assets/addons/Male/Sun Glasses.png', isAddon: true, type: 'glasses', gender: 'male' },
                // Female addons
                { name: 'Heart Glasses', image: 'assets/addons/Female/Heart glasses.png', isAddon: true, type: 'glasses', gender: 'female' },
                { name: 'Makeup', image: 'assets/addons/Female/MakeUp.png', isAddon: true, type: 'makeup', gender: 'female' }
            ]
        };



        // Add cache busting to all images to ensure fresh load
        const timestamp = new Date().getTime();
        Object.values(this.assets).forEach(categoryAssets => {
            categoryAssets.forEach(asset => {
                asset.image = `${asset.image}?t=${timestamp}`;
            });
        });

        // Preload addon images
        for (const addon of this.assets.addons) {
            addon.imageElement = await this.loadImage(addon.image).catch(() => null);
        }
    }


    loadImage(src) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
            img.src = src;
        });
    }

    async initFaceMesh() {
        return new Promise((resolve, reject) => {
            this.faceMesh = new FaceMesh({
                locateFile: (file) => {
                    return `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`;
                }
            });

            this.faceMesh.setOptions({
                maxNumFaces: 1,
                refineLandmarks: true,
                minDetectionConfidence: 0.5,
                minTrackingConfidence: 0.5
            });

            this.faceMesh.onResults((results) => this.onFaceMeshResults(results));

            // Initialize
            this.faceMesh.initialize().then(() => {
                console.log('[FaceMesh] Initialized');
                resolve();
            }).catch(reject);
        });
    }

    async initCamera() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: 'user',
                    width: { ideal: 1280 },
                    height: { ideal: 720 }
                },
                audio: true
            });

            this.video.srcObject = stream;
            this.stream = stream;

            await new Promise((resolve) => {
                this.video.onloadedmetadata = () => {
                    this.video.play();
                    resolve();
                };
            });

            // Set canvas sizes
            const { videoWidth, videoHeight } = this.video;
            this.outputCanvas.width = videoWidth;
            this.outputCanvas.height = videoHeight;
            this.processingCanvas.width = videoWidth;
            this.processingCanvas.height = videoHeight;

            // Hide loading overlay
            this.loadingOverlay.classList.add('hidden');

            // Start processing loop
            this.startProcessing();

            console.log(`[Camera] Started at ${videoWidth}x${videoHeight}`);
        } catch (error) {
            console.error('[Camera] Error:', error);
            this.loadingOverlay.querySelector('span').textContent = 'Camera access denied. Please allow camera access.';
            throw error;
        }
    }

    startProcessing() {
        const processFrame = async () => {
            if (this.video.readyState >= 2) {
                const { videoWidth, videoHeight } = this.video;

                // Always draw video frame first (ensures canvas shows something even if FaceMesh is slow)
                this.outputCtx.save();
                this.outputCtx.scale(-1, 1);
                this.outputCtx.drawImage(this.video, -videoWidth, 0, videoWidth, videoHeight);
                this.outputCtx.restore();

                // Then send to FaceMesh for processing
                await this.faceMesh.send({ image: this.video });
            }
            requestAnimationFrame(processFrame);
        };
        processFrame();
    }

    onFaceMeshResults(results) {
        const { videoWidth, videoHeight } = this.video;

        // Video frame is already drawn in processFrame, just apply overlays here

        if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
            const landmarks = results.multiFaceLandmarks[0];

            // Convert normalized landmarks to pixel coordinates (with horizontal flip)
            this.cameraLandmarks = landmarks.map(pt => [
                (1 - pt.x) * videoWidth,  // Flip horizontally
                pt.y * videoHeight
            ]);

            this.state.faceDetected = true;
            this.noFaceWarning.classList.remove('visible');

            // Apply morphing or addon
            if (this.state.selectedAddon) {
                this.applyAddon();
            } else if (this.state.morphAmount > 0.01 && this.targetImage && this.targetLandmarks) {
                this.applyMorph();
            } else if (this.state.morphAmount > 0.01) {
                // Debug: show why morphing is not happening
                if (!this.targetImage) console.warn('[Morph] No target image loaded');
                if (!this.targetLandmarks) console.warn('[Morph] No target landmarks loaded');
            }
        } else {
            this.state.faceDetected = false;
            this.cameraLandmarks = null;
            this.noFaceWarning.classList.add('visible');
        }

        // Record frame if recording
        if (this.state.isRecording && this.mediaRecorder && this.mediaRecorder.state === 'recording') {
            // Recording is handled by MediaRecorder capturing the canvas stream
        }
    }

    applyMorph() {
        if (!this.cameraLandmarks || !this.targetLandmarks) return;

        const { videoWidth, videoHeight } = this.video;
        const alpha = this.state.morphAmount;

        try {
            // Get source image data from the canvas
            const srcData = this.outputCtx.getImageData(0, 0, videoWidth, videoHeight);

            // Get target image data
            const targetData = this.targetCtx.getImageData(0, 0, this.targetCanvas.width, this.targetCanvas.height);

            // Create output buffer
            const outputData = this.outputCtx.createImageData(videoWidth, videoHeight);

            // Perform morphing using the engine
            this.morphEngine.morphFace(
                srcData,
                targetData,
                this.cameraLandmarks,
                this.targetLandmarks,
                alpha,
                outputData
            );

            // Draw result
            this.outputCtx.putImageData(outputData, 0, 0);
        } catch (error) {
            console.error('[Morph] Error:', error);
        }
    }

    applyAddon() {
        if (!this.cameraLandmarks || !this.state.selectedAddon) return;

        const addon = this.state.selectedAddon;
        if (!addon.imageElement) return;

        const { videoWidth, videoHeight } = this.video;
        const landmarks = this.cameraLandmarks;

        try {
            let position, size;

            switch (addon.type) {
                case 'glasses':
                case 'sunglasses':
                    // Position between eyes
                    const leftEye = landmarks[33];
                    const rightEye = landmarks[263];
                    if (!leftEye || !rightEye) return;

                    const eyeDistance = Math.sqrt(
                        Math.pow(rightEye[0] - leftEye[0], 2) +
                        Math.pow(rightEye[1] - leftEye[1], 2)
                    );

                    size = {
                        width: eyeDistance * 2.2,
                        height: (eyeDistance * 2.2) * (addon.imageElement.height / addon.imageElement.width)
                    };

                    position = {
                        x: (leftEye[0] + rightEye[0]) / 2 - size.width / 2,
                        y: (leftEye[1] + rightEye[1]) / 2 - size.height / 2
                    };
                    break;

                case 'moustache':
                case 'beard':
                    // Position at mouth
                    const mouthLeft = landmarks[61];
                    const mouthRight = landmarks[291];
                    const nose = landmarks[1];
                    if (!mouthLeft || !mouthRight) return;

                    const mouthWidth = Math.sqrt(
                        Math.pow(mouthRight[0] - mouthLeft[0], 2) +
                        Math.pow(mouthRight[1] - mouthLeft[1], 2)
                    );

                    size = {
                        width: mouthWidth * 1.8,
                        height: (mouthWidth * 1.8) * (addon.imageElement.height / addon.imageElement.width)
                    };

                    const mouthCenter = {
                        x: (mouthLeft[0] + mouthRight[0]) / 2,
                        y: (mouthLeft[1] + mouthRight[1]) / 2
                    };

                    // Offset for beard vs moustache
                    // Move moustache higher (increase negative offset from 0.1 to 0.25)
                    // -0.5 was too high, -0.25 is balanced.
                    const yOffset = addon.type === 'beard' ? size.height * 0.2 : -size.height * 0.25;

                    position = {
                        x: mouthCenter.x - size.width / 2,
                        y: mouthCenter.y - size.height / 2 + yOffset
                    };
                    break;

                case 'wig':
                case 'hair':
                    // Position at top of head
                    const top = landmarks[10];
                    const left = landmarks[234];
                    const right = landmarks[454];
                    if (!top || !left || !right) return;

                    const faceWidth = Math.sqrt(
                        Math.pow(right[0] - left[0], 2) +
                        Math.pow(right[1] - left[1], 2)
                    );

                    size = {
                        width: faceWidth * 1.6,
                        height: (faceWidth * 1.6) * (addon.imageElement.height / addon.imageElement.width)
                    };

                    position = {
                        x: (left[0] + right[0]) / 2 - size.width / 2,
                        y: top[1] - size.height * 0.7
                    };
                    break;

                case 'makeup':
                    // Split blushers to position them independently on cheeks (116 and 345)
                    const leftCheek = landmarks[116] || landmarks[234];
                    const rightCheek = landmarks[345] || landmarks[454];

                    if (!leftCheek || !rightCheek) return;

                    const cheekDist = Math.sqrt(
                        Math.pow(rightCheek[0] - leftCheek[0], 2) +
                        Math.pow(rightCheek[1] - leftCheek[1], 2)
                    );

                    // Size of each blush spot relative to cheek distance
                    const blushW = cheekDist * 0.8;
                    const blushH = blushW * (addon.imageElement.height / (addon.imageElement.width / 2));

                    // Draw Left Half (on left cheek)
                    this.outputCtx.drawImage(
                        addon.imageElement,
                        0, 0, addon.imageElement.width / 2, addon.imageElement.height,
                        leftCheek[0] - blushW / 2, leftCheek[1] - blushH / 2,
                        blushW, blushH
                    );

                    // Draw Right Half (on right cheek)
                    this.outputCtx.drawImage(
                        addon.imageElement,
                        addon.imageElement.width / 2, 0, addon.imageElement.width / 2, addon.imageElement.height,
                        rightCheek[0] - blushW / 2, rightCheek[1] - blushH / 2,
                        blushW, blushH
                    );

                    // Return early to avoid drawing the standard image
                    return;

                default:
                    // Generic: center on nose
                    const nosePoint = landmarks[1];
                    const faceLeft = landmarks[234];
                    const faceRight = landmarks[454];
                    if (!nosePoint || !faceLeft || !faceRight) return;

                    const width = Math.abs(faceRight[0] - faceLeft[0]) * 0.9;
                    size = {
                        width: width,
                        height: width * (addon.imageElement.height / addon.imageElement.width)
                    };

                    position = {
                        x: nosePoint[0] - size.width / 2,
                        y: nosePoint[1] - size.height / 2
                    };
            }

            // Draw addon
            this.outputCtx.drawImage(
                addon.imageElement,
                position.x,
                position.y,
                size.width,
                size.height
            );
        } catch (error) {
            console.error('[Addon] Error:', error);
        }
    }

    loadCategory(category) {
        this.state.currentCategory = category;

        // Get all assets for the category
        const allAssets = this.assets[category] || [];

        // Filter by detected gender
        const detectedGender = this.state.detectedGender;
        if (detectedGender) {
            // Filter: show assets matching detected gender OR marked as 'both'
            this.currentAssets = allAssets.filter(asset =>
                asset.gender === detectedGender || asset.gender === 'both'
            );
            console.log(`[Category] ${category}: Showing ${this.currentAssets.length}/${allAssets.length} items for ${detectedGender}`);
        } else {
            // No gender detected: show all assets
            this.currentAssets = allAssets;
            console.log(`[Category] ${category}: Showing all ${allAssets.length} items`);
        }

        // Clear addon selection when switching to non-addon category
        if (category !== 'addons') {
            this.state.selectedAddon = null;
        }

        // Update tab buttons
        document.querySelectorAll('.tab-btn, .mobile-tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.category === category);
        });

        // Render thumbnails
        this.renderThumbnails();

        // Select first item if available
        if (this.currentAssets.length > 0) {
            this.selectAsset(0);
        }
    }

    renderThumbnails() {
        const renderGrid = (container, isMobile = false) => {
            container.innerHTML = '';

            this.currentAssets.forEach((asset, index) => {
                const thumb = document.createElement('div');
                thumb.className = 'thumbnail' + (asset.isAddon ? ' addon-item' : '');
                thumb.dataset.index = index;

                if (index === this.state.selectedImageIndex) {
                    thumb.classList.add('active');
                }

                const img = document.createElement('img');
                img.src = asset.image;
                img.alt = asset.name;
                img.onerror = () => {
                    img.src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect fill="%23333" width="100" height="100"/><text fill="%23666" x="50" y="55" text-anchor="middle" font-size="12">No Image</text></svg>';
                };

                thumb.appendChild(img);
                thumb.addEventListener('click', () => this.selectAsset(index));

                container.appendChild(thumb);
            });
        };

        renderGrid(this.thumbnailGrid);
        renderGrid(this.mobileThumbnailStrip, true);
    }

    async selectAsset(index) {
        this.state.selectedImageIndex = index;
        const asset = this.currentAssets[index];

        if (!asset) return;

        // Update thumbnail selection
        document.querySelectorAll('.thumbnail').forEach((thumb, i) => {
            thumb.classList.toggle('active', i === index);
        });

        if (asset.isAddon) {
            // Handle addon selection
            this.state.selectedAddon = asset;
            this.targetImage = null;
            this.targetLandmarks = null;
            this.triangles = [];
            console.log(`[Asset] Selected addon: ${asset.name}`);
        } else {
            // Handle face target selection
            this.state.selectedAddon = null;

            try {
                // Load target image
                this.targetImage = await this.loadImage(asset.image);

                // Set target canvas size and draw image
                this.targetCanvas.width = this.targetImage.width;
                this.targetCanvas.height = this.targetImage.height;
                this.targetCtx.drawImage(this.targetImage, 0, 0);

                // Try to load landmarks
                try {
                    const response = await fetch(asset.landmarks);
                    if (response.ok) {
                        this.targetLandmarks = await response.json();
                        console.log(`[Asset] Loaded ${asset.name} with ${this.targetLandmarks.length} landmarks`);
                    } else {
                        throw new Error('Landmarks not found');
                    }
                } catch (e) {
                    console.warn(`[Asset] No landmarks for ${asset.name}:`, e.message);
                    this.targetLandmarks = null;
                    this.showStatus(`No landmarks for ${asset.name}`, true);
                }
            } catch (error) {
                console.error(`[Asset] Failed to load ${asset.name}:`, error);
                this.showStatus(`Failed to load ${asset.name}`, true);
            }
        }
    }

    async detectLandmarksFromImage(image) {
        return new Promise((resolve) => {
            // Create a temporary canvas
            const tempCanvas = document.createElement('canvas');
            tempCanvas.width = image.width;
            tempCanvas.height = image.height;
            const tempCtx = tempCanvas.getContext('2d');
            tempCtx.drawImage(image, 0, 0);

            // Use face mesh to detect landmarks
            this.faceMesh.send({ image: tempCanvas }).then(() => {
                // The onResults callback will be called, but we're processing static image
                // For now, just resolve
                resolve();
            }).catch(() => resolve());
        });
    }

    setupEventListeners() {
        // Morph slider
        this.morphSlider.addEventListener('input', (e) => {
            this.state.morphAmount = parseInt(e.target.value) / 100;
            this.morphValue.textContent = `${e.target.value}%`;
        });

        // Category tabs (desktop)
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.loadCategory(btn.dataset.category);
            });
        });

        // Category tabs (mobile)
        document.querySelectorAll('.mobile-tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.loadCategory(btn.dataset.category);
            });
        });

        // Desktop buttons
        document.getElementById('scanBtn').addEventListener('click', () => this.scanGender());
        document.getElementById('recordBtn').addEventListener('click', () => this.toggleRecording());
        document.getElementById('snapshotBtn').addEventListener('click', () => this.takeSnapshot());

        // Mobile buttons
        document.getElementById('mobileScanBtn').addEventListener('click', () => this.scanGender());
        document.getElementById('mobileRecordBtn').addEventListener('click', () => this.toggleRecording());
        document.getElementById('mobileSnapshotBtn').addEventListener('click', () => this.takeSnapshot());
        document.getElementById('toggleSidebarBtn').addEventListener('click', () => this.toggleSidebar());

        // Sidebar overlay click to close
        document.addEventListener('click', (e) => {
            if (this.state.sidebarOpen && !this.sidebar.contains(e.target) &&
                !e.target.closest('#toggleSidebarBtn')) {
                this.closeSidebar();
            }
        });

        // Handle window resize
        window.addEventListener('resize', () => {
            if (window.innerWidth > 768 && this.state.sidebarOpen) {
                this.closeSidebar();
            }
        });
    }

    toggleSidebar() {
        this.state.sidebarOpen = !this.state.sidebarOpen;
        this.sidebar.classList.toggle('open', this.state.sidebarOpen);

        // Create/toggle overlay
        let overlay = document.querySelector('.sidebar-overlay');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.className = 'sidebar-overlay';
            document.body.appendChild(overlay);
            overlay.addEventListener('click', () => this.closeSidebar());
        }
        overlay.classList.toggle('visible', this.state.sidebarOpen);
    }

    closeSidebar() {
        this.state.sidebarOpen = false;
        this.sidebar.classList.remove('open');
        const overlay = document.querySelector('.sidebar-overlay');
        if (overlay) overlay.classList.remove('visible');
    }

    async scanGender() {
        if (!this.state.genderModelLoaded) {
            this.showStatus('Gender model not loaded', true);
            return;
        }

        if (!this.state.faceDetected) {
            this.showStatus('No face detected', true);
            return;
        }

        try {
            this.scanResult.textContent = '...';
            document.getElementById('scanBtn').classList.add('scanning');
            // Add scanning class to mobile button too
            const mobileBtn = document.getElementById('mobileScanBtn');
            if (mobileBtn) {
                mobileBtn.classList.add('scanning');
                mobileBtn.querySelector('span').textContent = '...';
            }

            // Detect gender from video frame using face-api.js
            // Guard against 0 width/height problems
            if (this.video.videoWidth === 0 || this.video.videoHeight === 0) {
                throw new Error('Video dimensions are zero');
            }

            const detection = await faceapi
                .detectSingleFace(this.video, new faceapi.TinyFaceDetectorOptions())
                .withAgeAndGender();

            document.getElementById('scanBtn').classList.remove('scanning');
            if (mobileBtn) mobileBtn.classList.remove('scanning');

            if (detection) {
                const gender = detection.gender; // 'male' or 'female'
                const confidence = detection.genderProbability;
                const percentage = (confidence * 100).toFixed(0);

                console.log(`[GenderDetection] Detected: ${gender} (${percentage}%)`);

                this.state.detectedGender = gender;
                const symbol = gender === 'male' ? '♂' : '♀';
                const genderText = gender.charAt(0).toUpperCase() + gender.slice(1);

                // Show percentage in the button text
                const resultText = `${symbol} ${genderText} ${percentage}%`;
                this.scanResult.textContent = resultText;

                this.showStatus(`Detected: ${genderText} (${percentage}%)`);

                // Update mobile button icon
                if (mobileBtn) {
                    // Try to show just symbol and percentage on mobile to save space
                    // or if user insists on text, we might need a wider button
                    mobileBtn.querySelector('span').textContent = `${symbol} ${percentage}%`;
                }
                // Add gender-specific class for styling if needed
                mobileBtn.classList.remove('male', 'female');
                mobileBtn.classList.add(gender);


                // Reload current category with gender filter
                this.loadCategory(this.state.currentCategory);
            } else {
                this.scanResult.textContent = '?';
                if (mobileBtn) mobileBtn.querySelector('span').textContent = '?';
                this.showStatus('Could not detect gender (low confidence)', true);
            }
        } catch (error) {
            console.error('[GenderDetection] Error:', error);
            document.getElementById('scanBtn').classList.remove('scanning');
            const mobileBtn = document.getElementById('mobileScanBtn');
            if (mobileBtn) {
                mobileBtn.classList.remove('scanning');
                mobileBtn.querySelector('span').textContent = '!';
            }
            this.scanResult.textContent = '!';
            // Show the actual error message
            this.showStatus('Error: ' + error.message, true);

            // If it's a specific tensor shape error, it might be related to video not being ready
            if (error.message.includes('shape')) {
                this.showStatus('Video stream error. Try refreshing.', true);
            }
        }
    }

    async toggleRecording() {
        if (this.state.isRecording) {
            this.stopRecording();
        } else {
            await this.startRecording();
        }
    }

    async startRecording() {
        try {
            // Create canvas stream
            const canvasStream = this.outputCanvas.captureStream(30);

            // Try to add audio track if available
            if (this.stream) {
                const audioTracks = this.stream.getAudioTracks();
                if (audioTracks.length > 0) {
                    canvasStream.addTrack(audioTracks[0]);
                }
            }

            // Create MediaRecorder
            let mimeType = 'video/webm;codecs=vp9';
            if (MediaRecorder.isTypeSupported('video/mp4')) {
                mimeType = 'video/mp4';
            } else if (MediaRecorder.isTypeSupported('video/webm')) {
                mimeType = 'video/webm';
            }

            this.mediaRecorder = new MediaRecorder(canvasStream, {
                mimeType: mimeType,
                videoBitsPerSecond: 5000000
            });
            this.state.recordingMimeType = mimeType;

            this.recordedChunks = [];

            this.mediaRecorder.ondataavailable = (e) => {
                if (e.data.size > 0) {
                    this.recordedChunks.push(e.data);
                }
            };

            this.mediaRecorder.onstop = () => {
                this.saveRecording();
            };

            this.mediaRecorder.start(100);
            this.state.isRecording = true;

            // Update UI
            document.getElementById('recordBtn').classList.add('recording');
            document.getElementById('mobileRecordBtn').classList.add('recording');

            this.showStatus('Recording started...');
        } catch (error) {
            console.error('[Recording] Error:', error);
            this.showStatus('Recording failed: ' + error.message, true);
        }
    }

    stopRecording() {
        if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
            this.mediaRecorder.stop();
        }

        this.state.isRecording = false;

        // Update UI
        document.getElementById('recordBtn').classList.remove('recording');
        document.getElementById('mobileRecordBtn').classList.remove('recording');
    }

    saveRecording() {
        if (this.recordedChunks.length === 0) return;

        const mimeType = this.state.recordingMimeType || 'video/webm';
        const extension = mimeType.includes('mp4') ? 'mp4' : 'webm';
        const blob = new Blob(this.recordedChunks, { type: mimeType });
        const url = URL.createObjectURL(blob);

        // Generate timestamp: YYYYMMDDHHMMSS
        const timestamp = new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 14);

        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = `facemorph_${timestamp}.${extension}`;
        document.body.appendChild(a);
        a.click();

        // Extended timeout to ensure download starts
        setTimeout(() => {
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }, 5000);

        this.showStatus('Video saved!');
    }

    async takeSnapshot() {
        try {
            this.outputCanvas.toBlob((blob) => {
                if (!blob) {
                    console.error('[Snapshot] Blob creation failed');
                    return;
                }
                const url = URL.createObjectURL(blob);
                const timestamp = new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 14);
                const a = document.createElement('a');
                a.style.display = 'none';
                a.href = url;
                a.download = `snapshot_${timestamp}.jpg`;
                document.body.appendChild(a);
                a.click();

                // Extended timeout to ensure download starts
                setTimeout(() => {
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                }, 5000);

                this.showStatus('Snapshot saved!');
            }, 'image/jpeg', 0.95);
        } catch (error) {
            console.error('[Snapshot] Error:', error);
            this.showStatus('Snapshot failed', true);
        }
    }

    showStatus(message, isError = false) {
        if (!this.statusText) {
            console.warn('Status text element not found:', message);
            return;
        }
        this.statusText.textContent = message;
        this.statusText.classList.toggle('error', isError);
        this.statusOverlay.classList.add('visible');

        setTimeout(() => {
            this.statusOverlay.classList.remove('visible');
        }, 3000);
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.app = new FaceMorphApp();
});
