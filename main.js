import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

// --- Setup ---
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// --- Audio Context and Web Audio API Spatialization ---
let audioContext;
let pannerNode;
let audioElement;
let sourceElement;
let audioSourceUrl = null; // Store the generated blob URL

const volumeSlider = document.getElementById('volume');
const enableAudioCheckbox = document.getElementById('enableAudio');
const playSoundButton = document.getElementById('playSound');
let isAudioEnabled = false;
let masterGain;

// --- Error Handling for Pointer Lock ---
function handlePointerLockError(err) {
    // Check if the error is the specific "exited the lock" error
    if (err && err.message && err.message.includes("exited the lock")) {
        console.warn("Pointer lock exited before operation completed:", err.message);
        // Potentially reset UI states if needed, but often just ignoring is fine
    } else if (err instanceof DOMException && err.name === 'NotAllowedError') {
         console.warn("Audio playback failed, likely due to user interaction policy:", err);
         // Inform the user they might need to interact again
         // Optionally update UI to reflect paused state
         if(audioElement && !audioElement.paused) {
            audioElement.pause(); // Ensure consistent state
            // Update button text/state if needed
         }
    }
     else {
        console.error("An unexpected error occurred:", err);
    }
}

function initAudio() {
    if (!audioContext) {
        try {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();

            // --- Web Audio API Setup ---
            const listener = audioContext.listener;
            if(listener && typeof listener.positionX === 'object') {
                listener.positionX.value = camera.position.x;
                listener.positionY.value = camera.position.y;
                listener.positionZ.value = camera.position.z;
            } else if (listener && typeof listener.setPosition === 'function') {
                 listener.setPosition(camera.position.x, camera.position.y, camera.position.z);
            }

            masterGain = audioContext.createGain();
            masterGain.gain.value = parseFloat(volumeSlider.value);
            masterGain.connect(audioContext.destination);

            audioElement = new Audio();
            // audioElement.src set later by createBeepDataURL or if replaced by a file path
            audioElement.crossOrigin = 'anonymous';
            audioElement.loop = true;

            sourceElement = audioContext.createMediaElementSource(audioElement);

            pannerNode = audioContext.createPanner();
            pannerNode.panningModel = 'HRTF';
            pannerNode.distanceModel = 'inverse';
            pannerNode.refDistance = 1;
            pannerNode.maxDistance = 100;
            pannerNode.rolloffFactor = 1;
            pannerNode.coneInnerAngle = 360;
            pannerNode.coneOuterAngle = 0;
            pannerNode.coneOuterGain = 0;

            const sourceInitialPos = new THREE.Vector3(5, 1, -5);
            if (typeof pannerNode.positionX === 'object') {
                pannerNode.positionX.value = sourceInitialPos.x;
                pannerNode.positionY.value = sourceInitialPos.y;
                pannerNode.positionZ.value = sourceInitialPos.z;
            } else if (typeof pannerNode.setPosition === 'function') {
                pannerNode.setPosition(sourceInitialPos.x, sourceInitialPos.y, sourceInitialPos.z);
            }

            sourceElement.connect(pannerNode);
            pannerNode.connect(masterGain);

            console.log("Audio Context Initialized with PannerNode");

            // Generate the beep sound immediately after context is created
            createBeepDataURL(440, 1).then(url => {
                 if (url) {
                    audioSourceUrl = url;
                    audioElement.src = audioSourceUrl;
                    console.log("Generated beep audio and set as Blob URL.");
                    // Re-enable button if it was disabled due to missing src
                    if (isAudioEnabled) playSoundButton.disabled = false;
                 }
            }).catch(e => {
                 console.error("Failed to generate beep URL:", e);
                 // Disable button or show error?
                 playSoundButton.disabled = true;
            });
        } catch (e) {
            console.error("Error initializing Audio Context:", e);
            alert("Error initializing Audio Context. Your browser might not support the Web Audio API.");
            isAudioEnabled = false;
            enableAudioCheckbox.checked = false;
            playSoundButton.disabled = true;
        }
    }
}

