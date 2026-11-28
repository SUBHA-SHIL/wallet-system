# Transaction-Safe Wallet System

A backend wallet API built with Node.js, TypeScript, Fastify, and PostgreSQL. This project focuses on safe financial operations, database transactions, ledger-based accounting, and concurrency control.

## Overview

The Transaction-Safe Wallet System is a backend engineering practice project designed to demonstrate how financial operations can be implemented reliably.

The system allows users to create wallets and deposit funds. It stores monetary values in integer paise instead of floating-point numbers and uses PostgreSQL as the source of truth.

The project is being developed incrementally, with a focus on understanding database transactions, ACID properties, concurrency, and reliable financial data management.

## Features

### Implemented

- Create a wallet for a user
- Enforce one wallet per user
- Deposit money into a wallet
- Store monetary values in integer paise
- Validate request parameters and request bodies
- Prevent duplicate wallet creation
- Maintain wallet transaction records
- Maintain ledger entries
- Perform deposit operations within a database transaction
- Roll back failed deposit operations
- Centralized error handling
- Database health-check endpoint

### Planned

- Withdraw money from a wallet
- Transfer money between wallets
- Prevent negative wallet balances
- Atomic transfers between two wallets
- Safe handling of concurrent withdrawals and transfers
- Transaction idempotency using idempotency keys
- Transaction history API
- Authentication and authorization
- Automated concurrency tests

## Stack

| Technology | Purpose |
|---|---|
| Node.js | JavaScript runtime |
| TypeScript | Static typing |
| Fastify | HTTP server and API framework |
| PostgreSQL | Relational database and source of truth |
| node-postgres (`pg`) | PostgreSQL client |
| dotenv | Environment variable management |
| Zod / Fastify schemas | Request validation |
| Vitest | Planned automated testing |

## Architecture

The application follows a feature-based structure with separation of responsibilities.

### Request flow

```text
Client (Postman)
      |
      v
Fastify Route
      |
      v
Controller
      |
      v
Service
      |
      v
Repository
      |
      v
PostgreSQL
```

### Layer responsibilities

**Routes**

Define API endpoints and validate incoming requests.

**Controllers**

Extract request data, call the service, and return HTTP responses.

**Services**

Contain business logic and coordinate operations.

**Repositories**

Execute SQL queries and interact with PostgreSQL.

**Database**

Stores wallets, transaction records, and ledger entries.

### Deposit transaction flow

A deposit performs the following operations within one PostgreSQL transaction:

1. Begin transaction.
2. Increase the wallet balance.
3. Insert a wallet transaction record.
4. Insert a ledger entry.
5. Commit the transaction.

If any operation fails, the transaction is rolled back.

## Schema - ERD

The database currently contains three main tables:

- `wallets`
- `wallet_transactions`
- `ledger_entries`

### Entity Relationship Diagram

```mermaid
erDiagram
    WALLETS ||--o{ WALLET_TRANSACTIONS : "source wallet"
    WALLETS ||--o{ WALLET_TRANSACTIONS : "destination wallet"
    WALLETS ||--o{ LEDGER_ENTRIES : "has entries"
    WALLET_TRANSACTIONS ||--o{ LEDGER_ENTRIES : "records"

    WALLETS {
        UUID id PK
        UUID user_id UK
        CHAR currency
        BIGINT balance_paise
        TIMESTAMPTZ created_at
    }

    WALLET_TRANSACTIONS {
        UUID id PK
        TEXT transaction_type
        UUID from_wallet_id FK
        UUID to_wallet_id FK
        BIGINT amount_paise
        TEXT idempotency_key
        UUID initiated_by_user_id
        TIMESTAMPTZ created_at
    }

    LEDGER_ENTRIES {
        UUID id PK
        UUID transaction_id FK
        UUID wallet_id FK
        BIGINT amount_paise
        TIMESTAMPTZ created_at
    }
```

### Table descriptions

#### `wallets`

Stores wallet information and the current balance.

| Column | Description |
|---|---|
| `id` | Wallet UUID |
| `user_id` | Owner's user UUID |
| `currency` | Wallet currency, currently INR |
| `balance_paise` | Current balance in paise |
| `created_at` | Wallet creation timestamp |

Constraints:

