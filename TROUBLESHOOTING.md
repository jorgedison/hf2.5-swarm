# Troubleshooting — Hyperledger Fabric 2.5 / agri-trace

Problemas encontrados y resueltos durante el desarrollo de esta red.

---

## 1. `go.mod file not found` al empaquetar el chaincode

**Síntoma**
```
Error: failed to normalize chaincode path: ... go.mod file not found
```

**Causa**  
El archivo `go.sum` no existe en el directorio del chaincode dentro del contenedor CLI.

**Solución**  
Agregar un paso `go mod tidy` antes del package en `network.sh`:
```bash
docker exec cli bash -c "cd $CC_PATH && go mod tidy"
```

---

## 2. `cd: No such file or directory` en el CLI al acceder al chaincode

**Síntoma**  
```
bash: cd: /opt/gopath/.../chaincode/agri-trace: No such file or directory
```

**Causa**  
El contenedor CLI se levantó antes de que se agregara el volumen `./chaincode` al `docker-compose.yaml`.

**Solución**  
Forzar la recreación del contenedor para que monte el nuevo volumen:
```bash
docker-compose up -d --force-recreate cli
```

---

## 3. `implicit policy evaluation failed — 0 sub-policies satisfied` en todos los peers

**Síntoma**  
Los peers son rechazados por el servicio Deliver del orderer. El CLI no puede conectarse para `approveformyorg`.

**Causa**  
NodeOUs deshabilitados en `crypto-config.yaml`. Los certificados de peer no contienen `OU=peer`, por lo que no pueden satisfacer la política del canal `Readers: OR(admin, peer, client)`.

**Diagnóstico**  
Decodificar el bloque de configuración del canal y revisar las identidades de la política `Readers`:
```bash
peer channel fetch config /tmp/config_block.pb -c mychannel -o orderer.example.com:7050 --tls --cafile $ORDERER_CA
configtxlator proto_decode --input /tmp/config_block.pb --type common.Block | \
  jq '.data.data[0].payload.data.config.channel_group.groups.Application.groups.Org1MSP.policies.Readers'
```
Si las identidades son `ADMIN, PEER, CLIENT` (y no `MEMBER`), el canal requiere NodeOUs.

**Solución**  
Agregar `EnableNodeOUs: true` a cada org en `crypto-config.yaml`:
```yaml
PeerOrgs:
  - Name: Org1
    Domain: org1.example.com
    EnableNodeOUs: true   # ← obligatorio
```
Luego regenerar toda la red:
```bash
./network.sh down && ./network.sh up && ./network.sh deploycc
```

---

## 4. `timed out waiting for txid on all peers` en `approveformyorg`

**Síntoma**  
```
Error: timed out waiting for txid on all peers
```

