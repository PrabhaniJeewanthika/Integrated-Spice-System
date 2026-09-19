#!/bin/bash

# Detect local IP on Mac or Linux
if [ "$(uname)" == "Darwin" ]; then
    # Mac OS
    HOST_IP=$(ipconfig getifaddr en0)
    if [ -z "$HOST_IP" ]; then
        HOST_IP=$(ipconfig getifaddr en1)
    fi
else
    # Linux
    HOST_IP=$(hostname -I | awk '{print $1}')
fi

if [ -z "$HOST_IP" ]; then
    echo "[ERROR] Could not detect local IP. Make sure you are connected to Wi-Fi or LAN."
    exit 1
fi

echo ""
echo " ============================================================"
echo "  SpiceOps | Docker LAN Launcher (Mac/Linux)"
echo " ============================================================"
echo "  Host IP  :  $HOST_IP"
echo ""
echo "  Frontend  ->  http://$HOST_IP:3000"
echo "  Backend   ->  http://$HOST_IP:8000/api"
echo " ============================================================"
echo ""

echo "Configuring frontend environment for LAN access..."
# Navigate to script directory then up one level to project root
cd "$(dirname "$0")/.."

echo "HOST=0.0.0.0" > frontend/.env.local
echo "REACT_APP_API_URL=http://$HOST_IP:8000/api" >> frontend/.env.local
echo "  REACT_APP_API_URL=http://$HOST_IP:8000/api"
echo ""

echo "Starting full stack via Docker Compose..."
docker-compose up --build
