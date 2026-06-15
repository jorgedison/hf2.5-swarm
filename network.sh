#!/bin/bash
set -e

CHANNEL_NAME="mychannel"
COMPOSE_FILE="docker-compose.yaml"
FABRIC_CFG_PATH=${PWD}
CC_NAME="agri-trace"
CC_VERSION="1.3"
CC_SEQUENCE="4"
CC_PATH="/opt/gopath/src/github.com/hyperledger/fabric/peer/chaincode/agri-trace"

ORDERER_CA=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem

function printHelp() {
  echo "Uso: ./network.sh <comando>"
  echo ""
  echo "Comandos:"
  echo "  up           Genera cripto, levanta la red y crea el canal"
  echo "  down         Detiene la red y elimina contenedores, volumenes y artefactos"
  echo "  generate     Solo genera material criptografico y artefactos del canal"
  echo "  deploycc     Empaqueta, instala, aprueba y confirma el chaincode agri-trace"
  echo "  help         Muestra esta ayuda"
}

function checkPrereqs() {
  for tool in cryptogen configtxgen docker; do
    which "$tool" > /dev/null 2>&1 || {
      echo "Error: '$tool' no encontrado en PATH."
      [ "$tool" != "docker" ] && echo "  Ejecuta primero hyperledgerfabric.sh para instalar los binarios de Fabric."
      exit 1
    }
  done
}

function generateCrypto() {
  echo "==> Generando material criptografico..."
  rm -rf crypto-config
  cryptogen generate --config=./crypto-config.yaml
  echo "    Material criptografico generado."
}

function generateArtifacts() {
  echo "==> Generando artefactos del canal..."
  mkdir -p channel-artifacts

  export FABRIC_CFG_PATH=${PWD}

  configtxgen -profile ThreeOrgsOrdererGenesis \
    -channelID system-channel \
    -outputBlock ./channel-artifacts/genesis.block

  configtxgen -profile ThreeOrgsChannel \
    -outputCreateChannelTx ./channel-artifacts/channel.tx \
    -channelID "$CHANNEL_NAME"

  for org in Org1 Org2 Org3; do
    configtxgen -profile ThreeOrgsChannel \
      -outputAnchorPeersUpdate ./channel-artifacts/${org}MSPanchors.tx \
      -channelID "$CHANNEL_NAME" \
      -asOrg ${org}MSP
  done

  echo "    Artefactos generados en ./channel-artifacts/"
}

function networkUp() {
  docker-compose -f "$COMPOSE_FILE" up -d
  echo "==> Red iniciada. Esperando inicializacion de contenedores..."
  sleep 6

  createChannel
  joinChannel
  updateAnchorPeers
  echo ""
  echo "==> Red lista. Canal '$CHANNEL_NAME' creado y todos los peers unidos."
}

function createChannel() {
  echo "==> Creando canal '$CHANNEL_NAME'..."
  docker exec cli peer channel create \
    -o orderer.example.com:7050 \
    -c "$CHANNEL_NAME" \
    -f ./channel-artifacts/channel.tx \
    --tls --cafile "$ORDERER_CA" \
    --outputBlock ./channel-artifacts/"${CHANNEL_NAME}".block
  echo "    Canal creado."
}

function peerJoin() {
  local peer=$1 org=$2 mspid=$3
  echo "    Uniendo ${peer}.${org}.example.com..."
  docker exec \
    -e CORE_PEER_ADDRESS=${peer}.${org}.example.com:7051 \
    -e CORE_PEER_LOCALMSPID="$mspid" \
    -e CORE_PEER_TLS_ROOTCERT_FILE=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/${org}.example.com/peers/${peer}.${org}.example.com/tls/ca.crt \
    -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/${org}.example.com/users/Admin@${org}.example.com/msp \
    cli peer channel join -b ./channel-artifacts/"${CHANNEL_NAME}".block
}

