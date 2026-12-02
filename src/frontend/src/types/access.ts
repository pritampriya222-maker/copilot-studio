export type PlatformRoleName = 
  | 'Platform Administrator' 
  | 'Agent Administrator' 
  | 'Agent Owner' 
  | 'Agent User' 
  | 'Auditor' 
  | 'GlobalAdmin' 
  | 'ComplianceAuditor' 
  | 'DepartmentLead' 
  | 'Employee';

export interface Role {
  id: string;
  name: PlatformRoleName;
  description: string;
  isSystemRole: boolean;
}

export interface Permission {
  id: string;
  code: string;
  module: string;
  description: string;
}

export interface UserRole {
  id: string;
  userId: string;
  roleId: string;
  role?: Role;
  assignedBy: string;
  assignedAtUtc: string;
}

export interface GroupRole {
  id: string;
  groupId: string;
  roleId: string;
  role?: Role;
  assignedBy: string;
  assignedAtUtc: string;
}

export type PrincipalType = 'User' | 'EntraGroup' | 'Department' | 'OrganizationWide';
export type PermissionLevel = 'Viewer' | 'User' | 'Contributor' | 'CoOwner' | 'Admin';
export type GrantedVia = 'PrimaryOwner' | 'DirectUserShare' | 'GroupShare' | 'DepartmentShare' | 'OrgWidePolicy';

export interface AgentShare {
  id: string;
  agentId: string;
  agentName?: string;
  sharedByUserId: string;
  sharedByName?: string;
  principalType: PrincipalType;
  principalId: string;
  principalDisplayName: string;
  permissionLevel: PermissionLevel;
  permissionCode?: string;
  sharedAtUtc: string;
  expiresAtUtc?: string;
  isRevoked?: boolean;
  revokedAtUtc?: string;
  revokedByUserId?: string;
  revokedByName?: string;
  revocationReason?: string;
}

export interface AgentAccess {
  id: string;
  agentId: string;
  userId: string;
  effectivePermission: PermissionLevel;
  grantedVia: GrantedVia;
  sourceShareId?: string;
  evaluatedAtUtc: string;
}
