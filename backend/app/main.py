import hashlib
import os
import secrets
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

from fastapi import Depends, FastAPI, HTTPException, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app.database import Base, engine, get_db
from app.models import AuthSession, Listing, User, Vehicle
from app.schemas import (
    ListingCreate,
    ListingResponse,
    LoginRequest,
    RegisterRequest,
    UserResponse,
    VehicleCreate,
    VehicleResponse,
)


SESSION_COOKIE = "extra_validate_session"
SESSION_MAX_AGE = 7 * 24 * 60 * 60
PASSWORD_ITERATIONS = 600_000


DEMO_LISTINGS = [
    {
        "name": "Toyota Fortuner",
        "variant": "Legender 2.8 4x2 AT",
        "year": 2022,
        "price": 3890000,
        "mileage": "24,600 km",
        "location": "Mumbai, MH",
        "image": "https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=900&q=85",
        "status": "Records available",
        "fuel": "Diesel",
        "transmission": "Automatic",
    },
    {
        "name": "BMW 5 Series",
        "variant": "530d M Sport",
        "year": 2021,
        "price": 5450000,
        "mileage": "31,200 km",
        "location": "Bengaluru, KA",
        "image": "https://images.unsplash.com/photo-1555215695-3004980ad54e?auto=format&fit=crop&w=900&q=85",
        "status": "Owner provided",
        "fuel": "Diesel",
        "transmission": "Automatic",
    },
    {
        "name": "Hyundai Creta",
        "variant": "SX(O) 1.5 Turbo",
        "year": 2023,
        "price": 1745000,
        "mileage": "18,800 km",
        "location": "Pune, MH",
        "image": "https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?auto=format&fit=crop&w=900&q=85",
        "status": "Record check pending",
        "fuel": "Petrol",
        "transmission": "Automatic",
    },
]


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    with Session(engine) as db:
        if db.scalar(select(Listing.id).limit(1)) is None:
            db.add_all(Listing(**listing) for listing in DEMO_LISTINGS)
            db.commit()
    yield


app = FastAPI(
    title="Extra Validate API",
    description="Database-backed listings API for the Extra Validate prototype.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
    allow_credentials=True,
)


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    password_hash = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, PASSWORD_ITERATIONS
    )
    return f"{PASSWORD_ITERATIONS}${salt.hex()}${password_hash.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        iterations_text, salt_hex, expected_hash = stored_hash.split("$")
        actual_hash = hashlib.pbkdf2_hmac(
            "sha256",
            password.encode("utf-8"),
            bytes.fromhex(salt_hex),
            int(iterations_text),
        ).hex()
    except (ValueError, TypeError):
        return False
    return secrets.compare_digest(actual_hash, expected_hash)


def token_digest(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=SESSION_COOKIE,
        value=token,
        max_age=SESSION_MAX_AGE,
        httponly=True,
        secure=os.getenv("COOKIE_SECURE", "false").lower() == "true",
        samesite="lax",
        path="/",
    )


def get_current_user(request: Request, db: Session = Depends(get_db)) -> User:
    token = request.cookies.get(SESSION_COOKIE)
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Sign in required")
    auth_session = db.scalar(
        select(AuthSession).where(
            AuthSession.token_hash == token_digest(token),
            AuthSession.expires_at > datetime.now(timezone.utc),
        )
    )
    if auth_session is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session expired")
    user = db.get(User, auth_session.user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session is invalid")
    return user


def create_session(user: User, db: Session, response: Response) -> None:
    token = secrets.token_urlsafe(32)
    db.add(
        AuthSession(
            user_id=user.id,
            token_hash=token_digest(token),
            expires_at=datetime.now(timezone.utc) + timedelta(seconds=SESSION_MAX_AGE),
        )
    )
    db.commit()
    set_session_cookie(response, token)


@app.post("/api/auth/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> User:
    user = User(name=payload.name, email=payload.email, password_hash=hash_password(payload.password))
    db.add(user)
    try:
        db.flush()
        create_session(user, db, response)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists") from exc
    return user


@app.post("/api/auth/login", response_model=UserResponse)
def login(
    payload: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> User:
    user = db.scalar(select(User).where(User.email == payload.email))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    create_session(user, db, response)
    return user


@app.get("/api/auth/me", response_model=UserResponse)
def current_user(user: User = Depends(get_current_user)) -> User:
    return user


@app.post("/api/auth/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> None:
    token = request.cookies.get(SESSION_COOKIE)
    if token:
        auth_session = db.scalar(
            select(AuthSession).where(AuthSession.token_hash == token_digest(token))
        )
        if auth_session is not None:
            db.delete(auth_session)
            db.commit()
    response.delete_cookie(key=SESSION_COOKIE, path="/", httponly=True, samesite="lax")


@app.get("/api/health")
def health(db: Session = Depends(get_db)) -> dict[str, str]:
    try:
        db.scalar(select(Listing.id).limit(1))
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection failed",
        ) from exc
    return {"status": "ok", "database": "connected"}


@app.get("/api/listings", response_model=list[ListingResponse])
def list_listings(db: Session = Depends(get_db)) -> list[Listing]:
    return list(db.scalars(select(Listing).order_by(Listing.id)).all())


@app.post("/api/listings", response_model=ListingResponse, status_code=status.HTTP_201_CREATED)
def create_listing(
    payload: ListingCreate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> Listing:
    listing = Listing(**payload.model_dump())
    db.add(listing)
    db.commit()
    db.refresh(listing)
    return listing


@app.get("/api/vehicles", response_model=list[VehicleResponse])
def list_vehicles(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[Vehicle]:
    return list(
        db.scalars(
            select(Vehicle).where(Vehicle.owner_id == user.id).order_by(Vehicle.id)
        ).all()
    )


@app.post("/api/vehicles", response_model=VehicleResponse, status_code=status.HTTP_201_CREATED)
def create_vehicle(
    payload: VehicleCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Vehicle:
    vehicle = Vehicle(owner_id=user.id, **payload.model_dump())
    db.add(vehicle)
    db.commit()
    db.refresh(vehicle)
    return vehicle
