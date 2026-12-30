#!/usr/bin/env bash
# Puts the press kit on the website that is about to go out (dist): the page, its pictures, and all of it as one download.
set -euo pipefail
rm -rf dist/press && cp -r press dist/press
cd press && zip -q -X -0 ../dist/press/streakbound-press-kit.zip *.jpg *.png *.mp4 && ls -l ../dist/press/streakbound-press-kit.zip
