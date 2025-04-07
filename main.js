import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

// --- Setup ---
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// --- Audio Context and Spatial Audio ---
let audioContext;
let audioElement; // To play the actual audio
let sourceElement; // Connects audioElement to Web Audio graph
let pannerNode; // Standard Web Audio API for 3D positioning

const volumeSlider = document.getElementById('volume');
const enableAudioCheckbox = document.getElementById('enableAudio');
const playSoundButton = document.getElementById('playSound');
let isAudioEnabled = false;
let masterGain;

function initAudio() {
    if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();

        // Create a master gain node for overall volume control
        masterGain = audioContext.createGain();
        masterGain.gain.value = parseFloat(volumeSlider.value); // Set initial volume
        masterGain.connect(audioContext.destination); // Connect gain to speakers

        // Create an audio element (hidden) to load and play the sound
        audioElement = new Audio();
        audioElement.src = 'https://interactive-examples.mdn.mozilla.net/media/cc0-audio/t-rex-roar.wav'; // Example sound
        if (!audioElement.src) {
             console.warn("Audio source path is not set in main.js. No sound will play.");
             playSoundButton.disabled = true;
             if(document.getElementById('instructions')) {
                document.getElementById('instructions').innerHTML += '<br>Note: Audio file path not set in code.';
             }
        }

        audioElement.crossOrigin = 'anonymous';
        audioElement.loop = true;

        // Create a MediaElementAudioSourceNode
        sourceElement = audioContext.createMediaElementSource(audioElement);

        // Create a PannerNode for spatialization
        pannerNode = audioContext.createPanner();
        pannerNode.panningModel = 'HRTF'; // Head-related transfer function for 3D effect
        pannerNode.distanceModel = 'inverse'; // How volume decreases with distance
        pannerNode.refDistance = 1;
        pannerNode.maxDistance = 100;
        pannerNode.rolloffFactor = 1;
        pannerNode.coneInnerAngle = 360; // Sound radiates equally in all directions
        pannerNode.coneOuterAngle = 0;
        pannerNode.coneOuterGain = 0;

        // Connect the audio graph: source -> panner -> gain -> destination
        sourceElement.connect(pannerNode);
        pannerNode.connect(masterGain);

        console.log("Audio Context Initialized with PannerNode");
    }
}

// --- Scene Content ---
// Floor
const floorGeometry = new THREE.PlaneGeometry(50, 50);
const floorMaterial = new THREE.MeshStandardMaterial({ color: 0x808080, side: THREE.DoubleSide });
const floor = new THREE.Mesh(floorGeometry, floorMaterial);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// Sound Source Visual Representation
const sourceGeometry = new THREE.SphereGeometry(0.5, 32, 32);
const sourceMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000 });
const soundSourceMesh = new THREE.Mesh(sourceGeometry, sourceMaterial);
soundSourceMesh.position.set(5, 1.5, -5); // Position the sound source
scene.add(soundSourceMesh);

// Set initial panner position
if (pannerNode) { // Might not exist yet if initAudio wasn't called
    const initialSourcePos = soundSourceMesh.position;
    pannerNode.positionX.setValueAtTime(initialSourcePos.x, audioContext.currentTime);
    pannerNode.positionY.setValueAtTime(initialSourcePos.y, audioContext.currentTime);
    pannerNode.positionZ.setValueAtTime(initialSourcePos.z, audioContext.currentTime);
}

// Some walls/obstacles for visual reference (no audio effect with basic PannerNode)
const wallGeometry = new THREE.BoxGeometry(1, 5, 10);
const wallMaterial = new THREE.MeshStandardMaterial({ color: 0xcccccc });
const wall1 = new THREE.Mesh(wallGeometry, wallMaterial);
wall1.position.set(0, 2.5, -10);
scene.add(wall1);

const wall2 = new THREE.Mesh(wallGeometry, wallMaterial);
wall2.position.set(10, 2.5, 0);
wall2.rotation.y = Math.PI / 2;
scene.add(wall2);

// Lights
const ambientLight = new THREE.AmbientLight(0x404040); // soft white light
scene.add(ambientLight);
const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
directionalLight.position.set(5, 10, 7.5);
scene.add(directionalLight);

// --- Controls ---
const controls = new PointerLockControls(camera, document.body);
scene.add(controls.getObject()); // Add camera to scene via controls

document.addEventListener('click', () => {
    if (!controls.isLocked) {
        controls.lock();
    }
    // Attempt to resume audio context on user interaction
    if (audioContext && audioContext.state === 'suspended') {
        audioContext.resume().then(() => {
            console.log("AudioContext resumed on click.");
            // Optional: Auto-play if enabled and was paused? Decide based on desired UX.
            // if (isAudioEnabled && audioElement && audioElement.paused && playSoundButton.textContent === 'Pause Sound') { // Check button state?
            //     audioElement.play().catch(e => console.error("Error playing audio post-resume:", e));
            // }
        });
    }
    // If audio is enabled but hasn't started playing yet after init, start it.
    // else if (isAudioEnabled && audioElement && audioElement.paused && !audioElement.ended && audioElement.readyState >= 3) {
        // This might auto-play on first click if not careful. Let button handle play.
    // }
});

// Handle pointer lock/unlock changes
controls.addEventListener('lock', () => {
    document.getElementById('instructions').style.display = 'none';
    // Resume audio context if it was suspended when locking controls
    if (audioContext && audioContext.state === 'suspended') {
        audioContext.resume();
    }
});

controls.addEventListener('unlock', () => {
    document.getElementById('instructions').style.display = 'block';
});

// Movement controls
const moveForward = new THREE.Vector3();
const moveRight = new THREE.Vector3();
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();
let moveF = false, moveB = false, moveL = false, moveR = false;