function createBeepDataURL(frequency = 440, duration = 0.1) {
    const OfflineAudioContext = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OfflineAudioContext) {
        console.error("OfflineAudioContext not supported. Cannot generate beep.");
        return Promise.reject("OfflineAudioContext not supported"); // Return a rejected promise
    }

    const sampleRate = 44100;
    const offlineCtx = new OfflineAudioContext(1, sampleRate * duration, sampleRate);
    const oscillator = offlineCtx.createOscillator();
    const gainNode = offlineCtx.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, offlineCtx.currentTime);
    gainNode.gain.setValueAtTime(0.5, offlineCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, offlineCtx.currentTime + duration * 0.9);
    gainNode.gain.setValueAtTime(0, offlineCtx.currentTime + duration);

    oscillator.connect(gainNode);
    gainNode.connect(offlineCtx.destination);

    oscillator.start(0);
    oscillator.stop(offlineCtx.currentTime + duration);

    return new Promise((resolve, reject) => {
        offlineCtx.startRendering().then(renderedBuffer => {
            try {
                const wav = audioBufferToWav(renderedBuffer);
                const blob = new Blob([wav], { type: 'audio/wav' });
                const url = URL.createObjectURL(blob);
                resolve(url);
            } catch (e) {
                 console.error("Error converting buffer to WAV:", e);
                 reject(e);
            }
        }).catch(e => {
            console.error("Error rendering audio:", e);
            reject(e);
        });
    });
}

function audioBufferToWav(buffer) {
    let numOfChan = buffer.numberOfChannels,
        btwLength = buffer.length * numOfChan * 2 + 44,
        btwArrBuff = new ArrayBuffer(btwLength),
        btwView = new DataView(btwArrBuff),
        btwChnls = [],
        btwIndex,
        btwSample,
        btwOffset = 0,
        btwPos = 0;
    setUint32(0x46464952);
    setUint32(btwLength - 8);
    setUint32(0x45564157);
    setUint32(0x20746d66);
    setUint32(16);
    setUint16(1);
    setUint16(numOfChan);
    setUint32(buffer.sampleRate);
    setUint32(buffer.sampleRate * 2 * numOfChan);
    setUint16(numOfChan * 2);
    setUint16(16);
    setUint32(0x61746164);
    setUint32(btwLength - btwPos - 4);

    function setUint16(data) {
        btwView.setUint16(btwPos, data, true);
        btwPos += 2;
    }

    function setUint32(data) {
        btwView.setUint32(btwPos, data, true);
        btwPos += 4;
    }

    for (btwIndex = 0; btwIndex < buffer.numberOfChannels; btwIndex++)
        btwChnls.push(buffer.getChannelData(btwIndex));

    while (btwPos < btwLength) {
        for (btwIndex = 0; btwIndex < numOfChan; btwIndex++) {
            btwSample = Math.max(-1, Math.min(1, btwChnls[btwIndex][btwOffset]));
            btwSample = (0.5 + btwSample < 0 ? btwSample * 32768 : btwSample * 32767) | 0;
            btwView.setInt16(btwPos, btwSample, true);
            btwPos += 2;
        }
        btwOffset++;
    }

    return btwArrBuff;
}

// --- Scene Content ---
const floorGeometry = new THREE.PlaneGeometry(50, 50);
const floorMaterial = new THREE.MeshStandardMaterial({ color: 0x808080, side: THREE.DoubleSide });
const floor = new THREE.Mesh(floorGeometry, floorMaterial);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const sourceGeometry = new THREE.SphereGeometry(0.5, 32, 32);
const sourceMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000 });
const soundSourceMesh = new THREE.Mesh(sourceGeometry, sourceMaterial);
soundSourceMesh.position.set(5, 1, -5);
scene.add(soundSourceMesh);

const wallGeometry = new THREE.BoxGeometry(1, 5, 10);
const wallMaterial = new THREE.MeshStandardMaterial({ color: 0xcccccc });
const wall1 = new THREE.Mesh(wallGeometry, wallMaterial);
wall1.position.set(0, 2.5, -10);
scene.add(wall1);

const wall2 = new THREE.Mesh(wallGeometry, wallMaterial);
wall2.position.set(10, 2.5, 0);
wall2.rotation.y = Math.PI / 2;
scene.add(wall2);

const ambientLight = new THREE.AmbientLight(0x404040);
scene.add(ambientLight);
const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
directionalLight.position.set(5, 10, 7.5);
scene.add(directionalLight);

// --- Controls ---
const controls = new PointerLockControls(camera, document.body);
scene.add(controls.getObject());

// Flag to track if pointer lock is active
let isPointerLocked = false;

controls.addEventListener('lock', () => {
    isPointerLocked = true;
    console.log('Pointer locked');
});

controls.addEventListener('unlock', () => {
    isPointerLocked = false;
    console.log('Pointer unlocked');
    // Optional: Pause audio when pointer is unlocked?
    // if (isAudioEnabled && audioElement && !audioElement.paused) {
    //     audioElement.pause();
    // }
});

