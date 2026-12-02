from typing import Set, Optional
from sqlalchemy.orm import Session

from app.persistence.repositories import RbacRepository, AgentRepository, UserRepository, ConversationRepository
from app.domain.permissions import Permissions
from app.domain.enums import PrincipalType, PermissionLevel

class AuthorizationService:
    def __init__(self, db: Session):
        self.db = db
        self.rbac_repo = RbacRepository(db)
        self.agent_repo = AgentRepository(db)
        self.user_repo = UserRepository(db)
        self.conv_repo = ConversationRepository(db)

    def get_user_permissions(self, user_id: str) -> Set[str]:
        return self.rbac_repo.get_user_effective_permissions(user_id)

    def has_permission(self, user_id: str, permission_code: str) -> bool:
        perms = self.get_user_permissions(user_id)
        return permission_code in perms

    def can_user_view_agent(self, user_id: str, agent_id: str) -> bool:
        perms = self.get_user_permissions(user_id)
        if Permissions.AgentsReadAll in perms:
            return True
        if Permissions.AgentsRead not in perms:
            return False

        agent = self.agent_repo.get_with_details(agent_id)
        if not agent:
            return False

        if agent.created_by_user_id == user_id or any(o.user_id == user_id for o in agent.owners):
            return True

        shares = self.rbac_repo.get_active_shares_for_agent(agent_id)
        if not shares:
            return False

        user = self.user_repo.get_by_id(user_id)
        user_dept_id = str(user.department_id) if user and user.department_id else None

        for share in shares:
            if share.principal_type == PrincipalType.User.value and share.principal_id.lower() == str(user_id).lower():
                return True
            if share.principal_type == PrincipalType.OrganizationWide.value:
                return True
            if share.principal_type == PrincipalType.Department.value and user_dept_id and share.principal_id.lower() == user_dept_id.lower():
                return True
            if share.principal_type == PrincipalType.EntraGroup.value:
                if "all-contoso-staff" in share.principal_display_name.lower() or share.principal_id.lower() == "b1000000-0000-0000-0000-000000000008":
                    return True
                if user and user.department:
                    if user.department.name.lower() in share.principal_display_name.lower() or user.department.code.lower() in share.principal_display_name.lower():
                        return True

        return False

    def can_user_modify_agent(self, user_id: str, agent_id: str) -> bool:
        perms = self.get_user_permissions(user_id)
        if Permissions.AgentsUpdate not in perms:
            return False
        if Permissions.AgentsReadAll in perms:
            return True

        agent = self.agent_repo.get_with_details(agent_id)
        if not agent:
            return False

        if agent.created_by_user_id == user_id or any(o.user_id == user_id for o in agent.owners):
            return True

        shares = self.rbac_repo.get_active_shares_for_agent(agent_id)
        return any(
            s.principal_type == PrincipalType.User.value and
            s.principal_id.lower() == str(user_id).lower() and
            s.permission_level == PermissionLevel.CoOwner.value
            for s in shares
        )

    def can_user_share_agent(self, user_id: str, agent_id: str) -> bool:
        perms = self.get_user_permissions(user_id)
        if Permissions.AgentsShare not in perms:
            return False
        if Permissions.AgentsReadAll in perms:
            return True

        agent = self.agent_repo.get_with_details(agent_id)
        if not agent:
            return False

        if agent.created_by_user_id == user_id or any(o.user_id == user_id for o in agent.owners):
            return True

        shares = self.rbac_repo.get_active_shares_for_agent(agent_id)
        return any(
            s.principal_type == PrincipalType.User.value and
            s.principal_id.lower() == str(user_id).lower() and
            s.permission_level == PermissionLevel.CoOwner.value
            for s in shares
        )

    def can_user_revoke_agent_access(self, user_id: str, agent_id: str) -> bool:
        perms = self.get_user_permissions(user_id)
        if Permissions.AgentsRevokeAccess not in perms:
            return False
        if Permissions.AgentsReadAll in perms:
            return True

        agent = self.agent_repo.get_with_details(agent_id)
        if not agent:
            return False

        if agent.created_by_user_id == user_id or any(o.user_id == user_id for o in agent.owners):
            return True

        shares = self.rbac_repo.get_active_shares_for_agent(agent_id)
        return any(
            s.principal_type == PrincipalType.User.value and
            s.principal_id.lower() == str(user_id).lower() and
            s.permission_level == PermissionLevel.CoOwner.value
            for s in shares
        )

    def can_user_view_transcript(self, user_id: str, conversation_id: str) -> bool:
        perms = self.get_user_permissions(user_id)
        if Permissions.TranscriptsRead not in perms and Permissions.TranscriptsReadAll not in perms:
            return False
        if Permissions.TranscriptsReadAll in perms:
            return True

        conv = self.conv_repo.get_with_transcript(conversation_id)
        if not conv:
            return False
        if conv.user_id == user_id:
            return True

        agent = self.agent_repo.get_with_details(conv.agent_id)
        if agent and (agent.created_by_user_id == user_id or any(o.user_id == user_id for o in agent.owners)):
            return True

        return False

    def can_user_unmask_pii(self, user_id: str) -> bool:
        return self.has_permission(user_id, Permissions.TranscriptsUnmaskPii)
