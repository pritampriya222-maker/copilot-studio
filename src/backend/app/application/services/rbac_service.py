from typing import List, Optional
from sqlalchemy.orm import Session, joinedload

from app.persistence.models import RoleModel, PermissionModel, RolePermissionModel
from app.application.dtos import RoleDto, PermissionDto, UpdateRolePermissionsRequest
from app.domain.permissions import Permissions

class RbacService:
    def __init__(self, db: Session):
        self.db = db

    def _map_permission(self, perm: PermissionModel) -> PermissionDto:
        return PermissionDto(
            id=perm.id,
            code=perm.code,
            module=perm.module,
            description=perm.description
        )

    def _map_role(self, role: RoleModel) -> RoleDto:
        perm_dtos = [self._map_permission(rp.permission) for rp in role.role_permissions if rp.permission]
        return RoleDto(
            id=role.id,
            name=role.name,
            description=role.description,
            is_system_role=role.is_system_role,
            permissions=perm_dtos
        )

    def get_all_roles(self) -> List[RoleDto]:
        roles = (
            self.db.query(RoleModel)
            .options(joinedload(RoleModel.role_permissions).joinedload(RolePermissionModel.permission))
            .order_by(RoleModel.name)
            .all()
        )
        return [self._map_role(r) for r in roles]

    def get_all_permissions(self) -> List[PermissionDto]:
        perms = self.db.query(PermissionModel).order_by(PermissionModel.module, PermissionModel.code).all()
        return [self._map_permission(p) for p in perms]

    def update_role_permissions(self, role_id: str, request: UpdateRolePermissionsRequest) -> RoleDto:
        role = (
            self.db.query(RoleModel)
            .options(joinedload(RoleModel.role_permissions).joinedload(RolePermissionModel.permission))
            .filter(RoleModel.id == role_id)
            .first()
        )
        if not role:
            raise ValueError(f"Role with ID '{role_id}' not found.")

        # Clear existing permissions
        self.db.query(RolePermissionModel).filter(RolePermissionModel.role_id == role_id).delete()

        # Add new permissions
        for code in request.permission_codes:
            perm = self.db.query(PermissionModel).filter(PermissionModel.code == code).first()
            if perm:
                rp = RolePermissionModel(role_id=role_id, permission_id=perm.id)
                self.db.add(rp)

        self.db.commit()
        return self._map_role(role)
