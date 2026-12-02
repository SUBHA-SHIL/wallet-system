import { randomUUID } from "node:crypto";

import { ConflictError, AppError } from "../../common/errors/app-errors.js";
import { walletRepository } from "./wallet.repository.js";

export const walletService = {
    async createWallet(userId: string) {
        const walletId = randomUUID();

        const wallet = await walletRepository.create({
            id: walletId,
            userId,
        });

        if (!wallet) {
            throw new ConflictError(
                "This user already has a wallet",
            );
        }

        return wallet;
    },

    async deposit(input: {
        walletId: string;
        userId: string;
        amountPaise: string;
    }) {
        if (!/^[0-9]+$/.test(input.amountPaise)) {
            throw new AppError(
                "amountPaise must be a positive integer string",
                400,
            );
        }

        const amount = BigInt(input.amountPaise);
        const maxBigInt = 9_223_372_036_854_775_807n;

        if (amount <= 0n || amount > maxBigInt) {
            throw new AppError(
                "amountPaise is outside the allowed range",
                400,
            );
        }

        return walletRepository.deposit(input);
    },


    async withdraw(input: {
        walletId: string;
        userId: string;
        amountPaise: string;
    }) {
        if (!/^[0-9]+$/.test(input.amountPaise)) {
            throw new AppError(
                "amountPaise must be a positive integer string",
                400,
            );
        }

        const amount = BigInt(input.amountPaise);
        const maxBigInt = 9_223_372_036_854_775_807n;

        if (amount <= 0n || amount > maxBigInt) {
            throw new AppError(
                "amountPaise is outside the allowed range",
                400,
            );
        }

        return walletRepository.withdraw(input);
    },


};
