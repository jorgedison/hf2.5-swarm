package main

import (
	"encoding/json"
	"fmt"
	"time"

	"github.com/hyperledger/fabric-contract-api-go/contractapi"
)

// ─── Tipos de datos ──────────────────────────────────────────────────────────

type Location struct {
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
	Address   string  `json:"address"`
	Region    string  `json:"region"`
	Country   string  `json:"country"`
}

type Producer struct {
	ID          string   `json:"id"`
	Name        string   `json:"name"`
	TaxID       string   `json:"taxId"`
	FarmName    string   `json:"farmName"`
	Location    Location `json:"location"`
	Certifications []string `json:"certifications"`
	ContactEmail string  `json:"contactEmail"`
	ContactPhone string  `json:"contactPhone"`
}

type QualityControl struct {
	Temperature float64 `json:"temperature"`
	Humidity    float64 `json:"humidity"`
	pH          float64 `json:"ph"`
	Brix        float64 `json:"brix"`
	Appearance  string  `json:"appearance"`
	Grade       string  `json:"grade"`
	Inspector   string  `json:"inspector"`
	Notes       string  `json:"notes"`
}

type Input struct {
	Name        string `json:"name"`
	Type        string `json:"type"`
	Quantity    float64 `json:"quantity"`
	Unit        string  `json:"unit"`
	Supplier    string `json:"supplier"`
	LotNumber   string `json:"lotNumber"`
	AppliedDate string `json:"appliedDate"`
}

type TraceEvent struct {
	EventID     string         `json:"eventId"`
	EventType   string         `json:"eventType"`
	Timestamp   string         `json:"timestamp"`
	Actor       string         `json:"actor"`
	ActorOrg    string         `json:"actorOrg"`
	Location    Location       `json:"location"`
	Quality     QualityControl `json:"quality"`
	Description string         `json:"description"`
	Documents   []string       `json:"documents"`
	Metadata    map[string]string `json:"metadata"`
}

type AgricultureBatch struct {
	DocType        string       `json:"docType"`
	BatchID        string       `json:"batchId"`
	Product        string       `json:"product"`
	Variety        string       `json:"variety"`
	Producer       Producer     `json:"producer"`
	PlantingDate   string       `json:"plantingDate"`
	HarvestDate    string       `json:"harvestDate"`
	QuantityKg     float64      `json:"quantityKg"`
	Status         string       `json:"status"`
	CurrentCustody string       `json:"currentCustody"`
	CurrentLocation Location    `json:"currentLocation"`
	Inputs         []Input      `json:"inputs"`
	Events         []TraceEvent `json:"events"`
	Certifications []string     `json:"certifications"`
	CreatedAt      string       `json:"createdAt"`
	UpdatedAt      string       `json:"updatedAt"`
	CreatedBy      string       `json:"createdBy"`
}

// Posibles valores de Status
const (
	StatusPlanted     = "PLANTED"
	StatusGrowing     = "GROWING"
	StatusHarvested   = "HARVESTED"
	StatusProcessing  = "PROCESSING"
	StatusPacked      = "PACKED"
	StatusInTransit   = "IN_TRANSIT"
	StatusDistributed = "DISTRIBUTED"
	StatusSold        = "SOLD"
)

// Posibles tipos de evento
const (
	EventHarvest     = "HARVEST"
	EventCollection  = "COLLECTION"
	EventQC          = "QUALITY_CONTROL"
	EventProcessing  = "PROCESSING"
	EventPacking     = "PACKING"
	EventTransport   = "TRANSPORT"
	EventStorage     = "STORAGE"
	EventDistribution = "DISTRIBUTION"
	EventSale        = "SALE"
	EventInspection  = "INSPECTION"
)

// ─── Contrato ────────────────────────────────────────────────────────────────

type AgriTraceContract struct {
	contractapi.Contract
}

func now() string {
	return time.Now().UTC().Format(time.RFC3339)
}

