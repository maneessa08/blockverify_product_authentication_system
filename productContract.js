'use strict';

const { Contract } = require('fabric-contract-api');

class ProductContract extends Contract {

    // ─── Helper: Check if product exists ────────────────────────────────────
    async ProductExists(ctx, productID) {
        const data = await ctx.stub.getState(productID);
        return data && data.length > 0;
    }

    // ─── Function 1: RegisterProduct ─────────────────────────────────────────
    async RegisterProduct(ctx, productID, productName, manufacturer, manufactureDate, category) {
        // Validate required fields
        if (!productID || !productName || !manufacturer || !manufactureDate) {
            throw new Error('Missing required fields: productID, productName, manufacturer, manufactureDate');
        }

        // Check for duplicate
        const exists = await this.ProductExists(ctx, productID);
        if (exists) {
            throw new Error(`Product ${productID} already exists on ledger`);
        }

        const txId = ctx.stub.getTxID();
        const timestamp = new Date().toISOString();

        const product = {
            productID,
            productName,
            manufacturer,
            manufactureDate,
            category: category || 'General',
            owner: manufacturer,
            status: 'REGISTERED',
            history: [
                {
                    action: 'REGISTERED',
                    by: manufacturer,
                    timestamp
                }
            ],
            txId,
            registeredAt: timestamp
        };

        await ctx.stub.putState(productID, Buffer.from(JSON.stringify(product)));
        return JSON.stringify(product);
    }

    // ─── Function 2: VerifyProduct ───────────────────────────────────────────
    async VerifyProduct(ctx, productID) {
        const data = await ctx.stub.getState(productID);

        if (!data || data.length === 0) {
            return JSON.stringify({
                success: false,
                authentic: false,
                error: 'Product not found on ledger'
            });
        }

        const product = JSON.parse(data.toString());

        if (product.status === 'RECALLED' || product.status === 'COUNTERFEIT') {
            return JSON.stringify({
                success: true,
                authentic: false,
                warning: true,
                status: product.status,
                recallReason: product.recallReason || 'No reason specified',
                product
            });
        }

        return JSON.stringify({
            success: true,
            authentic: true,
            product,
            txId: product.txId,
            blockNumber: product.blockNumber || 1
        });
    }

    // ─── Function 3: TransferOwnership ──────────────────────────────────────
    async TransferOwnership(ctx, productID, newOwner, transferredBy) {
        if (!productID || !newOwner) {
            throw new Error('productID and newOwner are required');
        }

        const data = await ctx.stub.getState(productID);
        if (!data || data.length === 0) {
            throw new Error(`Product ${productID} not found on ledger`);
        }

        const product = JSON.parse(data.toString());
        const previousOwner = product.owner;
        const txId = ctx.stub.getTxID();
        const timestamp = new Date().toISOString();

        product.owner = newOwner;
        product.status = 'TRANSFERRED';
        product.txId = txId;
        product.history.push({
            action: 'TRANSFER',
            from: previousOwner,
            to: newOwner,
            by: transferredBy || previousOwner,
            timestamp
        });

        await ctx.stub.putState(productID, Buffer.from(JSON.stringify(product)));
        return JSON.stringify({
            success: true,
            message: `Ownership transferred from ${previousOwner} to ${newOwner}`,
            product
        });
    }

    // ─── Function 4: GetAllProducts ──────────────────────────────────────────
    async GetAllProducts(ctx) {
        const iterator = await ctx.stub.getStateByRange('', '');
        const results = [];

        let res = await iterator.next();
        while (!res.done) {
            if (res.value && res.value.value) {
                try {
                    const record = JSON.parse(res.value.value.toString('utf8'));
                    results.push(record);
                } catch (e) {
                    // skip malformed records
                }
            }
            res = await iterator.next();
        }
        await iterator.close();

        return JSON.stringify({
            success: true,
            count: results.length,
            products: results
        });
    }

    // ─── Function 5: RecallProduct ───────────────────────────────────────────
    async RecallProduct(ctx, productID, reason, status) {
        const data = await ctx.stub.getState(productID);
        if (!data || data.length === 0) {
            throw new Error(`Product ${productID} not found`);
        }

        const product = JSON.parse(data.toString());
        const txId = ctx.stub.getTxID();
        const timestamp = new Date().toISOString();

        product.status = status === 'COUNTERFEIT' ? 'COUNTERFEIT' : 'RECALLED';
        product.recallReason = reason || 'No reason provided';
        product.txId = txId;
        product.history.push({
            action: 'RECALLED',
            reason: product.recallReason,
            by: product.manufacturer,
            timestamp
        });

        await ctx.stub.putState(productID, Buffer.from(JSON.stringify(product)));
        return JSON.stringify({ success: true, product });
    }

    // ─── Function 6: UpdateProductStatus ────────────────────────────────────
    async UpdateProductStatus(ctx, productID, newStatus) {
        const data = await ctx.stub.getState(productID);
        if (!data || data.length === 0) {
            throw new Error(`Product ${productID} not found`);
        }

        const product = JSON.parse(data.toString());
        const txId = ctx.stub.getTxID();
        const timestamp = new Date().toISOString();

        product.status = newStatus;
        product.txId = txId;
        product.history.push({
            action: 'STATUS_UPDATE',
            newStatus,
            timestamp
        });

        await ctx.stub.putState(productID, Buffer.from(JSON.stringify(product)));
        return JSON.stringify({ success: true, product });
    }
}

module.exports = ProductContract;
