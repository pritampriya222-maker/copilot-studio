from typing import Optional
from fastapi import Depends, Header, HTTPException, status
from sqlalchemy.orm import Session

from app.persistence.database import get_db
from app.persistence.models import UserModel
from app.persistence.repositories import UserRepository

DEFAULT_ACTOR_USER_ID = "u1000000-0000-0000-0000-000000000001" # Sarah Connor (GlobalAdmin)

def get_current_user_id(
    x_simulated_user_id: Optional[str] = Header(None, alias="X-Simulated-User-Id"),
    x_simulated_user_email: Optional[str] = Header(None, alias="X-Simulated-User-Email"),
    db: Session = Depends(get_db)
) -> str:
    user_repo = UserRepository(db)

    if x_simulated_user_id:
        user = user_repo.get_by_id(x_simulated_user_id)
        if user:
            return user.id

    if x_simulated_user_email:
        user = user_repo.get_by_email(x_simulated_user_email)
        if user:
            return user.id

    # Fallback to default admin
    default_user = user_repo.get_by_id(DEFAULT_ACTOR_USER_ID)
    if default_user:
        return default_user.id

    # Fallback to first user in database
    first_user = db.query(UserModel).first()
    if first_user:
        return first_user.id

    return DEFAULT_ACTOR_USER_ID
