from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.persistence.database import get_db
from app.application.services.user_service import UserService
from app.application.dtos import PagedResult, UserDto, PaginationParams

router = APIRouter(prefix="", tags=["Users & Groups"])

@router.get("/users", response_model=PagedResult)
def get_users(
    searchTerm: Optional[str] = Query(None, alias="searchTerm"),
    departmentId: Optional[str] = Query(None, alias="departmentId"),
    pageNumber: int = Query(1, alias="pageNumber"),
    pageSize: int = Query(20, alias="pageSize"),
    db: Session = Depends(get_db)
):
    service = UserService(db)
    pagination = PaginationParams(page_number=pageNumber, page_size=pageSize)
    return service.get_users_paged(searchTerm, departmentId, pagination)

@router.get("/users/{id}", response_model=UserDto)
def get_user_by_id(id: str, db: Session = Depends(get_db)):
    service = UserService(db)
    user = service.get_user_by_id(id)
    if not user:
        raise HTTPException(status_code=404, detail=f"User '{id}' not found.")
    return user

@router.get("/groups", response_model=PagedResult)
def get_groups(
    searchTerm: Optional[str] = Query(None, alias="searchTerm"),
    pageNumber: int = Query(1, alias="pageNumber"),
    pageSize: int = Query(20, alias="pageSize"),
    db: Session = Depends(get_db)
):
    service = UserService(db)
    pagination = PaginationParams(page_number=pageNumber, page_size=pageSize)
    return service.get_groups_paged(searchTerm, pagination)
