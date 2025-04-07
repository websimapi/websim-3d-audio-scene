import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { ResonanceAudio } from 'resonance-audio'; // Placeholder - will need actual library

// --- Setup ---
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// --- Audio Context and Resonance Audio ---
let audioContext;
let resonanceScene; // Placeholder for ResonanceAudio scene
let soundSource; // Placeholder for audio source
let audioElement; // To play the actual audio
let sourceElement; // Connects audioElement to Resonance

const volumeSlider = document.getElementById('volume');
const enableAudioCheckbox = document.getElementById('enableAudio');
const playSoundButton = document.getElementById('playSound');
let isAudioEnabled = false;
let masterGain;

function initAudio() {
    if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();

        // --- Resonance Audio Setup (Conceptual) ---
        // This part needs the actual Resonance Audio library integration.
        // The following is a simplified representation.
        // resonanceScene = new ResonanceAudio(audioContext); // Assuming library is imported

        // Set listener orientation (matches camera)
        // resonanceScene.setListenerOrientation(
        //     camera.getWorldDirection(new THREE.Vector3()).x,
        //     camera.getWorldDirection(new THREE.Vector3()).y,
        //     camera.getWorldDirection(new THREE.Vector3()).z,
        //     camera.up.x,
        //     camera.up.y,
        //     camera.up.z
        // );

        // Create a master gain node for overall volume control
        masterGain = audioContext.createGain();
        masterGain.gain.value = parseFloat(volumeSlider.value); // Set initial volume
        // resonanceScene.output.connect(masterGain); // Connect Resonance output to gain
        masterGain.connect(audioContext.destination); // Connect gain to speakers

        // Create an audio element (hidden) to load and play the sound
        audioElement = new Audio(); // Using a simple beep for now
        audioElement.src = createBeepDataURL(); // Generate a beep sound
        audioElement.crossOrigin = 'anonymous';
        audioElement.loop = true;

        // Create a MediaElementAudioSourceNode
        sourceElement = audioContext.createMediaElementSource(audioElement);

        // Create a Resonance source
        // soundSource = resonanceScene.createSource();
        // sourceElement.connect(soundSource.input); // Connect audio element to Resonance source

        // Fallback connection if Resonance isn't working
        sourceElement.connect(masterGain);


        console.log("Audio Context Initialized");
    }
}

// Function to generate a simple beep sound data URL
function createBeepDataURL(frequency = 440, duration = 0.1) {
    if (!window.AudioContext && !window.webkitAudioContext) {
        console.error("Web Audio API not supported.");
        return null; // Or provide a fallback URL
    }
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, audioCtx.currentTime); // value in hertz
    gainNode.gain.setValueAtTime(0.5, audioCtx.currentTime); // Start volume
    gainNode.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration); // Fade out

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination); // Directly connect for generation

    // Start and stop the oscillator to generate the sound data
    oscillator.start();
    oscillator.stop(audioCtx.currentTime + duration);


    // --- This part is tricky: we can't directly capture the output as a data URL easily.
    // --- The standard way would be to load a file.
    // --- As a *placeholder*, we return null and rely on potentially loading a real file later.
    // --- For a *real demo*, you'd load an actual audio file (.wav, .mp3, etc.).
    // --- For now, we'll log a message and use a fallback conceptual sound.
    console.warn("Cannot generate Data URL directly. Using conceptual sound.");
    // A proper implementation would use OfflineAudioContext to render the beep
    // and then encode it (e.g., as WAV) into a Data URL, which is complex.
    // Example placeholder (replace with actual audio file loading):
    // return 'path/to/your/sound.wav';
    return null; // Indicate failure to generate URL, requires loading a file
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
soundSourceMesh.position.set(5, 1, -5); // Initial position of the sound source
scene.add(soundSourceMesh);

// Some walls/obstacles for audio reflection/occlusion (conceptual)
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
    controls.lock();
    // Attempt to resume audio context on user interaction
    if (audioContext && audioContext.state === 'suspended') {
        audioContext.resume();
    }
    // Start playing sound if audio is enabled and initialized
    if (isAudioEnabled && audioElement && audioElement.paused) {
       playSound();
    }
});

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
        masterGain.gain.value = parseFloat(event.target.value);
    }
});

