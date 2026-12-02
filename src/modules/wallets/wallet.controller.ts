import type {
    FastifyReply,
    FastifyRequest,
} from "fastify";

import { walletService } from "./wallet.service.js";

type CreateWalletRequest = FastifyRequest<{
    Body: {
        userId: string;
    };
}>;

type DepositRequest = FastifyRequest<{
    Params: {
        walletId: string;
    };
    Body: {
        userId: string;
        amountPaise: string;
    };
}>;

type WithdrawRequest = FastifyRequest<{
    Params: {
        walletId: string;
    };
    Body: {
        userId: string;
        amountPaise: string;
    };
}>;

export async function createWalletController(
    request: CreateWalletRequest,
    reply: FastifyReply,
) {
    const { userId } = request.body;

    const wallet = await walletService.createWallet(userId);

    return reply.code(201).send({
        success: true,
        data: wallet,
    });
}

export async function depositController(
  request: DepositRequest,
  reply: FastifyReply,
) {
  const { walletId } = request.params;
  const { userId, amountPaise } = request.body;

  const result = await walletService.deposit({
    walletId,
    userId,
    amountPaise,
  });

  return reply.code(201).send({
    success: true,
    data: result,
  });
}

export async function withdrawController(
    request: WithdrawRequest,
    reply: FastifyReply,
) {
    const { walletId } = request.params;
    const { userId, amountPaise } = request.body;

    const result = await walletService.withdraw({
        walletId,
        userId,
        amountPaise,
    });

    return reply.code(201).send({
        success: true,
        data: result,
    });
}
