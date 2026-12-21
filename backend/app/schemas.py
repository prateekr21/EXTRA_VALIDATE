import re

from pydantic import BaseModel, ConfigDict, Field, field_validator


class RegisterRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=256)

    @field_validator("name")
    @classmethod
    def normalize_name(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("Name cannot be empty")
        return normalized

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        normalized = value.strip().lower()
        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", normalized):
            raise ValueError("Enter a valid email address")
        return normalized


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=256)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        normalized = value.strip().lower()
        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", normalized):
            raise ValueError("Enter a valid email address")
        return normalized


class UserResponse(BaseModel):
    id: int
    name: str
    email: str


class ListingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    variant: str
    year: int
    price: int
    mileage: str
    location: str
    image: str
    status: str
    fuel: str
    transmission: str


class ListingCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    variant: str = Field(min_length=1, max_length=160)
    year: int = Field(ge=1886, le=2100)
    price: int = Field(gt=0)
    mileage: str = Field(min_length=1, max_length=40)
    location: str = Field(min_length=1, max_length=120)
    image: str = Field(min_length=1, max_length=500)
    status: str = Field(min_length=1, max_length=40)
    fuel: str = Field(min_length=1, max_length=40)
    transmission: str = Field(min_length=1, max_length=40)


class VehicleResponse(ListingResponse):
    pass


class VehicleCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    variant: str = Field(min_length=1, max_length=160)
    year: int = Field(ge=1886, le=2100)
    price: int = Field(gt=0)
    mileage: str = Field(min_length=1, max_length=40)
    location: str = Field(min_length=1, max_length=120)
    image: str = Field(
        default="https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=900&q=85",
        max_length=500,
    )
    fuel: str = Field(min_length=1, max_length=40)
    transmission: str = Field(min_length=1, max_length=40)
