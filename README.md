# 3D Spatial Audio Scene Demo

This project demonstrates a basic 3D scene using Three.js, incorporating spatial audio using the standard **Web Audio API** (`AudioListener` and `PannerNode`).

## Features

*   **3D Scene:** A simple environment with a floor, walls, and a visual representation of a sound source (red sphere), rendered using Three.js.
*   **First-Person Controls:** Navigate the scene using WASD keys and the mouse (Pointer Lock Controls). Click the screen to lock the mouse.
*   **Spatial Audio Playback:** An audio source (loaded from a file specified in `main.js`) can be toggled on/off and played.
*   **Web Audio API Spatialization:**
    *   The demo uses the browser's built-in Web Audio API for 3D audio positioning.
    *   The `AudioContext.listener` position and orientation are updated based on the camera's movement and rotation.
    *   A `PannerNode` is used to position the audio source in 3D space, corresponding to the red sphere's location. The `HRTF` panning model is used for a more realistic 3D effect (browser/OS support dependent).
    *   Sound volume decreases with distance from the source based on the `inverse` distance model.
*   **Volume Control:** A slider adjusts the master volume.

## How it Works

1.  **Three.js Setup:** Creates the visual 3D scene, camera, lighting, and geometry (floor, walls, sound source sphere).
2.  **Pointer Lock Controls:** Allows the user to look around and move within the scene like in a first-person game after clicking the screen.
3.  **Web Audio API:**
    *   An `AudioContext` is created when the user enables audio.
    *   An `Audio` element loads and controls the playback of the sound file (an example roar sound is used by default, path defined in `main.js`).
    *   A `MediaElementAudioSourceNode` connects the `Audio` element to the Web Audio graph.
    *   A `PannerNode` takes the audio source and positions it in 3D space relative to the listener. Its position is updated every frame based on the red sphere's position.
    *   The `AudioContext.listener` represents the user's ears. Its position and orientation are updated every frame based on the camera's position and direction.
    *   A `GainNode` controls the master volume before the audio reaches the `AudioContext.destination` (speakers).
4.  **Animation Loop:** Continuously updates user movement controls, renders the Three.js scene, and updates the Web Audio API `listener` and `PannerNode` parameters to spatialize the audio according to the current scene state.

## Running the Demo

1.  You need a local web server to serve the `index.html` file due to security restrictions (CORS) when loading modules. A simple way is using Python: `python -m http.server` or Node.js: `npx serve`.
2.  Open your web browser and navigate to the local server address (e.g., `http://localhost:8000` or `http://localhost:3000` depending on the server).
3.  Click the "Enable Audio" checkbox. This initializes the AudioContext.
4.  Click anywhere on the scene to lock the mouse pointer for controls.
5.  Use WASD keys to move and the mouse to look around.
6.  Click the "Play Sound" button to toggle the sound on/off.
7.  Listen as the perceived sound changes direction and volume based on your position and orientation relative to the red sphere.

## Customization

*   **Audio File:** To use your own sound, change the `audioElement.src = '...'` line in `main.js` to the path of your desired audio file (e.g., `/audio/my-sound.mp3`). Ensure the file is accessible by the local server.
*   **Spatialization Parameters:** You can experiment with the `PannerNode` properties (`distanceModel`, `refDistance`, `rolloffFactor`, etc.) in `main.js` to change how the sound behaves in the 3D space.

## Limitations

*   **No Raytracing/Occlusion/Reverb:** This demo uses the standard Web Audio API `PannerNode`, which provides 3D positioning and distance attenuation. It does **not** simulate advanced acoustic effects like sound obstruction (occlusion), reflections, or reverberation based on the visual geometry (walls). Implementing those effects typically requires more complex techniques or specialized libraries (like the originally intended Resonance Audio, which requires more setup).
*   **HRTF Quality:** The quality of the 3D audio effect using the `HRTF` panning model can vary depending on the browser and operating system implementation.
*   **Performance:** While generally efficient, complex scenes with many audio sources using `PannerNode` could eventually impact performance.