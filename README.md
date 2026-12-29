# Lantern Tide

A puzzle game about wind and tide, for the browser. The wind moves everything that floats. The tide decides what floats. Bring each paper lantern boat home to the ring in its colour.

- 30 levels in five chapters, all open from the start
- Keys (arrows for wind, E raises the tide, Q lowers it, Z, R, H), buttons or swipes; works on phones
- A hint from any position, not only from the start: the game solves the puzzle from where you are
- Nothing to install or sign up for. Progress stays in your browser.

## How it was made

The game was made with Claude, an AI model by Anthropic, which wrote the code, the art and the sound as code. There are no image, model or audio files. The water is a shader, the island is cut from paper layers in code, and the music is synthesised as you play.

A generator tried millions of small islands. A solver kept those with few shortest solutions, a lot of switching between wind and tide, and moments where one boat must sit on dry ground while another sails. "Shortest" is proven, not estimated.

## Run it

    cd source
    npm install
    bash tools/build.sh
    python3 -m http.server -d dist

Three.js is under the MIT license. Young Serif and Atkinson Hyperlegible are under the SIL Open Font License.
