import * as grpc from '@grpc/grpc-js';
import { connect, hash, signers } from '@hyperledger/fabric-gateway';
import * as crypto from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';

const CHANNEL = process.env.CHANNEL_NAME || 'mychannel';
const CHAINCODE = process.env.CHAINCODE_NAME || 'agri-trace';
const MSP_ID = process.env.MSP_ID || 'Org1MSP';
const PEER_ENDPOINT = process.env.PEER_ENDPOINT || 'peer0.org1.example.com:7051';
const PEER_HOST = process.env.PEER_HOST_ALIAS || 'peer0.org1.example.com';

const CRYPTO_PATH = process.env.CRYPTO_PATH || '/crypto';
const CERT_PATH = path.join(CRYPTO_PATH, 'peerOrganizations/org1.example.com/users/Admin@org1.example.com/msp/signcerts/Admin@org1.example.com-cert.pem');
const KEY_DIR = path.join(CRYPTO_PATH, 'peerOrganizations/org1.example.com/users/Admin@org1.example.com/msp/keystore');
const TLS_CERT_PATH = path.join(CRYPTO_PATH, 'peerOrganizations/org1.example.com/peers/peer0.org1.example.com/tls/ca.crt');

let gatewayInstance = null;
let grpcClient = null;

async function newGrpcConnection() {
  const tlsCert = await fs.readFile(TLS_CERT_PATH);
  const creds = grpc.credentials.createSsl(tlsCert);
  return new grpc.Client(PEER_ENDPOINT, creds, {
    'grpc.ssl_target_name_override': PEER_HOST,
  });
}

async function newIdentity() {
  const cert = await fs.readFile(CERT_PATH);
  return { mspId: MSP_ID, credentials: cert };
}

async function newSigner() {
  const files = await fs.readdir(KEY_DIR);
  const keyFile = files.find(f => f !== '.gitkeep') || files[0];
  const keyPem = await fs.readFile(path.join(KEY_DIR, keyFile));
  const privateKey = crypto.createPrivateKey(keyPem);
  return signers.newPrivateKeySigner(privateKey);
}

export async function getGateway() {
  if (!gatewayInstance) {
    grpcClient = await newGrpcConnection();
    gatewayInstance = connect({
      client: grpcClient,
      identity: await newIdentity(),
      signer: await newSigner(),
      hash: hash.sha256,
    });
  }
  return gatewayInstance;
}

export function getContract() {
  return getGateway().then(gw =>
    gw.getNetwork(CHANNEL).getContract(CHAINCODE)
  );
}

export async function closeGateway() {
  if (gatewayInstance) {
    gatewayInstance.close();
    gatewayInstance = null;
  }
  if (grpcClient) {
    grpcClient.close();
    grpcClient = null;
  }
}
