# 3D Spatial Audio Scene Demo (Web Audio API)

This project demonstrates a basic 3D scene using Three.js with spatial audio implemented using the standard **Web Audio API's `PannerNode` and `AudioListener`**.

**Note:** This demo uses the browser's built-in spatialization capabilities. It does **not** use a dedicated raytracing audio library like Resonance Audio (which proved difficult to integrate directly via CDN for web deployment). Therefore, it lacks advanced features like geometry-based occlusion, reflection, and reverb.

## Features

*   **3D Scene:** A simple environment with a floor, walls, and a visual representation of a sound source, rendered using Three.js.
*   **First-Person Controls:** Navigate the scene using WASD keys and the mouse (Pointer Lock Controls).
*   **Spatial Audio Playback (Web Audio API):**
    *   An audio source (currently a generated beep, ideally loaded from a file) can be toggled on/off and played.
    *   The sound is spatialized using the `PannerNode`, which positions the audio in 3D space relative to the `AudioListener` (which follows the camera).
    *   Panning uses the `HRTF` model for higher quality directional audio.
    *   Distance attenuation is applied, making the sound quieter as you move away from the source.
*   **Volume Control:** A slider adjusts the master volume.

## How it Works

1.  **Three.js Setup:** Creates the visual 3D scene, camera, lighting, and geometry (floor, walls, sound source sphere).
2.  **Pointer Lock Controls:** Allows the user to look around and move within the scene like in a first-person game.
3.  **Web Audio API:**
    *   An `AudioContext` is created on user interaction (enabling audio).
    *   An `Audio` element is used to load/contain the sound (currently generated via `OfflineAudioContext`, then assigned as a Blob URL).
    *   A `MediaElementAudioSourceNode` connects the `Audio` element to the Web Audio graph.
    *   An `AudioListener` (part of the `AudioContext`) represents the listener's position and orientation in 3D space. Its properties are continuously updated based on the Three.js camera's position and orientation.
    *   A `PannerNode` is created for the sound source. Its position is continuously updated based on the red sphere's position in the Three.js scene. It handles the 3D positioning calculations relative to the listener.
    *   A `GainNode` controls the master volume.
    *   The audio graph connects like this: `Audio Element -> MediaElementAudioSourceNode -> PannerNode -> GainNode (Master Volume) -> AudioContext Destination (Speakers)`.
4.  **Animation Loop:** Continuously updates controls, renders the Three.js scene, and updates the `AudioListener` (camera) and `PannerNode` (sound source) positions/orientations for the spatial audio system.

## Running the Demo

1.  You need a local web server to serve the `index.html` file due to security restrictions (CORS) when loading modules. A simple way is using Python: `python -m http.server` or Node.js: `npx serve`.
2.  Open your web browser and navigate to the local server address (e.g., `http://localhost:8000`).
3.  Click the "Enable Audio" checkbox. This initializes the `AudioContext`.
4.  Click anywhere on the scene to lock the mouse pointer for controls. This might also be required by the browser to allow audio playback.
5.  Use WASD keys to move and the mouse to look around.
6.  Click the "Play Sound" button to toggle the sound on/off. (Note: The beep generation might take a moment on the first click).
7.  Listen as the perceived sound changes direction and volume based on your position and orientation relative to the red sphere.

## Limitations & Next Steps

*   **Basic Spatialization Only:** Uses the standard `PannerNode`. Does not simulate effects based on the environment geometry (the walls currently have no effect on the sound). True raytraced audio (simulating reflections, occlusion, reverb based on walls) requires more specialized libraries or the upcoming WebGPU audio features.
*   **Generated Sound:** The current beep sound is generated programmatically using `OfflineAudioContext`. For better results, replace the beep generation/loading logic with code to load an actual audio file (`.wav`, `.mp3`, `.ogg`). Ensure the file path is correct and accessible by the server.
*   **Performance:** While `PannerNode` is generally efficient, complex scenes with many sources could still require optimization.
*   **Cross-Browser Compatibility:** Ensure the Web Audio API features (`PannerNode` models, `AudioListener` properties) used are compatible with target browsers. Some older browsers might have different API naming conventions (handled partially in the code) or lack HRTF support.

This example provides a functional demonstration of basic 3D spatial audio using standard web technologies.

