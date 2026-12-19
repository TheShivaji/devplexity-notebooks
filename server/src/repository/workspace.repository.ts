import prisma from "../lib/db.js";
import type { Prisma } from "../generated/prisma/client.js";
import {
  createWorkspaceSchema,
  updateWorkspaceSchema,
  workspaceIdParamSchema,
  type CreateWorkspaceInput,
  type UpdateWorkspaceInput,
} from "../validators/workspace.validator.js";
import { z } from "zod";

export const workspaceSelect = {
  id: true,
  title: true,
  description: true,
  icon: true,
  defaultModel: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.WorkspaceSelect;

export type WorkspaceRecord = Prisma.WorkspaceGetPayload<{
  select: typeof workspaceSelect;
}>;

const userIdSchema = z.string().min(1, "User ID is required");

function ownedWorkspace(workspaceId: string, userId: string) {
  const parsed = workspaceIdParamSchema.parse({ workspaceId });
  return { id: parsed.workspaceId, userId: userIdSchema.parse(userId) };
}

export function findWorkspacesByUserId(userId: string) {
  return prisma.workspace.findMany({
    where: { userId: userIdSchema.parse(userId) },
    select: workspaceSelect,
    orderBy: { updatedAt: "desc" },
  });
}

export function findWorkspaceByIdAndUserId(workspaceId: string, userId: string) {
  return prisma.workspace.findFirst({
    where: ownedWorkspace(workspaceId, userId),
    select: workspaceSelect,
  });
}

export function createWorkspaceRecord(userId: string, data: CreateWorkspaceInput) {
  return prisma.workspace.create({
    data: {
      ...createWorkspaceSchema.parse(data),
      userId: userIdSchema.parse(userId),
    },
    select: workspaceSelect,
  });
}

export function updateWorkspaceRecord(
  workspaceId: string,
  userId: string,
  data: UpdateWorkspaceInput,
) {
  return prisma.workspace.update({
    where: ownedWorkspace(workspaceId, userId),
    data: updateWorkspaceSchema.parse(data),
    select: workspaceSelect,
  });
}

export function deleteWorkspaceRecord(workspaceId: string, userId: string) {
  return prisma.workspace.delete({
    where: ownedWorkspace(workspaceId, userId),
    select: { id: true },
  });
}