enableAudioCheckbox.addEventListener('change', (event) => {
    isAudioEnabled = event.target.checked;
    if (isAudioEnabled) {
        initAudio(); // Initialize audio context on first enable
        if (audioContext.state === 'suspended') {
            audioContext.resume();
        }
        // Optionally auto-play sound on enable, or wait for button
        // playSound();
    } else {
        if (audioElement && !audioElement.paused) {
            audioElement.pause();
        }
        // Optional: Suspend context to save resources
        // if (audioContext && audioContext.state === 'running') {
        //     audioContext.suspend();
        // }
    }
    playSoundButton.disabled = !isAudioEnabled;
});

playSoundButton.addEventListener('click', playSound);
playSoundButton.disabled = !isAudioEnabled; // Initially disable if audio isn't enabled

function playSound() {
    if (!isAudioEnabled || !audioContext || !audioElement || !sourceElement) {
        console.log("Audio not ready or enabled.");
        return;
    }
    if (audioContext.state === 'suspended') {
        audioContext.resume().then(() => {
            console.log("AudioContext resumed.");
            if (audioElement.paused) {
                 audioElement.play().catch(e => console.error("Error playing audio:", e));
            }
        });
    } else {
        if (audioElement.paused) {
            audioElement.play().catch(e => console.error("Error playing audio:", e));
        } else {
             audioElement.pause(); // Allow toggling play/pause
             // Consider changing button text based on state
        }
    }
}


// --- Animation Loop ---
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    const delta = clock.getDelta();

    // Movement logic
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
    if (isAudioEnabled && resonanceScene && soundSource) { // Check if audio is initialized and enabled
        // Update Listener Position (Camera Position)
        const listenerPosition = controls.getObject().position;
        resonanceScene.setListenerPosition(listenerPosition.x, listenerPosition.y, listenerPosition.z);

        // Update Listener Orientation (Camera Orientation)
        const cameraDirection = camera.getWorldDirection(new THREE.Vector3());
        const cameraUp = camera.up;
        resonanceScene.setListenerOrientation(
            cameraDirection.x, cameraDirection.y, cameraDirection.z,
            cameraUp.x, cameraUp.y, cameraUp.z
        );

        // Update Sound Source Position (Mesh Position)
        const sourcePosition = soundSourceMesh.position;
        soundSource.setPosition(sourcePosition.x, sourcePosition.y, sourcePosition.z);

        // **Raycasting/Occlusion/Reflection (Conceptual)**
        // This is where the "raytraced" audio simulation happens within Resonance Audio.
        // You would typically define room geometry and materials for Resonance Audio
        // to perform these calculations. This requires a more complex setup than shown here.
        // resonanceScene.setRoomProperties(...) // Define room dimensions and wall materials
        // resonanceScene.addSource(...) // Add source with specific properties

    } else if (isAudioEnabled && audioContext) {
        // Fallback: Basic PannerNode for simple spatialization if Resonance isn't loaded/working
        // This is NOT raytraced audio, just basic 3D positioning.
        // (Requires creating and connecting a PannerNode - omitted for brevity,
        // as the focus is on the conceptual Resonance integration).
         const listenerPosition = controls.getObject().position;
         if(audioContext.listener && typeof audioContext.listener.setPosition === 'function') {
            // Standard Web Audio API listener positioning
            audioContext.listener.positionX.setValueAtTime(listenerPosition.x, audioContext.currentTime);
            audioContext.listener.positionY.setValueAtTime(listenerPosition.y, audioContext.currentTime);
            audioContext.listener.positionZ.setValueAtTime(listenerPosition.z, audioContext.currentTime);

            const cameraDirection = camera.getWorldDirection(new THREE.Vector3());
            const cameraUp = camera.up;
            audioContext.listener.forwardX.setValueAtTime(cameraDirection.x, audioContext.currentTime);
            audioContext.listener.forwardY.setValueAtTime(cameraDirection.y, audioContext.currentTime);
            audioContext.listener.forwardZ.setValueAtTime(cameraDirection.z, audioContext.currentTime);
            audioContext.listener.upX.setValueAtTime(cameraUp.x, audioContext.currentTime);
            audioContext.listener.upY.setValueAtTime(cameraUp.y, audioContext.currentTime);
            audioContext.listener.upZ.setValueAtTime(cameraUp.z, audioContext.currentTime);
         }

        // You would also need a PannerNode connected to the sourceElement
        // and update its position based on soundSourceMesh.position.
    }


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

