from typing import Optional, List
from sqlalchemy.orm import Session

from app.persistence.models import UserModel, EntraGroupModel
from app.persistence.repositories import UserRepository
from app.application.dtos import UserDto, GroupDto, PaginationParams, PagedResult

class UserService:
    def __init__(self, db: Session):
        self.db = db
        self.user_repo = UserRepository(db)

    def _map_user(self, user: UserModel) -> UserDto:
        roles = [ur.role.name for ur in user.user_roles if ur.role]
        return UserDto(
            id=user.id,
            external_identifier=user.external_identifier,
            user_principal_name=user.user_principal_name,
            display_name=user.display_name,
            email=user.email,
            job_title=user.job_title,
            department_id=user.department_id,
            department_name=user.department.name if user.department else "",
            account_enabled=user.account_enabled,
            roles=roles,
            last_synced_at_utc=user.last_synced_at_utc
        )

    def _map_group(self, group: EntraGroupModel) -> GroupDto:
        return GroupDto(
            id=group.id,
            external_identifier=group.external_identifier,
            display_name=group.display_name,
            mail_nickname=group.mail_nickname,
            group_type=group.group_type,
            member_count=group.member_count,
            last_synced_at_utc=group.last_synced_at_utc
        )

    def get_users_paged(self, search_term: Optional[str], department_id: Optional[str], pagination: PaginationParams) -> PagedResult:
        items, total_count = self.user_repo.get_filtered_users(search_term, department_id, pagination)
        dtos = [self._map_user(u) for u in items]
        return PagedResult.create(dtos, total_count, pagination.page_number, pagination.page_size)

    def get_groups_paged(self, search_term: Optional[str], pagination: PaginationParams) -> PagedResult:
        items, total_count = self.user_repo.get_groups(search_term, pagination)
        dtos = [self._map_group(g) for g in items]
        return PagedResult.create(dtos, total_count, pagination.page_number, pagination.page_size)

    def get_user_by_id(self, user_id: str) -> Optional[UserDto]:
        user = self.user_repo.get_by_id(user_id)
        return self._map_user(user) if user else None

    def get_user_by_email(self, email: str) -> Optional[UserDto]:
        user = self.user_repo.get_by_email(email)
        return self._map_user(user) if user else None