function joinChannel() {
  echo "==> Uniendo peers al canal '$CHANNEL_NAME'..."
  peerJoin peer0 org1 Org1MSP
  peerJoin peer1 org1 Org1MSP
  peerJoin peer0 org2 Org2MSP
  peerJoin peer1 org2 Org2MSP
  peerJoin peer0 org3 Org3MSP
  peerJoin peer1 org3 Org3MSP
  echo "    Todos los peers unidos al canal."
}

function updateAnchorPeers() {
  echo "==> Actualizando anchor peers..."
  for entry in "peer0.org1.example.com:7051 Org1MSP org1" "peer0.org2.example.com:7051 Org2MSP org2" "peer0.org3.example.com:7051 Org3MSP org3"; do
    addr=$(echo $entry | cut -d' ' -f1)
    mspid=$(echo $entry | cut -d' ' -f2)
    org=$(echo $entry | cut -d' ' -f3)
    docker exec \
      -e CORE_PEER_ADDRESS="$addr" \
      -e CORE_PEER_LOCALMSPID="$mspid" \
      -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/${org}.example.com/users/Admin@${org}.example.com/msp \
      cli peer channel update \
      -o orderer.example.com:7050 \
      -c "$CHANNEL_NAME" \
      -f ./channel-artifacts/${mspid}anchors.tx \
      --tls --cafile "$ORDERER_CA"
  done
  echo "    Anchor peers actualizados."
}

