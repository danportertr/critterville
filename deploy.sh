#!/bin/sh
# Put the current files on critterville.town. Needs an SSH key the server's
# deploy user accepts. `./deploy.sh` sends the game; `./deploy.sh api` also
# sends the shared-towns service and restarts it.
set -e
cd "$(dirname "$0")"
HOST="${DEPLOY_HOST:-dan-claude@critterville.town}"
rsync -az --delete index.html privacy.html terms.html css src assets "$HOST:/srv/www/critterville/"
if [ "$1" = "api" ]; then
  rsync -az server/towns.mjs server/safe.mjs server/picture.mjs server/words.txt "$HOST:/srv/critterville-api/"
  rsync -az src/data/townNames.js "$HOST:/srv/critterville-api/townNames.mjs"
  ssh "$HOST" sudo /usr/bin/systemctl restart critterville-api
fi
echo "Deployed build $(sed -n 's/.*n: \([0-9]*\).*/\1/p' src/version.js) to $HOST"