const onKeyDown = function (event) {
    switch (event.code) {
        case 'KeyW': moveF = true; break;
        case 'KeyS': moveB = true; break;
        case 'KeyA': moveL = true; break;
        case 'KeyD': moveR = true; break;
    }
};

const onKeyUp = function (event) {
    switch (event.code) {
        case 'KeyW': moveF = false; break;
        case 'KeyS': moveB = false; break;
        case 'KeyA': moveL = false; break;
        case 'KeyD': moveR = false; break;
    }
};

document.addEventListener('keydown', onKeyDown);
document.addEventListener('keyup', onKeyUp);

// --- UI Event Listeners ---
volumeSlider.addEventListener('input', (event) => {
    if (masterGain) {
        // Use exponential ramp for smoother volume change
        masterGain.gain.setTargetAtTime(parseFloat(event.target.value), audioContext.currentTime, 0.01);
    }
});

enableAudioCheckbox.addEventListener('change', (event) => {
    isAudioEnabled = event.target.checked;
    if (isAudioEnabled) {
        initAudio(); // Initialize audio context on first enable
        if (audioContext.state === 'suspended') {
            audioContext.resume(); // Try resuming immediately
        }
    } else {
        // Stop sound if disabling audio
        if (audioElement && !audioElement.paused) {
            audioElement.pause();
            audioElement.currentTime = 0; // Reset audio position
             playSoundButton.textContent = 'Play Sound'; // Reset button text
        }
        // Optional: Suspend context to save resources when inactive for a while
        // if (audioContext && audioContext.state === 'running') {
        //     audioContext.suspend();
        // }
    }
    playSoundButton.disabled = !isAudioEnabled || !audioElement || !audioElement.src; // Disable if no audio source set
});

playSoundButton.addEventListener('click', toggleSound);
playSoundButton.disabled = !isAudioEnabled || !audioElement || !audioElement.src; // Initially disable if audio isn't enabled or no src

function toggleSound() {
    if (!isAudioEnabled || !audioContext || !audioElement || !sourceElement || !audioElement.src) {
        console.log("Audio not ready, enabled, or source not set.");
        return;
    }
    // Ensure context is running
    if (audioContext.state === 'suspended') {
        audioContext.resume().then(() => {
            console.log("AudioContext resumed on play button.");
            playOrPauseAudio();
        });
    } else {
        playOrPauseAudio();
    }
}

function playOrPauseAudio() {
    if (audioElement.paused) {
        audioElement.play()
            .then(() => {
                playSoundButton.textContent = 'Pause Sound';
            })
            .catch(e => console.error("Error playing audio:", e));
    } else {
        audioElement.pause();
        playSoundButton.textContent = 'Play Sound';
    }
}

// --- Animation Loop ---
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    const delta = clock.getDelta();

    // Movement logic (only if pointer is locked)
    if (controls.isLocked === true) {
        velocity.x -= velocity.x * 10.0 * delta;
        velocity.z -= velocity.z * 10.0 * delta;

        direction.z = Number(moveF) - Number(moveB);
        direction.x = Number(moveL) - Number(moveR);
        direction.normalize(); // this ensures consistent movements in all directions

        if (moveF || moveB) velocity.z -= direction.z * 40.0 * delta;
        if (moveL || moveR) velocity.x -= direction.x * 40.0 * delta;

        controls.moveRight(-velocity.x * delta);
        controls.moveForward(-velocity.z * delta);

        // --- Update Audio Listener and Source Position ---
        if (isAudioEnabled && audioContext && pannerNode) { // Check if audio is initialized and enabled
            const listener = audioContext.listener;
            const sourcePosition = soundSourceMesh.position;
            const cameraPosition = controls.getObject().position;
            const cameraDirection = camera.getWorldDirection(new THREE.Vector3());
            const cameraUp = camera.up;

            // Update Listener Position (Camera Position)
            // Check for modern setPositionValue/setOrientationValue methods
            if (listener.positionX) {
                 listener.positionX.setValueAtTime(cameraPosition.x, audioContext.currentTime);
                 listener.positionY.setValueAtTime(cameraPosition.y, audioContext.currentTime);
                 listener.positionZ.setValueAtTime(cameraPosition.z, audioContext.currentTime);
                 listener.forwardX.setValueAtTime(cameraDirection.x, audioContext.currentTime);
                 listener.forwardY.setValueAtTime(cameraDirection.y, audioContext.currentTime);
                 listener.forwardZ.setValueAtTime(cameraDirection.z, audioContext.currentTime);
                 listener.upX.setValueAtTime(cameraUp.x, audioContext.currentTime);
                 listener.upY.setValueAtTime(cameraUp.y, audioContext.currentTime);
                 listener.upZ.setValueAtTime(cameraUp.z, audioContext.currentTime);
            } else { // Fallback for older implementations (though less common now)
                listener.setPosition(cameraPosition.x, cameraPosition.y, cameraPosition.z);
                listener.setOrientation(cameraDirection.x, cameraDirection.y, cameraDirection.z, cameraUp.x, cameraUp.y, cameraUp.z);
            }

            // Update Sound Source Position (Mesh Position) using PannerNode
            if (pannerNode.positionX) {
                pannerNode.positionX.setValueAtTime(sourcePosition.x, audioContext.currentTime);
                pannerNode.positionY.setValueAtTime(sourcePosition.y, audioContext.currentTime);
                pannerNode.positionZ.setValueAtTime(sourcePosition.z, audioContext.currentTime);
            } else { // Fallback for older PannerNode implementations
                 pannerNode.setPosition(sourcePosition.x, sourcePosition.y, sourcePosition.z);
            }
        }
    } // end if controls.isLocked

    renderer.render(scene, camera);
}

// Handle window resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}, false);

// Start animation loop
animate();