// InitLedger carga datos de ejemplo al inicializar.
func (c *AgriTraceContract) InitLedger(ctx contractapi.TransactionContextInterface) error {
	batches := []AgricultureBatch{
		{
			DocType:  "batch",
			BatchID:  "BATCH-2026-001",
			Product:  "Tomate",
			Variety:  "Cherry Roma",
			Producer: Producer{
				ID:        "PROD-001",
				Name:      "Cooperativa Agricola Valle Verde",
				TaxID:     "20123456789",
				FarmName:  "Finca El Paraíso",
				Location:  Location{Latitude: -12.046374, Longitude: -77.042793, Address: "Km 45 Carretera Central", Region: "Lima", Country: "Peru"},
				Certifications: []string{"GlobalGAP", "Organic Peru"},
				ContactEmail: "info@valleverde.pe",
				ContactPhone: "+51 999 888 777",
			},
			PlantingDate: "2026-01-15",
			HarvestDate:  "2026-04-20",
			QuantityKg:   5000,
			Status:       StatusHarvested,
			CurrentCustody: "Cooperativa Agricola Valle Verde",
			CurrentLocation: Location{Latitude: -12.046374, Longitude: -77.042793, Address: "Km 45 Carretera Central", Region: "Lima", Country: "Peru"},
			Inputs: []Input{
				{Name: "Fertilizante NPK", Type: "fertilizer", Quantity: 50, Unit: "kg", Supplier: "AgroInsumos SAC", LotNumber: "FRT-2026-045", AppliedDate: "2026-02-01"},
				{Name: "Agua de riego", Type: "water", Quantity: 2000, Unit: "liters", Supplier: "Canal de riego local", LotNumber: "", AppliedDate: "2026-01-20"},
			},
			Events: []TraceEvent{
				{
					EventID:   "EVT-001",
					EventType: EventHarvest,
					Timestamp: "2026-04-20T08:00:00Z",
					Actor:     "Admin",
					ActorOrg:  "Org1MSP",
					Location:  Location{Latitude: -12.046374, Longitude: -77.042793, Address: "Km 45 Carretera Central", Region: "Lima", Country: "Peru"},
					Quality:   QualityControl{Temperature: 22.5, Humidity: 65, pH: 4.2, Brix: 8.5, Appearance: "Excelente", Grade: "A", Inspector: "Ing. Maria Lopez", Notes: "Cosecha en condiciones óptimas"},
					Description: "Cosecha inicial del lote BATCH-2026-001",
					Documents:   []string{"cosecha-cert-001.pdf"},
					Metadata:    map[string]string{"weatherCondition": "sunny", "harvestMethod": "manual"},
				},
			},
			Certifications: []string{"GlobalGAP", "Organic Peru"},
			CreatedAt:      "2026-04-20T08:00:00Z",
			UpdatedAt:      "2026-04-20T08:00:00Z",
			CreatedBy:      "Admin",
		},
	}

	for _, batch := range batches {
		data, err := json.Marshal(batch)
		if err != nil {
			return fmt.Errorf("error serializando lote %s: %w", batch.BatchID, err)
		}
		if err := ctx.GetStub().PutState(batch.BatchID, data); err != nil {
			return fmt.Errorf("error guardando lote %s: %w", batch.BatchID, err)
		}
	}
	return nil
}