function deployCC() {
  echo "==> Desplegando chaincode '$CC_NAME' v${CC_VERSION}..."

  echo "    [0/5] Generando go.sum (go mod tidy)..."
  docker exec cli bash -c "cd $CC_PATH && go mod tidy"

  echo "    [1/5] Empaquetando chaincode..."
  docker exec cli peer lifecycle chaincode package \
    /tmp/${CC_NAME}.tar.gz \
    --path "$CC_PATH" \
    --lang golang \
    --label ${CC_NAME}_${CC_VERSION}

  echo "    [2/5] Instalando en todos los peers..."
  for entry in "peer0.org1.example.com:7051 Org1MSP org1" "peer1.org1.example.com:7051 Org1MSP org1" \
               "peer0.org2.example.com:7051 Org2MSP org2" "peer1.org2.example.com:7051 Org2MSP org2" \
               "peer0.org3.example.com:7051 Org3MSP org3" "peer1.org3.example.com:7051 Org3MSP org3"; do
    addr=$(echo $entry | cut -d' ' -f1)
    mspid=$(echo $entry | cut -d' ' -f2)
    org=$(echo $entry | cut -d' ' -f3)
    peer=$(echo $addr | cut -d'.' -f1)
    echo "       instalando en ${addr}..."
    install_out=$(docker exec \
      -e CORE_PEER_ADDRESS="$addr" \
      -e CORE_PEER_LOCALMSPID="$mspid" \
      -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/${org}.example.com/users/Admin@${org}.example.com/msp \
      -e CORE_PEER_TLS_ROOTCERT_FILE=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/${org}.example.com/peers/${peer}.${org}.example.com/tls/ca.crt \
      cli peer lifecycle chaincode install /tmp/${CC_NAME}.tar.gz 2>&1) || {
      if echo "$install_out" | grep -q "already successfully installed"; then
        echo "       (ya instalado en ${addr}, continuando...)"
      else
        echo "$install_out"
        exit 1
      fi
    }
    [ -n "$install_out" ] && echo "$install_out"
  done

  echo "    [3/5] Obteniendo Package ID..."
  PKG_ID=$(docker exec \
    -e CORE_PEER_ADDRESS=peer0.org1.example.com:7051 \
    -e CORE_PEER_LOCALMSPID=Org1MSP \
    -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/users/Admin@org1.example.com/msp \
    cli peer lifecycle chaincode queryinstalled 2>&1 \
    | grep "${CC_NAME}_${CC_VERSION}" | sed -n 's/.*Package ID: \([^,]*\),.*/\1/p')

  if [ -z "$PKG_ID" ]; then
    echo "Error: no se pudo obtener el Package ID del chaincode."
    exit 1
  fi
  echo "       Package ID: $PKG_ID"

  echo "    [4/5] Aprobando para cada organizacion..."
  for entry in "peer0.org1.example.com:7051 Org1MSP org1" "peer0.org2.example.com:7051 Org2MSP org2" "peer0.org3.example.com:7051 Org3MSP org3"; do
    addr=$(echo $entry | cut -d' ' -f1)
    mspid=$(echo $entry | cut -d' ' -f2)
    org=$(echo $entry | cut -d' ' -f3)
    peer=$(echo $addr | cut -d'.' -f1)
    echo "       aprobando para ${mspid}..."
    docker exec \
      -e CORE_PEER_ADDRESS="$addr" \
      -e CORE_PEER_LOCALMSPID="$mspid" \
      -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/${org}.example.com/users/Admin@${org}.example.com/msp \
      -e CORE_PEER_TLS_ROOTCERT_FILE=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/${org}.example.com/peers/${peer}.${org}.example.com/tls/ca.crt \
      cli peer lifecycle chaincode approveformyorg \
      -o orderer.example.com:7050 \
      --channelID "$CHANNEL_NAME" \
      --name "$CC_NAME" \
      --version "$CC_VERSION" \
      --package-id "$PKG_ID" \
      --sequence "$CC_SEQUENCE" \
      --tls --cafile "$ORDERER_CA" \
      --waitForEventTimeout 300s
  done

  echo "    [5/5] Confirmando chaincode en el canal..."
  docker exec \
    -e CORE_PEER_ADDRESS=peer0.org1.example.com:7051 \
    -e CORE_PEER_LOCALMSPID=Org1MSP \
    -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/users/Admin@org1.example.com/msp \
    cli peer lifecycle chaincode commit \
    -o orderer.example.com:7050 \
    --channelID "$CHANNEL_NAME" \
    --name "$CC_NAME" \
    --version "$CC_VERSION" \
    --sequence "$CC_SEQUENCE" \
    --tls --cafile "$ORDERER_CA" \
    --peerAddresses peer0.org1.example.com:7051 \
    --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/peers/peer0.org1.example.com/tls/ca.crt \
    --peerAddresses peer0.org2.example.com:7051 \
    --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/peers/peer0.org2.example.com/tls/ca.crt \
    --peerAddresses peer0.org3.example.com:7051 \
    --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org3.example.com/peers/peer0.org3.example.com/tls/ca.crt

  echo ""
  echo "==> Chaincode '$CC_NAME' desplegado exitosamente."
  echo "    Inicializando ledger..."
  docker exec \
    -e CORE_PEER_ADDRESS=peer0.org1.example.com:7051 \
    -e CORE_PEER_LOCALMSPID=Org1MSP \
    -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/users/Admin@org1.example.com/msp \
    cli peer chaincode invoke \
    -o orderer.example.com:7050 \
    --channelID "$CHANNEL_NAME" \
    --name "$CC_NAME" \
    --tls --cafile "$ORDERER_CA" \
    --peerAddresses peer0.org1.example.com:7051 \
    --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/peers/peer0.org1.example.com/tls/ca.crt \
    --peerAddresses peer0.org2.example.com:7051 \
    --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/peers/peer0.org2.example.com/tls/ca.crt \
    -c '{"function":"InitLedger","Args":[]}'
  echo "==> Ledger inicializado con datos de prueba."
}

function networkDown() {
  docker-compose -f "$COMPOSE_FILE" down --volumes --remove-orphans 2>/dev/null || true
  docker rm -f $(docker ps -aq --filter "name=dev-*") 2>/dev/null || true
  docker rmi $(docker images "dev-*" -q) 2>/dev/null || true
  rm -rf crypto-config channel-artifacts
  echo "==> Red detenida y limpiada."
}

MODE=$1
shift || true

case "$MODE" in
  up)
    checkPrereqs
    generateCrypto
    generateArtifacts
    networkUp
    ;;
  down)
    networkDown
    ;;
  generate)
    checkPrereqs
    generateCrypto
    generateArtifacts
    ;;
  deploycc)
    deployCC
    ;;
  help|--help|-h)
    printHelp
    ;;
  *)
    printHelp
    exit 1
    ;;
esac
