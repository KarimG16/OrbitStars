// Simple OrbitControls implementation for Three.js
(function() {
    THREE.OrbitControls = function(camera, domElement) {
        this.camera = camera;
        this.domElement = domElement || document;
        this.enableDamping = true;
        this.dampingFactor = 0.05;
        this.minDistance = 10;
        this.maxDistance = 500;
        this.enablePan = false;
        this.target = new THREE.Vector3();
        
        let isMouseDown = false;
        let mouseX = 0, mouseY = 0;
        let spherical = new THREE.Spherical();
        let lastDistance = 50;
        
        // Initialize spherical coordinates
        const updateSpherical = () => {
            const offset = new THREE.Vector3().subVectors(this.camera.position, this.target);
            spherical.setFromVector3(offset);
            lastDistance = spherical.radius;
        };
        updateSpherical();
        
        this.update = function() {
            if (this.enableDamping) {
                spherical.theta *= (1 - this.dampingFactor);
                spherical.phi *= (1 - this.dampingFactor);
            }
            
            // Clamp phi to prevent flipping
            spherical.phi = Math.max(0.1, Math.min(Math.PI - 0.1, spherical.phi));
            
            const offset = new THREE.Vector3();
            offset.setFromSpherical(spherical);
            offset.multiplyScalar(spherical.radius);
            offset.add(this.target);
            this.camera.position.copy(offset);
            this.camera.lookAt(this.target);
        };
        
        const onMouseDown = (e) => {
            isMouseDown = true;
            mouseX = e.clientX;
            mouseY = e.clientY;
        };
        
        const onMouseMove = (e) => {
            if (!isMouseDown) return;
            const deltaX = e.clientX - mouseX;
            const deltaY = e.clientY - mouseY;
            spherical.theta -= deltaX * 0.01;
            spherical.phi += deltaY * 0.01;
            mouseX = e.clientX;
            mouseY = e.clientY;
        };
        
        const onMouseUp = () => {
            isMouseDown = false;
        };
        
        const onWheel = (e) => {
            e.preventDefault();
            const delta = e.deltaY * 0.01;
            spherical.radius += delta;
            spherical.radius = Math.max(this.minDistance, Math.min(this.maxDistance, spherical.radius));
        };
        
        this.domElement.addEventListener('mousedown', onMouseDown);
        this.domElement.addEventListener('mousemove', onMouseMove);
        this.domElement.addEventListener('mouseup', onMouseUp);
        this.domElement.addEventListener('wheel', onWheel);
        
        // Touch support
        let touchStart = null;
        this.domElement.addEventListener('touchstart', (e) => {
            if (e.touches.length === 1) {
                touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
            }
        });
        
        this.domElement.addEventListener('touchmove', (e) => {
            if (touchStart && e.touches.length === 1) {
                const deltaX = e.touches[0].clientX - touchStart.x;
                const deltaY = e.touches[0].clientY - touchStart.y;
                spherical.theta -= deltaX * 0.01;
                spherical.phi += deltaY * 0.01;
                touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
            }
        });
        
        this.domElement.addEventListener('touchend', () => {
            touchStart = null;
        });
    };
})();





