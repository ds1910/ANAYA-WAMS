# WAMS Complete Flow (SRL + UML + DFD)

## 1. SRL (System Requirement Logic) Flow

### Core Actors
- SUPER_ADMIN
- ADMIN
- DEALER
- SUPPLIER

### End-to-End Feature Flow
1. User signs up/login using role-based auth.
2. JWT token is issued and role-based access is enforced.
3. Admin/Super Admin manages master data:
- Dealers
- Suppliers
- Products
- Raw Materials
4. Business users create/manage quotations (orders).
5. When quotation status changes to ACCEPTED:
- Event `quotation.approved` is triggered.
- Quotation is converted to Sale and stored in DB.
- Decision support report is generated from:
  - Current inventory snapshot
  - Past sales summary
- Report is saved for Admin review.
6. Admin can generate Forecast Reports based on past sales.
7. Admin can open Best Question Finder API to get key business answers.

---

## 2. UML Use Case Diagram

```mermaid
flowchart LR
  SA[SUPER_ADMIN]
  A[ADMIN]
  D[DEALER]
  S[SUPPLIER]

  U1((Signup/Login))
  U2((Manage Admins))
  U3((Manage Dealers/Suppliers))
  U4((Manage Products/Raw Materials))
  U5((Create/Update Quotations))
  U6((Approve Quotation))
  U7((Generate Decision Report))
  U8((View Sales))
  U9((Generate Forecast Report))
  U10((Best Question Finder))

  SA --> U1
  A --> U1
  D --> U1
  S --> U1

  SA --> U2
  SA --> U3
  A --> U3
  SA --> U4
  A --> U4

  SA --> U5
  A --> U5
  D --> U5
  S --> U5

  SA --> U6
  A --> U6

  SA --> U7
  A --> U7
  SA --> U8
  A --> U8
  SA --> U9
  A --> U9
  SA --> U10
  A --> U10
```

---

## 3. UML Sequence (Approved Order -> Sale + Report)

```mermaid
sequenceDiagram
  participant User as Admin
  participant API as Quotation API
  participant EVT as Event Bus
  participant SC as Sale Controller
  participant DB as MongoDB

  User->>API: PATCH /api/quotations/:id {status: ACCEPTED}
  API->>DB: Update quotation status
  API->>EVT: emit quotation.approved
  EVT->>SC: convertApprovedQuotationToSaleAndReport(quotationId)
  SC->>DB: Read quotation + inventory + recent sales
  SC->>DB: Insert sale (if not exists)
  SC->>DB: Upsert decision report
  API-->>User: Quotation updated successfully
```

---

## 4. UML Class View (High Level)

```mermaid
classDiagram
  class Admin {
    +fullName
    +email
    +passwordHash
    +role
    +isActive
  }

  class Dealer {
    +name
    +dealerCode
    +email
    +passwordHash
    +role
  }

  class Supplier {
    +name
    +supplierCode
    +email
    +passwordHash
    +role
  }

  class Product {
    +name
    +sku
    +unitPrice
    +stockQty
  }

  class RawMaterial {
    +name
    +materialCode
    +unitCost
    +availableQty
  }

  class Quotation {
    +quotationNumber
    +dealer
    +supplier
    +items[]
    +status
    +totalAmount
  }

  class Sale {
    +saleNumber
    +sourceQuotation
    +items[]
    +totalAmount
    +soldAt
  }

  class DecisionReport {
    +quotation
    +sale
    +inventorySnapshot
    +salesSummary
    +recommendation
  }

  class ForecastReport {
    +periodDays
    +summary
    +monthlyTrend
    +topSellingItems
    +recommendation
  }

  Dealer "1" --> "many" Quotation
  Supplier "1" --> "many" Quotation
  Quotation "1" --> "0..1" Sale
  Quotation "1" --> "0..1" DecisionReport
  Sale --> ForecastReport
```

---

## 5. DFD Level 0 (Context)

```mermaid
flowchart TD
  User[Users: Admin/Dealer/Supplier] -->|API Requests| WAMS[WAMS Backend System]
  WAMS -->|Responses| User
  WAMS -->|Read/Write| DB[(MongoDB)]
```

---

## 6. DFD Level 1 (Major Processes)

```mermaid
flowchart TD
  U[Users]
  P1[Auth & RBAC]
  P2[Master Data Management]
  P3[Quotation Management]
  P4[Order Approval Conversion]
  P5[Decision Support Report]
  P6[Forecast & Best Question Finder]
  D1[(Users Collection)]
  D2[(Master Data Collections)]
  D3[(Quotation Collection)]
  D4[(Sale Collection)]
  D5[(DecisionReport Collection)]
  D6[(ForecastReport Collection)]

  U --> P1
  P1 <--> D1

  U --> P2
  P2 <--> D2

  U --> P3
  P3 <--> D3

  P3 -->|Quotation ACCEPTED event| P4
  P4 <--> D4
  P4 --> P5
  P5 <--> D2
  P5 <--> D4
  P5 <--> D5

  U --> P6
  P6 <--> D4
  P6 <--> D6
```

---

## 7. Best Question Finder Feature

### Goal
Show the user/admin high-value business questions with computed answers from sales history.

### Endpoint
- GET `/api/forecast-reports/best-questions?periodDays=180`

### Output
- Top forecast question and answer
- Top selling item question and answer
- Top dealer by revenue question and answer
- Average order value question and answer

This can be shown directly in UI cards, chat-like insights, or dashboard panels.

---

## 8. All Feature Coverage Checklist

- Role-based signup/login with hashed passwords
- JWT authentication + role-based route authorization
- CRUD for Admin/Dealer/Supplier/Product/RawMaterial/Quotation
- Approved quotation -> Sale conversion
- Event-driven decision support generation
- Decision report storage and retrieval
- Sales viewing APIs
- Forecast report generation and retrieval
- Best question finder analytics endpoint