document.addEventListener('click', () => {
    // Only try to lock if not already locked
    if (!controls.isLocked) {
        controls.lock(); // This can sometimes cause the "exited lock" error if user escapes immediately
    }

    // Resume audio context if needed (often required after initial user gesture)
    if (audioContext && audioContext.state === 'suspended') {
        audioContext.resume()
            .then(() => console.log("AudioContext resumed on click."))
            .catch(handlePointerLockError); // Catch potential errors
    }
     // We might not want to automatically play sound on every click,
     // let the play button handle that. But if we DO want click-to-play:
    // else if (isAudioEnabled && audioElement && audioElement.paused && controls.isLocked) {
    //    playSound(); // Attempt to play if enabled, paused, and locked
    // }
});

const moveForward = new THREE.Vector3();
const moveRight = new THREE.Vector3();
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();
let moveF = false, moveB = false, moveL = false, moveR = false;

const onKeyDown = function (event) {
    // Only process movement keys if pointer is locked
    if (!isPointerLocked) return;

    switch (event.code) {
        case 'KeyW': case 'ArrowUp': moveF = true; break;
        case 'KeyS': case 'ArrowDown': moveB = true; break;
        case 'KeyA': case 'ArrowLeft': moveL = true; break;
        case 'KeyD': case 'ArrowRight': moveR = true; break;
    }
};

const onKeyUp = function (event) {
    // Always process key up to avoid getting stuck moving
    switch (event.code) {
       case 'KeyW': case 'ArrowUp': moveF = false; break;
       case 'KeyS': case 'ArrowDown': moveB = false; break;
       case 'KeyA': case 'ArrowLeft': moveL = false; break;
       case 'KeyD': case 'ArrowRight': moveR = false; break;
    }
};

document.addEventListener('keydown', onKeyDown);
document.addEventListener('keyup', onKeyUp);

// --- UI Event Listeners ---
volumeSlider.addEventListener('input', (event) => {
    if (masterGain) {
        // Use setTargetAtTime for smoother volume changes
        masterGain.gain.setTargetAtTime(parseFloat(event.target.value), audioContext.currentTime, 0.01);
    }
});

enableAudioCheckbox.addEventListener('change', (event) => {
    isAudioEnabled = event.target.checked;
    if (isAudioEnabled) {
        initAudio(); // Initialize if not already done
        if (audioContext && audioContext.state === 'suspended') {
             audioContext.resume()
                .then(() => console.log("AudioContext resumed by enabling checkbox."))
                .catch(handlePointerLockError);
        }
        playSoundButton.disabled = !audioSourceUrl; // Enable play only if URL is ready
    } else {
        if (audioElement && !audioElement.paused) {
            audioElement.pause();
             console.log("Audio paused via checkbox.");
        }
         playSoundButton.disabled = true; // Disable play button when audio is off
    }

});

playSoundButton.addEventListener('click', playSound);
playSoundButton.disabled = true; // Initially disabled until audio is enabled AND generated

function playSound() {
    if (!isAudioEnabled || !audioContext || !audioElement || !sourceElement || !pannerNode || !audioSourceUrl) {
        console.warn("Cannot play sound: Audio not ready, not enabled, or source URL not generated yet.");
        if (isAudioEnabled && !audioSourceUrl) {
             console.log("Attempting to initialize audio again (beep generation might have failed/delayed).");
             initAudio(); // Try init again, might trigger beep generation if it failed
        }
        return;
    }

    // Resume context if suspended (important!)
    if (audioContext.state === 'suspended') {
        audioContext.resume().then(() => {
            console.log("AudioContext resumed by play button.");
            togglePlayback(); // Proceed to play/pause after resume
        }).catch(handlePointerLockError); // Catch errors during resume
    } else {
        togglePlayback(); // Context is running, just toggle play/pause
    }
}

function togglePlayback() {
     if (!audioElement) return; // Safety check

    try {
        if (audioElement.paused) {
            // Check if src is set correctly
            if (!audioElement.src || audioElement.src !== audioSourceUrl) {
                 console.warn("Audio source URL missing or changed, attempting to set again.");
                 audioElement.src = audioSourceUrl;
                 // It might take a moment to load the blob URL, so playing immediately might fail
                 // A better approach might involve waiting for 'canplaythrough' event
            }

            const playPromise = audioElement.play();
            if (playPromise !== undefined) {
                playPromise.then(_ => {
                    console.log("Audio playback started.");
                     // Update UI if needed (e.g., change button text to "Pause")
                })
                .catch(error => {
                     // Handle playback errors (like NotAllowedError)
                     handlePointerLockError(error);
                     console.error("Error playing audio:", error);
                      // Update UI if needed (e.g., ensure button says "Play")
                });
            }
        } else {
            audioElement.pause();
             console.log("Audio playback paused.");
             // Update UI if needed (e.g., change button text to "Play")
        }
    } catch (err) {
         console.error("Error in togglePlayback:", err);
         handlePointerLockError(err); // Use central error handler
    }
}

