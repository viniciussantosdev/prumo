from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


AssignmentStatus = Literal["ativo", "encerrado"]


class AdvisorAssignmentCreate(BaseModel):
    advisor_id: int = Field(gt=0)
    company_id: int = Field(gt=0)
    status: AssignmentStatus = "ativo"


class AdvisorAssignmentStatusUpdate(BaseModel):
    status: AssignmentStatus


class AdvisorAssignmentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    advisor_id: int
    company_id: int
    status: AssignmentStatus