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

const volumeSlider = document.getElementById('volume');
const enableAudioCheckbox = document.getElementById('enableAudio');
const playSoundButton = document.getElementById('playSound');
let isAudioEnabled = false;
let masterGain;

function initAudio() {
    if (!audioContext) {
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
        audioElement.src = createBeepDataURL(440, 1); 
        if (!audioElement.src) {
            console.warn("Beep generation failed, trying placeholder path.");
        }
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
    }
}

function createBeepDataURL(frequency = 440, duration = 0.1) {
    const OfflineAudioContext = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OfflineAudioContext) {
        console.error("OfflineAudioContext not supported. Cannot generate beep.");
        return null;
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
            const wav = audioBufferToWav(renderedBuffer);
            const blob = new Blob([wav], { type: 'audio/wav' });
            const url = URL.createObjectURL(blob);
            resolve(url); 
        }).catch(e => {
            console.error("Error rendering audio:", e);
            reject(e);
        });
    }).then(url => {
        audioElement.src = url; 
        console.log("Generated beep audio and set as Blob URL.");
    }).catch(() => {
         console.error("Failed to generate or set beep URL.");
    });

    return null;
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

document.addEventListener('click', () => {
    controls.lock();
    if (audioContext && audioContext.state === 'suspended') {
        audioContext.resume();
    }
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
        initAudio(); 
        if (audioContext.state === 'suspended') {
            audioContext.resume();
        }
    } else {
        if (audioElement && !audioElement.paused) {
            audioElement.pause();
        }
    }
    playSoundButton.disabled = !isAudioEnabled;
});

playSoundButton.addEventListener('click', playSound);
playSoundButton.disabled = !isAudioEnabled; 

function playSound() {
    if (!isAudioEnabled || !audioContext || !audioElement || !sourceElement || !pannerNode || !audioElement.src) {
        console.log("Audio not ready or enabled (source potentially still loading/generating).");
        if (isAudioEnabled && !audioElement.src) {
            console.log("Attempting to initialize audio again in case generation finished.");
            initAudio(); 
        }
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
             audioElement.pause(); 
        }
    }
}

// --- Animation Loop ---
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    const delta = clock.getDelta();

    velocity.x -= velocity.x * 10.0 * delta;
    velocity.z -= velocity.z * 10.0 * delta;

    direction.z = Number(moveF) - Number(moveB);
    direction.x = Number(moveL) - Number(moveR);
    direction.normalize(); 

    if (moveF || moveB) velocity.z -= direction.z * 40.0 * delta;
    if (moveL || moveR) velocity.x -= direction.x * 40.0 * delta;

    controls.moveRight(-velocity.x * delta);
    controls.moveForward(-velocity.z * delta);

    if (isAudioEnabled && audioContext && pannerNode) { 
        const listener = audioContext.listener;
        const listenerPosition = controls.getObject().position;
        const cameraDirection = camera.getWorldDirection(new THREE.Vector3());
        const cameraUp = camera.up;

        if (listener && typeof listener.positionX === 'object') { 
            listener.positionX.setValueAtTime(listenerPosition.x, audioContext.currentTime);
            listener.positionY.setValueAtTime(listenerPosition.y, audioContext.currentTime);
            listener.positionZ.setValueAtTime(listenerPosition.z, audioContext.currentTime);
            listener.forwardX.setValueAtTime(cameraDirection.x, audioContext.currentTime);
            listener.forwardY.setValueAtTime(cameraDirection.y, audioContext.currentTime);
            listener.forwardZ.setValueAtTime(cameraDirection.z, audioContext.currentTime);
            listener.upX.setValueAtTime(cameraUp.x, audioContext.currentTime);
            listener.upY.setValueAtTime(cameraUp.y, audioContext.currentTime);
            listener.upZ.setValueAtTime(cameraUp.z, audioContext.currentTime);
        } else if (listener && typeof listener.setOrientation === 'function') { 
            listener.setOrientation(
                cameraDirection.x, cameraDirection.y, cameraDirection.z,
                cameraUp.x, cameraUp.y, cameraUp.z
            );
            listener.setPosition(listenerPosition.x, listenerPosition.y, listenerPosition.z);
        }

        const sourcePosition = soundSourceMesh.position;
        if (typeof pannerNode.positionX === 'object') { 
            pannerNode.positionX.setValueAtTime(sourcePosition.x, audioContext.currentTime);
            pannerNode.positionY.setValueAtTime(sourcePosition.y, audioContext.currentTime);
            pannerNode.positionZ.setValueAtTime(sourcePosition.z, audioContext.currentTime);
        } else if (typeof pannerNode.setPosition === 'function') { 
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

animate();