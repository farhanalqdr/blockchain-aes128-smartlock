#!/usr/bin/env bash
set -e

echo "=== Installing Raspberry Pi dependencies for GydPlatform Edge ==="

sudo apt update
sudo apt install -y curl git python3 python3-pip python3-gpiozero python3-lgpio

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js not found. Installing Node.js 20 LTS..."
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt install -y nodejs
fi

node -v
npm -v

npm install
chmod +x relay_control.py

echo "Installation completed. Copy .env.example to .env and edit API_URL if backend is not on this Raspberry Pi."