// --- Animation Loop ---
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    const delta = clock.getDelta();

    // Only update movement if pointer is locked
    if (isPointerLocked) {
        velocity.x -= velocity.x * 10.0 * delta;
        velocity.z -= velocity.z * 10.0 * delta;

        direction.z = Number(moveF) - Number(moveB);
        direction.x = Number(moveL) - Number(moveR); // Corrected: moveL is negative X, moveR is positive X
        direction.normalize();

        // Apply movement based on camera direction
        moveRight.copy(controls.getObject().getWorldDirection(new THREE.Vector3())).cross(controls.getObject().up).normalize();
        moveForward.copy(controls.getObject().getWorldDirection(new THREE.Vector3())).normalize();

        if (moveF || moveB) velocity.addScaledVector(moveForward, (Number(moveF) - Number(moveB)) * 40.0 * delta);
        if (moveL || moveR) velocity.addScaledVector(moveRight, (Number(moveR) - Number(moveL)) * 40.0 * delta); // Corrected direction for A/D

        controls.moveRight(-velocity.x * delta); // Strafing
        controls.moveForward(-velocity.z * delta); // Forward/Backward - Note: PointerLockControls uses camera space movement

        // Direct position manipulation based on calculated velocity in world space:
        // controls.getObject().position.addScaledVector(velocity, delta); // Alternative if moveForward/moveRight have issues
    } else {
        // Optionally stop movement completely when pointer is unlocked
        velocity.set(0, 0, 0);
    }

    // --- Audio Listener and Panner Update ---
    if (isAudioEnabled && audioContext && pannerNode && audioContext.state === 'running') {
        const listener = audioContext.listener;
        const listenerPosition = controls.getObject().position;
        // Get camera's world direction and up vectors
        const cameraDirection = camera.getWorldDirection(new THREE.Vector3());
        const cameraUp = camera.up; // Camera's local up is usually sufficient unless rolling

        const currentTime = audioContext.currentTime;

        // Update Listener Position and Orientation using setValueAtTime for smooth transitions
        if (listener && typeof listener.positionX === 'object') { // Standard API
            listener.positionX.setTargetAtTime(listenerPosition.x, currentTime, 0.01);
            listener.positionY.setTargetAtTime(listenerPosition.y, currentTime, 0.01);
            listener.positionZ.setTargetAtTime(listenerPosition.z, currentTime, 0.01);
            listener.forwardX.setTargetAtTime(cameraDirection.x, currentTime, 0.01);
            listener.forwardY.setTargetAtTime(cameraDirection.y, currentTime, 0.01);
            listener.forwardZ.setTargetAtTime(cameraDirection.z, currentTime, 0.01);
            listener.upX.setTargetAtTime(cameraUp.x, currentTime, 0.01);
            listener.upY.setTargetAtTime(cameraUp.y, currentTime, 0.01);
            listener.upZ.setTargetAtTime(cameraUp.z, currentTime, 0.01);
        } else if (listener && typeof listener.setOrientation === 'function') { // Older API fallback (less common now)
             // Direct setting might be less smooth but necessary for older browsers
            listener.setPosition(listenerPosition.x, listenerPosition.y, listenerPosition.z);
            listener.setOrientation(
                cameraDirection.x, cameraDirection.y, cameraDirection.z,
                cameraUp.x, cameraUp.y, cameraUp.z
            );
        }

        // Update PannerNode Position
        const sourcePosition = soundSourceMesh.position;
         if (typeof pannerNode.positionX === 'object') { // Standard API
            pannerNode.positionX.setTargetAtTime(sourcePosition.x, currentTime, 0.01);
            pannerNode.positionY.setTargetAtTime(sourcePosition.y, currentTime, 0.01);
            pannerNode.positionZ.setTargetAtTime(sourcePosition.z, currentTime, 0.01);
        } else if (typeof pannerNode.setPosition === 'function') { // Older API fallback
            pannerNode.setPosition(sourcePosition.x, sourcePosition.y, sourcePosition.z);
        }
    }

    renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}, false);

// Start animation loop
animate();

// Initial setup checks
if (!isAudioEnabled) {
    playSoundButton.disabled = true;
}