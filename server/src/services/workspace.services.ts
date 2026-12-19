import { NotFoundError } from "../types/app-error.js";
import * as workspaceRepository from "../repository/workspace.repository.js";
import type { CreateWorkspaceInput, UpdateWorkspaceInput } from "../validators/workspace.validator.js";

export const getWorkspaceByUserId = (userId: string) =>
  workspaceRepository.findWorkspacesByUserId(userId);

export async function getWorkspaceById(workspaceId: string, userId: string) {
  const workspace = await workspaceRepository.findWorkspaceByIdAndUserId(workspaceId, userId);
  if (!workspace) throw new NotFoundError("Workspace not found");
  return workspace;
}

export const createWorkspace = (userId: string, data: CreateWorkspaceInput) =>
  workspaceRepository.createWorkspaceRecord(userId, data);

export async function updateWorkspace(workspaceId: string, userId: string, data: UpdateWorkspaceInput) {
  await getWorkspaceById(workspaceId, userId);
  return workspaceRepository.updateWorkspaceRecord(workspaceId, userId, data);
}

export async function deleteWorkspace(workspaceId: string, userId: string) {
  await getWorkspaceById(workspaceId, userId);
  return workspaceRepository.deleteWorkspaceRecord(workspaceId, userId);
}
