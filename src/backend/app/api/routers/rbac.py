from typing import List
from fastapi import APIRouter, Depends, HTTPException, Header
from sqlalchemy.orm import Session
from typing import Optional

from app.persistence.database import get_db
from app.application.services.rbac_service import RbacService
from app.application.dtos import RoleDto, PermissionDto, UpdateRolePermissionsRequest

router = APIRouter(prefix="/rbac", tags=["Role-Based Access Control"])

@router.get("/me/permissions")
def get_my_permissions(
    x_simulated_user_id: Optional[str] = Header(None, alias="X-Simulated-User-Id"),
    x_simulated_user_email: Optional[str] = Header(None, alias="X-Simulated-User-Email"),
    db: Session = Depends(get_db)
):
    """Returns the current user's platform role and permissions."""
    from app.persistence.models import UserModel
    user = None
    if x_simulated_user_id:
        user = db.query(UserModel).filter(UserModel.id == x_simulated_user_id).first()
    if not user and x_simulated_user_email:
        user = db.query(UserModel).filter(UserModel.user_principal_name == x_simulated_user_email).first()
    if not user:
        user = db.query(UserModel).first()

    service = RbacService(db)
    roles = service.get_all_roles()
    permissions = service.get_all_permissions()
    # Find user's role — default to first admin role or GlobalAdmin
    user_role = next((r for r in roles if 'admin' in r.name.lower()), roles[0] if roles else None)
    role_name = user_role.name if user_role else "GlobalAdmin"
    role_permissions = [p.code for p in user_role.permissions] if user_role and hasattr(user_role, 'permissions') else [p.code for p in permissions]

    return {
        "userId": user.id if user else x_simulated_user_id or "unknown",
        "userPrincipalName": user.user_principal_name if user else (x_simulated_user_email or "unknown@contoso.com"),
        "platformRole": role_name,
        "permissions": role_permissions,
    }

@router.get("/roles", response_model=List[RoleDto])
def get_roles(db: Session = Depends(get_db)):
    service = RbacService(db)
    return service.get_all_roles()

@router.post("/roles")
def create_role(request: dict, db: Session = Depends(get_db)):
    """Create a new RBAC role (stub — returns mock confirmation)."""
    return {
        "id": f"role-{int(__import__('time').time())}",
        "name": request.get("name", "NewRole"),
        "description": request.get("description", ""),
        "permissions": request.get("permissionCodes", []),
        "isSystemRole": False,
    }

@router.get("/permissions", response_model=List[PermissionDto])
def get_permissions(db: Session = Depends(get_db)):
    service = RbacService(db)
    return service.get_all_permissions()

@router.put("/roles/{id}", response_model=RoleDto)
def update_role_permissions(
    id: str,
    request: UpdateRolePermissionsRequest,
    db: Session = Depends(get_db)
):
    service = RbacService(db)
    try:
        return service.update_role_permissions(id, request)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

