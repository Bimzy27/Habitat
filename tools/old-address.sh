#!/usr/bin/env bash
# Puts together what stands at the website's old address, in out/old: the page that carries saves over, and the pages that stores, posts and older versions of the app link to.
set -euo pipefail
O=out/old; rm -rf $O; mkdir -p $O
cp old-address/* public/{privacypolicy,rules,delete-account}.html public/{logo.png,icon-192.png,icon-512.png,icon-maskable.png,manifest.webmanifest,share.jpg} $O/
# Pictures and the download of the press kit stay, its page forwards.
cp -r press $O/press; (cd press && zip -q -X -0 ../$O/press/streakbound-press-kit.zip *.jpg *.png *.mp4)
echo '<!doctype html><meta charset="utf-8"><title>Streakbound press kit</title><meta http-equiv="refresh" content="0; url=https://streakbound.com/press/"><link rel="canonical" href="https://streakbound.com/press/"><a href="https://streakbound.com/press/">The press kit has moved to streakbound.com/press</a>' > $O/press/index.html
