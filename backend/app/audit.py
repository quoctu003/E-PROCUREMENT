from typing import Optional
from fastapi import Request
from sqlalchemy.orm import Session

from app.models import AuditLog, User


def log_audit(
    db: Session,
    action: str,
    actor: Optional[User] = None,
    actor_email: Optional[str] = None,
    actor_role: Optional[str] = None,
    company_id: Optional[int] = None,
    entity_type: Optional[str] = None,
    entity_id: Optional[int] = None,
    details: Optional[str] = None,
    request: Optional[Request] = None,
) -> AuditLog:
    ip = None
    if request and request.client:
        ip = request.client.host

    entry = AuditLog(
        actor_user_id=actor.id if actor else None,
        actor_email=actor.email if actor else actor_email,
        actor_role=actor.role if actor else actor_role,
        company_id=(actor.company_id if actor else company_id),
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        details=details,
        ip_address=ip,
    )
    db.add(entry)
    return entry
