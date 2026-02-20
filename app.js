// OrbitStars - Real-Time Satellite Tracker
// Main application file

let scene, camera, renderer, controls;
let stars = [];
let satellites = [];
let raycaster, mouse;
let hoveredSatellite = null;
let userLocation = null;
let updateInterval = null;
let earth = null;
let earthRadius = 6.371; // Earth radius in scaled units (1 unit = 1000km)
let gpsMarker = null;
let compassLabels = [];
let cameraMode = 'orbit'; // 'orbit' or 'firstperson'
let firstPersonControls = null;
let cameraPitch = 0;
let cameraYaw = 0;

// Initialize the application
async function init() {
    updateStatus('Getting your location...');
    
    // Get user location
    try {
        userLocation = await getCurrentLocation();
        updateStatus(`Location: ${userLocation.lat.toFixed(4)}°, ${userLocation.lng.toFixed(4)}°`);
    } catch (error) {
        console.error('Geolocation error:', error);
        // Default to a location if GPS fails
        userLocation = { lat: 40.7128, lng: -74.0060, alt: 0 }; // New York
        updateStatus('Using default location (GPS unavailable)');
    }

    // Setup Three.js scene
    setupScene();
    
    // Create Earth
    createEarth();
    
    // Mark GPS location on Earth
    markGPSLocation();
    
    // Load stars (around Earth)
    await loadStars();
    
    // Create compass labels
    createCompassLabels();
    
    // Load satellites
    await loadSatellites();
    
    // Setup controls
    setupControls();
    
    // Setup event listeners
    setupEventListeners();
    
    // Start animation loop
    animate();
    
    // Start update interval (5 seconds)
    updateInterval = setInterval(async () => {
        await loadSatellites();
    }, 5000);
    
    // Hide loading screen and enable controls
    setTimeout(() => {
        document.getElementById('loading-screen').classList.add('hidden');
        // Enable controls after loading
        if (controls) {
            controls.enableZoom = true;
            controls.enableRotate = true;
        }
    }, 2000);
}

// Get current GPS location
function getCurrentLocation() {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            reject('Geolocation not supported');
            return;
        }
        
        navigator.geolocation.getCurrentPosition(
            (position) => {
                resolve({
                    lat: position.coords.latitude,
                    lng: position.coords.longitude,
                    alt: position.coords.altitude || 0
                });
            },
            (error) => {
                reject(error);
            },
            { enableHighAccuracy: true, timeout: 10000 }
        );
    });
}