// CreateBatch registra un nuevo lote agrícola en el ledger.
func (c *AgriTraceContract) CreateBatch(ctx contractapi.TransactionContextInterface, batchJSON string) (*AgricultureBatch, error) {
	var batch AgricultureBatch
	if err := json.Unmarshal([]byte(batchJSON), &batch); err != nil {
		return nil, fmt.Errorf("JSON inválido: %w", err)
	}

	if batch.BatchID == "" {
		return nil, fmt.Errorf("batchId es requerido")
	}

	exists, err := c.batchExists(ctx, batch.BatchID)
	if err != nil {
		return nil, err
	}
	if exists {
		return nil, fmt.Errorf("el lote %s ya existe", batch.BatchID)
	}

	clientID, err := ctx.GetClientIdentity().GetID()
	if err != nil {
		return nil, fmt.Errorf("error obteniendo identidad del cliente: %w", err)
	}
	mspID, err := ctx.GetClientIdentity().GetMSPID()
	if err != nil {
		return nil, fmt.Errorf("error obteniendo MSPID: %w", err)
	}

	ts := now()
	batch.DocType = "batch"
	batch.Status = StatusPlanted
	batch.Events = []TraceEvent{}
	if batch.Inputs == nil {
		batch.Inputs = []Input{}
	}
	if batch.Certifications == nil {
		batch.Certifications = []string{}
	}
	if batch.Producer.Certifications == nil {
		batch.Producer.Certifications = []string{}
	}
	batch.CreatedAt = ts
	batch.UpdatedAt = ts
	batch.CreatedBy = fmt.Sprintf("%s@%s", clientID, mspID)

	data, err := json.Marshal(batch)
	if err != nil {
		return nil, fmt.Errorf("error serializando lote: %w", err)
	}

	if err := ctx.GetStub().PutState(batch.BatchID, data); err != nil {
		return nil, fmt.Errorf("error guardando lote: %w", err)
	}

	ctx.GetStub().SetEvent("BatchCreated", data)
	return &batch, nil
}

// normalizeBatch ensures all slice fields are non-nil so the contract schema validator
// never sees a JSON null where it expects an array.
func normalizeBatch(b *AgricultureBatch) {
	if b.Inputs == nil {
		b.Inputs = []Input{}
	}
	if b.Events == nil {
		b.Events = []TraceEvent{}
	}
	if b.Certifications == nil {
		b.Certifications = []string{}
	}
	if b.Producer.Certifications == nil {
		b.Producer.Certifications = []string{}
	}
	for i := range b.Events {
		if b.Events[i].Documents == nil {
			b.Events[i].Documents = []string{}
		}
		if b.Events[i].Metadata == nil {
			b.Events[i].Metadata = map[string]string{}
		}
	}
}

// GetBatch retorna un lote por su ID.
func (c *AgriTraceContract) GetBatch(ctx contractapi.TransactionContextInterface, batchID string) (*AgricultureBatch, error) {
	data, err := ctx.GetStub().GetState(batchID)
	if err != nil {
		return nil, fmt.Errorf("error leyendo lote %s: %w", batchID, err)
	}
	if data == nil {
		return nil, fmt.Errorf("lote %s no encontrado", batchID)
	}

	var batch AgricultureBatch
	if err := json.Unmarshal(data, &batch); err != nil {
		return nil, fmt.Errorf("error deserializando lote: %w", err)
	}
	normalizeBatch(&batch)
	return &batch, nil
}

