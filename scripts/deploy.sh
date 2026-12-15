#!/usr/bin/env bash
set -euo pipefail

image=${1:?Supply a published image tag}
docker pull "$image"
previous=$(docker inspect --format '{{.Image}}' dayboard 2>/dev/null || true)

launch() {
  docker run -d --name dayboard --restart unless-stopped \
    -v dayboard-data:/data -p 127.0.0.1:3000:3000 "$1" || return 1
  curl -fsS --retry 8 --retry-delay 2 --retry-all-errors --max-time 4 http://127.0.0.1:3000/health
}

if [[ -n "$previous" ]]; then
  docker stop dayboard
  docker rm dayboard
fi
if ! launch "$image"; then
  docker logs dayboard || true
  docker rm -f dayboard || true
  if [[ -n "$previous" ]]; then
    echo "Restoring previous image"
    launch "$previous"
  fi
  exit 1
fi
