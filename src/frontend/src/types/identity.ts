// Identity Domain Types
export interface Organization {
  id: string;
  externalTenantId: string;
  displayName: string;
  primaryDomain: string;
  createdAtUtc: string;
}

export interface Department {
  id: string;
  organizationId: string;
  externalDeptId?: string;
  code: string;
  name: string;
  departmentHeadUserId?: string;
  createdAtUtc: string;
}

export interface User {
  id: string;
  organizationId: string;
  departmentId?: string;
  department?: Department;
  externalObjectId: string;
  userPrincipalName: string;
  displayName: string;
  email: string;
  jobTitle?: string;
  accountEnabled: boolean;
  sourceTimestampUtc: string;
  ingestedAtUtc: string;
  lastSyncedAtUtc: string;
  isDeleted: boolean;
  avatarUrl?: string;
}

export type GroupType = 'Security' | 'Microsoft365' | 'Distribution';

export interface EntraGroup {
  id: string;
  organizationId: string;
  externalGroupId: string;
  displayName: string;
  mailNickname?: string;
  description?: string;
  groupType: GroupType;
  memberCount?: number;
  sourceTimestampUtc: string;
  ingestedAtUtc: string;
  lastSyncedAtUtc: string;
  isDeleted: boolean;
}
