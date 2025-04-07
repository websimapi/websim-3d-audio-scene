# 3D Spatial Audio Scene Demo (Web Audio API)

This project demonstrates a basic 3D scene using Three.js with spatial audio implemented using the standard **Web Audio API's `PannerNode` and `AudioListener`**.

**Note:** This demo uses the browser's built-in spatialization capabilities. It does **not** use a dedicated raytracing audio library like Resonance Audio (which proved difficult to integrate directly via CDN for web deployment). Therefore, it lacks advanced features like geometry-based occlusion, reflection, and reverb.

## Features

*   **3D Scene:** A simple environment with a floor, walls, and a visual representation of a sound source, rendered using Three.js.
*   **First-Person Controls:** Navigate the scene using WASD keys (or Arrow Keys) and the mouse (Pointer Lock Controls). Movement requires the pointer to be locked.
*   **Spatial Audio Playback (Web Audio API):**
    *   An audio source (a generated sine beep) can be toggled on/off using the "Play Sound" button.
    *   The sound is spatialized using the `PannerNode`, which positions the audio in 3D space relative to the `AudioListener` (which follows the camera).
    *   Panning uses the `HRTF` model for higher quality directional audio (browser permitting).
    *   Distance attenuation is applied, making the sound quieter as you move away from the source.
*   **Volume Control:** A slider adjusts the master volume.
*   **Audio Enable Toggle:** Audio processing can be fully enabled/disabled.

## How it Works

1.  **Three.js Setup:** Creates the visual 3D scene, camera, lighting, and geometry (floor, walls, sound source sphere).
2.  **Pointer Lock Controls:** Allows the user to look around (mouse) and move (WASD/Arrows) within the scene like in a first-person game. The pointer must be locked (by clicking on the scene) to enable movement.
3.  **Web Audio API:**
    *   An `AudioContext` is created on user interaction (enabling audio or clicking).
    *   An `Audio` element is used to contain the sound.
    *   A short sine beep is generated programmatically using `OfflineAudioContext` when audio is first enabled, converted to a WAV format Blob, and assigned as the `src` of the `Audio` element via `URL.createObjectURL()`.
    *   A `MediaElementAudioSourceNode` connects the `Audio` element to the Web Audio graph.
    *   An `AudioListener` (part of the `AudioContext`) represents the listener's position and orientation in 3D space. Its properties are continuously updated based on the Three.js camera's position and orientation using `setTargetAtTime` for smoother transitions.
    *   A `PannerNode` is created for the sound source. Its position is continuously updated based on the red sphere's position in the Three.js scene, also using `setTargetAtTime`. It handles the 3D positioning calculations relative to the listener.
    *   A `GainNode` controls the master volume, again using `setTargetAtTime` for smooth slider adjustments.
    *   The audio graph connects like this: `Audio Element -> MediaElementAudioSourceNode -> PannerNode -> GainNode (Master Volume) -> AudioContext Destination (Speakers)`.
4.  **Animation Loop:** Continuously updates controls (only processes movement when pointer is locked), renders the Three.js scene, and updates the `AudioListener` (camera) and `PannerNode` (sound source) positions/orientations for the spatial audio system.
5.  **Error Handling:** Includes basic error handling for `AudioContext` initialization, pointer lock issues (like unlocking prematurely), and audio playback promises (`play()` can be rejected by browser policies).

## Running the Demo

1.  You need a local web server to serve the `index.html` file due to security restrictions (CORS, potentially others) when loading modules or handling audio. A simple way is using Python: `python -m http.server` or Node.js: `npx serve`.
2.  Open your web browser and navigate to the local server address (e.g., `http://localhost:8000`).
3.  Click the "Enable Audio" checkbox. This initializes the `AudioContext` and generates the beep sound (which might take a brief moment). The "Play Sound" button should become active.
4.  Click anywhere on the scene to lock the mouse pointer for controls. This interaction is often required by browsers to allow audio playback (`AudioContext.resume()`).
5.  Use WASD or Arrow keys to move and the mouse to look around.
6.  Click the "Play Sound" button to toggle the sound on/off.
7.  Listen as the perceived sound changes direction and volume based on your position and orientation relative to the red sphere.
8.  Press `Esc` to unlock the mouse pointer; movement controls will be disabled until you click to lock again.

## Limitations & Next Steps

*   **Basic Spatialization Only:** Uses the standard `PannerNode`. Does not simulate effects based on the environment geometry (the walls currently have no effect on the sound). True raytraced audio (simulating reflections, occlusion, reverb based on walls) requires more specialized libraries or future Web Audio API features.
*   **Generated Sound:** Uses a simple generated beep. Replace the `createBeepDataURL` logic and `audioElement.src` assignment to load an actual audio file (`.wav`, `.mp3`, `.ogg`) for a more realistic sound source. Ensure the file path is correct and accessible by the server.
*   **Performance:** While `PannerNode` and `setTargetAtTime` are generally efficient, complex scenes with many sources could still require optimization. Profiling audio processing might be necessary in larger applications.
*   **Cross-Browser Compatibility:** Ensure the Web Audio API features (`PannerNode` models, `AudioListener` properties, `OfflineAudioContext`) used are compatible with target browsers. The code includes checks for standard vs. older API property names where possible. HRTF panning quality can vary between browsers.

This example provides a functional demonstration of basic 3D spatial audio using standard web technologies with improved error handling and smoother audio parameter updates.

