import type { FastifyInstance } from "fastify";

import { createWalletController, depositController, withdrawController } from "./wallet.controller.js";

export async function walletRoutes(app: FastifyInstance) {
    app.post<{
        Body: {
            userId: string;
        };
    }>("/", {
        schema: {
            body: {
                type: "object",
                required: ["userId"],
                additionalProperties: false,
                properties: {
                    userId: {
                        type: "string",
                        format: "uuid",
                    },
                },
            },
        },
    },
        createWalletController,
    );


    app.post<{
        Params: {
            walletId: string;
        };
        Body: {
            userId: string;
            amountPaise: string;
        };
    }>(
        "/:walletId/deposits",
        {
            schema: {
                params: {
                    type: "object",
                    required: ["walletId"],
                    properties: {
                        walletId: {
                            type: "string",
                            format: "uuid",
                        },
                    },
                },
                body: {
                    type: "object",
                    required: ["userId", "amountPaise"],
                    additionalProperties: false,
                    properties: {
                        userId: {
                            type: "string",
                            format: "uuid",
                        },
                        amountPaise: {
                            type: "string",
                            pattern: "^[0-9]+$",
                            maxLength: 19,
                        },
                    },
                },
            },
        },
        depositController,
    );

    app.post<{
        Params: {
            walletId: string;
        };
        Body: {
            userId: string;
            amountPaise: string;
        };
    }>(
        "/:walletId/withdrawals",
        {
            schema: {
                params: {
                    type: "object",
                    required: ["walletId"],
                    properties: {
                        walletId: {
                            type: "string",
                            format: "uuid",
                        },
                    },
                },
                body: {
                    type: "object",
                    required: ["userId", "amountPaise"],
                    additionalProperties: false,
                    properties: {
                        userId: {
                            type: "string",
                            format: "uuid",
                        },
                        amountPaise: {
                            type: "string",
                            pattern: "^[0-9]+$",
                            maxLength: 19,
                        },
                    },
                },
            },
        },
        withdrawController,
    );


}
