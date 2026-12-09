require("dotenv").config();

const { createPublicClient, http, formatEther } = require("viem");
const { polygonAmoy } = require("viem/chains");
const { privateKeyToAccount } = require("viem/accounts");

function normalizePrivateKey(privateKey) {
  if (!privateKey) return "";
  return privateKey.startsWith("0x") ? privateKey : `0x${privateKey}`;
}

async function checkFetch(name, url) {
  console.log("");
  console.log(`Checking ${name}...`);
  console.log(`URL: ${url}`);

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    const response = await fetch(url, {
      method: "GET",
      signal: controller.signal,
    });

    clearTimeout(timeout);

    console.log(`${name}: reachable`);
    console.log(`${name} HTTP status: ${response.status}`);

    return true;
  } catch (error) {
    console.log(`${name}: failed`);
    console.log(`${name} error name: ${error.name}`);
    console.log(`${name} error message: ${error.message}`);

    if (error.cause) {
      console.log(`${name} error cause:`, error.cause);
    }

    return false;
  }
}

async function checkRpc() {
  console.log("");
  console.log("Checking Polygon Amoy RPC...");

  const rpcUrl = process.env.RPC_URL || process.env.AMOY_RPC_URL;

  if (!rpcUrl) {
    console.log("RPC check failed: RPC_URL or AMOY_RPC_URL is missing in .env");
    return false;
  }

  console.log("RPC URL:", rpcUrl);

  try {
    const publicClient = createPublicClient({
      chain: polygonAmoy,
      transport: http(rpcUrl),
    });

    const chainId = await publicClient.getChainId();

    console.log("RPC reachable");
    console.log("Chain ID:", chainId);

    if (chainId !== 80002) {
      console.log("RPC check failed: wrong chain ID. Expected 80002.");
      return false;
    }

    return true;
  } catch (error) {
    console.log("RPC check failed");
    console.log("RPC error name:", error.name);
    console.log("RPC error message:", error.message);

    if (error.cause) {
      console.log("RPC error cause:", error.cause);
    }

    return false;
  }
}

async function checkDeviceWallet() {
  console.log("");
  console.log("Checking device wallet...");

  const rpcUrl = process.env.RPC_URL || process.env.AMOY_RPC_URL;
  const devicePrivateKey = normalizePrivateKey(process.env.DEVICE_PRIVATE_KEY);
  const expectedDeviceAddress = process.env.DEVICE_ADDRESS;

  if (!rpcUrl) {
    console.log("Device wallet check failed: RPC_URL or AMOY_RPC_URL is missing.");
    return false;
  }

  if (!devicePrivateKey) {
    console.log("Device wallet check failed: DEVICE_PRIVATE_KEY is missing.");
    return false;
  }

  if (!expectedDeviceAddress) {
    console.log("Device wallet check failed: DEVICE_ADDRESS is missing.");
    return false;
  }

  try {
    const account = privateKeyToAccount(devicePrivateKey);

    console.log("Expected DEVICE_ADDRESS:", expectedDeviceAddress);
    console.log("Derived DEVICE_ADDRESS :", account.address);

    if (account.address.toLowerCase() !== expectedDeviceAddress.toLowerCase()) {
      console.log("Device wallet check failed: DEVICE_PRIVATE_KEY does not match DEVICE_ADDRESS.");
      return false;
    }

    const publicClient = createPublicClient({
      chain: polygonAmoy,
      transport: http(rpcUrl),
    });

    const balance = await publicClient.getBalance({
      address: account.address,
    });

    console.log("Device balance:", formatEther(balance), "POL");

    if (balance === 0n) {
      console.log("WARNING: Device balance is 0 POL. markCommandExecuted may fail.");
    }

    return true;
  } catch (error) {
    console.log("Device wallet check failed");
    console.log("Device wallet error name:", error.name);
    console.log("Device wallet error message:", error.message);

    if (error.cause) {
      console.log("Device wallet error cause:", error.cause);
    }

    return false;
  }
}

async function main() {
  console.log("=== Edge Healthcheck ===");

  console.log("");
  console.log("Loaded configuration:");
  console.log("NODE_ENV         :", process.env.NODE_ENV || "-");
  console.log("API_URL          :", process.env.API_URL || "-");
  console.log("BACKEND_URL      :", process.env.BACKEND_URL || "-");
  console.log("RPC_URL          :", process.env.RPC_URL || "-");
  console.log("AMOY_RPC_URL     :", process.env.AMOY_RPC_URL || "-");
  console.log("CONTRACT_ADDRESS :", process.env.CONTRACT_ADDRESS || "-");
  console.log("DEVICE_ADDRESS   :", process.env.DEVICE_ADDRESS || "-");
  console.log("HARDWARE_MODE    :", process.env.HARDWARE_MODE || "-");
  console.log("GPIO_PIN         :", process.env.GPIO_PIN || "-");

  const apiUrl = process.env.API_URL || process.env.BACKEND_URL;

  let backendOk = false;

  if (!apiUrl) {
    console.log("");
    console.log("Backend check failed: API_URL or BACKEND_URL is missing in .env");
  } else {
    const cleanApiUrl = apiUrl.replace(/\/$/, "");

    backendOk =
      (await checkFetch("Backend /api", `${cleanApiUrl}/api`)) ||
      (await checkFetch("Backend /health", `${cleanApiUrl}/health`)) ||
      (await checkFetch("Backend root", `${cleanApiUrl}/`));
  }

  const rpcOk = await checkRpc();
  const walletOk = await checkDeviceWallet();

  console.log("");
  console.log("=== Healthcheck Summary ===");
  console.log("Backend :", backendOk ? "OK" : "FAILED");
  console.log("RPC     :", rpcOk ? "OK" : "FAILED");
  console.log("Wallet  :", walletOk ? "OK" : "FAILED");

  if (!backendOk || !rpcOk || !walletOk) {
    console.log("");
    console.log("Healthcheck failed.");
    process.exitCode = 1;
    return;
  }

  console.log("");
  console.log("Healthcheck passed.");
}

main().catch((error) => {
  console.error("");
  console.error("Healthcheck crashed.");
  console.error(error);
  process.exitCode = 1;
});