**Causa**  
El peer se desconecta del servicio Deliver del orderer. Generalmente precede o acompaña al problema de NodeOUs (#3).

**Solución**  
Agregar `--waitForEventTimeout 300s` al comando `approveformyorg` y asegurarse de que NodeOUs estén habilitados (ver #3).

---

## 5. `ExecuteQuery not supported for leveldb`

**Síntoma**  
```
{"error":"chaincode response 500, error ejecutando query: GET_QUERY_RESULT failed: ExecuteQuery not supported for leveldb"}
```

**Causa**  
El chaincode usa rich queries CouchDB (`GetQueryResult`) pero los peers están configurados con LevelDB (el default).

**Solución**  
Agregar contenedores CouchDB al `docker-compose.yaml` y configurar cada peer con las variables correctas:
```yaml
- CORE_LEDGER_STATE_STATEDATABASE=CouchDB          # ← "STATEDATABASE", no "STATEDB"
- CORE_LEDGER_STATE_COUCHDBCONFIG_COUCHDBADDRESS=couchdb0.org1:5984
- CORE_LEDGER_STATE_COUCHDBCONFIG_USERNAME=admin
- CORE_LEDGER_STATE_COUCHDBCONFIG_PASSWORD=adminpw
- CORE_LEDGER_STATE_COUCHDBCONFIG_MAXRETRIESONSTARTUP=20
```

**Verificación**
```bash
docker logs peer0.org1.example.com 2>&1 | grep statedatabase
# debe mostrar: statedatabase: CouchDB
```

> **Nota:** La variable correcta es `CORE_LEDGER_STATE_STATEDATABASE` (Viper mapea `stateDatabase` del `core.yaml` a `statedatabase`). El nombre `STATEDB` no existe y el peer lo ignora silenciosamente.

---

## 6. `chaincode already successfully installed` al re-ejecutar deploycc

**Síntoma**  
```
Error: chaincode install failed with status: 500 - failed to invoke backing implementation of 'InstallChaincode': chaincode already successfully installed
```

**Causa**  
Fabric 2.5.x devuelve HTTP 500 si se intenta instalar un package ya instalado (no es idempotente).

**Solución**  
Capturar el error y continuar si contiene el texto `already successfully installed`:
```bash
install_out=$(docker exec ... peer lifecycle chaincode install ... 2>&1) || {
  if echo "$install_out" | grep -q "already successfully installed"; then
    echo "(ya instalado, continuando...)"
  else
    echo "$install_out"; exit 1
  fi
}
```

---

## 7. `InitLedger` devuelve status:200 pero los datos no se guardan

**Síntoma**  
`peer chaincode invoke InitLedger` retorna éxito pero `GetBatch BATCH-2026-001` devuelve "no encontrado". CouchDB muestra 0 documentos.

**Causa**  
El invoke solo envía a 1 peer (1 org), pero la política `/Channel/Application/Endorsement` requiere mayoría (2 de 3). El bloque se comete pero la transacción queda marcada `ENDORSEMENT_POLICY_FAILURE` y el RW set se descarta.

**Diagnóstico**
```bash
docker logs peer0.org1.example.com 2>&1 | grep "ENDORSEMENT_POLICY_FAILURE"
```

**Solución**  
Todo invoke (no query) debe incluir `--peerAddresses` de al menos 2 orgs distintas:
```bash
peer chaincode invoke ... \
  --peerAddresses peer0.org1.example.com:7051 \
  --tlsRootCertFiles .../org1/.../ca.crt \
  --peerAddresses peer0.org2.example.com:7051 \
  --tlsRootCertFiles .../org2/.../ca.crt \
  -c '{"function":"InitLedger","Args":[]}'
```

> El Fabric Gateway SDK (`submitTransaction` desde Node.js) colecta endorsements automáticamente — esto solo aplica a llamadas manuales con el CLI.

---

## 8. `Unexpected end of JSON input` en `GetAllBatches`

**Síntoma**  
```
{"error":"Unexpected end of JSON input"}
```

**Causa**  
`queryBatches` en el chaincode declara `var batches []*AgricultureBatch` (nil). Cuando el iterador no devuelve resultados, `contractapi` serializa `nil` como bytes vacíos (no `[]`). `JSON.parse("")` lanza error.

**Solución**  
Inicializar con `make` en lugar de declarar nil:
```go
// Antes
var batches []*AgricultureBatch

// Después
batches := make([]*AgricultureBatch, 0)
```

---

## 9. `10 ABORTED: failed to endorse transaction` al crear un lote

**Síntoma**  
```
10 ABORTED: failed to endorse transaction, see attached details for more info
```
En los logs del peer:
```
chaincode response 500, Error handling success response. Value did not match schema:
1. return.inputs: Invalid type. Expected: array, given: null
```

**Causa**  
`fabric-contract-api-go` valida el valor de retorno contra el schema del struct Go. Si algún campo slice (`Inputs`, `Certifications`, `Events`, `Documents`, `Metadata`) es `nil`, se serializa como `null` en JSON, que no satisface `"type": "array"`.

**Solución**  
Agregar una función `normalizeBatch` que garantiza que todos los slices sean no-nil, y llamarla en `CreateBatch`, `GetBatch` y `queryBatches`:

```go
func normalizeBatch(b *AgricultureBatch) {
    if b.Inputs == nil         { b.Inputs = []Input{} }
    if b.Events == nil         { b.Events = []TraceEvent{} }
    if b.Certifications == nil { b.Certifications = []string{} }
    if b.Producer.Certifications == nil { b.Producer.Certifications = []string{} }
    for i := range b.Events {
        if b.Events[i].Documents == nil { b.Events[i].Documents = []string{} }
        if b.Events[i].Metadata == nil  { b.Events[i].Metadata = map[string]string{} }
    }
}
```

En `CreateBatch`, normalizar antes de `PutState`. En `GetBatch` y `queryBatches`, normalizar después de `json.Unmarshal`.

---

## 10. Cambios en el código de la API no tienen efecto tras `docker restart`

**Síntoma**  
Se modifica un archivo `.js` en `client/api/src/`, se reinicia el contenedor, pero el comportamiento no cambia.

**Causa**  
El código fuente está baked en la imagen Docker durante el `build`. `docker restart` solo reinicia el contenedor con la imagen existente.

**Solución**  
Reconstruir la imagen:
```bash
docker-compose up -d --build agri-api
```

Para desarrollo iterativo, montar el código como volumen en `docker-compose.yaml`:
```yaml
agri-api:
  volumes:
    - ./client/api/src:/app/src  # hot-reload sin rebuild
```

---

## 11. Actualizar el chaincode — flujo completo

Cada cambio al código Go requiere un nuevo número de versión y secuencia:

1. Editar el código en `chaincode/agri-trace/`
2. Incrementar `CC_VERSION` y `CC_SEQUENCE` en `network.sh`
3. Ejecutar:
   ```bash
   ./network.sh deploycc
   docker restart agri-api
   ```

`deploycc` hace: package → install en 6 peers → approve × 3 orgs → commit → InitLedger.

> `InitLedger` siempre sobreescribe el lote demo `BATCH-2026-001`. Los lotes creados por el usuario en ejecuciones anteriores permanecen en el ledger (no se borran con el upgrade).

---

## 12. `return.events.0.documents: Invalid type. Expected: array, given: null` al agregar evento

**Síntoma**
```
Error handling success response. Value did not match schema:
1. return.events.0.documents: Invalid type. Expected: array, given: null
2. return.events.0.metadata: Invalid type. Expected: object, given: null
```

**Causa**
`AddEvent` agrega el nuevo evento al batch *después* de que `normalizeBatch` ya corrió (vía `GetBatch`). Los campos `Documents` y `Metadata` del evento nuevo quedan nil si el usuario no los envía.

**Solución**
Normalizar el evento recién construido antes de añadirlo al slice:
```go
if event.Documents == nil { event.Documents = []string{} }
if event.Metadata == nil  { event.Metadata = map[string]string{} }
batch.Events = append(batch.Events, event)
```
Aplicar lo mismo para el evento generado por `TransferCustody` (agregar `Documents: []string{}`).

---

## Referencia rápida de diagnóstico

```bash
# Estado de todos los contenedores
docker ps --format "table {{.Names}}\t{{.Status}}"

# Logs de un peer
docker logs peer0.org1.example.com 2>&1 | tail -50

# Logs del chaincode
docker logs dev-peer0.org1.example.com-agri-trace_1.2-<hash> 2>&1 | tail -30

# Verificar base de datos de estado
docker logs peer0.org1.example.com 2>&1 | grep statedatabase

# Inspeccionar CouchDB directamente
curl -s http://admin:adminpw@localhost:5984/_all_dbs
curl -s http://admin:adminpw@localhost:5984/mychannel_agri-trace/_all_docs

# Query directo al chaincode
docker exec \
  -e CORE_PEER_ADDRESS=peer0.org1.example.com:7051 \
  -e CORE_PEER_LOCALMSPID=Org1MSP \
  -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/users/Admin@org1.example.com/msp \
  -e CORE_PEER_TLS_ROOTCERT_FILE=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/peers/peer0.org1.example.com/tls/ca.crt \
  cli peer chaincode query -C mychannel -n agri-trace \
  -c '{"function":"GetAllBatches","Args":[]}'

# Healthcheck de la API
curl -s http://localhost:3001/health
```