- `id` is the primary key.
- `user_id` is unique.
- Balance cannot be negative.
- Currency is restricted to INR.

#### `wallet_transactions`

Stores financial transaction metadata.

| Column | Description |
|---|---|
| `id` | Transaction UUID |
| `transaction_type` | DEPOSIT, WITHDRAWAL, or TRANSFER |
| `from_wallet_id` | Source wallet, if applicable |
| `to_wallet_id` | Destination wallet, if applicable |
| `amount_paise` | Transaction amount |
| `idempotency_key` | Optional request idempotency key |
| `initiated_by_user_id` | User who initiated the operation |
| `created_at` | Transaction timestamp |

#### `ledger_entries`

Stores the financial effect of each transaction on a wallet.

| Column | Description |
|---|---|
| `id` | Ledger entry UUID |
| `transaction_id` | Associated transaction |
| `wallet_id` | Wallet affected |
| `amount_paise` | Signed amount in paise |
| `created_at` | Ledger entry timestamp |

Ledger conventions:

- Positive amount: money credited to a wallet.
- Negative amount: money debited from a wallet.
- A transfer will create two entries: one debit and one credit.
- Ledger entries are intended to be append-only.

## Concurrency

Concurrency is a critical concern in financial applications.

For example, consider a wallet with ₹1,000:

- Request A attempts to withdraw ₹800.
- Request B simultaneously attempts to withdraw ₹800.

Both requests must not succeed, because the wallet does not contain enough money to cover both withdrawals.

### Planned concurrency strategy

The project will use PostgreSQL transaction-safe operations.

#### Atomic balance updates

Balance changes will be performed directly in SQL rather than calculated in application memory.

Example:

```sql
UPDATE wallets
SET balance_paise = balance_paise - $1
WHERE id = $2
  AND balance_paise >= $1
RETURNING balance_paise;
```

The balance condition ensures that a withdrawal cannot reduce the balance below zero.

#### Row-level locking

For operations that require reading a balance before making a decision, PostgreSQL row-level locking can be used:

```sql
SELECT id, balance_paise
FROM wallets
WHERE id = $1
FOR UPDATE;
```

`FOR UPDATE` locks the selected wallet row until the transaction finishes.

#### Atomic transfers

Transfers will update both wallets within the same transaction.

The transfer must either:

- Debit the source wallet and credit the destination wallet, or
- Make neither change.

Wallet rows will be locked in a deterministic order to reduce the possibility of deadlocks.

### Concurrency testing

A planned test will issue two simultaneous withdrawals of ₹800 from a wallet containing ₹1,000.

Expected result:

- Exactly one withdrawal succeeds.
- The other withdrawal fails due to insufficient funds.
- The final wallet balance is ₹200.
- The ledger reflects only the successful withdrawal.

## Prerequisites

Install the following before running the project:

- Node.js (LTS recommended)
- npm
- PostgreSQL 16 or compatible version
- Git
- Postman

## Installation

Clone the repository:

```bash
git clone <repository-url>
```

Navigate to the project:

```bash
cd wallet-system
```

Install dependencies:

```bash
npm install
```

Create the PostgreSQL database:

```sql
CREATE DATABASE wallet_db;
```

Run the database migration:

```bash
psql -d wallet_db -f migrations/001_create_wallet_tables.sql
```

Configure the environment variables as described below.

Start the development server:

```bash
npm run dev
```

The API will be available at:

```text
http://localhost:3000
```

## Environment

Create a `.env` file in the project root:

```env
PORT=3000
DATABASE_URL=postgresql://postgres:your_password@localhost:5432/wallet_db
```

### Environment variables

| Variable | Description |
|---|---|
| `PORT` | HTTP server port |
| `DATABASE_URL` | PostgreSQL connection string |

Do not commit the `.env` file to version control.

An `.env.example` file should be provided with placeholder values.

## Endpoints

### Health checks

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Check API availability |
| GET | `/health/db` | Check PostgreSQL connectivity |

### Wallets

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/wallets` | Create a wallet |
| POST | `/api/v1/wallets/:walletId/deposits` | Deposit money |

### Planned endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/wallets/:walletId/withdrawals` | Withdraw money |
| POST | `/api/v1/transfers` | Transfer money between wallets |
| GET | `/api/v1/wallets/:walletId/transactions` | Retrieve transaction history |

