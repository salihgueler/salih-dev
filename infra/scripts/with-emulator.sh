#!/usr/bin/env bash
# Starts AWS Emulator on a free loopback port, runs the given command against it,
# then stops the emulator. Used the same way on a laptop and in GitHub Actions.
#
#   ./scripts/with-emulator.sh npm run test:emulator
set -euo pipefail

if [ "$#" -eq 0 ]; then
  echo "usage: $0 <command> [args...]" >&2
  exit 2
fi

LOG="$(mktemp)"
aws-emulator -b 127.0.0.1 -p 0 --idle-timeout 900 >"$LOG" 2>&1 &
EMU_PID=$!

cleanup() {
  # SIGINT stops the emulator cleanly and removes the files it wrote.
  kill -INT "$EMU_PID" 2>/dev/null || true
  wait "$EMU_PID" 2>/dev/null || true
  rm -f "$LOG"
}
trap cleanup EXIT

# The startup log line with "data_addr" carries the port picked by -p 0.
PORT=""
for _ in $(seq 1 150); do
  PORT="$(grep -oE 'data_addr":"127\.0\.0\.1:[0-9]+' "$LOG" | grep -oE '[0-9]+$' || true)"
  [ -n "$PORT" ] && break
  if ! kill -0 "$EMU_PID" 2>/dev/null; then
    echo "AWS Emulator exited before it printed its port:" >&2
    cat "$LOG" >&2
    exit 1
  fi
  sleep 0.2
done
if [ -z "$PORT" ]; then
  echo "AWS Emulator did not print its port within 30 seconds:" >&2
  cat "$LOG" >&2
  exit 1
fi

EMU_DIR="$HOME/.aws/emulator/$PORT"
for _ in $(seq 1 150); do
  curl -fs --cacert "$EMU_DIR/ca.pem" "https://127.0.0.1:$PORT/__admin/health" >/dev/null && break
  sleep 0.2
done
curl -fs --cacert "$EMU_DIR/ca.pem" "https://127.0.0.1:$PORT/__admin/health" >/dev/null || {
  echo "AWS Emulator on port $PORT is not healthy" >&2
  exit 1
}
echo "AWS Emulator is running on https://127.0.0.1:$PORT"

# Variables like these would win over the emulator's files, so clear them.
unset AWS_PROFILE AWS_ENDPOINT_URL AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_SESSION_TOKEN AWS_REGION AWS_DEFAULT_REGION AWS_CA_BUNDLE

# The config file has the endpoint, Region setting and CA bundle. The credentials file has this run's keys.
export AWS_CONFIG_FILE="$EMU_DIR/config"
export AWS_SHARED_CREDENTIALS_FILE="$EMU_DIR/emulator_credentials"
# The AWS SDK for JavaScript reads the CA certificate from here, not from the config file.
export NODE_EXTRA_CA_CERTS="$EMU_DIR/ca.pem"

"$@"
