'use strict';

const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── Data Files ──────────────────────────────────────────────────────────────
const LEDGER_FILE = path.join(__dirname, 'ledger.json');
const TX_FILE = path.join(__dirname, 'transactions.json');

function readLedger() {
    if (!fs.existsSync(LEDGER_FILE)) fs.writeFileSync(LEDGER_FILE, '{}');
    return JSON.parse(fs.readFileSync(LEDGER_FILE, 'utf8'));
}

function writeLedger(data) {
    fs.writeFileSync(LEDGER_FILE, JSON.stringify(data, null, 2));
}

function readTxLog() {
    if (!fs.existsSync(TX_FILE)) fs.writeFileSync(TX_FILE, '[]');
    return JSON.parse(fs.readFileSync(TX_FILE, 'utf8'));
}

function writeTxLog(data) {
    fs.writeFileSync(TX_FILE, JSON.stringify(data, null, 2));
}

function generateTxId() {
    return 'TX' + Math.random().toString(36).substr(2, 10).toUpperCase() + Date.now().toString(36).toUpperCase();
}

function logTransaction(fn, args, result, status) {
    const txLog = readTxLog();
    const blockNumber = txLog.length + 1;
    txLog.push({
        txId: generateTxId(),
        blockNumber,
        function: fn,
        args,
        result,
        status,
        channel: 'mychannel',
        chaincode: 'productverification',
        organization: 'Org1MSP',
        timestamp: new Date().toISOString()
    });
    writeTxLog(txLog);
    return blockNumber;
}

// ─── POST /register ───────────────────────────────────────────────────────────
app.post('/register', (req, res) => {
    const { productID, productName, manufacturer, manufactureDate, category } = req.body;

    if (!productID || !productName || !manufacturer || !manufactureDate) {
        return res.status(400).json({ success: false, error: 'Missing required fields' });
    }

    const ledger = readLedger();

    if (ledger[productID]) {
        logTransaction('RegisterProduct', [productID], 'DUPLICATE_ERROR', 'FAILED');
        return res.status(409).json({ success: false, error: `Product ${productID} already exists on ledger` });
    }

    const txId = generateTxId();
    const timestamp = new Date().toISOString();

    const product = {
        productID,
        productName,
        manufacturer,
        manufactureDate,
        category: category || 'General',
        owner: manufacturer,
        status: 'REGISTERED',
        history: [{ action: 'REGISTERED', by: manufacturer, timestamp }],
        txId,
        registeredAt: timestamp
    };

    ledger[productID] = product;
    writeLedger(ledger);

    const blockNumber = logTransaction('RegisterProduct', [productID, productName, manufacturer], 'SUCCESS', 'SUCCESS');
    product.blockNumber = blockNumber;

    res.json({ success: true, product, txId, blockNumber });
});

// ─── GET /verify/:id ─────────────────────────────────────────────────────────
app.get('/verify/:id', (req, res) => {
    const ledger = readLedger();
    const product = ledger[req.params.id];

    if (!product) {
        logTransaction('VerifyProduct', [req.params.id], 'NOT_FOUND', 'FAILED');
        return res.status(404).json({ success: false, authentic: false, error: 'Product not found on ledger' });
    }

    const txLog = readTxLog();
    const blockNumber = txLog.length;
    logTransaction('VerifyProduct', [req.params.id], 'SUCCESS', 'SUCCESS');

    if (product.status === 'RECALLED' || product.status === 'COUNTERFEIT') {
        return res.json({
            success: true, authentic: false, warning: true,
            status: product.status, recallReason: product.recallReason || '', product, blockNumber
        });
    }

    res.json({ success: true, authentic: true, product, txId: product.txId, blockNumber });
});

// ─── POST /transfer/:id ──────────────────────────────────────────────────────
app.post('/transfer/:id', (req, res) => {
    const { newOwner, transferredBy } = req.body;
    const ledger = readLedger();
    const product = ledger[req.params.id];

    if (!product) return res.status(404).json({ success: false, error: 'Product not found' });
    if (!newOwner) return res.status(400).json({ success: false, error: 'newOwner is required' });

    const previousOwner = product.owner;
    const txId = generateTxId();
    const timestamp = new Date().toISOString();

    product.owner = newOwner;
    product.status = 'TRANSFERRED';
    product.txId = txId;
    product.history.push({ action: 'TRANSFER', from: previousOwner, to: newOwner, by: transferredBy || previousOwner, timestamp });

    ledger[req.params.id] = product;
    writeLedger(ledger);

    const blockNumber = logTransaction('TransferOwnership', [req.params.id, newOwner], 'SUCCESS', 'SUCCESS');
    product.blockNumber = blockNumber;

    res.json({ success: true, message: `Ownership transferred from ${previousOwner} to ${newOwner}`, product, txId, blockNumber });
});

// ─── GET /products ────────────────────────────────────────────────────────────
app.get('/products', (req, res) => {
    const ledger = readLedger();
    const products = Object.values(ledger);
    logTransaction('GetAllProducts', [], `${products.length} records`, 'SUCCESS');
    res.json({ success: true, count: products.length, products });
});

// ─── POST /recall/:id ────────────────────────────────────────────────────────
app.post('/recall/:id', (req, res) => {
    const { reason, status } = req.body;
    const ledger = readLedger();
    const product = ledger[req.params.id];

    if (!product) return res.status(404).json({ success: false, error: 'Product not found' });

    const txId = generateTxId();
    const timestamp = new Date().toISOString();

    product.status = status === 'COUNTERFEIT' ? 'COUNTERFEIT' : 'RECALLED';
    product.recallReason = reason || 'No reason provided';
    product.txId = txId;
    product.history.push({ action: 'RECALLED', reason: product.recallReason, by: product.manufacturer, timestamp });

    ledger[req.params.id] = product;
    writeLedger(ledger);

    const blockNumber = logTransaction('RecallProduct', [req.params.id, reason], 'SUCCESS', 'SUCCESS');
    res.json({ success: true, product, txId, blockNumber });
});

// ─── POST /status/:id ────────────────────────────────────────────────────────
app.post('/status/:id', (req, res) => {
    const { newStatus } = req.body;
    const ledger = readLedger();
    const product = ledger[req.params.id];

    if (!product) return res.status(404).json({ success: false, error: 'Product not found' });

    const txId = generateTxId();
    const timestamp = new Date().toISOString();

    product.status = newStatus;
    product.txId = txId;
    product.history.push({ action: 'STATUS_UPDATE', newStatus, timestamp });

    ledger[req.params.id] = product;
    writeLedger(ledger);

    const blockNumber = logTransaction('UpdateProductStatus', [req.params.id, newStatus], 'SUCCESS', 'SUCCESS');
    res.json({ success: true, product, txId, blockNumber });
});

// ─── GET /ledger/raw ─────────────────────────────────────────────────────────
app.get('/ledger/raw', (req, res) => res.json(readLedger()));

// ─── GET /transactions/all ───────────────────────────────────────────────────
app.get('/transactions/all', (req, res) => res.json(readTxLog()));

// ─── Start Server ─────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`BlockVerify server running at http://localhost:${PORT}`));
