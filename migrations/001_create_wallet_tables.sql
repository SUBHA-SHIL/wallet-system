
CREATE TABLE wallets (
    id UUID PRIMARY KEY,

    user_id UUID NOT NULL UNIQUE,

    currency CHAR(3) NOT NULL DEFAULT 'INR',

    balance_paise BIGINT NOT NULL DEFAULT 0,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT wallets_balance_non_negative
        CHECK (balance_paise >= 0),

    CONSTRAINT wallets_currency_supported
        CHECK (currency = 'INR')
);


CREATE TABLE wallet_transactions (
    id UUID PRIMARY KEY,

    transaction_type TEXT NOT NULL,

    from_wallet_id UUID
        REFERENCES wallets(id),

    to_wallet_id UUID
        REFERENCES wallets(id),

    initiated_by_user_id UUID NOT NULL,

    amount_paise BIGINT NOT NULL,

    idempotency_key TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT wallet_transactions_type_valid
        CHECK (
            transaction_type IN (
                'DEPOSIT',
                'WITHDRAWAL',
                'TRANSFER'
            )
        ),

    CONSTRAINT wallet_transactions_amount_positive
        CHECK (amount_paise > 0),

    CONSTRAINT wallet_transactions_wallets_valid
        CHECK (
            (
                transaction_type = 'DEPOSIT'
                AND from_wallet_id IS NULL
                AND to_wallet_id IS NOT NULL
            )
            OR
            (
                transaction_type = 'WITHDRAWAL'
                AND from_wallet_id IS NOT NULL
                AND to_wallet_id IS NULL
            )
            OR
            (
                transaction_type = 'TRANSFER'
                AND from_wallet_id IS NOT NULL
                AND to_wallet_id IS NOT NULL
                AND from_wallet_id <> to_wallet_id
            )
        )
);


CREATE TABLE ledger_entries (
    id UUID PRIMARY KEY,

    transaction_id UUID NOT NULL
        REFERENCES wallet_transactions(id),

    wallet_id UUID NOT NULL
        REFERENCES wallets(id),

    amount_paise BIGINT NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT ledger_entries_amount_non_zero
        CHECK (amount_paise <> 0)
);


CREATE INDEX ledger_entries_wallet_created_idx
    ON ledger_entries(wallet_id, created_at DESC);


CREATE UNIQUE INDEX wallet_transactions_idempotency_idx
    ON wallet_transactions(
        initiated_by_user_id,
        idempotency_key
    )
    WHERE idempotency_key IS NOT NULL;
