# Raspberry Pi smart-lock edge — Polygon Amoy

This directory is the **Raspberry Pi `gyd-edge` source snapshot** supplied for the experimental smart lock. Eight runtime/source/lock files are byte-identical to `smartlock-edge-latest.zip`. The `package.json` manifest has one safety-only change: the misleading `start:mock` script was removed (it did not actually prevent physical actuation). This archive updates the repository's earlier edge code.

## Active command flow

1. `index.js` loads local environment variables and starts `lockListener.js`.
2. The listener polls the backend for pending commands.
3. `blockchainClient.js` retrieves each on-chain command via `getCommand(commandId)`.
4. Both off-chain and on-chain command packages are normalized and hashed with SHA-256. Mismatch or a non-pending record blocks decryption.
5. Matching records undergo AES-128-GCM authenticated decryption and metadata/command validation.
6. An accepted command invokes `relay_control.py` and execution status is reported off-chain, with an on-chain update attempted using `markCommandExecuted()`.

## Setup on Raspberry Pi (do not use real secrets in GitHub)

```bash
cd /home/farhan/gyd-edge     # adjust to your actual Raspberry Pi folder
npm ci
cp .env.example .env     # only when .env does not already exist
nano .env                # fill values privately
npm start
```

`API_URL` must address the reachable backend host (not `localhost` if the backend runs on another computer). `LOCK_WALLET_ADDRESS` must correspond to `DEVICE_PRIVATE_KEY` and an approved device. Set `PROVIDER_URL` for Polygon Amoy (chain ID 80002). The AES key must match the backend key. For `npm run check`, also set `RPC_URL` and `DEVICE_ADDRESS` to the corresponding runtime values as shown in `.env.example`.

The GPIO script uses **latched state** for `LOCK` and `UNLOCK`, not a timed UNLOCK pulse. Its defaults include `RELAY_GPIO_PIN=17`, `RELAY_ACTIVE_LOW=true`, and `INVERT_LOCK_LOGIC=true`, based on the supplied Raspberry Pi source. Confirm wiring, the intended physical state, and fail-safe behavior on the actual test rig.

**Hardware safety:** `start:mock` was intentionally **removed** from this public GitHub package because the supplied `lockListener.js` does not gate `runRelayAction()` based on `HARDWARE_MODE`. Setting `HARDWARE_MODE=MOCK` **does not disable physical actuation**.  `UNLOCK_PULSE_MS` is also not used by the current latch-mode GPIO script. Avoid starting multiple edge listeners simultaneously.

## Files

- `index.js` — application entry point and polling configuration.
- `lockListener.js` — SHA-256 verification, AES-GCM decryption, command handling, and status feedback.
- `blockchainClient.js` — contract reads and status-update transactions.
- `relay_control.py` — GPIO lock/unlock control in latch mode.
- `contractAbi.js` — additional ABI export retained from source snapshot (current blockchain client embeds its own ABI).
- `healthcheck.js` — backend, RPC, and wallet checks; use `npm run check`.
- `install_raspberry.sh` — Raspberry Pi dependency install helper (review before running).
- `package.json` / `package-lock.json` — dependency manifest and lockfile.
- `.env.example` — **placeholder-only** configuration reference.

## Security and reproducibility notes

- Never commit `.env`, an RPC token, `DEVICE_PRIVATE_KEY`, AES keys, log files, or wallet secrets.
- The backend's research-only `rawPayload` plaintext field is **not protected** by this edge code and should not be treated as confidential storage.
- This folder captures source code, **not a deployment verification**. Hardware behavior, connected contract, selected RPC, and active systemd service must be checked on the Raspberry Pi itself.
- The original Raspberry Pi archive contained an unsafe `start:mock` script; it was removed from the published package manifest. The active runtime code remains unchanged.