## Examples

### Create a wallet

Request:

```http
POST /api/v1/wallets
Content-Type: application/json
```

```json
{
  "userId": "550e8400-e29b-41d4-a716-446655440000"
}
```

Successful response:

```json
{
  "success": true,
  "data": {
    "id": "generated-wallet-uuid",
    "userId": "550e8400-e29b-41d4-a716-446655440000",
    "currency": "INR",
    "balancePaise": "0",
    "createdAt": "2026-11-28T..."
  }
}
```

Expected status: `201 Created`

### Deposit money

Request:

```http
POST /api/v1/wallets/{walletId}/deposits
Content-Type: application/json
```

```json
{
  "userId": "550e8400-e29b-41d4-a716-446655440000",
  "amountPaise": "50000"
}
```

This deposits ₹500 into the wallet.

Successful response:

```json
{
  "success": true,
  "data": {
    "transactionId": "generated-transaction-uuid",
    "walletId": "wallet-uuid",
    "amountPaise": "50000",
    "balancePaise": "50000",
    "createdAt": "..."
  }
}
```

Expected status: `201 Created`

### Error response

```json
{
  "success": false,
  "error": {
    "message": "Request validation failed"
  }
}
```

Common status codes:

| Status | Meaning |
|---|---|
| `201` | Resource created |
| `400` | Invalid request |
| `404` | Wallet not found |
| `409` | Conflict, such as duplicate wallet |
| `500` | Internal server error |

## Project Structure

```text
wallet-system/
├── src/
│   ├── app.ts
│   ├── server.ts
│   ├── config/
│   ├── lib/
│   │   └── db.ts
│   ├── modules/
│   │   └── wallets/
│   │       ├── wallet.routes.ts
│   │       ├── wallet.controller.ts
│   │       ├── wallet.service.ts
│   │       └── wallet.repository.ts
│   └── common/
│       └── errors/
│           └── app-error.ts
├── migrations/
│   └── 001_create_wallet_tables.sql
├── .env.example
├── .gitignore
├── package.json
├── tsconfig.json
└── README.md
```

## Testing

Postman is currently used for manual API testing.

### Verified tests

- Health endpoint returns a successful response.
- Database health check succeeds.
- Wallet creation succeeds.
- Duplicate wallet creation returns `409 Conflict`.
- Invalid wallet request returns `400 Bad Request`.
- Deposit succeeds.
- Deposit updates the wallet balance.
- Deposit creates a transaction record.
- Deposit creates a ledger entry.
- Invalid deposit amounts are rejected.
- Nonexistent wallets return `404 Not Found`.

### Automated testing

Automated unit, integration, and concurrency tests are planned using Vitest.

## Security

Security considerations include:

- Use parameterized SQL queries to prevent SQL injection.
- Validate request parameters and bodies.
- Never accept wallet balances directly from the client.
- Store monetary amounts as integer paise.
- Enforce database constraints for critical invariants.
- Keep database credentials in environment variables.
- Do not expose internal database errors to API clients.
- Use database transactions for financial operations.
- Add authentication and authorization before production use.
- Derive the authenticated user identity from the authentication context rather than trusting a client-supplied `userId`.

**Note:** The current project is a learning implementation. Authentication, authorization, and production-grade financial controls are not yet implemented.

## Roadmap

- [x] Project setup
- [x] PostgreSQL connection
- [x] Wallet database schema
- [x] Wallet creation API
- [x] Deposit API
- [x] Transaction record for deposits
- [x] Ledger entry for deposits
- [ ] Withdrawal API
- [ ] Insufficient balance protection
- [ ] Atomic wallet transfers
- [ ] Row-level locking
- [ ] Concurrent withdrawal tests
- [ ] Transfer idempotency
- [ ] Transaction history API
- [ ] Authentication and authorization
- [ ] Automated integration tests
- [ ] Docker Compose setup
- [ ] API documentation

## Contributing

Contributions, suggestions, and feedback are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Make your changes.
4. Run type checking and tests.
5. Submit a pull request describing the changes.

For financial operations, include tests covering failure cases, transaction rollback, and concurrent requests whenever applicable.

## License

This project is currently unlicensed.

