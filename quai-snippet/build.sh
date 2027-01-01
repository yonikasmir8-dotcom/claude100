#!/bin/sh
# Rebuilds site/ and snippet.zip. Needs three@0.187.0 and esbuild in $DEPS/node_modules.
set -e
cd "$(dirname "$0")"; DEPS=${DEPS:?set DEPS to the folder holding node_modules}
ES=$DEPS/node_modules/.bin/esbuild
NODE_PATH=$DEPS/node_modules $ES src/vendor.js --bundle --minify --format=iife --legal-comments=eof --outfile=site/vendor.js
for f in sim sound story look dome main boot; do $ES src/$f.js --minify --outfile=site/$f.js; done
cp src/index.html site/; cp "$DEPS/node_modules/three/LICENSE" site/three-LICENSE.txt
rm -f snippet.zip; (cd site && zip -qr9 ../snippet.zip . -x '.*')
