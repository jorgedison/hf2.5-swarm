# Hyperledger Fabric 2.5 — Trazabilidad Agrícola

Red local con Hyperledger Fabric 2.5.3: 1 orderer, 3 organizaciones, 2 peers por org, CouchDB por peer, chaincode Go, API Node.js y frontend React.

## Arquitectura

```
Orderer (Solo)
└── orderer.example.com:7050

Org1                               CouchDB
├── peer0.org1.example.com:7051 ── couchdb0.org1:5984
└── peer1.org1.example.com:7051 ── couchdb1.org1:5984

Org2
├── peer0.org2.example.com:7051 ── couchdb0.org2:5984
└── peer1.org2.example.com:7051 ── couchdb1.org2:5984

Org3
├── peer0.org3.example.com:7051 ── couchdb0.org3:5984
└── peer1.org3.example.com:7051 ── couchdb1.org3:5984

CLI (fabric-tools) → conectado por defecto a peer0.org1

agri-api  (Node.js + Fabric Gateway) → :3001
agri-web  (React + nginx)            → :3000
```

> Orderer **Solo** — suficiente para desarrollo. Para producción usar **RAFT**.

## Prerequisitos

- Docker >= 20.x y Docker Compose >= 1.29
- Binarios de Hyperledger Fabric 2.5.3 (`cryptogen`, `configtxgen`)

```bash
chmod +x hyperledgerfabric.sh && ./hyperledgerfabric.sh
source ~/.profile
cryptogen version && configtxgen --version
```

## Inicio rápido

```bash
# 1. Levantar la red (genera crypto, canal, une peers)
./network.sh up

# 2. Desplegar el chaincode agri-trace
./network.sh deploycc

# 3. Levantar API y frontend
docker-compose up -d agri-api agri-web

# 4. Abrir http://localhost:3000
```

## Comandos de network.sh

| Comando              | Descripción                                                        |
|----------------------|--------------------------------------------------------------------|
| `./network.sh up`    | Genera crypto + artefactos, levanta contenedores, crea canal       |
| `./network.sh deploycc` | Package → install × 6 → approve × 3 → commit → InitLedger    |
| `./network.sh down`  | Detiene todo y elimina contenedores, volúmenes y artefactos        |
| `./network.sh generate` | Solo genera material criptográfico y artefactos del canal      |

## Estructura del proyecto

```
.
├── network.sh              # Orquestación principal
├── docker-compose.yaml     # Red Docker (peers, orderer, CouchDB, api, web)
├── configtx.yaml           # Perfiles genesis block y canal
├── crypto-config.yaml      # Definición de orgs/peers (NodeOUs habilitados)
├── hyperledgerfabric.sh    # Instalador de binarios Fabric
├── chaincode/
│   └── agri-trace/         # Chaincode Go — trazabilidad agrícola
└── client/
    ├── api/                # Backend Express + Fabric Gateway SDK
    └── web/                # Frontend React 18 + MUI v5
```

`crypto-config/` y `channel-artifacts/` se generan automáticamente (están en `.gitignore`).

## Puertos expuestos

| Servicio            | Puerto |
|---------------------|--------|
| agri-web (UI)       | 3000   |
| agri-api            | 3001   |
| orderer             | 7050   |
| peer0.org1          | 7051   |
| peer1.org1          | 8051   |
| peer0.org2          | 9051   |
| peer1.org2          | 10051  |
| peer0.org3          | 11051  |
| peer1.org3          | 12051  |
| couchdb0.org1       | 5984   |
| couchdb1.org1       | 6984   |
| couchdb0.org2       | 7984   |
| couchdb1.org2       | 8984   |
| couchdb0.org3       | 9984   |
| couchdb1.org3       | 10984  |

## Chaincode — agri-trace

Chaincode Go en `chaincode/agri-trace/`. Modela el ciclo de vida completo de un lote agrícola.

### Estados del lote

`PLANTED` → `GROWING` → `HARVESTED` → `PROCESSING` → `PACKED` → `IN_TRANSIT` → `DISTRIBUTED` → `SOLD`

### Funciones