// AddEvent agrega un evento de trazabilidad a un lote.
func (c *AgriTraceContract) AddEvent(ctx contractapi.TransactionContextInterface, batchID string, eventJSON string) (*AgricultureBatch, error) {
	batch, err := c.GetBatch(ctx, batchID)
	if err != nil {
		return nil, err
	}

	var event TraceEvent
	if err := json.Unmarshal([]byte(eventJSON), &event); err != nil {
		return nil, fmt.Errorf("JSON de evento inválido: %w", err)
	}

	clientID, _ := ctx.GetClientIdentity().GetID()
	mspID, _ := ctx.GetClientIdentity().GetMSPID()

	if event.EventID == "" {
		txID := ctx.GetStub().GetTxID()
		event.EventID = fmt.Sprintf("EVT-%s", txID[:8])
	}
	event.Timestamp = now()
	event.Actor = clientID
	event.ActorOrg = mspID
	if event.Documents == nil {
		event.Documents = []string{}
	}
	if event.Metadata == nil {
		event.Metadata = map[string]string{}
	}

	batch.Events = append(batch.Events, event)
	batch.UpdatedAt = event.Timestamp

	// Actualizar status según tipo de evento
	switch event.EventType {
	case EventHarvest:
		batch.Status = StatusHarvested
	case EventCollection:
		batch.Status = StatusProcessing
	case EventProcessing:
		batch.Status = StatusProcessing
	case EventPacking:
		batch.Status = StatusPacked
	case EventTransport:
		batch.Status = StatusInTransit
		batch.CurrentLocation = event.Location
	case EventDistribution:
		batch.Status = StatusDistributed
	case EventSale:
		batch.Status = StatusSold
	}

	data, err := json.Marshal(batch)
	if err != nil {
		return nil, fmt.Errorf("error serializando lote: %w", err)
	}

	if err := ctx.GetStub().PutState(batchID, data); err != nil {
		return nil, fmt.Errorf("error actualizando lote: %w", err)
	}

	ctx.GetStub().SetEvent("EventAdded", data)
	return batch, nil
}

// TransferCustody transfiere la custodia del lote a un nuevo actor.
func (c *AgriTraceContract) TransferCustody(ctx contractapi.TransactionContextInterface, batchID string, newCustody string, locationJSON string) (*AgricultureBatch, error) {
	batch, err := c.GetBatch(ctx, batchID)
	if err != nil {
		return nil, err
	}

	var location Location
	if err := json.Unmarshal([]byte(locationJSON), &location); err != nil {
		return nil, fmt.Errorf("JSON de ubicación inválido: %w", err)
	}

	clientID, _ := ctx.GetClientIdentity().GetID()
	mspID, _ := ctx.GetClientIdentity().GetMSPID()
	ts := now()

	transferEvent := TraceEvent{
		EventID:     fmt.Sprintf("EVT-TRANSFER-%s", ctx.GetStub().GetTxID()[:8]),
		EventType:   "CUSTODY_TRANSFER",
		Timestamp:   ts,
		Actor:       clientID,
		ActorOrg:    mspID,
		Location:    location,
		Description: fmt.Sprintf("Transferencia de custodia de '%s' a '%s'", batch.CurrentCustody, newCustody),
		Documents:   []string{},
		Metadata:    map[string]string{"previousCustody": batch.CurrentCustody, "newCustody": newCustody},
	}

	batch.CurrentCustody = newCustody
	batch.CurrentLocation = location
	batch.Events = append(batch.Events, transferEvent)
	batch.UpdatedAt = ts

	data, err := json.Marshal(batch)
	if err != nil {
		return nil, fmt.Errorf("error serializando lote: %w", err)
	}

	if err := ctx.GetStub().PutState(batchID, data); err != nil {
		return nil, fmt.Errorf("error actualizando lote: %w", err)
	}

	ctx.GetStub().SetEvent("CustodyTransferred", data)
	return batch, nil
}

// GetBatchHistory retorna el historial completo de cambios de un lote.
func (c *AgriTraceContract) GetBatchHistory(ctx contractapi.TransactionContextInterface, batchID string) ([]map[string]interface{}, error) {
	it, err := ctx.GetStub().GetHistoryForKey(batchID)
	if err != nil {
		return nil, fmt.Errorf("error obteniendo historial de %s: %w", batchID, err)
	}
	defer it.Close()

	var history []map[string]interface{}
	for it.HasNext() {
		record, err := it.Next()
		if err != nil {
			return nil, fmt.Errorf("error iterando historial: %w", err)
		}

		entry := map[string]interface{}{
			"txId":      record.TxId,
			"timestamp": record.Timestamp,
			"isDelete":  record.IsDelete,
		}

		if !record.IsDelete {
			var batch AgricultureBatch
			if err := json.Unmarshal(record.Value, &batch); err == nil {
				entry["value"] = batch
			}
		}
		history = append(history, entry)
	}
	return history, nil
}

