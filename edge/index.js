require('dotenv').config();
const LockListener = require('./lockListener');

function parseIntegerEnv(name, defaultValue) {
  const raw = process.env[name];
  if (raw === undefined || raw === null || raw === '') return defaultValue;

  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) {
    throw new Error(`${name} must be a valid integer`);
  }

  return parsed;
}

async function main() {
  const listener = new LockListener({
    apiUrl: process.env.API_URL || 'http://localhost:3000',
    lockWalletAddress: process.env.LOCK_WALLET_ADDRESS,
    providerUrl: process.env.PROVIDER_URL,
    contractAddress: process.env.CONTRACT_ADDRESS,
    devicePrivateKey: process.env.DEVICE_PRIVATE_KEY,
    aesSharedKey: process.env.AES_SHARED_KEY,
    aesSharedKeyHex: process.env.AES_SHARED_KEY_HEX,
    pollIntervalMs: parseIntegerEnv('POLL_INTERVAL_MS', 3000),
    heartbeatIntervalMs: parseIntegerEnv('HEARTBEAT_INTERVAL_MS', 30000),
    hardwareMode: process.env.HARDWARE_MODE || 'GPIO',
    pythonBin: process.env.PYTHON_BIN || 'python3',
    relayGpioPin: parseIntegerEnv('RELAY_GPIO_PIN', 17),
    relayActiveLow: String(process.env.RELAY_ACTIVE_LOW || 'true').toLowerCase() === 'true',
    unlockPulseMs: parseIntegerEnv('UNLOCK_PULSE_MS', 1000),
    onChainSyncRetries: parseIntegerEnv('ONCHAIN_SYNC_RETRIES', 2),
    onChainSyncRetryDelayMs: parseIntegerEnv('ONCHAIN_SYNC_RETRY_DELAY_MS', 3000)
  });

  try {
    await listener.start();
  } catch (error) {
    console.error('Failed to start smartlock edge listener:', error.message);
    process.exit(1);
  }

  async function shutdown(signal) {
    console.log(`\nReceived ${signal}. Stopping smartlock edge listener...`);
    await listener.stop();
    process.exit(0);
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main();
