#!/usr/bin/env bash

set -euo pipefail

# build-release.sh [path/to/deploy.local | path/to/defaults.toml]
# A deployment directory contains client.toml and optional updater.json.

PROJECT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
UPDATER_BUILD_CONFIG=""
DEPLOYMENT_DIR=""

if (( $# > 1 )); then
    echo "Usage: $0 [path/to/deploy.local | path/to/defaults.toml]" >&2
    exit 2
fi

if (( $# == 1 )); then
    INPUT="$1"
    if [[ ! -e "$INPUT" ]]; then
        echo "Deployment config not found: $INPUT" >&2
        exit 1
    fi

    case "$INPUT" in
        *.[tT][oO][mM][lL])
            INPUT_DIR="$(cd -- "$(dirname -- "$INPUT")" && pwd -P)"
            export DEEPNOTIFIER_DEFAULT_CONFIG="$INPUT_DIR/$(basename -- "$INPUT")"
            ;;
        *)
            if [[ ! -d "$INPUT" ]]; then
                echo "Deployment directory not found: $INPUT" >&2
                exit 1
            fi
            DEPLOYMENT_DIR="$(cd -- "$INPUT" && pwd -P)"
            if [[ ! -f "$DEPLOYMENT_DIR/client.toml" ]]; then
                echo "Missing client defaults: $DEPLOYMENT_DIR/client.toml" >&2
                exit 1
            fi
            export DEEPNOTIFIER_DEFAULT_CONFIG="$DEPLOYMENT_DIR/client.toml"
            ;;
    esac
fi

if [[ -z "${TAURI_SIGNING_PRIVATE_KEY:-}" && -n "${TAURI_SIGNING_PRIVATE_KEY_PATH:-}" ]]; then
    export TAURI_SIGNING_PRIVATE_KEY="$TAURI_SIGNING_PRIVATE_KEY_PATH"
fi

if [[ -n "$DEPLOYMENT_DIR" && -z "${TAURI_SIGNING_PRIVATE_KEY:-}" && -f "$DEPLOYMENT_DIR/updater-private.key" ]]; then
    export TAURI_SIGNING_PRIVATE_KEY="$DEPLOYMENT_DIR/updater-private.key"
    export TAURI_SIGNING_PRIVATE_KEY_PATH="$DEPLOYMENT_DIR/updater-private.key"
    echo "Using updater signing key from the deployment directory."
fi

if [[ -n "${TAURI_SIGNING_PRIVATE_KEY:-}" && -z "${CI:-}" ]]; then
    export CI=true
fi

if [[ -n "$DEPLOYMENT_DIR" && -f "$DEPLOYMENT_DIR/updater.json" ]]; then
    UPDATER_BUILD_CONFIG="$PROJECT_DIR/target/deployment/tauri-updater.json"
    node "$PROJECT_DIR/scripts/prepare-deployment.mjs" "$DEPLOYMENT_DIR" "$UPDATER_BUILD_CONFIG"
fi

export PATH="$HOME/.cargo/bin:$PATH"
cd "$PROJECT_DIR"

if [[ -n "$UPDATER_BUILD_CONFIG" ]]; then
    npm run tauri build -- --config "$UPDATER_BUILD_CONFIG"
else
    npm run tauri build
fi
