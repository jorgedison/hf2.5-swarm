#!/bin/bash
set -e

echo "###################################################"
echo "#         INSTALANDO HYPERLEDGER FABRIC 2.5       #"
echo "###################################################"

FABRIC_VERSION="2.5.3"
FABRICSamplesDir="$HOME/hyperledger/fabric"

mkdir -p "$FABRICSamplesDir"
cd "$FABRICSamplesDir"

curl -sSL https://raw.githubusercontent.com/hyperledger/fabric/main/scripts/install-fabric.sh \
  | bash -s -- --fabric-version "$FABRIC_VERSION" binary docker

FABRIC_BIN="$FABRICSamplesDir/fabric-samples/bin"

if ! grep -q "$FABRIC_BIN" "$HOME/.profile"; then
  echo "export PATH=\$PATH:$FABRIC_BIN" >> "$HOME/.profile"
fi

echo ""
echo "Instalacion completada."
echo "Ejecuta 'source ~/.profile' o abre una nueva terminal para activar los binarios."
echo "Verifica con: cryptogen version && configtxgen --version"
