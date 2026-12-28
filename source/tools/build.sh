set -e; cd "$(dirname "$0")/.."; rm -rf dist; mkdir dist
npx esbuild src/main.js --bundle --minify --format=esm --outfile=dist/game.js --log-level=warning
cp src/index.html src/style.css src/icon.svg dist/; f=node_modules/@fontsource
cp $f/young-serif/files/young-serif-latin-400-normal.woff2 dist/young-serif.woff2; for w in 400 700; do cp $f/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-$w-normal.woff2 dist/atkinson-$w.woff2; done
ls -la dist