| Función                     | Tipo   | Descripción                                |
|-----------------------------|--------|--------------------------------------------|
| `InitLedger`                | invoke | Carga lote demo inicial                    |
| `CreateBatch`               | invoke | Crea nuevo lote                            |
| `GetBatch`                  | query  | Obtiene lote por ID                        |
| `AddEvent`                  | invoke | Agrega evento de trazabilidad              |
| `TransferCustody`           | invoke | Transfiere custodia del lote               |
| `GetBatchHistory`           | query  | Historial blockchain (inmutable)           |
| `GetAllBatches`             | query  | Lista todos los lotes (CouchDB rich query) |
| `QueryBatchesByProducer`    | query  | Filtra por productor                       |
| `QueryBatchesByStatus`      | query  | Filtra por estado                          |
| `UpdateBatchCertifications` | invoke | Actualiza certificaciones                  |

### Actualizar el chaincode

Edita el código Go, incrementa `CC_VERSION` y `CC_SEQUENCE` en `network.sh`, y re-ejecuta:

```bash
./network.sh deploycc
docker restart agri-api
```

## Cliente Web

### Vistas

| Ruta             | Descripción                                          |
|------------------|------------------------------------------------------|
| `/`              | Dashboard con métricas y lotes recientes             |
| `/batches`       | Lista con búsqueda y filtro por estado               |
| `/batches/new`   | Formulario para crear lote                           |
| `/batches/:id`   | Detalle: info, productor, insumos, timeline          |
| `/admin`         | Estado de peers, chaincode, comandos de referencia   |

### Variables de entorno (agri-api)

| Variable          | Default                       | Descripción                |
|-------------------|-------------------------------|----------------------------|
| `PEER_ENDPOINT`   | `peer0.org1.example.com:7051` | Peer gateway               |
| `PEER_HOST_ALIAS` | `peer0.org1.example.com`      | Override TLS SNI           |
| `CRYPTO_PATH`     | `/crypto`                     | Ruta a crypto-config       |
| `CHANNEL_NAME`    | `mychannel`                   | Canal de Fabric            |
| `CHAINCODE_NAME`  | `agri-trace`                  | Nombre del chaincode       |
| `MSP_ID`          | `Org1MSP`                     | MSP de la organización     |
| `PORT`            | `3001`                        | Puerto de la API           |

### Desarrollo local (sin Docker)

```bash
# API
cd client/api && npm install && node src/index.js

# Frontend
cd client/web && npm install && npm run dev
# http://localhost:5173
```

## Consultas directas al chaincode (CLI)

```bash
# Query
docker exec \
  -e CORE_PEER_ADDRESS=peer0.org1.example.com:7051 \
  -e CORE_PEER_LOCALMSPID=Org1MSP \
  -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/users/Admin@org1.example.com/msp \
  -e CORE_PEER_TLS_ROOTCERT_FILE=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/peers/peer0.org1.example.com/tls/ca.crt \
  cli peer chaincode query -C mychannel -n agri-trace \
  -c '{"function":"GetAllBatches","Args":[]}'

# Invoke (requiere endorsement de ≥2 orgs)
docker exec \
  -e CORE_PEER_ADDRESS=peer0.org1.example.com:7051 \
  -e CORE_PEER_LOCALMSPID=Org1MSP \
  -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/users/Admin@org1.example.com/msp \
  cli peer chaincode invoke \
  -o orderer.example.com:7050 --channelID mychannel --name agri-trace \
  --tls --cafile $ORDERER_CA \
  --peerAddresses peer0.org1.example.com:7051 \
  --tlsRootCertFiles .../org1/peers/peer0.org1.example.com/tls/ca.crt \
  --peerAddresses peer0.org2.example.com:7051 \
  --tlsRootCertFiles .../org2/peers/peer0.org2.example.com/tls/ca.crt \
  -c '{"function":"InitLedger","Args":[]}'
```

## Notas

- **NodeOUs habilitados** en `crypto-config.yaml` — obligatorio para que los peers satisfagan la política `Readers: OR(admin, peer, client)`.
- **CouchDB** requerido — el chaincode usa rich queries (`GetQueryResult`). LevelDB no las soporta.
- **Política de endorsement** por defecto: mayoría de orgs (2 de 3). Todo invoke debe enviarse a ≥2 peers de orgs distintas.
- **TLS habilitado** en todos los nodos.
- Certificados de `cryptogen` válidos por 10 años. Para producción usar **Fabric CA**.

Ver [TROUBLESHOOTING.md](TROUBLESHOOTING.md) para solución de problemas comunes.