// Setup Three.js scene
function setupScene() {
    // Scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);
    
    // Camera - start closer to Earth (will be adjusted after Earth is created)
    const container = document.getElementById('canvas-container');
    camera = new THREE.PerspectiveCamera(75, container.clientWidth / container.clientHeight, 0.1, 10000);
    // Position will be set after Earth is created
    
    // Renderer
    renderer = new THREE.WebGLRenderer({ 
        canvas: document.getElementById('satellite-canvas'),
        antialias: true 
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    
    // Add ambient light for Earth
    const ambientLight = new THREE.AmbientLight(0x404040, 0.4);
    scene.add(ambientLight);
    
    // Add directional light (sun)
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(50, 50, 50);
    scene.add(directionalLight);
    
    // Handle window resize
    window.addEventListener('resize', onWindowResize);
}

// Setup orbit controls
function setupControls() {
    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = false; // Disable damping so camera stays where user drags it
    controls.minDistance = 0.1; // Allow zooming very close (no limit)
    controls.maxDistance = earthRadius * 100; // Can zoom out very far
    controls.target.set(0, 0, 0); // Orbit around Earth center
    controls.enablePan = false;
    controls.autoRotate = false; // Don't auto-rotate
    
    // Disable controls while loading
    controls.enableZoom = false;
    controls.enableRotate = false;
    
    // Enable controls after loading completes
    setTimeout(() => {
        if (controls) {
            controls.enableZoom = true;
            controls.enableRotate = true;
        }
    }, 2000); // Enable after 2 seconds (loading should be done)
}

// Create 3D Earth model with realistic texture
function createEarth() {
    // Create Earth sphere with high detail
    const earthGeometry = new THREE.SphereGeometry(earthRadius, 64, 64);
    
    // Load realistic Earth texture
    const textureLoader = new THREE.TextureLoader();
    
    // Use a high-quality Earth texture from a public source
    // NASA Blue Marble texture or similar free resource
    const earthTexture = textureLoader.load(
        'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/earth_atmos_2048.jpg',
        () => {
            // Texture loaded successfully
            console.log('Earth texture loaded');
        },
        undefined,
        (error) => {
            console.error('Error loading Earth texture, using fallback:', error);
            // Fallback to a simpler texture or color
            createEarthFallback();
        }
    );
    
    // Load normal map for terrain detail (optional)
    const normalTexture = textureLoader.load(
        'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/earth_normal_2048.jpg',
        undefined,
        undefined,
        () => {
            // Normal map failed, continue without it
        }
    );
    
    // Load specular map for water highlights (optional)
    const specularTexture = textureLoader.load(
        'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/earth_specular_2048.jpg',
        undefined,
        undefined,
        () => {
            // Specular map failed, continue without it
        }
    );
    
    // Create Earth material with realistic texture
    const earthMaterial = new THREE.MeshPhongMaterial({
        map: earthTexture,
        normalMap: normalTexture,
        specularMap: specularTexture,
        shininess: 10,
        transparent: false
    });
    
    earth = new THREE.Mesh(earthGeometry, earthMaterial);
    scene.add(earth);
    
    // Set camera position now that Earth exists - start right next to Earth
    camera.position.set(0, earthRadius * 1.5, earthRadius * 2); // Very close to Earth
    camera.lookAt(0, 0, 0); // Look at Earth center
}

// Fallback Earth creation if texture fails to load
function createEarthFallback() {
    if (earth) {
        scene.remove(earth);
    }
    
    const earthGeometry = new THREE.SphereGeometry(earthRadius, 64, 64);
    
    // Use a different free Earth texture as fallback
    const textureLoader = new THREE.TextureLoader();
    const fallbackTexture = textureLoader.load(
        'https://threejs.org/examples/textures/planets/earth_atmos_2048.jpg',
        () => {
            console.log('Fallback Earth texture loaded');
        }
    );
    
    const earthMaterial = new THREE.MeshPhongMaterial({
        map: fallbackTexture,
        shininess: 10
    });
    
    earth = new THREE.Mesh(earthGeometry, earthMaterial);
    scene.add(earth);
}

// Mark GPS location on Earth
function markGPSLocation() {
    if (!userLocation) {
        console.log('No user location, using default location for marker');
        // Use default location if GPS unavailable
        userLocation = { lat: 40.7128, lng: -74.0060, alt: 0 }; // New York
    }
    
    // Convert GPS coordinates to 3D position on Earth surface
    const latRad = userLocation.lat * Math.PI / 180;
    const lngRad = userLocation.lng * Math.PI / 180;
    
    // Position on Earth surface (slightly above surface so it's visible)
    const x = earthRadius * Math.cos(latRad) * Math.cos(lngRad);
    const y = earthRadius * Math.cos(latRad) * Math.sin(lngRad);
    const z = earthRadius * Math.sin(latRad);
    
    // Create yellow marker - use sphere instead of cone (no tail)
    const markerGeometry = new THREE.SphereGeometry(0.4, 16, 16);
    const markerMaterial = new THREE.MeshPhongMaterial({
        color: 0xffff00, // Bright yellow
        emissive: 0xffff00,
        emissiveIntensity: 1.0
    });
    gpsMarker = new THREE.Mesh(markerGeometry, markerMaterial);
    
    // Position marker slightly above Earth surface
    const normal = new THREE.Vector3(x, y, z).normalize();
    gpsMarker.position.copy(normal.multiplyScalar(earthRadius + 0.2));
    
    // Add larger glow effect for visibility
    const glowGeometry = new THREE.SphereGeometry(0.8, 16, 16);
    const glowMaterial = new THREE.MeshBasicMaterial({
        color: 0xffff00,
        transparent: true,
        opacity: 0.6
    });
    const glow = new THREE.Mesh(glowGeometry, glowMaterial);
    gpsMarker.add(glow);
    
    // Pulse ring removed - no pulsing effect
    
    scene.add(gpsMarker);
    
    console.log(`GPS marker placed at: ${userLocation.lat.toFixed(4)}°, ${userLocation.lng.toFixed(4)}°`);
}

// Load stars from star catalog (positioned around Earth)
async function loadStars() {
    // Generate stars based on visible star catalog
    // Using Hipparcos catalog data approximation
    const starCount = parseInt(document.getElementById('star-density').value) || 2000;
    
    const starGeometry = new THREE.BufferGeometry();
    const starPositions = [];
    const starColors = [];
    const starSizes = [];
    
    // Generate realistic star positions - positioned in a sphere around Earth
    for (let i = 0; i < starCount; i++) {
        // Spherical coordinates for stars (around Earth center)
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const radius = earthRadius * 50 + Math.random() * earthRadius * 200; // Far from Earth
        
        const x = radius * Math.sin(phi) * Math.cos(theta);
        const y = radius * Math.sin(phi) * Math.sin(theta);
        const z = radius * Math.cos(phi);
        
        starPositions.push(x, y, z);
        
        // Star colors (white to blue-white based on temperature)
        const color = new THREE.Color();
        const temp = 3000 + Math.random() * 10000; // Temperature in Kelvin
        color.setRGB(
            Math.min(1, temp / 6000),
            Math.min(1, temp / 5000),
            Math.min(1, temp / 4000)
        );
        starColors.push(color.r, color.g, color.b);
        
        // Star sizes (magnitude-based)
        starSizes.push(0.5 + Math.random() * 2);
    }
    
    starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
    starGeometry.setAttribute('color', new THREE.Float32BufferAttribute(starColors, 3));
    starGeometry.setAttribute('size', new THREE.Float32BufferAttribute(starSizes, 1));
    
    // Use PointsMaterial instead of custom shader to avoid conflicts
    const starMaterial = new THREE.PointsMaterial({
        size: 2,
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        sizeAttenuation: true
    });
    
    const starSystem = new THREE.Points(starGeometry, starMaterial);
    scene.add(starSystem);
    stars.push(starSystem);
}

// Create compass labels around Earth
function createCompassLabels() {
    const compassTexts = ['N', 'E', 'S', 'W'];
    const compassPositions = [
        { x: 0, y: earthRadius + 1, z: 0 },      // North (top)
        { x: earthRadius + 1, y: 0, z: 0 },      // East (right)
        { x: 0, y: -earthRadius - 1, z: 0 },     // South (bottom)
        { x: -earthRadius - 1, y: 0, z: 0 }      // West (left)
    ];
    
    // Create simple text sprites using canvas textures
    compassTexts.forEach((label, index) => {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const context = canvas.getContext('2d');
        context.fillStyle = 'rgba(255, 255, 255, 0.9)';
        context.font = 'bold 80px Arial';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.strokeStyle = 'rgba(0, 0, 0, 0.5)';
        context.lineWidth = 3;
        context.strokeText(label, 64, 64);
        context.fillText(label, 64, 64);
        
        const texture = new THREE.CanvasTexture(canvas);
        const spriteMaterial = new THREE.SpriteMaterial({
            map: texture,
            transparent: true,
            depthTest: false,
            depthWrite: false
        });
        const sprite = new THREE.Sprite(spriteMaterial);
        sprite.scale.set(2, 2, 1);
        sprite.position.set(compassPositions[index].x, compassPositions[index].y, compassPositions[index].z);
        sprite.renderOrder = 100; // Render in front
        scene.add(sprite);
        compassLabels.push(sprite);
    });
}

// Load satellites from API
async function loadSatellites() {
    if (!userLocation) return;
    
    updateStatus('Loading satellite data...');
    
    try {
        // Get Starlink satellites
        const starlinkData = await getStarlinkSatellites();
        
        // Get other notable satellites
        const otherSatellites = await getOtherSatellites();
        
        // Combine and process
        const allSatellites = [...starlinkData, ...otherSatellites];
        
        // Update existing satellites or create new ones
        const existingSatMap = new Map();
        satellites.forEach(sat => {
            existingSatMap.set(sat.name, sat);
        });
        
        // Update or create satellites
        allSatellites.forEach(satData => {
            const existingSat = existingSatMap.get(satData.name);
            
            if (existingSat) {
                // Update existing satellite position
                const position = convertTo3D(satData.latitude, satData.longitude, satData.altitude || 550);
                const distance = Math.sqrt(position.x * position.x + position.y * position.y + position.z * position.z);
                
                if (distance >= earthRadius) {
                    // Only update if satellite is visible
                    existingSat.mesh.position.set(position.x, position.y, position.z);
                    existingSat.altitude = satData.altitude || 550;
                    existingSat.data = satData;
                } else {
                    // Hide satellite if it's below horizon
                    existingSat.mesh.visible = false;
                }
            } else {
                // Create new satellite
                const sat = createSatellite(satData);
                if (sat) {
                    satellites.push(sat);
                    scene.add(sat.mesh);
                }
            }
        });
        
        // Remove satellites that are no longer in the data
        satellites = satellites.filter(sat => {
            const stillExists = allSatellites.some(satData => satData.name === sat.name);
            if (!stillExists) {
                scene.remove(sat.mesh);
                return false;
            }
            return true;
        });
        
        updateSatelliteList();
        updateStatus(`Tracking ${satellites.length} satellites`);
        
    } catch (error) {
        console.error('Error loading satellites:', error);
        updateStatus('Error loading satellites. Using simulated data.');
        // Fallback to simulated data
        loadSimulatedSatellites();
    }
}

// Calculate satellite position from TLE data using satellite.js
function calculateSatellitePosition(tleLine1, tleLine2, date = new Date()) {
    try {
        if (!window.satellite || !tleLine1 || !tleLine2) {
            return null;
        }
        
        // Parse TLE
        const satrec = window.satellite.twoline2satrec(tleLine1, tleLine2);
        
        // Calculate position
        const positionAndVelocity = window.satellite.propagate(satrec, date);
        
        if (positionAndVelocity.position === false) {
            return null;
        }
        
        // Convert ECI (Earth-Centered Inertial) to geodetic coordinates
        const positionEci = positionAndVelocity.position;
        const gmst = window.satellite.gstime(date);
        const positionGd = window.satellite.eciToGeodetic(positionEci, gmst);
        
        // Convert to lat/lng/alt
        const longitude = positionGd.longitude * 180 / Math.PI;
        const latitude = positionGd.latitude * 180 / Math.PI;
        const altitude = positionGd.height; // in km
        
        return { latitude, longitude, altitude };
    } catch (error) {
        console.error('Error calculating satellite position:', error);
        return null;
    }
}

// Get Starlink satellites (using public API with TLE data)
async function getStarlinkSatellites() {
    // Using CelesTrak API for Starlink TLE data
    try {
        const response = await fetch('https://celestrak.org/NORAD/elements/gp.php?GROUP=starlink&FORMAT=tle');
        const text = await response.text();
        
        if (!text || text.includes('<!DOCTYPE')) {
            throw new Error('Invalid response format');
        }
        
        // Parse TLE data (format: name line, line 1, line 2, repeat)
        const lines = text.trim().split('\n');
        const satellites = [];
        const now = new Date();
        
        for (let i = 0; i < lines.length && satellites.length < 100; i += 3) {
            if (i + 2 >= lines.length) break;
            
            const name = lines[i].trim();
            const tleLine1 = lines[i + 1].trim();
            const tleLine2 = lines[i + 2].trim();
            
            // Calculate actual position from TLE
            const position = calculateSatellitePosition(tleLine1, tleLine2, now);
            
            if (position) {
                satellites.push({
                    name: name || `Starlink-${satellites.length + 1}`,
                    noradId: tleLine1.substring(2, 7).trim(),
                    type: 'starlink',
                    color: 0x9b59b6, // Purple
                    latitude: position.latitude,
                    longitude: position.longitude,
                    altitude: position.altitude,
                    tle: [tleLine1, tleLine2]
                });
            }
        }
        
        if (satellites.length > 0) {
            return satellites;
        } else {
            throw new Error('No valid satellites parsed');
        }
    } catch (error) {
        console.error('Error fetching Starlink data:', error);
        return generateSimulatedStarlink();
    }
}

// Get other satellites (ISS, GPS, etc.) with accurate positions
async function getOtherSatellites() {
    const otherSats = [];
    const now = new Date();
    
    // ISS - try API first, then TLE
    try {
        const issResponse = await fetch('https://api.wheretheiss.at/v1/satellites/25544');
        const issData = await issResponse.json();
        
        if (issData.latitude && issData.longitude) {
            otherSats.push({
                name: 'ISS',
                noradId: '25544',
                type: 'iss',
                color: 0x3498db, // Blue
                latitude: issData.latitude,
                longitude: issData.longitude,
                altitude: issData.altitude || 408
            });
        } else {
            throw new Error('Invalid ISS data');
        }
    } catch (error) {
        console.error('Error fetching ISS data, trying TLE:', error);
        // Try TLE for ISS
        try {
            const tleResponse = await fetch('https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=tle');
            const tleText = await tleResponse.text();
            const tleLines = tleText.trim().split('\n');
            if (tleLines.length >= 3) {
                const position = calculateSatellitePosition(tleLines[1], tleLines[2], now);
                if (position) {
                    otherSats.push({
                        name: 'ISS',
                        noradId: '25544',
                        type: 'iss',
                        color: 0x3498db,
                        latitude: position.latitude,
                        longitude: position.longitude,
                        altitude: position.altitude
                    });
                }
            }
        } catch (tleError) {
            console.error('Error fetching ISS TLE:', tleError);
        }
    }
    
    // GPS satellites - get from TLE data
    try {
        const gpsResponse = await fetch('https://celestrak.org/NORAD/elements/gp.php?GROUP=gps-ops&FORMAT=tle');
        const gpsText = await gpsResponse.text();
        const gpsLines = gpsText.trim().split('\n');
        
        for (let i = 0; i < gpsLines.length && otherSats.length < 11; i += 3) {
            if (i + 2 >= gpsLines.length) break;
            
            const name = gpsLines[i].trim();
            const tleLine1 = gpsLines[i + 1].trim();
            const tleLine2 = gpsLines[i + 2].trim();
            
            const position = calculateSatellitePosition(tleLine1, tleLine2, now);
            
            if (position) {
                otherSats.push({
                    name: name || `GPS-${otherSats.length}`,
                    noradId: tleLine1.substring(2, 7).trim(),
                    type: 'gps',
                    color: 0x2ecc71, // Green
                    latitude: position.latitude,
                    longitude: position.longitude,
                    altitude: position.altitude,
                    tle: [tleLine1, tleLine2]
                });
            }
        }
    } catch (error) {
        console.error('Error fetching GPS data:', error);
        // Fallback: add a few simulated GPS satellites
        for (let i = 1; i <= 5; i++) {
            otherSats.push({
                name: `GPS-${i}`,
                type: 'gps',
                color: 0x2ecc71,
                latitude: (Math.random() - 0.5) * 180,
                longitude: (Math.random() - 0.5) * 360,
                altitude: 20200 + Math.random() * 100
            });
        }
    }
    
    return otherSats;
}

// Generate simulated Starlink satellites
function generateSimulatedStarlink() {
    const starlinks = [];
    for (let i = 0; i < 50; i++) {
        starlinks.push({
            name: `Starlink-${i + 1}`,
            noradId: `STARLINK-${i}`,
            type: 'starlink',
            color: 0x9b59b6,
            latitude: (Math.random() - 0.5) * 180,
            longitude: (Math.random() - 0.5) * 360,
            altitude: 550 + Math.random() * 50
        });
    }
    return starlinks;
}

// Load simulated satellites (fallback)
function loadSimulatedSatellites() {
    const simulated = [
        ...generateSimulatedStarlink(),
        {
            name: 'ISS',
            type: 'iss',
            color: 0x3498db,
            latitude: 0,
            longitude: 0,
            altitude: 408
        }
    ];
    
    simulated.forEach(satData => {
        const sat = createSatellite(satData);
        if (sat) {
            satellites.push(sat);
            scene.add(sat.mesh);
        }
    });
    
    updateSatelliteList();
}

// Create satellite mesh
function createSatellite(satData) {
    if (!userLocation) return null;
    
    // Convert lat/lng/alt to 3D position relative to Earth center
    const position = convertTo3D(satData.latitude, satData.longitude, satData.altitude || 550);
    
    // Only show satellites that are visible (above Earth surface)
    const distance = Math.sqrt(position.x * position.x + position.y * position.y + position.z * position.z);
    if (distance < earthRadius) return null; // Inside Earth
    
    // Create satellite mesh
    const geometry = new THREE.SphereGeometry(0.4, 8, 8);
    const material = new THREE.MeshBasicMaterial({ 
        color: satData.color
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(position.x, position.y, position.z);
    
    // Add glow effect
    const glowGeometry = new THREE.SphereGeometry(0.6, 16, 16);
    const glowMaterial = new THREE.MeshBasicMaterial({
        color: satData.color,
        transparent: true,
        opacity: 0.4
    });
    const glow = new THREE.Mesh(glowGeometry, glowMaterial);
    mesh.add(glow);
    
    // Trail removed - no tail on markers
    
    const sat = {
        mesh: mesh,
        name: satData.name,
        type: satData.type,
        color: satData.color,
        altitude: satData.altitude || 550,
        data: satData,
        latitude: satData.latitude,
        longitude: satData.longitude
    };
    
    // Store initial position for reference
    sat.initialPosition = { x: position.x, y: position.y, z: position.z };
    
    return sat;
}

// Convert lat/lng/alt to 3D coordinates relative to Earth center
function convertTo3D(lat, lng, alt) {
    // Convert to radians
    const latRad = lat * Math.PI / 180;
    const lngRad = lng * Math.PI / 180;
    
    // Earth radius in km, convert to scaled units (1 unit = 1000km)
    const earthRadiusKm = 6371;
    const satRadiusKm = earthRadiusKm + alt;
    const satRadiusScaled = satRadiusKm / 1000; // Convert to scaled units
    
    // Convert satellite to Cartesian (Earth-centered)
    // Standard spherical to Cartesian conversion
    const x = satRadiusScaled * Math.cos(latRad) * Math.cos(lngRad);
    const y = satRadiusScaled * Math.cos(latRad) * Math.sin(lngRad);
    const z = satRadiusScaled * Math.sin(latRad);
    
    return { x, y, z };
}

// Update satellite list in sidebar
function updateSatelliteList() {
    const list = document.getElementById('satellite-list');
    list.innerHTML = '';
    
    satellites.forEach((sat, index) => {
        const item = document.createElement('div');
        item.className = 'satellite-item';
        item.dataset.index = index;
        
        const typeClass = sat.type === 'starlink' ? 'starlink' : 
                         sat.type === 'iss' ? 'iss' :
                         sat.type === 'gps' ? 'gps' : 'other';
        
        item.innerHTML = `
            <div class="satellite-name">
                <span class="legend-color ${typeClass}"></span>
                ${sat.name}
            </div>
            <div class="satellite-details">
                Alt: ${sat.altitude.toFixed(0)} km | Type: ${sat.type.toUpperCase()}
            </div>
        `;
        
        item.addEventListener('click', () => {
            // Focus camera on satellite
            const pos = sat.mesh.position;
            camera.position.set(pos.x + 10, pos.y + 10, pos.z + 10);
            controls.target.copy(pos);
            controls.update();
            
            // Highlight in list
            document.querySelectorAll('.satellite-item').forEach(i => i.classList.remove('active'));
            item.classList.add('active');
        });
        
        list.appendChild(item);
    });
}

// Setup event listeners
function setupEventListeners() {
    // Mouse move for hover detection
    mouse = new THREE.Vector2();
    raycaster = new THREE.Raycaster();
    
    renderer.domElement.addEventListener('mousemove', (e) => {
        onMouseMove(e);
        onFirstPersonMouseMove(e);
    });
    renderer.domElement.addEventListener('click', onMouseClick);
    
    // Settings
    document.getElementById('show-stars').addEventListener('change', (e) => {
        stars.forEach(star => star.visible = e.target.checked);
    });
    
    document.getElementById('show-horizon').addEventListener('change', (e) => {
        // Hide/show compass labels
        compassLabels.forEach(label => {
            label.visible = e.target.checked;
        });
        // Hide/show Earth
        if (earth) {
            earth.visible = e.target.checked;
        }
        if (gpsMarker) {
            gpsMarker.visible = e.target.checked;
        }
    });
    
    document.getElementById('star-density').addEventListener('input', (e) => {
        document.getElementById('star-density-value').textContent = e.target.value;
        // Reload stars with new density
        stars.forEach(star => scene.remove(star));
        stars = [];
        loadStars();
    });
    
    // Refresh button
    document.getElementById('refresh-btn').addEventListener('click', () => {
        loadSatellites();
    });
    
    // View toggle button
    document.getElementById('view-toggle-btn').addEventListener('click', () => {
        toggleCameraMode();
    });
    
    // First-person mouse movement (will be handled separately)
    document.addEventListener('pointerlockchange', onPointerLockChange);
}

// Handle pointer lock changes
function onPointerLockChange() {
    isFirstPersonActive = document.pointerLockElement === renderer.domElement;
}

// Toggle between orbit and first-person view
function toggleCameraMode() {
    if (cameraMode === 'orbit') {
        // Switch to first-person view
        cameraMode = 'firstperson';
        document.getElementById('view-toggle-btn').textContent = 'Orbit View';
        
        // Disable orbit controls
        if (controls) {
            controls.enableZoom = false;
            controls.enableRotate = false;
        }
        
        // Position camera at GPS location
        if (userLocation && gpsMarker) {
            const latRad = userLocation.lat * Math.PI / 180;
            const lngRad = userLocation.lng * Math.PI / 180;
            
            // Calculate position on Earth surface
            const x = earthRadius * Math.cos(latRad) * Math.cos(lngRad);
            const y = earthRadius * Math.cos(latRad) * Math.sin(lngRad);
            const z = earthRadius * Math.sin(latRad);
            
            // Position camera at GPS location, slightly above ground
            const normal = new THREE.Vector3(x, y, z).normalize();
            camera.position.copy(normal.multiplyScalar(earthRadius + 0.002)); // 2km above ground
            
            // Reset camera rotation
            cameraPitch = 0;
            cameraYaw = 0;
            updateFirstPersonCamera();
        }
        
        // Request pointer lock for first-person controls
        renderer.domElement.requestPointerLock();
    } else {
        // Switch back to orbit view
        cameraMode = 'orbit';
        document.getElementById('view-toggle-btn').textContent = 'First Person View';
        
        // Exit pointer lock
        document.exitPointerLock();
        
        // Re-enable orbit controls
        if (controls) {
            controls.enableZoom = true;
            controls.enableRotate = true;
        }
        
        // Reset camera to orbit position
        camera.position.set(0, earthRadius * 1.5, earthRadius * 2);
        camera.lookAt(0, 0, 0);
        if (controls) {
            controls.target.set(0, 0, 0);
            controls.update();
        }
    }
}

// Handle first-person mouse movement
let isFirstPersonActive = false;
function onFirstPersonMouseMove(event) {
    if (cameraMode === 'firstperson' && isFirstPersonActive && event.movementX !== undefined) {
        const sensitivity = 0.002;
        cameraYaw -= event.movementX * sensitivity;
        cameraPitch -= event.movementY * sensitivity;
        
        // Limit pitch to avoid flipping
        cameraPitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, cameraPitch));
        
        updateFirstPersonCamera();
    }
}

// Update first-person camera rotation
function updateFirstPersonCamera() {
    if (cameraMode === 'firstperson' && userLocation) {
        const latRad = userLocation.lat * Math.PI / 180;
        const lngRad = userLocation.lng * Math.PI / 180;
        
        // Calculate position on Earth surface
        const x = earthRadius * Math.cos(latRad) * Math.cos(lngRad);
        const y = earthRadius * Math.cos(latRad) * Math.sin(lngRad);
        const z = earthRadius * Math.sin(latRad);
        const normal = new THREE.Vector3(x, y, z).normalize();
        
        // Set camera position (slightly above Earth surface)
        camera.position.copy(normal.multiplyScalar(earthRadius + 0.002));
        
        // Calculate local coordinate system at GPS location
        const up = normal.clone(); // Up is away from Earth center
        const north = new THREE.Vector3(0, 0, 1); // World north
        let east = new THREE.Vector3().crossVectors(up, north).normalize();
        if (east.length() < 0.1) {
            // If at pole, use different reference
            east = new THREE.Vector3(1, 0, 0);
        }
        const localNorth = new THREE.Vector3().crossVectors(east, up).normalize();
        
        // Calculate forward direction based on yaw and pitch
        // Start pointing up (away from Earth), then rotate
        let forward = up.clone();
        
        // Apply yaw rotation (around up axis)
        const yawAxis = up.clone();
        const yawQuat = new THREE.Quaternion().setFromAxisAngle(yawAxis, cameraYaw);
        forward.applyQuaternion(yawQuat);
        
        // Apply pitch rotation (around east axis)
        const pitchAxis = east.clone();
        const pitchQuat = new THREE.Quaternion().setFromAxisAngle(pitchAxis, cameraPitch);
        forward.applyQuaternion(pitchQuat);
        
        // Look in the calculated direction
        camera.lookAt(camera.position.clone().add(forward));
    }
}

// Mouse move handler
function onMouseMove(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    
    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(satellites.map(s => s.mesh));
    
    if (intersects.length > 0) {
        const sat = satellites.find(s => s.mesh === intersects[0].object);
        if (sat) {
            showTooltip(event.clientX, event.clientY, sat);
            hoveredSatellite = sat;
            // Highlight satellite by scaling
            sat.mesh.scale.set(1.5, 1.5, 1.5);
        }
    } else {
        hideTooltip();
        if (hoveredSatellite) {
            hoveredSatellite.mesh.scale.set(1, 1, 1);
        }
        hoveredSatellite = null;
    }
}

// Mouse click handler
function onMouseClick(event) {
    if (hoveredSatellite) {
        const pos = hoveredSatellite.mesh.position;
        camera.position.set(pos.x + 10, pos.y + 10, pos.z + 10);
        controls.target.copy(pos);
        controls.update();
    }
}

// Show tooltip
function showTooltip(x, y, satellite) {
    const tooltip = document.getElementById('satellite-tooltip');
    document.getElementById('tooltip-name').textContent = satellite.name;
    document.getElementById('tooltip-info').textContent = `Type: ${satellite.type.toUpperCase()}`;
    document.getElementById('tooltip-altitude').textContent = `Altitude: ${satellite.altitude.toFixed(0)} km`;
    
    tooltip.style.display = 'block';
    tooltip.style.left = (x + 10) + 'px';
    tooltip.style.top = (y + 10) + 'px';
}

// Hide tooltip
function hideTooltip() {
    document.getElementById('satellite-tooltip').style.display = 'none';
}

// Animation loop
function animate() {
    requestAnimationFrame(animate);
    
    // Update controls (needed for OrbitControls to work)
    if (controls) {
        controls.update();
    }
    
    // Update controls (needed for OrbitControls to work) - only in orbit mode
    if (controls && cameraMode === 'orbit') {
        controls.update();
    }
    
    // Update first-person camera if in first-person mode
    if (cameraMode === 'firstperson') {
        updateFirstPersonCamera();
    }
    
    // Rotate Earth slowly (only in orbit mode)
    if (earth && cameraMode === 'orbit') {
        earth.rotation.y += 0.0005;
    }
    
    // Pulse animation removed - no pulsing ring
    
    // Only rotate satellites (don't move their positions - positions update only when data refreshes)
    satellites.forEach(sat => {
        sat.mesh.rotation.y += 0.01; // Just rotate the satellite mesh, don't change position
    });
    
    renderer.render(scene, camera);
}

// Window resize handler
function onWindowResize() {
    const container = document.getElementById('canvas-container');
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
}

// Update status text
function updateStatus(text) {
    const statusEl = document.getElementById('status-text');
    if (statusEl) {
        statusEl.textContent = text;
    }
    const locationEl = document.getElementById('location-text');
    if (locationEl && userLocation) {
        locationEl.textContent = `${userLocation.lat.toFixed(4)}°, ${userLocation.lng.toFixed(4)}°`;
    }
}

// Initialize on load
window.addEventListener('load', init);

