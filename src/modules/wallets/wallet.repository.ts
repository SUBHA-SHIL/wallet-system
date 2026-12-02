import { pool } from "../../lib/db.js";
import { randomUUID } from "node:crypto";
import { NotFoundError, InsufficientFundsError } from "../../common/errors/app-errors.js";

type CreateWalletInput = {
    id: string;
    userId: string;
};

type DepositInput = {
    walletId: string;
    userId: string;
    amountPaise: string;
};

type WithdrawInput = {
    walletId: string;
    userId: string;
    amountPaise: string;
};

type WithdrawalWalletRow = {
    id: string;
    balance_paise: string;
};

type WalletRow = {
    id: string;
    user_id: string;
    currency: string;
    balance_paise: string;
    created_at: Date;
};

export type Wallet = {
    id: string;
    userId: string;
    currency: string;
    balancePaise: string;
    createdAt: string;
};

function mapWallet(row: WalletRow): Wallet {
    return {
        id: row.id,
        userId: row.user_id,
        currency: row.currency,
        balancePaise: row.balance_paise,
        createdAt: row.created_at.toISOString(),
    };
}

export const walletRepository = {
    async create(input: CreateWalletInput): Promise<Wallet | null> {
        const result = await pool.query<WalletRow>(
            `
        INSERT INTO wallets (
          id,
          user_id,
          currency,
          balance_paise
        )
        VALUES ($1, $2, 'INR', 0)
        ON CONFLICT (user_id) DO NOTHING
        RETURNING
          id,
          user_id,
          currency,
          balance_paise,
          created_at
      `,
            [input.id, input.userId],
        );

        const row = result.rows[0];

        if (!row) {
            return null;
        }

        return mapWallet(row);
    },

    async deposit(input: DepositInput) {
        const client = await pool.connect();

        const transactionId = randomUUID();
        const ledgerEntryId = randomUUID();

        try {
            await client.query("BEGIN");

            const walletResult = await client.query<{
                id: string;
                balance_paise: string;
            }>(
                `
        UPDATE wallets
        SET balance_paise = balance_paise + $1
        WHERE id = $2
          AND user_id = $3
        RETURNING id, balance_paise
      `,
                [
                    input.amountPaise,
                    input.walletId,
                    input.userId,
                ],
            );

            const wallet = walletResult.rows[0];

            if (!wallet) {
                throw new NotFoundError("Wallet not found");
            }

            const transactionResult = await client.query<{
                created_at: Date;
            }>(
                `
        INSERT INTO wallet_transactions (
          id,
          transaction_type,
          from_wallet_id,
          to_wallet_id,
          amount_paise,
          initiated_by_user_id
        )
        VALUES (
          $1,
          'DEPOSIT',
          NULL,
          $2,
          $3,
          $4
        )
        RETURNING created_at
      `,
                [
                    transactionId,
                    input.walletId,
                    input.amountPaise,
                    input.userId,
                ],
            );

            const transaction = transactionResult.rows[0];

            if (!transaction) {
                throw new Error(
                    "Transaction insert did not return a row",
                );
            }

            const createdAt = transaction.created_at;

            await client.query(
                `
        INSERT INTO ledger_entries (
          id,
          transaction_id,
          wallet_id,
          amount_paise
        )
        VALUES ($1, $2, $3, $4)
      `,
                [
                    ledgerEntryId,
                    transactionId,
                    input.walletId,
                    input.amountPaise,
                ],
            );

            await client.query("COMMIT");

            return {
                transactionId,
                walletId: wallet.id,
                amountPaise: input.amountPaise,
                balancePaise: wallet.balance_paise,
                createdAt: createdAt.toISOString(),
            };
        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        } finally {
            client.release();
        }
    },


    async withdraw(input: WithdrawInput) {
        const client = await pool.connect();

        const transactionId = randomUUID();
        const ledgerEntryId = randomUUID();

        try {
            await client.query("BEGIN");

            // Step 1: Find the wallet and lock its row.
            const walletResult = await client.query<WithdrawalWalletRow>(
                `
                SELECT id, balance_paise
                FROM wallets
                WHERE id = $1
                  AND user_id = $2
                FOR UPDATE
            `,
                [input.walletId, input.userId],
            );

            const wallet = walletResult.rows[0];

            if (!wallet) {
                throw new NotFoundError("Wallet not found");
            }

            // Step 2: Deduct money only if sufficient funds exist.
            const updateResult = await client.query<WithdrawalWalletRow>(
                `
                UPDATE wallets
                SET balance_paise = balance_paise - $1
                WHERE id = $2
                  AND user_id = $3
                  AND balance_paise >= $1
                RETURNING id, balance_paise
            `,
                [
                    input.amountPaise,
                    input.walletId,
                    input.userId,
                ],
            );

            const updatedWallet = updateResult.rows[0];

            if (!updatedWallet) {
                throw new InsufficientFundsError(
                    "Insufficient wallet balance",
                );
            }

            // Step 3: Record the withdrawal transaction.
            const transactionResult = await client.query<{
                created_at: Date;
            }>(
                `
                INSERT INTO wallet_transactions (
                    id,
                    transaction_type,
                    from_wallet_id,
                    to_wallet_id,
                    amount_paise,
                    initiated_by_user_id
                )
                VALUES (
                    $1,
                    'WITHDRAWAL',
                    $2,
                    NULL,
                    $3,
                    $4
                )
                RETURNING created_at
            `,
                [
                    transactionId,
                    input.walletId,
                    input.amountPaise,
                    input.userId,
                ],
            );

            const transaction = transactionResult.rows[0];

            if (!transaction) {
                throw new Error(
                    "Withdrawal transaction insert did not return a row",
                );
            }

            // Step 4: Record the negative ledger entry.
            await client.query(
                `
                INSERT INTO ledger_entries (
                    id,
                    transaction_id,
                    wallet_id,
                    amount_paise
                )
                VALUES ($1, $2, $3, $4)
            `,
                [
                    ledgerEntryId,
                    transactionId,
                    input.walletId,
                    `-${input.amountPaise}`,
                ],
            );

            // Step 5: Commit all changes.
            await client.query("COMMIT");

            return {
                transactionId,
                walletId: updatedWallet.id,
                amountPaise: input.amountPaise,
                balancePaise: updatedWallet.balance_paise,
                createdAt: transaction.created_at.toISOString(),
            };
        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        } finally {
            client.release();
        }
    },


};
