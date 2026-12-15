from pydantic import BaseModel, ConfigDict, Field


class CompanyCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    tax_profile: str = Field(default="Demonstrativo", max_length=60)
    owner_id: int = Field(gt=0)


class CompanyRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    tax_profile: str
    owner_id: int