const { ethers } = require('ethers');

const GYD_PLATFORM_ABI = [
  {
    inputs: [
      {
        internalType: 'uint256',
        name: 'commandId',
        type: 'uint256'
      }
    ],
    name: 'getCommand',
    outputs: [
      {
        internalType: 'address',
        name: 'lockAddress',
        type: 'address'
      },
      {
        internalType: 'address',
        name: 'submittedBy',
        type: 'address'
      },
      {
        internalType: 'bytes',
        name: 'encryptedPayload',
        type: 'bytes'
      },
      {
        internalType: 'bytes',
        name: 'encryptedSessionKey',
        type: 'bytes'
      },
      {
        internalType: 'bytes',
        name: 'iv',
        type: 'bytes'
      },
      {
        internalType: 'bytes',
        name: 'authTag',
        type: 'bytes'
      },
      {
        internalType: 'uint256',
        name: 'submittedAt',
        type: 'uint256'
      },
      {
        internalType: 'uint256',
        name: 'expiresAt',
        type: 'uint256'
      },
      {
        internalType: 'bytes32',
        name: 'nonce',
        type: 'bytes32'
      },
      {
        internalType: 'uint8',
        name: 'status',
        type: 'uint8'
      },
      {
        internalType: 'uint256',
        name: 'executedAt',
        type: 'uint256'
      },
      {
        internalType: 'string',
        name: 'executionResult',
        type: 'string'
      }
    ],
    stateMutability: 'view',
    type: 'function'
  },
  {
    inputs: [
      {
        internalType: 'uint256',
        name: 'commandId',
        type: 'uint256'
      },
      {
        internalType: 'bool',
        name: 'success',
        type: 'bool'
      },
      {
        internalType: 'string',
        name: 'executionResult',
        type: 'string'
      }
    ],
    name: 'markCommandExecuted',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function'
  }
];

function normalizeHex(value) {
  if (!value) return '0x';
  return String(value).toLowerCase();
}

class EdgeBlockchainClient {
  constructor({ providerUrl, contractAddress, devicePrivateKey }) {
    if (!providerUrl) {
      throw new Error('PROVIDER_URL is required');
    }

    if (!contractAddress) {
      throw new Error('CONTRACT_ADDRESS is required');
    }

    if (!devicePrivateKey) {
      throw new Error('DEVICE_PRIVATE_KEY is required');
    }

    this.provider = new ethers.JsonRpcProvider(providerUrl);

    const normalizedKey = devicePrivateKey.startsWith('0x')
      ? devicePrivateKey
      : `0x${devicePrivateKey}`;

    this.signer = new ethers.Wallet(normalizedKey, this.provider);
    this.contract = new ethers.Contract(
      contractAddress,
      GYD_PLATFORM_ABI,
      this.signer
    );
  }

  async getSignerAddress() {
    return this.signer.getAddress();
  }

  async getCommand(commandId) {
    if (!commandId) {
      throw new Error('blockchainCommandId is required');
    }

    const result = await this.contract.getCommand(Number(commandId));

    return {
      lockAddress: String(result[0]),
      submittedBy: String(result[1]),
      encryptedPayload: normalizeHex(result[2]),
      encryptedSessionKey: normalizeHex(result[3]),
      iv: normalizeHex(result[4]),
      authTag: normalizeHex(result[5]),
      submittedAt: Number(result[6]),
      expiresAt: Number(result[7]),
      nonce: normalizeHex(result[8]),
      status: Number(result[9]),
      executedAt: Number(result[10]),
      executionResult: String(result[11] || '')
    };
  }

  async markCommandExecuted(commandId, success, resultMessage) {
    if (!commandId) {
      throw new Error('blockchainCommandId is required');
    }

    const tx = await this.contract.markCommandExecuted(
      Number(commandId),
      Boolean(success),
      String(resultMessage || '')
    );

    const receipt = await tx.wait();
    const block = await this.provider.getBlock(receipt.blockNumber);

    return {
      success: true,
      transactionHash: tx.hash,
      blockNumber: Number(receipt.blockNumber),
      blockTimestamp: block ? new Date(Number(block.timestamp) * 1000) : null,
      signerAddress: await this.getSignerAddress()
    };
  }
}

module.exports = EdgeBlockchainClient;
