# BlockVerify — Blockchain-Based Product Authenticity Verification System
## BCI3353 Blockchain Technology | CA23028 | UMPSA

---

## Project Structure

```
blockverify/
├── chaincode/
│   ├── productContract.js    ← Smart contract (Hyperledger Fabric chaincode)
│   ├── index.js              ← Chaincode entry point
│   └── package.json          ← Chaincode dependencies
│
└── application/
    ├── server.js             ← Express.js backend (REST API gateway)
    ├── package.json          ← Backend dependencies
    ├── ledger.json           ← World state simulation (auto-created)
    ├── transactions.json     ← Transaction log (auto-created)
    └── public/
        ├── index.html        ← Role-based web interface
        ├── style.css         ← Stylesheet
        └── app.js            ← Frontend JavaScript logic
```

---

## Setup & Run

### Requirements
- Node.js v18+
- npm

### Step 1: Install backend dependencies
```bash
cd application
npm install
```

### Step 2: Start the backend server
```bash
node server.js
```
Server runs at: **http://localhost:3000**

### Step 3: Open the application
Open your browser and navigate to:
```
http://localhost:3000
```

---

## Smart Contract Functions

| Function | Type | Description |
|---|---|---|
| `RegisterProduct()` | Invoke | Registers a new product on the blockchain ledger |
| `VerifyProduct()` | Query | Checks if a product is authentic, recalled, or not found |
| `TransferOwnership()` | Invoke | Transfers product ownership to a new party |
| `GetAllProducts()` | Query | Retrieves all products from the world state |
| `RecallProduct()` | Invoke | Marks a product as RECALLED or COUNTERFEIT |
| `UpdateProductStatus()` | Invoke | Updates product lifecycle status |

---

## Stakeholders & Roles

| Role | Access | Functions |
|---|---|---|
| **Manufacturer** | Register, Transfer, Recall, All Products, History, Ledger Explorer | Full access |
| **Retailer** | Verify, Transfer, All Products, History, Ledger Explorer | Distribution access |
| **Customer** | Verify, Browse Products, Transaction History | Read-only access |

---

## Hyperledger Fabric Components (Simulated)

| Component | Details |
|---|---|
| Channel | mychannel |
| Chaincode | productverification |
| Organizations | Org1MSP, Org2MSP |
| Peers | peer0.org1.example.com, peer0.org2.example.com |
| Orderer | orderer.example.com (Raft consensus) |
| CA | ca_org1, ca_org2, ca_orderer |
| World State | ledger.json (LevelDB simulation) |
| Transaction Log | transactions.json |

---

## Student Details
- **Name:** MANEESSA A/P CHANDRASEKARAN
- **Matric ID:** CA23028
- **Program:** Bachelor of Computer Science (Computer System & Networking) With Honours
- **Course:** BCI3353 Blockchain Technology
- **Session:** 2025/2026 Semester II