// QueryBatchesByProducer retorna todos los lotes de un productor usando rich query (CouchDB).
func (c *AgriTraceContract) QueryBatchesByProducer(ctx contractapi.TransactionContextInterface, producerID string) ([]*AgricultureBatch, error) {
	query := fmt.Sprintf(`{"selector":{"docType":"batch","producer.id":"%s"}}`, producerID)
	return c.queryBatches(ctx, query)
}

// QueryBatchesByStatus retorna lotes filtrados por estado.
func (c *AgriTraceContract) QueryBatchesByStatus(ctx contractapi.TransactionContextInterface, status string) ([]*AgricultureBatch, error) {
	query := fmt.Sprintf(`{"selector":{"docType":"batch","status":"%s"}}`, status)
	return c.queryBatches(ctx, query)
}

// QueryBatchesByProduct retorna lotes filtrados por producto.
func (c *AgriTraceContract) QueryBatchesByProduct(ctx contractapi.TransactionContextInterface, product string) ([]*AgricultureBatch, error) {
	query := fmt.Sprintf(`{"selector":{"docType":"batch","product":"%s"}}`, product)
	return c.queryBatches(ctx, query)
}

// GetAllBatches retorna todos los lotes del ledger.
func (c *AgriTraceContract) GetAllBatches(ctx contractapi.TransactionContextInterface) ([]*AgricultureBatch, error) {
	query := `{"selector":{"docType":"batch"}}`
	return c.queryBatches(ctx, query)
}

// UpdateBatchCertifications actualiza las certificaciones de un lote.
func (c *AgriTraceContract) UpdateBatchCertifications(ctx contractapi.TransactionContextInterface, batchID string, certificationsJSON string) (*AgricultureBatch, error) {
	batch, err := c.GetBatch(ctx, batchID)
	if err != nil {
		return nil, err
	}

	var certs []string
	if err := json.Unmarshal([]byte(certificationsJSON), &certs); err != nil {
		return nil, fmt.Errorf("JSON de certificaciones inválido: %w", err)
	}

	batch.Certifications = certs
	batch.UpdatedAt = now()

	data, err := json.Marshal(batch)
	if err != nil {
		return nil, fmt.Errorf("error serializando lote: %w", err)
	}

	return batch, ctx.GetStub().PutState(batchID, data)
}

// ─── Helpers privados ────────────────────────────────────────────────────────

func (c *AgriTraceContract) batchExists(ctx contractapi.TransactionContextInterface, batchID string) (bool, error) {
	data, err := ctx.GetStub().GetState(batchID)
	if err != nil {
		return false, err
	}
	return data != nil, nil
}

func (c *AgriTraceContract) queryBatches(ctx contractapi.TransactionContextInterface, query string) ([]*AgricultureBatch, error) {
	it, err := ctx.GetStub().GetQueryResult(query)
	if err != nil {
		return nil, fmt.Errorf("error ejecutando query: %w", err)
	}
	defer it.Close()

	batches := make([]*AgricultureBatch, 0)
	for it.HasNext() {
		record, err := it.Next()
		if err != nil {
			return nil, fmt.Errorf("error iterando resultados: %w", err)
		}
		var batch AgricultureBatch
		if err := json.Unmarshal(record.Value, &batch); err != nil {
			return nil, fmt.Errorf("error deserializando lote: %w", err)
		}
		normalizeBatch(&batch)
		batches = append(batches, &batch)
	}
	return batches, nil
}

// ─── Main ────────────────────────────────────────────────────────────────────

func main() {
	cc, err := contractapi.NewChaincode(&AgriTraceContract{})
	if err != nil {
		panic(fmt.Sprintf("error creando chaincode: %v", err))
	}
	if err := cc.Start(); err != nil {
		panic(fmt.Sprintf("error iniciando chaincode: %v", err))
	}
}
