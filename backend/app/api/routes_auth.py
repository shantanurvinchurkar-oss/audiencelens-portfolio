"""Sign-in endpoints. Demo login lets reviewers switch roles in one click."""

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select

from app.ai.assistant import RateLimiter
from app.auth.deps import CurrentUser
from app.auth.permissions import ROLE_CAPABILITIES, ROLE_LABELS, Capability, capabilities_for
from app.auth.security import create_token, verify_password
from app.core.config import get_settings
from app.db import DbSession
from app.models import User

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=200)


class DemoLoginRequest(BaseModel):
    role: str


class UserOut(BaseModel):
    id: int
    email: str
    display_name: str
    role: str
    role_label: str
    capabilities: list[str]


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


LOGIN_ATTEMPTS_PER_MINUTE = 10
login_limiter = RateLimiter()  # per email, slows password guessing


def _user_out(u: User) -> UserOut:
    return UserOut(
        id=u.id,
        email=u.email,
        display_name=u.display_name,
        role=u.role,
        role_label=ROLE_LABELS.get(u.role, u.role),
        capabilities=sorted(c.value for c in capabilities_for(u.role)),
    )


def _token(u: User) -> TokenResponse:
    return TokenResponse(access_token=create_token(u.id, u.role), user=_user_out(u))


@router.post("/login", response_model=TokenResponse)
def login(body: LoginRequest, db: DbSession) -> TokenResponse:
    email = body.email.lower()
    if not login_limiter.allow(email, LOGIN_ATTEMPTS_PER_MINUTE):
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS, "Too many sign-in attempts. Try again in a minute."
        )
    user = db.scalar(select(User).where(User.email == email))
    if user is None or not user.is_active or not verify_password(body.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password")
    return _token(user)


@router.post("/demo-login", response_model=TokenResponse)
def demo_login(body: DemoLoginRequest, db: DbSession) -> TokenResponse:
    """Sign in as the demo user for a role. Disabled when DEMO_MODE=false."""
    if not get_settings().demo_mode:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Demo login is disabled")
    if body.role not in ROLE_LABELS:
        raise HTTPException(422, "Unknown role")
    user = db.scalar(
        select(User).where(User.role == body.role, User.is_active.is_(True)).order_by(User.id)
    )
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No demo user for that role; run make seed")
    return _token(user)


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser) -> UserOut:
    return _user_out(user)


@router.get("/roles")
def roles(_user: CurrentUser) -> dict:
    """The permission matrix, from the same table the API enforces."""
    return {
        "capabilities": [c.value for c in Capability],
        "roles": [
            {"key": k, "label": ROLE_LABELS[k], "capabilities": sorted(c.value for c in caps)}
            for k, caps in ROLE_CAPABILITIES.items()
        ],
    }
