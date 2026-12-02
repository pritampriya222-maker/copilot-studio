from enum import Enum

class PublicationStatus(str, Enum):
    Draft = "Draft"
    Published = "Published"
    Archived = "Archived"
    Suspended = "Suspended"

class DataClassification(str, Enum):
    Public = "Public"
    Internal = "Internal"
    Confidential = "Confidential"
    Restricted = "Restricted"

class SharingPolicy(str, Enum):
    PrivateToOwner = "PrivateToOwner"
    SpecificUsersAndGroups = "SpecificUsersAndGroups"
    DepartmentWide = "DepartmentWide"
    OrganizationWide = "OrganizationWide"

class EnvironmentType(str, Enum):
    Default = "Default"
    Production = "Production"
    Sandbox = "Sandbox"
    Trial = "Trial"

class OwnershipType(str, Enum):
    PrimaryCreator = "PrimaryCreator"
    CoOwner = "CoOwner"
    BusinessOwner = "BusinessOwner"
    TechnicalLead = "TechnicalLead"

class AgentVersionStatus(str, Enum):
    Draft = "Draft"
    Active = "Active"
    Published = "Published"
    Superseded = "Superseded"
    Archived = "Archived"

class PrincipalType(str, Enum):
    User = "User"
    EntraGroup = "EntraGroup"
    Department = "Department"
    OrganizationWide = "OrganizationWide"

class PermissionLevel(str, Enum):
    Viewer = "Viewer"
    User = "User"
    Contributor = "Contributor"
    CoOwner = "CoOwner"
    Admin = "Admin"

class GrantedVia(str, Enum):
    PrimaryOwner = "PrimaryOwner"
    DirectUserShare = "DirectUserShare"
    GroupShare = "GroupShare"
    DepartmentShare = "DepartmentShare"
    OrgWidePolicy = "OrgWidePolicy"

class ConversationStatus(str, Enum):
    Active = "Active"
    Completed = "Completed"
    Abandoned = "Abandoned"
    ErrorTerminated = "ErrorTerminated"

class ConversationOutcome(str, Enum):
    Resolved = "Resolved"
    Escalated = "Escalated"
    Abandoned = "Abandoned"
    Failed = "Failed"

class SenderType(str, Enum):
    User = "User"
    Agent = "Agent"
    System = "System"

class ToolType(str, Enum):
    PowerAutomateFlow = "PowerAutomateFlow"
    CustomConnector = "CustomConnector"
    OpenApiPlugin = "OpenApiPlugin"
    BotAction = "BotAction"

class TelemetryEventType(str, Enum):
    AgentRequest = "AgentRequest"
    AgentResponse = "AgentResponse"
    ConversationStarted = "ConversationStarted"
    ConversationCompleted = "ConversationCompleted"
    MessageSent = "MessageSent"
    MessageReceived = "MessageReceived"
    ModelInvoked = "ModelInvoked"
    ToolInvoked = "ToolInvoked"
    KnowledgeSourceAccessed = "KnowledgeSourceAccessed"
    DependencyCall = "DependencyCall"
    Error = "Error"
    Warning = "Warning"
    SecurityEvent = "SecurityEvent"
    AGENT_REQUEST = "AgentRequest"
    AGENT_RESPONSE = "AgentResponse"
    CONVERSATION_STARTED = "ConversationStarted"
    CONVERSATION_COMPLETED = "ConversationCompleted"
    MESSAGE_SENT = "MessageSent"
    MESSAGE_RECEIVED = "MessageReceived"
    MODEL_INVOKED = "ModelInvoked"
    TOOL_INVOKED = "ToolInvoked"
    KNOWLEDGE_SOURCE_ACCESSED = "KnowledgeSourceAccessed"
    DEPENDENCY_CALL = "DependencyCall"
    ERROR = "Error"
    WARNING = "Warning"
    SECURITY_EVENT = "SecurityEvent"

class TelemetrySeverity(str, Enum):
    Verbose = "Verbose"
    Information = "Information"
    Warning = "Warning"
    Error = "Error"
    Critical = "Critical"

class ProviderType(str, Enum):
    MockEnterpriseSimulator = "MockEnterpriseSimulator"
    MicrosoftEntraId = "MicrosoftEntraId"
    CopilotStudioDataverse = "CopilotStudioDataverse"
    AzureAppInsights = "AzureAppInsights"
    AzureMonitor = "AzureMonitor"
    MicrosoftPurview = "MicrosoftPurview"

class SyncStatusType(str, Enum):
    Healthy = "Healthy"
    Degraded = "Degraded"
    Failed = "Failed"
    NeverRun = "NeverRun"

class JobStatusType(str, Enum):
    Running = "Running"
    Completed = "Completed"
    Failed = "Failed"
    Cancelled = "Cancelled"

class EntraGroupType(str, Enum):
    Security = "Security"
    Microsoft365 = "Microsoft365"
    Distribution = "Distribution"
