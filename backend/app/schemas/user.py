from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, SecretStr


class UserCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=3, max_length=254)
    role: Literal["cliente", "consultor"]
    password: SecretStr = Field(min_length=8)


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    role: Literal["cliente", "consultor"]