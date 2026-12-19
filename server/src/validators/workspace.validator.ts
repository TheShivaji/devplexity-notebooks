import { z } from "zod";

export const CHAT_MODELS = ["gpt-4o-mini", "gpt-4o"] as const;

export const createWorkspaceSchema = z.strictObject({
    title: z.string().trim().min(1, "Title is required").max(120),
    description: z.string().trim().max(500).nullable().optional(),
    icon: z.string().trim().max(8).nullable().optional(),
    defaultModel: z.enum(CHAT_MODELS).optional(),
});


export const updateWorkspaceSchema = createWorkspaceSchema.partial().refine(
    (data) => Object.values(data).some((value) => value !== undefined),
    { message: "At least one field is required" },
);

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;
export type UpdateWorkspaceInput = z.infer<typeof updateWorkspaceSchema>;


export const workspaceIdParamSchema = z.strictObject({
    workspaceId: z.uuid("Invalid workspace ID"),
});
