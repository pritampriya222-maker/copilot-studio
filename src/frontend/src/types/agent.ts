import { User } from './identity';

export type PublicationStatus = 'Draft' | 'Published' | 'Archived' | 'Suspended';
export type DataClassification = 'Public' | 'Internal' | 'Confidential' | 'Restricted';
export type SharingPolicy = 'PrivateToOwner' | 'SpecificUsersAndGroups' | 'DepartmentWide' | 'OrganizationWide';
export type EnvironmentType = 'Default' | 'Production' | 'Sandbox' | 'Trial';
export type OwnershipType = 'PrimaryCreator' | 'CoOwner' | 'BusinessOwner' | 'TechnicalLead';
export type AgentVersionStatus = 'Draft' | 'Active' | 'Published' | 'Superseded' | 'Archived';

export interface AgentEnvironment {
  id: string;
  externalEnvironmentId: string;
  displayName: string;
  environmentType: EnvironmentType;
  region: string;
  isGoverned: boolean;
  lastSyncedAtUtc: string;
}

export interface AgentOwner {
  id?: string;
  agentId?: string;
  userId: string;
  user?: User;
  displayName?: string;
  email?: string;
  ownershipType: OwnershipType;
  isPrimary?: boolean;
  assignedAtUtc?: string;
}

export interface AgentVersion {
  id: string;
  agentId: string;
  externalVersionId?: string;
  versionNumber: string;
  status: AgentVersionStatus;
  createdByUserId: string;
  createdByName: string;
  createdByEmail: string;
  createdAtUtc: string;
  publishedByUserId?: string;
  publishedByName?: string;
  publishedAtUtc?: string;
  changelog?: string;
  configurationSnapshotJson?: string;
}

export interface AgentShareSummary {
  id: string;
  principalType: 'User' | 'EntraGroup' | 'Department' | 'OrganizationWide';
  principalId: string;
  principalDisplayName: string;
  permissionLevel: 'Reader' | 'User' | 'Contributor' | 'CoOwner';
  sharedAtUtc: string;
  sharedByName: string;
}

export interface AgentSummary {
  id: string;
  externalIdentifier?: string;
  displayName: string;
  description: string;
  publicationStatus: PublicationStatus;
  dataClassification: DataClassification;
  sharingPolicy: SharingPolicy;
  externalVersion?: string;
  sourceSystem?: string;
  changeHash?: string;

  // Creator
  creatorId?: string;
  creatorName?: string;
  creatorEmail?: string;

  // Owner
  primaryOwnerId?: string;
  primaryOwnerName?: string;
  primaryOwnerEmail?: string;

  // Department & Environment
  departmentId?: string;
  departmentName?: string;
  departmentCode?: string;

  environmentId: string;
  environmentName?: string;
  environmentType?: EnvironmentType;

  // Timestamps
  createdAtUtc?: string;
  lastModifiedAtUtc?: string;
  lastSyncedAtUtc?: string;
  lastActivityAtUtc?: string;

  // Usage & Health
  activeUsersCount?: number;
  totalConversationsCount?: number;
  totalMessagesCount?: number;
  healthStatus?: 'Healthy' | 'Degraded' | 'Critical' | string;
  errorRatePercentage?: number;
  averageLatencyMs?: number;

  // Backwards compatibility fields for existing components and mock data
  environment?: AgentEnvironment;
  createdByUser?: User;
  createdByUserId?: string;
  owners?: AgentOwner[];
  totalConversations?: number;
  activeUsers30d?: number;
  totalSharesCount?: number;
  isDeleted?: boolean;
  externalAgentId?: string;
  sourceTimestampUtc?: string;
  ingestedAtUtc?: string;
}

export interface AgentDetail {
  id: string;
  externalIdentifier: string;
  sourceSystem: string;
  displayName: string;
  description: string;
  publicationStatus: PublicationStatus;
  dataClassification: DataClassification;
  sharingPolicy: SharingPolicy;
  externalVersion: string;
  changeHash: string;

  // Creator & Owner
  creatorId: string;
  creatorName: string;
  creatorEmail: string;

  primaryOwnerId: string;
  primaryOwnerName: string;
  primaryOwnerEmail: string;

  // Department & Environment
  departmentId?: string;
  departmentName: string;
  departmentCode: string;

  environmentId: string;
  environmentName: string;
  region: string;
  environmentType: EnvironmentType;

  // Timestamps
  createdAtUtc: string;
  lastModifiedAtUtc: string;
  sourceTimestampUtc: string;
  ingestedAtUtc: string;
  lastSyncedAtUtc: string;
  lastActivityAtUtc?: string;

  // Live Metrics
  activeUsersCount: number;
  totalSessionsCount: number;
  totalMessagesCount: number;
  successRatePercentage: number;
  errorRatePercentage: number;
  averageLatencyMs: number;
  healthStatus: string;

  // Related Entities
  owners: AgentOwner[];
  versions: AgentVersion[];
  activeShares: AgentShareSummary[];
}

export interface AgentFilterParams {
  searchTerm?: string;
  status?: PublicationStatus;
  ownerUserId?: string;
  departmentId?: string;
  environmentId?: string;
  health?: string;
  createdFrom?: string;
  createdTo?: string;
  sortBy?: string;
  sortDescending?: boolean;
  pageNumber?: number;
  pageSize?: number;
}

export interface TransferOwnershipRequest {
  newOwnerUserId: string;
  justification?: string;
}

// For backwards-compatibility with existing component props:
export type Agent = AgentSummary;
